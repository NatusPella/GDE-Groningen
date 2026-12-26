using Gde.Core;

namespace Gde.Net;

public readonly record struct PlayerView(PlayerId Id, WorldPos Position, double Heading, bool Connected);

/// <summary>The players of the simulation, replicated like any other section.</summary>
public sealed class PlayerSection(Simulation? authority) : ISnapshotSection
{
    public const string SectionKey = "core.players";

    public string Key => SectionKey;

    public void Capture(RecordWriter records)
    {
        if (authority is null) return;
        var players = authority.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var p = players[i];
            var w = records.Begin(p.Id.Value);
            w.Position(p.Position);
            w.F32((float)p.Heading);
            w.Bool(p.Connected);
            w.String(p.Name);
        }
    }

    internal static PlayerView Read(PlayerId id, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var position = r.Position();
        var heading = r.F32();
        return new PlayerView(id, position, heading, r.Bool());
    }

    internal static string ReadName(ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        r.Position();
        r.F32();
        r.Bool();
        return r.String();
    }
}
