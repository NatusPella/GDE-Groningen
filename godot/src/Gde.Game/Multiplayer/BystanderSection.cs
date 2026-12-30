using Gde.Breakables;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>Who of the drawn people a car has hit, so that everybody sees them lie.</summary>
internal sealed class BystanderSection(GameSession session, Interest interest) : ISnapshotSection
{
    public const string Key_ = "game.bystanders";
    private const double Reach = 500;

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (interest.Look().Count == 0) return;
        foreach (var b in session.Bystanders.Hit.Values)
        {
            if (!interest.Near(b.X, b.Y, Reach)) continue;
            var w = records.Begin(b.Key);
            w.Position(new WorldPos(b.X, b.Y));
            w.F32((float)b.Nx);
            w.F32((float)b.Ny);
            w.F32((float)b.Speed);
        }
    }

    public static Bystander Read(long key, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var at = r.Position();
        return new Bystander(key, at.X, at.Y, r.F32(), r.F32(), r.F32(), 0);
    }
}
