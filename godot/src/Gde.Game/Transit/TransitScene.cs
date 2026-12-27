using Gde.Core;
using Gde.Environment;
using Gde.Game.VehicleModels;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>A bus stop with the wait for the next bus of its line.</summary>
public readonly record struct BusStopNear(ServiceLine Line, int Stop, WorldPos Position, double SecondsUntil);

/// <summary>
/// Public transport on screen: track, platforms and station signs, trains, buses and their stops, the tour boat, the
/// moving bridge parts and the air traffic. Call <see cref="Tick"/> once after every simulation step and <see cref="Draw"/> once per frame.
/// Only shows things; positions follow from the clock and the bridge system, so it is the same for every player.
/// </summary>
public sealed class TransitScene
{
    private const double TrainReach = 1500, BusReach = 1200, StopReach = 350, Lane = 1.8, Gap = 0.35;
    private const float Water = -0.05f;

    private readonly Node3D _root = new() { Name = "Transit" };
    private readonly TransitData _data;
    private readonly BridgeSystem _bridges;
    private readonly TrackMesh _track;
    private readonly BridgeMeshes _bridgeMeshes;
    private readonly ExtraFleet _cars, _buses, _boats;
    private readonly AirView _air;
    private int _day;
    private double _daySeconds;
    private readonly BusView[] _near = new BusView[96];
    private readonly ServiceVehicle[] _vehicles = new ServiceVehicle[64];
    private readonly List<(Node3D Node, double X, double Y, double Height)> _fixed = [];
    private readonly (int Line, int Stop, double X, double Y, float Yaw)[] _stops;
    // world stops by index, real stops by -1 - index
    private readonly Dictionary<int, (Node3D Node, double X, double Y)> _stopSigns = [];
    private readonly List<int> _real = [], _gone = [];
    private readonly HashSet<int> _wanted = [];
    private readonly StandardMaterial3D _stone = new() { AlbedoColor = new Color(0.66f, 0.64f, 0.6f), CullMode = BaseMaterial3D.CullModeEnum.Disabled };
    private readonly StandardMaterial3D _blue = new() { AlbedoColor = new Color(0.1f, 0.3f, 0.65f) };
    private double _stopTimer;

    /// <summary>Who is on a journey of the map, to draw their vehicle; kept up to date from the events.</summary>
    public readonly Dictionary<PlayerId, RideMode> Journeys = [];

    public IReadOnlyList<Player> Players { get; set; } = [];

    public TransitScene(Node parent, TransitData data, BridgeSystem bridges)
    {
        (_data, _bridges) = (data, bridges);
        parent.AddChild(_root);
        _track = new TrackMesh(_root, data);
        _bridgeMeshes = new BridgeMeshes(_root, bridges);
        _air = new AirView(_root);
        _cars = new ExtraFleet(_root, 168);
        _buses = new ExtraFleet(_root, 96);
        _boats = new ExtraFleet(_root, 32);
        _stops = Stops();
        Platforms();
        foreach (var station in data.Stations) Sign(station);
    }

    // one sign per place, however many lines stop there
    private (int, int, double, double, float)[] Stops()
    {
        var stops = new List<(int, int, double, double, float)>();
        var seen = new HashSet<(long, long)>();
        for (var l = 0; l < _data.Buses.Count; l++)
        {
            var line = _data.Buses[l];
            for (var i = 0; i < line.Stops.Count; i++)
            {
                var (p, heading) = line.Route.At(line.Stops[i]);
                double x = p.X - Math.Sin(heading) * 4.5, y = p.Y + Math.Cos(heading) * 4.5;
                if (seen.Add(((long)Math.Round(x / 12), (long)Math.Round(y / 12)))) stops.Add((l, i, x, y, (float)(Math.PI / 2 - heading)));
            }
        }
        return [.. stops];
    }

    private void Platforms()
    {
        foreach (var platform in _data.Platforms)
        {
            if (platform.Points.Length < 2) continue;
            var (ox, oy, _, _) = platform.Points[0];
            var tool = new SurfaceTool();
            tool.Begin(Mesh.PrimitiveType.Triangles);
            for (var i = 1; i < platform.Points.Length; i++)
            {
                var (ax, ay, ah, az) = platform.Points[i - 1];
                var (bx, by, bh, bz) = platform.Points[i];
                var side = new Vector3((float)(ay - by), 0, (float)(bx - ax)).Normalized();
                Vector3 a = new((float)(ax - ox), (float)az, (float)(ay - oy)), b = new((float)(bx - ox), (float)bz, (float)(by - oy));
                Vector3 al = a - side * (float)ah, ar = a + side * (float)ah, bl = b - side * (float)bh, br = b + side * (float)bh;
                var down = Vector3.Down * 0.9f;
                // top and both edges
                foreach (var v in (ReadOnlySpan<Vector3>)[al, br, bl, al, ar, br, al, bl, bl + down, al, bl + down, al + down, ar, br + down, br, ar, ar + down, br + down])
                    tool.AddVertex(v);
            }
            tool.GenerateNormals();
            var mesh = new MeshInstance3D { Mesh = tool.Commit(), MaterialOverride = _stone };
            _root.AddChild(mesh);
            _fixed.Add((mesh, ox, oy, 0));
        }
    }

    private void Sign(RailStation station)
    {
        var height = _data.RailHeight(station.X, station.Y);
        var label = new Label3D { Text = station.Name, FontSize = 96, PixelSize = 0.02f, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, OutlineSize = 24 };
        _root.AddChild(label);
        _fixed.Add((label, station.X, station.Y, height + 7));
    }

    /// <summary>Call once after every simulation step, with the point the viewer is at. Positions come from the simulation, so what you see is what you can board.</summary>
    public void Tick(ClockSystem clock, TrainSystem trains, BusSystem buses, double x, double y)
    {
        (_day, _daySeconds) = (clock.Day, clock.DaySeconds);
        _cars.Begin();
        foreach (var train in trains.Trains) Compose(train, x, y);

        _buses.Begin();
        DrawJourneys();
        var count = buses.Near(new WorldPos(x, y), BusReach, _near);
        for (var i = 0; i < count; i++)
        {
            var v = _near[i];
            // buses keep right
            var at = new WorldPos(v.Position.X - Math.Sin(v.Heading) * Lane, v.Position.Y + Math.Cos(v.Heading) * Lane, 0.1);
            // the rigid 12 m bus of the Ommelandlijn
            _buses.Set(v.Id.Line * 100_000L + v.Id.Run * 2 + (v.Id.Direction > 0 ? 0 : 1), "streekbus", at, v.Heading, new Color("1f2a3a"));
        }

        _boats.Begin();
        var boats = _data.Boat.Active(clock.DaySeconds, _vehicles);
        for (var i = 0; i < boats; i++)
        {
            var v = _vehicles[i];
            _boats.Set(v.Run, "rondvaartboot", v.Position with { Height = Water }, v.Heading, new Color("1d3350"));
        }
    }

    // one vehicle for those who travel together
    private void DrawJourneys()
    {
        for (var i = 0; i < Players.Count; i++)
        {
            var player = Players[i];
            if (!Journeys.TryGetValue(player.Id, out var mode)) continue;
            var shared = false;
            for (var k = 0; k < i; k++)
                shared |= Journeys.TryGetValue(Players[k].Id, out var other) && other == mode && Players[k].Position.DistanceTo(player.Position) < 10;
            if (shared) continue;
            var key = -1L - player.Id.Value;
            var p = player.Position;
            if (mode == RideMode.Train) _cars.Set(key, "trein-wink-car-kop", p with { Height = _data.RailHeight(p.X, p.Y) + 0.2 }, player.Heading, Colors.White);
            else if (mode == RideMode.Bus) _buses.Set(key, "streekbus", p with { Height = 0.1 }, player.Heading, new Color("1f2a3a"));
            else _cars.Set(key, "taxi", p with { Height = 0.1 }, player.Heading, new Color("e8c547"));
        }
    }

    private void Compose(in TrainView train, double x, double y)
    {
        var route = train.Leg.Path;
        if (Math.Abs(train.Position.X - x) > TrainReach || Math.Abs(train.Position.Y - y) > TrainReach) return;
        var doubleDeck = train.Leg.Intercity;
        var count = doubleDeck ? 3 : 2;
        var length = doubleDeck ? 26.5 : 19.5;
        var front = count * (length + Gap) / 2;
        var id = ((long)train.Id.Type * 10_000 + train.Id.Leg) * 1000 + train.Id.Call;
        for (var k = 0; k < count; k++)
        {
            var s = Math.Clamp(train.Along + front - length / 2 - k * (length + Gap), 0, route.Length);
            var (ahead, _) = route.At(Math.Min(route.Length, s + length * 0.35));
            var (behind, _) = route.At(Math.Max(0, s - length * 0.35));
            var (p, along) = route.At(s);
            var heading = ahead == behind ? along : Math.Atan2(ahead.Y - behind.Y, ahead.X - behind.X);
            var model = (doubleDeck ? "trein-virm-car" : "trein-wink-car") + (k == 0 ? "-kop" : k == count - 1 ? "-staart" : "");
            _cars.Set(id * 8 + k, model, p with { Height = _data.RailHeight(p.X, p.Y) + 0.2 }, heading, Colors.White);
        }
    }

    /// <summary>Call once per frame. <paramref name="blend"/> is the part of a tick passed since the last step.</summary>
    public void Draw(double delta, float blend, double x, double y, double originX, double originY, bool rain = false)
    {
        _air.Draw(_day, _daySeconds + blend * Simulation.TickSeconds, rain, originX, originY);
        _cars.Draw(blend, originX, originY);
        _buses.Draw(blend, originX, originY);
        _boats.Draw(blend, originX, originY);
        _track.Update(x, y, originX, originY);
        _bridgeMeshes.Draw(x, y, originX, originY, Time.GetTicksMsec() / 1000.0);
        foreach (var (node, fx, fy, height) in _fixed) node.Position = new Vector3((float)(fx - originX), (float)height, (float)(fy - originY));
        if ((_stopTimer -= delta) <= 0)
        {
            _stopTimer = 1;
            ShowStops(x, y);
        }
        foreach (var (node, sx, sy) in _stopSigns.Values) node.Position = new Vector3((float)(sx - originX), 0, (float)(sy - originY));
    }

    private void ShowStops(double x, double y)
    {
        _wanted.Clear();
        for (var i = 0; i < _stops.Length; i++)
            if (Math.Abs(_stops[i].X - x) < StopReach && Math.Abs(_stops[i].Y - y) < StopReach)
            {
                _wanted.Add(i);
                Put(i, _stops[i].X, _stops[i].Y, _stops[i].Yaw);
            }
        if (_data.Real is { } real)
        {
            real.StopsNear(x, y, StopReach, _real);
            foreach (var i in _real)
            {
                var (sx, sy) = real.Position(i);
                // a pole of the world stands there already
                var taken = false;
                foreach (var w in _wanted)
                    taken |= w >= 0 && Math.Abs(_stops[w].X - sx) < 15 && Math.Abs(_stops[w].Y - sy) < 15;
                if (taken) continue;
                _wanted.Add(-1 - i);
                Put(-1 - i, sx, sy, 0);
            }
        }
        _gone.Clear();
        foreach (var key in _stopSigns.Keys)
            if (!_wanted.Contains(key)) _gone.Add(key);
        foreach (var key in _gone)
        {
            _stopSigns[key].Node.QueueFree();
            _stopSigns.Remove(key);
        }
    }

    private void Put(int key, double x, double y, float yaw)
    {
        if (_stopSigns.ContainsKey(key)) return;
        var sign = new Node3D { Rotation = new Vector3(0, yaw, 0) };
        sign.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.1f, 2.6f, 0.1f) }, Position = new Vector3(0, 1.3f, 0), MaterialOverride = _stone });
        sign.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.6f, 0.45f, 0.08f) }, Position = new Vector3(0, 2.6f, 0), MaterialOverride = _blue });
        _root.AddChild(sign);
        _stopSigns[key] = (sign, x, y);
    }

    /// <summary>The poles of the lines within reach with the way their line drives there (cleared first).</summary>
    public void StopsAround(double x, double y, double reach, List<(double X, double Y, double AlongX, double AlongY)> found)
    {
        found.Clear();
        foreach (var (line, stop, sx, sy, _) in _stops)
        {
            if (Math.Abs(sx - x) > reach || Math.Abs(sy - y) > reach) continue;
            var (_, heading) = _data.Buses[line].Route.At(_data.Buses[line].Stops[stop]);
            found.Add((sx, sy, Math.Cos(heading), Math.Sin(heading)));
        }
    }

    /// <summary>The stops of the real timetable at this spot (cleared first).</summary>
    public void RealStopsAt(double x, double y, double reach, List<int> found)
    {
        found.Clear();
        _data.Real?.StopsNear(x, y, reach, found);
    }

    public RealTimetable? Real => _data.Real;

    /// <summary>The station within reach of a point, or null.</summary>
    public RailStation? StationAt(double x, double y, double reach = 150) =>
        _data.Stations.FirstOrDefault(s => Math.Abs(s.X - x) < reach && Math.Abs(s.Y - y) < reach);

    /// <summary>Fills the departure board of a station; returns the number of rows.</summary>
    public int Board(RailStation station, ClockSystem clock, Span<Departure> rows) =>
        _data.Timetable.Board(_data.Timetable.StationIndex(station.Name), clock.Day, clock.Hour, rows);

    /// <summary>The station code of the timetable, empty when the timetable does not know the station.</summary>
    public string StationCode(RailStation station) =>
        _data.Timetable.StationIndex(station.Name) is var i && i >= 0 ? _data.Timetable.Stations[i].Code : "";

    /// <summary>The nearest bus stop sign within reach and when its line is next there, or null.</summary>
    public BusStopNear? BusStopAt(double x, double y, ClockSystem clock, double reach = 8)
    {
        var best = -1;
        var bestDistance = reach * reach;
        for (var i = 0; i < _stops.Length; i++)
        {
            var d = (_stops[i].X - x) * (_stops[i].X - x) + (_stops[i].Y - y) * (_stops[i].Y - y);
            if (d < bestDistance) (best, bestDistance) = (i, d);
        }
        if (best < 0) return null;
        var (l, stop, sx, sy, _) = _stops[best];
        return new BusStopNear(_data.Buses[l], stop, new WorldPos(sx, sy), _data.Buses[l].SecondsUntil(stop, clock.DaySeconds));
    }
}
