using Gde.Activities;
using Gde.Net;

namespace Gde.Game.Activities;

/// <summary>The running game of every participant, so a guest can see and play it (football, padel and the rest).</summary>
internal sealed class ActivitySection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.activities";
    private readonly SceneFrame _frame = new();
    private readonly MemoryStream _bytes = new();
    private BinaryWriter? _writer;

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var activities = session.Activities;
        foreach (var player in session.Simulation.Players)
        {
            if (activities.RunOf(player.Id) is not { } run || activities.ActivityOf(player.Id) is not { } activity) continue;
            _frame.Capture(activity, run, activities.Data, player.Position.X, player.Position.Y,
                (set, id) => activities.HasFound(player.Id, set, id));
            if (_frame.Kind == SceneKind.None) continue;
            _bytes.SetLength(0);
            _frame.Write(_writer ??= new BinaryWriter(_bytes));
            _writer.Flush();
            records.Begin(player.Id.Value).Bytes(_bytes.GetBuffer().AsSpan(0, (int)_bytes.Length));
        }
    }

    public static bool Read(ReadOnlySpan<byte> data, SceneFrame frame)
    {
        using var reader = new BinaryReader(new MemoryStream(data.ToArray()));
        return frame.Read(reader);
    }
}
