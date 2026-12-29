using Gde.Core;
using Gde.Countryside;
using Gde.Net;
using Gde.Pedestrians;
using Gde.Services;
using Gde.Transit;

namespace Gde.Game.Multiplayer;

/// <summary>
/// What is worth sending: only what a connected player other than the one on this machine is close to.
/// </summary>
internal sealed class Interest(GameSession session, Func<PlayerId?>? local)
{
    private readonly List<WorldPos> _at = [];

    /// <summary>The places of the guests as they are now; call once per capture.</summary>
    public List<WorldPos> Look()
    {
        _at.Clear();
        var own = local?.Invoke();
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && players[i].Id != own && players[i].Position != default) _at.Add(players[i].Position);
        return _at;
    }

    public bool Near(double x, double y, double reach)
    {
        for (var i = 0; i < _at.Count; i++)
        {
            double dx = _at[i].X - x, dy = _at[i].Y - y;
            if (dx * dx + dy * dy <= reach * reach) return true;
        }
        return false;
    }
}

/// <summary>The animals of the countryside near a guest.</summary>
internal sealed class AnimalsSection(GameSession session, Interest interest) : ISnapshotSection
{
    public const string Key_ = "game.animals";
    public const double Reach = 320;

    private readonly AnimalView[] _buffer = new AnimalView[512];

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (interest.Look().Count == 0) return;
        var count = session.Countryside.CopyTo(_buffer);
        for (var i = 0; i < count; i++)
        {
            var a = _buffer[i];
            if (!interest.Near(a.X, a.Y, Reach)) continue;
            var w = records.Begin(a.Id);
            w.Position(new WorldPos(a.X, a.Y));
            w.F32((float)a.Heading);
            w.F32((float)Math.Round(a.Speed, 1));
            w.Byte((byte)a.Kind);
            w.Byte((byte)a.State);
            w.F32(a.Size);
            w.I32(a.Owner?.Value ?? 0);
        }
    }

    public static AnimalView Read(long id, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var at = r.Position();
        double heading = r.F32(), speed = r.F32();
        var kind = (AnimalKind)r.Byte();
        var state = (AnimalState)r.Byte();
        var size = r.F32();
        var owner = r.I32();
        return new AnimalView((int)id, kind, state, at.X, at.Y, heading, speed, size, owner == 0 ? null : new PlayerId(owner));
    }
}

/// <summary>The farmers at work near a guest; they depend on the herds, which a guest does not have.</summary>
internal sealed class FarmersSection(GameSession session, Interest interest) : ISnapshotSection
{
    public const string Key_ = "game.farmers";

    private readonly FarmerView[] _buffer = new FarmerView[32];
    private readonly HashSet<long> _seen = [];

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var places = interest.Look();
        _seen.Clear();
        for (var p = 0; p < places.Count; p++)
        {
            var count = session.Countryside.CopyFarmers(places[p].X, places[p].Y, _buffer);
            for (var i = 0; i < count; i++)
            {
                var f = _buffer[i];
                var id = f.Parcel << 1 | (f.Machine ? 1L : 0);
                if (!_seen.Add(id)) continue;
                var w = records.Begin(id);
                w.Position(new WorldPos(f.X, f.Y));
                w.F32((float)f.Heading);
                // task in the low three bits, then the machine and whether it is still the clock's
                w.Byte((byte)((int)f.Task | (int)f.Rig << 3 | (int)f.State << 5));
                // how far the harvest is, in half percents: a record is not sent again for every step
                w.Byte((byte)Math.Clamp(Math.Round(f.Progress * 200), 0, 200));
            }
        }
    }

    public static FarmerView Read(long id, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var at = r.Position();
        var heading = r.F32();
        var packed = r.Byte();
        var progress = r.Byte() / 200.0;
        return new FarmerView(id >> 1, (FieldTask)(packed & 7), at.X, at.Y, heading, (id & 1) != 0, progress, (FarmRig)(packed >> 3 & 3), (MachineState)(packed >> 5 & 3));
    }
}

/// <summary>Ambulances and fire engines near a guest, and the players who run a siren.</summary>
internal sealed class EmergencySection(GameSession session, Interest interest) : ISnapshotSection
{
    public const string Key_ = "game.emergency";
    public const long Sirens = 1L << 20;
    private const double Reach = 900;

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (interest.Look().Count == 0) return;
        var emergency = session.Services.Emergency;
        foreach (var u in emergency.Units)
        {
            if (!interest.Near(u.Position.X, u.Position.Y, Reach)) continue;
            var w = records.Begin(u.Id);
            w.Position(u.Position);
            w.F32((float)u.Heading);
            w.Byte((byte)u.Kind);
            w.Byte((byte)u.State);
            w.Bool(u.Siren);
        }
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && emergency.SirenIsOn(players[i].Id)) records.Begin(Sirens + players[i].Id.Value);
    }

    public static ServiceUnitView Read(long id, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var at = r.Position();
        double heading = r.F32();
        var kind = (ServiceKind)r.Byte();
        var state = (UnitState)r.Byte();
        return new ServiceUnitView((int)id, kind, state, at, heading, 0, r.Bool(), default);
    }
}

/// <summary>The street scenes near a guest, with their extras.</summary>
internal sealed class ScenesSection(GameSession session, Interest interest) : ISnapshotSection
{
    public const string Key_ = "game.scenes";
    private const double Reach = 250;

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (interest.Look().Count == 0) return;
        var scenes = session.Services.Scenes;
        var kinds = session.Services.Catalog.Scenes;
        foreach (var scene in scenes.Scenes)
        {
            if (!interest.Near(scene.Where.X, scene.Where.Y, Reach)) continue;
            var w = records.Begin(scene.Scene);
            var kind = 0;
            while (kind < kinds.Count && !ReferenceEquals(kinds[kind], scene.Kind)) kind++;
            w.I32(kind);
            w.Position(scene.Where);
            w.F32((float)scene.Angle);
            var figures = scenes.Figures(scene.Scene);
            w.Byte((byte)figures.Length);
            foreach (var figure in figures)
            {
                w.Position(figure.Where);
                w.F32((float)figure.Angle);
                w.String(figure.Pose ?? "");
            }
        }
    }

    public static (int Kind, WorldPos Where, double Angle, int Figures) Read(ReadOnlySpan<byte> data, Span<FigureView> figures)
    {
        var r = new PacketReader(data);
        var kind = r.I32();
        var where = r.Position();
        double angle = r.F32();
        var count = Math.Min((int)r.Byte(), figures.Length);
        for (var i = 0; i < count; i++)
        {
            var at = r.Position();
            double facing = r.F32();
            var pose = r.String(32);
            figures[i] = new FigureView("", at, facing, pose.Length == 0 ? null : pose);
        }
        return (kind, where, angle, count);
    }
}

/// <summary>
/// The delays of the stations a guest is near (constitution 4f: one player per session asks the public source, the
/// others get it from that one). Record 0 says whether the feeds are live.
/// </summary>
/// <summary>The arms of level crossings that somebody drove off: world state, the same for everybody.</summary>
internal sealed class BoomsSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.booms";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (session.Trains is not { } trains) return;
        foreach (var arm in trains.Snapped) records.Begin(arm).Byte(1);
    }
}

internal sealed class DelaysSection(GameSession session, Interest interest) : ISnapshotSection
{
    public const string Key_ = "game.delays";
    private const double Reach = 300;

    private readonly List<(string Number, int Minute, TrainDelay Delay)> _station = [];
    private readonly HashSet<long> _seen = [];

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (session.LiveFeeds is not { } feeds || interest.Look().Count == 0 || session.Transit is not { } transit) return;
        var states = records.Begin(0);
        states.Byte((byte)feeds.TrainState);
        states.Byte((byte)feeds.BusState);
        if (feeds.TrainState != LiveState.Live) return;
        _seen.Clear();
        foreach (var station in transit.Stations)
        {
            if (!interest.Near(station.X, station.Y, Reach)) continue;
            var index = transit.Timetable.StationIndex(station.Name);
            if (index < 0) continue;
            var code = transit.Timetable.Stations[index].Code;
            _station.Clear();
            feeds.Trains.CopyStation(code, _station);
            foreach (var (number, minute, delay) in _station)
            {
                var id = 1 + ((long)index << 48 | (long)minute << 32 | (uint)number.GetHashCode());
                if (!_seen.Add(id)) continue;
                var w = records.Begin(id);
                w.String(number);
                w.String(code);
                w.U16((ushort)minute);
                w.I32(delay.Seconds);
                w.Bool(delay.Cancelled);
            }
        }
    }

    public static void Read(ReadOnlySpan<byte> data, LiveTrains into)
    {
        var r = new PacketReader(data);
        string number = r.String(32), code = r.String(16);
        var minute = r.U16();
        var seconds = r.I32();
        into.Set(number, code, minute, new TrainDelay(seconds, r.Bool()));
    }
}

/// <summary>A walker as <see cref="WalkersSection"/> writes it.</summary>
internal static class WalkerRecord
{
    public static PedestrianView Read(long id, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var at = r.Position();
        double heading = r.F32();
        var mood = (Mood)r.Byte();
        var pose = (Pose)r.Byte();
        var age = (AgeGroup)r.Byte();
        var seed = r.I32();
        var line = r.String(128);
        double speed = r.F32();
        var gear = (Gear)r.Byte();
        return new PedestrianView(new EntityId(id), at.X, at.Y, heading, speed, mood, pose, Role.Walker, age, seed,
            line.Length == 0 ? null : new TextKey(line), gear);
    }
}
