using Gde.Aviation;
using Gde.Core;
using Gde.Game.Craft;
using Gde.Net;
using Gde.Transit;

namespace Gde.Game.Multiplayer;

/// <summary>
/// What a player is flying or working on, at tick rate: these systems save little or nothing, so a guest would not
/// see their own glider, pigeon or shift in the tower.
/// </summary>
internal sealed class PlaySection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.play";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            var glider = session.Craft.Gliders.Of(id);
            var pigeon = session.Craft.Pigeons.Of(id);
            var atc = session.Craft.Atc.Of(id);
            if (glider is null && pigeon is null && atc is null) continue;
            var w = records.Begin(id.Value);
            w.Bool(glider is not null);
            if (glider is not null)
            {
                w.Position(new WorldPos(glider.X, glider.Y));
                foreach (var v in (ReadOnlySpan<double>)[glider.Altitude, glider.Heading, glider.Speed, glider.Sink, glider.Turn]) w.F32((float)v);
            }
            w.Bool(pigeon is not null);
            if (pigeon is not null)
            {
                w.Position(new WorldPos(pigeon.X, pigeon.Y));
                foreach (var v in (ReadOnlySpan<double>)[pigeon.Altitude, pigeon.Heading, pigeon.Turn]) w.F32((float)v);
                w.I32(pigeon.Score);
                w.Bool(pigeon.Grounded);
                w.I32(pigeon.Fries);
                w.I32(pigeon.Drops);
                w.Position(new WorldPos(pigeon.DropX, pigeon.DropY));
            }
            w.Bool(atc is not null);
            if (atc is null) continue;
            w.Byte((byte)atc.Ask);
            w.I32(atc.Callsign);
            w.I32(atc.Done);
            w.I32(atc.Good);
            w.F32((float)atc.Busy);
        }
    }

    public static (Glider?, Pigeon?, AtcShift?) Read(PlayerId player, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        Glider? glider = null;
        Pigeon? pigeon = null;
        AtcShift? atc = null;
        if (r.Bool())
        {
            var at = r.Position();
            glider = new Glider { Pilot = player, X = at.X, Y = at.Y, Altitude = r.F32(), Heading = r.F32(), Speed = r.F32(), Sink = r.F32(), Turn = r.F32() };
        }
        if (r.Bool())
        {
            var at = r.Position();
            pigeon = new Pigeon { Player = player, X = at.X, Y = at.Y, Altitude = r.F32(), Heading = r.F32(), Turn = r.F32(), Score = r.I32(), Grounded = r.Bool(), Fries = r.I32(), Drops = r.I32() };
            var drop = r.Position();
            (pigeon.DropX, pigeon.DropY) = (drop.X, drop.Y);
        }
        if (r.Bool()) atc = new AtcShift { Player = player, Ask = (AtcAsk)r.Byte(), Callsign = r.I32(), Done = r.I32(), Good = r.I32(), Busy = r.F32() };
        return (glider, pigeon, atc);
    }
}

/// <summary>Who sits and stands where inside the buses, at tick rate: one sees the others walk.</summary>
internal sealed class CabinSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.cabin";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (session.Cabin is not { } cabin) return;
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (cabin.Of(players[i].Id) is not { } spot) continue;
            var w = records.Begin(players[i].Id.Value);
            w.I64(spot.Key);
            w.Byte((byte)spot.Chair);
            w.Bool(spot.Standing);
            w.F32((float)spot.X);
            w.F32((float)spot.Z);
            w.F32((float)spot.Facing);
        }
    }

    public static CabinSpot Read(ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var key = r.I64();
        int chair = r.Byte();
        var standing = r.Bool();
        return new CabinSpot(key, chair, standing, r.F32(), r.F32(), r.F32());
    }
}

/// <summary>Damage, landing light and what the lights follow of every aircraft: world state, equal for all.</summary>
internal sealed class AirSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.air";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var all = session.Vehicles.Vehicles;
        for (var i = 0; i < all.Count; i++)
        {
            var v = all[i];
            if (v.Spec.Family is not (Gde.Vehicles.VehicleFamily.Plane or Gde.Vehicles.VehicleFamily.Helicopter)) continue;
            var zones = session.Craft.Aviation.ZonesOf(v.Id);
            var w = records.Begin(v.Id.Value);
            w.Bool(v.Spec.Family == Gde.Vehicles.VehicleFamily.Helicopter);
            w.Byte((byte)((v.OnGround ? 1 : 0) | (v.Disabled ? 2 : 0) | (v.Wrecked ? 4 : 0) | (zones is null ? 0 : 8)));
            w.Byte((byte)(sbyte)session.Craft.Aviation.Lights(v.Id));
            w.Byte((byte)Math.Clamp(v.Lever * 100, 0, 100));
            w.Byte((byte)Math.Clamp(v.Rotor * 100, 0, 100));
            if (zones is null) continue;
            foreach (var z in zones.Zones) w.Byte((byte)Math.Round(zones[z]));
        }
    }

    public static void Read(AviationSystem aviation, long id, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var seen = aviation.Seen(new EntityId(id), r.Bool());
        var flags = r.Byte();
        (seen.OnGround, seen.Disabled, seen.Wrecked, seen.Damaged) = ((flags & 1) != 0, (flags & 2) != 0, (flags & 4) != 0, (flags & 8) != 0);
        seen.Lights = (sbyte)r.Byte();
        seen.Throttle = r.Byte() / 100.0;
        seen.Rotor = r.Byte() / 100.0;
        if (seen.Damaged)
            foreach (var z in seen.Zones.Zones) seen.Zones[z] = r.Byte();
        aviation.Apply(new EntityId(id));
    }
}

/// <summary>
/// The scheduled buses that are vehicles of the world or were taken (<see cref="RealBusSystem"/>): a guest leaves the
/// timetable bus of those runs out and knows which vehicle is which run, and whether it is live.
/// </summary>
internal sealed class RealBusSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.realbuses";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (session.RealBuses is not { } real) return;
        foreach (var bus in real.States())
        {
            var w = records.Begin((long)bus.Id.Line << 40 | (long)(uint)bus.Id.Run << 1 | (bus.Id.Direction > 0 ? 1L : 0));
            w.I32(bus.Id.Line);
            w.I32(bus.Id.Run);
            w.I32(bus.Id.Direction);
            w.I64(bus.Vehicle);
            if (bus.Vehicle == 0) continue;
            w.Position(bus.At);
            w.F32((float)bus.Heading);
            w.Bool(bus.AtStop);
            w.I32(bus.Stop);
            w.Bool(bus.Live);
        }
    }
}

/// <summary>
/// The live buses the host shows (constitution 4f: one player per session asks the public source, the others get it
/// from that one). Only the lines near a player, once a second; unchanged records are not sent again.
/// </summary>
internal sealed class LiveBusSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.livebuses";
    private const double Reach = 2500, EverySeconds = 1;

    private readonly ServiceVehicle[] _buffer = new ServiceVehicle[64];
    // id and contents as they were last looked up; a line that is covered has a record of its own below zero
    private readonly List<(long Id, int Direction, WorldPos At, double Heading, bool AtStop, int Stop, bool Live)> _last = [];
    private long _at = long.MinValue;

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (session.Buses is not { Live: { } live } buses)
        {
            _last.Clear();
            return;
        }
        if (_at == long.MinValue || (session.Simulation.TickCount - _at) * Simulation.TickSeconds >= EverySeconds)
        {
            _at = session.Simulation.TickCount;
            Look(buses, live);
        }
        foreach (var bus in _last)
        {
            var w = records.Begin(bus.Id);
            if (bus.Id < 0) continue;
            w.Byte(bus.Direction > 0 ? (byte)1 : (byte)0);
            w.Position(bus.At);
            w.F32((float)bus.Heading);
            w.Bool(bus.AtStop);
            w.I32(bus.Stop);
            w.Bool(bus.Live);
        }
    }

    private void Look(BusSystem buses, ILiveBuses live)
    {
        _last.Clear();
        for (var line = 0; line < buses.Lines.Count; line++)
        {
            if (!live.Covers(line)) continue;
            _last.Add((-line - 1, 0, default, 0, false, 0, false));
            var count = live.Of(line, _buffer);
            for (var i = 0; i < count; i++)
            {
                var v = _buffer[i];
                foreach (var player in session.Simulation.Players)
                {
                    if (!player.Connected || player.Position.DistanceTo(v.Position) > Reach) continue;
                    _last.Add(((long)line << 32 | (uint)v.Run, v.Direction, v.Position, v.Heading, v.AtStop, v.Stop, v.Live));
                    break;
                }
            }
        }
    }
}
