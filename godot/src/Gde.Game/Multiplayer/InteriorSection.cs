using Gde.Core;
using Gde.Interiors;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>Broken-open homes, who is indoors and whose lock bar is up.</summary>
internal sealed class InteriorSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.interiors";
    private const long HomeIds = 1L << 62;

    private readonly List<OpenHome> _homes = [];
    private readonly List<IndoorState> _indoors = [];

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        session.Interiors.CopyState(session.Simulation.Players, _homes, _indoors);
        foreach (var h in _homes)
        {
            var w = records.Begin(HomeIds | (long)(InteriorPlanner.SeedOf(h.Building + h.Flat * 7919L) >> 2));
            w.I64(h.Building);
            w.I32(h.Flat);
            w.Byte((byte)h.State);
            w.I32(h.Taken);
            // what the meter of a guest shows
            w.F32((float)h.Seeing);
            w.F32((float)h.Sleep);
            w.F32((float)h.CallLeft);
            w.F32((float)h.Alert);
            w.Bool(h.Noticed);
        }
        foreach (var p in _indoors)
        {
            var w = records.Begin(p.Player.Value);
            w.I64(p.Building);
            w.I32(p.Flat);
            w.Bool(p.Picking);
            w.F32((float)p.Position);
            w.F32((float)p.From);
            w.F32((float)p.To);
            w.Byte((byte)p.Pin);
            w.Byte((byte)p.Misses);
            w.Byte((byte)p.Level);
            w.Bool(p.Appeased);
        }
    }

    public static void Read(long id, ReadOnlySpan<byte> data, List<OpenHome> homes, List<IndoorState> indoors)
    {
        var r = new PacketReader(data);
        if (id >= HomeIds)
        {
            var building = r.I64();
            var flat = r.I32();
            var state = (ResidentState)r.Byte();
            var taken = r.I32();
            homes.Add(new OpenHome(building, flat, state, taken, r.F32(), r.F32(), r.F32(), r.F32(), r.Bool()));
            return;
        }
        var inside = r.I64();
        var level = r.I32();
        var picking = r.Bool();
        double at = r.F32(), from = r.F32(), to = r.F32();
        var pin = r.Byte();
        var misses = r.Byte();
        indoors.Add(new IndoorState(new PlayerId((int)id), inside, level, picking, at, from, to, pin, misses, r.Byte(), r.Bool()));
    }
}

/// <summary>Who stands inside which home and where, so players in the same home see each other.</summary>
internal sealed class HomesSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.homes";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        foreach (var h in session.Homes.All)
        {
            var w = records.Begin(h.Player.Value);
            w.String(h.Room);
            w.F32((float)h.X);
            w.F32((float)h.Z);
            w.F32((float)h.Heading);
            w.F32((float)h.Speed);
        }
    }

    public static HomeStand Read(PlayerId player, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var room = r.String(64);
        double x = r.F32(), z = r.F32(), heading = r.F32();
        return new HomeStand(player, room, x, z, heading, r.F32());
    }
}
