using Gde.Core;
using Gde.Countryside;
using Gde.Services;
using Gde.Net;
using Gde.Transit;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The parts of a guest's own simulation that its screens read and that do not arrive with the shared save: the
/// timetable trains (worked out here from the host's clock), live buses, and what the guest is flying.
/// </summary>
public sealed class GuestMirror(GameSession session, SnapshotView view, Func<PlayerId> who)
{
    private sealed class Buses : ILiveBuses
    {
        private const int Glide = 30;

        public readonly Dictionary<long, (WorldPos From, ServiceVehicle To, long At)> Seen = [];
        public readonly HashSet<int> Lines = [];
        public long Step;

        public bool Covers(int line) => Lines.Contains(line);

        public int Of(int line, Span<ServiceVehicle> vehicles)
        {
            var count = 0;
            foreach (var (id, (from, to, at)) in Seen)
            {
                if (id >> 32 != line || count >= vehicles.Length) continue;
                // the host sends once a second: glide there instead of jumping
                var k = Math.Min(1, (Step - at) / (double)Glide);
                vehicles[count++] = to with { Position = new WorldPos(from.X + (to.Position.X - from.X) * k, from.Y + (to.Position.Y - from.Y) * k, to.Position.Height) };
            }
            return count;
        }
    }

    private readonly Buses _buses = new();
    private readonly DoorPrediction _doors = new();
    private readonly SeatPrediction _seat = new();
    private readonly EventEcho _echo = new();
    private readonly List<long> _ids = [];
    private readonly List<AnimalView> _animals = [];
    private readonly List<FarmerView> _farmers = [];
    private readonly List<ServiceUnitView> _units = [];
    private readonly List<PlayerId> _sirens = [];
    private readonly FigureView[] _figures = new FigureView[StreetSceneSystem.MaxFigures];
    private readonly LiveTrains _delays = new([]);
    private readonly StoryMirror _story = new(session, view);
    private readonly Activities.ActivityRunMirror _turn = new(session, view);
    private ILiveBuses? _own;
    private bool _mirroring;

    private double Now => _buses.Step * Simulation.TickSeconds;

    /// <summary>
    /// A command this guest just sent: what can be seen of it happens at once. Returns the event to show for it,
    /// when there is one; the host's own telling of it is then left out.
    /// </summary>
    public IEvent? Foresee(ICommand command)
    {
        if (command is Gde.Vehicles.EnterVehicle enter) _seat.Enter(enter.Vehicle, Now);
        var before = session.Interiors?.InsideOf(command.Player) ?? 0;
        if (!_doors.Note(command, _indoors, Now)) return null;
        ReadInteriors();
        var after = session.Interiors?.InsideOf(command.Player) ?? 0;
        if (after == before) return null;
        IEvent happened = after != 0 ? new Gde.Interiors.BuildingEntered(command.Player, after) : new Gde.Interiors.BuildingLeft(command.Player, before);
        _echo.Predicted(happened, Now);
        return happened;
    }

    /// <summary>Something this guest felt before the host could tell it, such as a bump in its own car.</summary>
    public void Foresaw(IEvent happened) => _echo.Predicted(happened, Now);

    /// <summary>Takes an event of the host; false when the guest has shown it already.</summary>
    public bool Heard(IEvent happened)
    {
        switch (happened)
        {
            case Gde.Vehicles.VehicleRefused refused when refused.Player == who(): _seat.Refuse(); break;
            case Gde.Interiors.InteriorNotice notice when notice.Player == who() && notice.Text == Gde.Interiors.InteriorText.Locked:
                _doors.Refuse();
                ReadInteriors();
                break;
        }
        return !_echo.Swallow(happened, Now);
    }

    /// <summary>The vehicle this guest asked to get into and the host has not put it in yet.</summary>
    public EntityId? Boarding(bool seated) => _seat.Waiting(seated, Now);

    /// <summary>One fixed step of a guest.</summary>
    public void Step()
    {
        _buses.Step++;
        var context = new SimContext(session.Simulation);
        ((ISystem)session.Clock).Tick(context);
        if (_buses.Step % 30 == 0) session.Exploration.PlaceEggs(context);
        if (view.TryGetLatestPlayer(who(), out var mine) && mine.Position != default)
            session.Countryside.StreamParcels(mine.Position.X, mine.Position.Y);
        Apply();
        session.Services.Incidents.MirrorStep(Simulation.TickSeconds);
        // they change once a minute, and reading them makes strings
        if (_buses.Step % 30 == 1) ReadDelays();
    }

    /// <summary>After the shared save was loaded, and every step: put back what the load cleared.</summary>
    public void Apply()
    {
        var me = who();
        // the shared save is a second old; who stands next to you is what you see now
        foreach (var player in session.Simulation.Players)
            if (player.Id != me && view.TryGetPlayer(player.Id, out var seen)) (player.Position, player.Heading) = (seen.Position, seen.Heading);
        if (session.Simulation.Find(me) is { } self && view.TryGetLatestPlayer(me, out var latest) && latest.Position != default)
            (self.Position, self.Heading) = (latest.Position, latest.Heading);
        session.Trains?.Tick(new SimContext(session.Simulation));
        ReadBooms();
        (Craft.Glider?, Craft.Pigeon?, Craft.AtcShift?) play = default;
        if (view.TrySample(PlaySection.Key_, me.Value, out _, out var to, out _)) play = PlaySection.Read(me, to);
        session.Craft.Gliders.Mirror(me, play.Item1);
        session.Craft.Pigeons.Mirror(me, play.Item2);
        session.Craft.Atc.Mirror(me, play.Item3);
        ReadBuses();
        ReadRealBuses();
        ReadCabin();
        ReadSpikes();
        ReadAir();
        ReadWork(me);
        ReadTown(me);
        ReadCountryside();
        ReadServices();
        ReadBreakables();
        ReadInteriors();
        ReadHomeRooms();
        _story.Apply(me);
        _turn.Apply(me);
    }

    private readonly List<Gde.Breakables.BrokenProp> _broken = [];

    private void ReadBreakables()
    {
        _broken.Clear();
        view.Ids(BreakableSection.Key_, _ids);
        foreach (var id in _ids)
            if (view.TryLatest(BreakableSection.Key_, id, out var data, out _)) _broken.Add(BreakableSection.Read(id, data));
        session.Breakables.Mirror(_broken);
        _bystanders.Clear();
        view.Ids(BystanderSection.Key_, _ids);
        foreach (var id in _ids)
            if (view.TryLatest(BystanderSection.Key_, id, out var data, out _)) _bystanders.Add(BystanderSection.Read(id, data));
        session.Bystanders.Mirror(_bystanders);
    }

    private readonly List<Gde.Breakables.Bystander> _bystanders = [];

    private readonly List<Gde.Interiors.OpenHome> _openHomes = [];
    private readonly List<Gde.Interiors.IndoorState> _indoors = [];

    private void ReadInteriors()
    {
        _openHomes.Clear();
        _indoors.Clear();
        view.Ids(InteriorSection.Key_, _ids);
        foreach (var id in _ids)
            if (view.TrySample(InteriorSection.Key_, id, out _, out var to, out _)) InteriorSection.Read(id, to, _openHomes, _indoors);
        _doors.Apply(_indoors, who(), Now);
        session.Interiors?.Mirror(_openHomes, _indoors);
    }

    private void ReadHomeRooms()
    {
        session.HomeRooms.MirrorClear();
        view.Ids(HomeRoomSection.Key_, _ids);
        foreach (var id in _ids) session.HomeRooms.Mirror(id);
    }

    private void ReadCountryside()
    {
        _animals.Clear();
        view.Ids(AnimalsSection.Key_, _ids);
        foreach (var id in _ids)
        {
            if (!view.TrySample(AnimalsSection.Key_, id, out var from, out var to, out var k)) continue;
            AnimalView a = AnimalsSection.Read(id, from), b = AnimalsSection.Read(id, to);
            _animals.Add(b with { X = a.X + (b.X - a.X) * k, Y = a.Y + (b.Y - a.Y) * k });
        }
        _farmers.Clear();
        view.Ids(FarmersSection.Key_, _ids);
        foreach (var id in _ids)
        {
            if (!view.TrySample(FarmersSection.Key_, id, out var from, out var to, out var k)) continue;
            FarmerView a = FarmersSection.Read(id, from), b = FarmersSection.Read(id, to);
            _farmers.Add(b with { X = a.X + (b.X - a.X) * k, Y = a.Y + (b.Y - a.Y) * k });
        }
        session.Countryside.Mirror(_animals, _farmers);
    }

    private void ReadServices()
    {
        _units.Clear();
        _sirens.Clear();
        view.Ids(EmergencySection.Key_, _ids);
        foreach (var id in _ids)
        {
            if (id >= EmergencySection.Sirens)
            {
                _sirens.Add(new PlayerId((int)(id - EmergencySection.Sirens)));
                continue;
            }
            if (!view.TrySample(EmergencySection.Key_, id, out var from, out var to, out var k)) continue;
            ServiceUnitView a = EmergencySection.Read(id, from), b = EmergencySection.Read(id, to);
            var at = new WorldPos(a.Position.X + (b.Position.X - a.Position.X) * k, a.Position.Y + (b.Position.Y - a.Position.Y) * k, b.Position.Height);
            _units.Add(b with { Position = at });
        }
        session.Services.Emergency.Mirror(_units, _sirens);

        var scenes = session.Services.Scenes;
        scenes.MirrorClear();
        view.Ids(ScenesSection.Key_, _ids);
        foreach (var id in _ids)
        {
            if (!view.TryLatest(ScenesSection.Key_, id, out var data, out _)) continue;
            var (kind, where, angle, count) = ScenesSection.Read(data, _figures);
            scenes.MirrorScene((int)id, kind, where, angle, _figures.AsSpan(0, count));
        }
    }

    private void ReadBooms()
    {
        if (session.Trains is not { } trains) return;
        view.Ids(BoomsSection.Key_, _ids);
        Span<int> arms = stackalloc int[Math.Min(_ids.Count, 256)];
        for (var i = 0; i < arms.Length; i++) arms[i] = (int)_ids[i];
        trains.MirrorSnapped(arms);
    }

    private void ReadDelays()
    {
        view.Ids(DelaysSection.Key_, _ids);
        _delays.Clear();
        var states = (Trains: LiveState.Off, Buses: LiveState.Off);
        foreach (var id in _ids)
        {
            if (!view.TryLatest(DelaysSection.Key_, id, out var data, out _)) continue;
            if (id != 0)
            {
                DelaysSection.Read(data, _delays);
                continue;
            }
            var r = new PacketReader(data);
            states = ((LiveState)r.Byte(), (LiveState)r.Byte());
        }
        session.MirroredLive = (states.Trains, states.Buses, _delays);
    }

    private void ReadTown(PlayerId me)
    {
        // the others too: the city shows what anybody in the session brought about
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Id != me) ReadTownOf(players[i].Id);
        ReadTownOf(me);
    }

    private void ReadTownOf(PlayerId me)
    {
        if (!view.TryLatest(TownSection.Key_, me.Value, out var data, out _)) return;
        var r = new PacketReader(data);
        if (System.Text.Json.Nodes.JsonNode.Parse(r.String(ushort.MaxValue)) is System.Text.Json.Nodes.JsonObject all)
            TownSection.Apply(session, me, all);
    }

    private void ReadWork(PlayerId me)
    {
        WorkState? work = null;
        if (view.TryLatest(WorkSection.Key_, me.Value, out var data, out _)) work = WorkSection.Read(data);
        var run = work?.Freight;
        session.Freight.Mirror(me, work?.Trucker, run?.Offer, run?.Phase ?? default, run?.Left ?? 0, run?.Driven ?? 0, run?.Together ?? 0,
            run?.Elapsed ?? 0, run?.Damage ?? 0, run?.PriceLeft ?? 0, work?.Convoys);
        session.Economy.Trade.Mirror(me, work?.Offers ?? []);
        session.FreightChains.Mirror(me, work?.Chains ?? []);
        session.Economy.Farm.Mirror(me, work?.Shares ?? []);
        session.FarmDrive.Mirror(me, work?.Field is { } f
            ? new Gde.Economy.FarmDriveSystem.Work { Field = f.Field, Task = f.Task, Rows = f.Rows, Cells = f.Cells.Select(c => c == '1').ToArray(), Count = f.Count, Quality = f.Quality }
            : null);
        session.Economy.Jobs.Mirror(me, work?.Shift, work?.Job);
        session.PartsCar.Mirror(me, work?.Parts ?? 0);
        session.Perks.Mirror(me, work?.Perks ?? 0);
        session.Economy.Property.MirrorHouses(me, work?.Houses ?? []);
        _job = work?.View;
        session.SideJobs.Remote ??= Describe;
        _service = work?.Service;
        if (session.Machinist is { } machinist) machinist.Remote ??= player => player == who() ? _service : null;
    }

    private Gde.SideJobs.SideJobView? _job;

    private Gde.SideJobs.ServiceView? _service;

    private bool Describe(PlayerId player, Gde.SideJobs.SideJobView into)
    {
        if (_job is not { } from || player != who()) return false;
        into.Dots.Clear();
        into.Facts.Clear();
        into.Options.Clear();
        into.Dots.AddRange(from.Dots);
        into.Props.Clear();
        into.Props.AddRange(from.Props);
        into.Facts.AddRange(from.Facts);
        into.Options.AddRange(from.Options);
        (into.Shift, into.Job, into.Leader, into.Goal, into.Marker) = (from.Shift, from.Job, from.Leader, from.Goal, from.Marker);
        (into.AtMarker, into.Aboard, into.Done, into.Total, into.TimeLeft) = (from.AtMarker, from.Aboard, from.Done, from.Total, from.TimeLeft);
        (into.ShiftLeft, into.Quality, into.Prompt, into.Meter) = (from.ShiftLeft, from.Quality, from.Prompt, from.Meter);
        (into.MeterFrom, into.MeterTo, into.Value, into.Target, into.CanHelp) = (from.MeterFrom, from.MeterTo, from.Value, from.Target, from.CanHelp);
        (into.ShiftNumber, into.Round, into.Streak) = (from.ShiftNumber, from.Round, from.Streak);
        return true;
    }

    private void ReadSpikes()
    {
        view.Ids(SpikesSection.Key_, _ids);
        var strips = new List<Gde.Vehicles.VehicleSystem.SpikeStrip>();
        foreach (var id in _ids)
        {
            if (!view.TryLatest(SpikesSection.Key_, id, out var data, out _)) continue;
            var r = new PacketReader(data);
            var at = r.Position();
            strips.Add(new(at.X, at.Y, r.F32(), r.F32(), r.Bool()));
        }
        session.Vehicles.MirrorSpikes(strips);
    }

    private void ReadAir()
    {
        view.Ids(AirSection.Key_, _ids);
        session.Craft.Aviation.Keep(_ids);
        foreach (var id in _ids)
            if (view.TryLatest(AirSection.Key_, id, out var data, out _)) AirSection.Read(session.Craft.Aviation, id, data);
    }

    private void ReadRealBuses()
    {
        if (session.RealBuses is not { } real) return;
        view.Ids(RealBusSection.Key_, _ids);
        var states = new List<(BusId, long, WorldPos, double, bool, int, bool)>(_ids.Count);
        foreach (var id in _ids)
        {
            if (!view.TryLatest(RealBusSection.Key_, id, out var data, out _)) continue;
            var r = new PacketReader(data);
            var bus = new BusId(r.I32(), r.I32(), r.I32());
            var vehicle = r.I64();
            states.Add(vehicle == 0 ? (bus, 0L, default, 0, false, 0, false)
                : (bus, vehicle, r.Position(), r.F32(), r.Bool(), r.I32(), r.Bool()));
        }
        real.Mirror(states);
    }

    private void ReadCabin()
    {
        if (session.Cabin is not { } cabin) return;
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            cabin.Mirror(id, view.TryLatest(CabinSection.Key_, id.Value, out var data, out _) ? CabinSection.Read(data) : null);
        }
    }

    private void ReadBuses()
    {
        if (session.Buses is not { } buses) return;
        if (!_mirroring) (_own, _mirroring) = (buses.Live, true);
        _buses.Lines.Clear();
        view.Ids(LiveBusSection.Key_, _ids);
        var gone = _buses.Seen.Keys.ToHashSet();
        foreach (var id in _ids)
        {
            if (id < 0)
            {
                _buses.Lines.Add((int)(-id - 1));
                continue;
            }
            if (!view.TryLatest(LiveBusSection.Key_, id, out var data, out _)) continue;
            var r = new PacketReader(data);
            var direction = r.Byte() == 1 ? 1 : -1;
            var bus = new ServiceVehicle(unchecked((int)(uint)id), direction, r.Position(), r.F32(), r.Bool(), r.I32(), Live: r.Bool());
            gone.Remove(id);
            if (!_buses.Seen.TryGetValue(id, out var old)) _buses.Seen[id] = (bus.Position, bus, _buses.Step);
            else if (old.To != bus) _buses.Seen[id] = (old.To.Position, bus, _buses.Step);
        }
        foreach (var id in gone) _buses.Seen.Remove(id);
        buses.Live = _buses;
    }

    /// <summary>
    /// This side becomes the host. The picture of the old one goes first: taking it away after the group's world is
    /// loaded would take the running mission and activity out of that world.
    /// </summary>
    public HostSession HandOver(HandoverPackage package, NetRegistry registry, HostOptions options, PlayerId me)
    {
        Restore();
        return HostSession.Resume(package, session.Simulation, registry, options, me);
    }

    /// <summary>The session is over for this side: its own live source again.</summary>
    public void Restore()
    {
        if (_mirroring && session.Buses is { } buses) buses.Live = _own;
        session.RealBuses?.Mirror(null);
        session.SideJobs.Remote = null;
        if (session.Machinist is { } machinist) machinist.Remote = null;
        session.Countryside.Unmirror();
        session.MirroredLive = null;
        _story.Clear();
        _turn.Clear();
        _mirroring = false;
    }
}
