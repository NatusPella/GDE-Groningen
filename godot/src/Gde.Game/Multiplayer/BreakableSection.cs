using Gde.Breakables;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>The furniture that lies flat near anybody; the records do not change, so they are sent once.</summary>
internal sealed class BreakableSection(GameSession session, Interest interest) : ISnapshotSection
{
    public const string Key_ = "game.breakables";
    private const double Reach = 500;

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        if (interest.Look().Count == 0) return;
        foreach (var b in session.Breakables.Broken.Values.Concat(session.Breakables.Dark.Values))
        {
            if (!interest.Near(b.X, b.Y, Reach)) continue;
            var w = records.Begin(b.Key);
            w.Position(new WorldPos(b.X, b.Y));
            w.F32((float)b.Nx);
            w.F32((float)b.Ny);
            w.F32((float)b.Speed);
        }
    }

    public static BrokenProp Read(long key, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var at = r.Position();
        return new BrokenProp(key, at.X, at.Y, r.F32(), r.F32(), r.F32(), 0);
    }
}
