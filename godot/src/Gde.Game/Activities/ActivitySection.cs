using Gde.Activities;
using Gde.Core;
using Gde.Football;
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

/// <summary>
/// The own turn of every player whose game is not a set in the world (golf, fishing, carbid and the rest), so a guest
/// sees its board and can play it.
/// </summary>
internal sealed class ActivityRunSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.activity.runs";
    private const int MaxBytes = 16 * 1024;
    private readonly MemoryStream _bytes = new();
    private BinaryWriter? _writer;

    public string Key => Key_;

    // these stand in the world and reach a guest as a scene (ActivitySection)
    private bool Scened(PlayerId player, ActivityRun run) =>
        run is ArenaRun or FootballRun or SkateRun or SkateBikeRun or DiveRun
        || run is CheckpointRun && session.Activities.ActivityOf(player) is { } id && session.Activities.Data.Find(id)?.Category == "race";

    public void Capture(RecordWriter records)
    {
        foreach (var player in session.Simulation.Players)
        {
            if (session.Activities.RunOf(player.Id) is not { } run || Scened(player.Id, run) || session.Activities.Setup(player.Id) is not { } setup) continue;
            _bytes.SetLength(0);
            var writer = _writer ??= new BinaryWriter(_bytes);
            writer.Write(setup.Activity);
            writer.Write((byte)setup.Difficulty);
            writer.Write(setup.Option);
            writer.Write(setup.Seed);
            RunState.Write(writer, run);
            writer.Flush();
            if (_bytes.Length <= MaxBytes) records.Begin(player.Id.Value).Bytes(_bytes.GetBuffer().AsSpan(0, (int)_bytes.Length));
        }
    }
}

/// <summary>The guest's side of <see cref="ActivityRunSection"/>.</summary>
internal sealed class ActivityRunMirror(GameSession session, SnapshotView view)
{
    private ActivityRun? _run;
    private (string, byte, int, ulong) _setup;
    private PlayerId _me;

    /// <summary>Every fixed step, also right after the shared save cleared the sessions.</summary>
    public void Apply(PlayerId me)
    {
        _me = me;
        if (!view.TryLatest(ActivityRunSection.Key_, me.Value, out var data, out _))
        {
            if (_run is not null) session.Activities.Unmirror(me);
            _run = null;
            return;
        }
        var reader = new BinaryReader(new MemoryStream(data.ToArray()));
        if (data.Length < 14) return;
        var setup = (reader.ReadString(), reader.ReadByte(), reader.ReadInt32(), reader.ReadUInt64());
        var (activity, difficulty, option, seed) = setup;
        if (_run is null || setup != _setup)
        {
            _run = session.Activities.Fresh(me, activity, (Difficulty)difficulty, option, seed, session.Simulation.Find(me)?.Position ?? default);
            _setup = setup;
        }
        if (_run is null || !RunState.Read(reader, _run)) return;
        session.Activities.Mirror(me, _run, activity, (Difficulty)difficulty, option, seed);
    }

    public void Clear()
    {
        if (_me.Value != 0) session.Activities.Unmirror(_me);
        _run = null;
    }
}
