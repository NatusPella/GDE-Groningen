using Gde.Saving;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Environment;

namespace Gde.Transit;

/// <summary>A scheduled bus: the line in <see cref="BusSystem.Lines"/>, the run of the day and the way it drives.</summary>
public readonly record struct BusId(int Line, int Run, int Direction);

/// <param name="Live">Where the real bus is now: shown with the live icon.</param>
/// <param name="Vehicle">The vehicle of the world this bus is near players (<see cref="RealBusSystem"/>); 0 for a timetable bus.</param>
public readonly record struct BusView(BusId Id, ServiceLine Line, WorldPos Position, double Heading, bool AtStop, int Stop,
    bool Live = false, long Vehicle = 0);

/// <summary>Which runs are vehicles in the world now, or were taken by a player.</summary>
public interface IRealBuses
{
    /// <summary>The runs that are a vehicle now.</summary>
    IReadOnlyList<BusId> Shown { get; }
    /// <summary>The run as its vehicle stands, in the frame of the timetable bus (the middle of the road).</summary>
    bool View(BusId id, ServiceLine line, out BusView view);
    /// <summary>This run is a vehicle or was taken: no timetable bus of it may show.</summary>
    bool Replaces(BusId id);
    /// <summary>Hands the vehicle of a run over to a driver of its own; null when it is no vehicle.</summary>
    EntityId? Claim(BusId id);
}

/// <summary>A bus stop. Place is the name of the nearest village or quarter, for "Halte {0}".</summary>
public readonly record struct BusStop(int Line, int Stop, WorldPos Position, string Place);

/// <summary>Buses on their timetable with passengers. Positions are a function of the clock (<see cref="ServiceLine"/>).</summary>
public sealed class BusSystem : ISystem
{
    public const double BoardReach = 12;
    private const int PerLine = 64;

    private sealed class Passenger(PlayerId player, BusId bus)
    {
        public readonly PlayerId Player = player;
        public readonly BusId Bus = bus;
        public bool GettingOff;
    }

    private readonly IReadOnlyList<ServiceLine> _lines;
    private readonly IClock _clock;
    private readonly (double MinX, double MinY, double MaxX, double MaxY)[] _boxes;
    private readonly List<Passenger> _aboard = [];
    private readonly ServiceVehicle[] _scratch = new ServiceVehicle[PerLine];

    public BusSystem(IReadOnlyList<ServiceLine> lines, IClock clock, string? placesIndexJson = null)
    {
        (_lines, _clock) = (lines, clock);
        _boxes = new (double, double, double, double)[lines.Count];
        for (var i = 0; i < lines.Count; i++)
        {
            var box = (MinX: double.MaxValue, MinY: double.MaxValue, MaxX: double.MinValue, MaxY: double.MinValue);
            for (var s = 0.0; s < lines[i].Route.Length + 200; s += 200)
            {
                var p = lines[i].Route.At(s).Position;
                box = (Math.Min(box.MinX, p.X), Math.Min(box.MinY, p.Y), Math.Max(box.MaxX, p.X), Math.Max(box.MaxY, p.Y));
            }
            _boxes[i] = box;
        }
        Stops = StopsOf(lines, placesIndexJson);
    }

    /// <summary>The real timetable, once given; lines it knows follow its departures.</summary>
    public RealTimetable? Real { get; private set; }

    /// <summary>Couples every line of the world to the real timetable; returns how many it knows.</summary>
    public int Follow(RealTimetable real)
    {
        Real = real;
        var coupled = 0;
        foreach (var line in _lines)
            if ((line.Schedule = real.Couple(line, _clock)) is not null) coupled++;
        return coupled;
    }

    /// <summary>Live positions that replace the timetable of the lines they cover; null in the own timetable.</summary>
    public ILiveBuses? Live { get; set; }

    private int Vehicles(int line) => Live is { } live && live.Covers(line)
        ? live.Of(line, _scratch)
        : _lines[line].Active(_clock.DaySeconds, _scratch);

    /// <summary>
    /// Height of the road under a bus: place, heading and its height a moment ago, null where that is not known yet. Without
    /// it every bus drives at 0.
    /// </summary>
    public Func<double, double, double, double?, double?>? Surface { get; set; }

    private const int Remembered = 512;
    private readonly Dictionary<BusId, double> _heights = [];

    private WorldPos OnRoad(BusId id, in ServiceVehicle v)
    {
        if (Surface is null) return v.Position;
        var known = _heights.TryGetValue(id, out var last);
        if (Surface(v.Position.X, v.Position.Y, v.Heading, known ? last : null) is not { } height) return v.Position;
        if (!known && _heights.Count >= Remembered) _heights.Clear();
        _heights[id] = height;
        return v.Position with { Height = height };
    }

    public string Key => "transit.buses";

    /// <summary>The buses that are vehicles of the world; null leaves every bus on its timetable.</summary>
    public IRealBuses? Bodies { get; set; }

    /// <summary>The timetable or live runs of a line now, without what players took over.</summary>
    public int Data(int line, Span<ServiceVehicle> into)
    {
        var count = Vehicles(line);
        var n = 0;
        for (var i = 0; i < count && n < into.Length; i++)
            if (!_hidden.Contains(new BusId(line, _scratch[i].Run, _scratch[i].Direction))) into[n++] = _scratch[i];
        return n;
    }

    /// <summary>Whether a line passes within a radius of a spot.</summary>
    public bool Passes(int line, WorldPos centre, double radius)
    {
        var box = _boxes[line];
        return centre.X >= box.MinX - radius && centre.X <= box.MaxX + radius && centre.Y >= box.MinY - radius && centre.Y <= box.MaxY + radius;
    }

    public WorldPos OnSurface(BusId id, in ServiceVehicle v) => OnRoad(id, v);

    // runs a player has taken over: not on the road and not to be boarded
    private readonly HashSet<BusId> _hidden = [];
    public void Hide(BusId id) => _hidden.Add(id);
    public void Show(BusId id) => _hidden.Remove(id);
    public IReadOnlyList<ServiceLine> Lines => _lines;
    public IReadOnlyList<BusStop> Stops { get; }

    private static List<BusStop> StopsOf(IReadOnlyList<ServiceLine> lines, string? indexJson)
    {
        var places = new List<(string Name, double X, double Y)>();
        if (indexJson is not null)
        {
            using var index = JsonDocument.Parse(indexJson);
            foreach (var p in index.RootElement.GetProperty("global").GetProperty("places").EnumerateArray())
                places.Add((p.GetProperty("name").GetString()!, p.GetProperty("x").GetDouble(), p.GetProperty("y").GetDouble()));
        }
        var stops = new List<BusStop>();
        for (var l = 0; l < lines.Count; l++)
            for (var k = 0; k < lines[l].Stops.Count; k++)
            {
                var at = lines[l].Route.At(lines[l].Stops[k]).Position;
                var (name, best) = ("", double.MaxValue);
                foreach (var p in places)
                {
                    var d = (p.X - at.X) * (p.X - at.X) + (p.Y - at.Y) * (p.Y - at.Y);
                    if (d < best) (name, best) = (p.Name, d);
                }
                stops.Add(new BusStop(l, k, at, name));
            }
        return stops;
    }

    /// <summary>The buses of the lines that pass within a radius, as they drive now.</summary>
    public int Near(WorldPos centre, double radius, Span<BusView> buses)
    {
        var count = 0;
        if (Bodies is { } real)
            for (var i = 0; i < real.Shown.Count && count < buses.Length; i++)
            {
                var id = real.Shown[i];
                if (real.View(id, _lines[id.Line], out var view) && view.Position.DistanceTo(centre) <= radius) buses[count++] = view;
            }
        for (var l = 0; l < _lines.Count && count < buses.Length; l++)
        {
            if (!Passes(l, centre, radius)) continue;
            var active = Vehicles(l);
            for (var i = 0; i < active && count < buses.Length; i++)
            {
                var v = _scratch[i];
                var id = new BusId(l, v.Run, v.Direction);
                if (v.Position.DistanceTo(centre) <= radius && !_hidden.Contains(id) && Bodies?.Replaces(id) != true)
                    buses[count++] = new BusView(id, _lines[l], OnRoad(id, v), v.Heading, v.AtStop, v.Stop, v.Live);
            }
        }
        return count;
    }

    public BusView? Find(BusId id)
    {
        if (id.Line < 0 || id.Line >= _lines.Count) return null;
        if (Bodies is { } real)
        {
            if (real.View(id, _lines[id.Line], out var view)) return view;
            if (real.Replaces(id)) return null;
        }
        if (_hidden.Contains(id)) return null;
        // live buses have negative run numbers; a scheduled run keeps existing for who sits in it
        var active = id.Run < 0 ? Live?.Of(id.Line, _scratch) ?? 0 : _lines[id.Line].Active(_clock.DaySeconds, _scratch);
        for (var i = 0; i < active; i++)
        {
            var v = _scratch[i];
            if (v.Run == id.Run && v.Direction == id.Direction) return new BusView(id, _lines[id.Line], OnRoad(id, v), v.Heading, v.AtStop, v.Stop, v.Live);
        }
        return null;
    }

    public BusId? Riding(PlayerId player) => Seat(player)?.Bus;

    private Passenger? Seat(PlayerId player)
    {
        foreach (var p in _aboard)
            if (p.Player == player) return p;
        return null;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BoardBusCommand c:
                if (Seat(c.Player) is not null || context.Find(c.Player) is not { } player) return;
                if (Find(c.Bus) is not { AtStop: true } bus || bus.Position.DistanceTo(player.Position) > BoardReach)
                {
                    context.Publish(new TransitRefused(c.Player, new TextKey("transit.bus.gone")));
                    return;
                }
                _aboard.Add(new Passenger(c.Player, c.Bus));
                context.Publish(new BusBoarded(c.Player, c.Bus));
                break;
            case LeaveBusCommand c:
                if (Seat(c.Player) is { } leaving) leaving.GettingOff = true;
                break;
        }
    }

    private void Alight(int index, BusView? bus, SimContext context)
    {
        var passenger = _aboard[index];
        _aboard.RemoveAt(index);
        if (context.Find(passenger.Player) is { } player && bus is { } v)
            player.Position = new WorldPos(v.Position.X - Math.Sin(v.Heading) * 3, v.Position.Y + Math.Cos(v.Heading) * 3, v.Position.Height);
        context.Publish(new BusAlighted(passenger.Player, passenger.Bus));
    }

    public void Tick(SimContext context)
    {
        for (var i = _aboard.Count - 1; i >= 0; i--)
        {
            var passenger = _aboard[i];
            // a run that has ended (or a jump of the clock) leaves the passenger where the bus last was
            if (Find(passenger.Bus) is not { } bus)
            {
                Alight(i, null, context);
                continue;
            }
            if (context.Find(passenger.Player) is { } player) (player.Position, player.Heading) = (bus.Position, bus.Heading);
            if (passenger.GettingOff && bus.AtStop) Alight(i, bus, context);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) Alight(left.Player);
    }

    /// <summary>Everybody aboard this run gets off beside it: somebody made off with the bus.</summary>
    public void PutOff(BusView bus, SimContext context)
    {
        for (var i = _aboard.Count - 1; i >= 0; i--)
            if (_aboard[i].Bus == bus.Id) Alight(i, bus, context);
    }

    public bool Carries(BusId id)
    {
        foreach (var p in _aboard)
            if (p.Bus == id) return true;
        return false;
    }

    // apart from On: the lambda would otherwise allocate for every event of the game
    private void Alight(PlayerId player) => _aboard.RemoveAll(p => p.Player == player);

    public JsonNode Save()
    {
        var aboard = new JsonArray();
        foreach (var p in _aboard)
            aboard.Add(new JsonArray(p.Player.Value, _lines[p.Bus.Line].Id, p.Bus.Run, p.Bus.Direction, p.GettingOff));
        return new JsonObject { ["aboard"] = aboard };
    }

    public void Load(JsonNode data)
    {
        _aboard.Clear();
        foreach (var n in data["aboard"].Items())
        {
            var id = n[1].Text();
            for (var l = 0; l < _lines.Count; l++)
            {
                if (_lines[l].Id != id) continue;
                _aboard.Add(new Passenger(new PlayerId(n[0].Int()), new BusId(l, n[2].Int(), n[3].Int()))
                {
                    GettingOff = n[4].Flag(),
                });
                break;
            }
        }
    }
}
