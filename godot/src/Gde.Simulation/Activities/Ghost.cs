using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Activities;

/// <summary>
/// The path of a best run (game/js/ghostreplay.js): position and heading every <see cref="Step"/> seconds,
/// played back beside the next attempt.
/// </summary>
public sealed class GhostTrack
{
    public const double Step = 0.1, MaxSeconds = 600;
    private readonly List<float> _samples = new(1800);

    public int Count => _samples.Count / 3;
    public IReadOnlyList<float> Samples => _samples;

    public void Record(double seconds, double x, double y, double heading)
    {
        while (Count * Step <= seconds && Count * Step <= MaxSeconds)
        {
            _samples.Add((float)x);
            _samples.Add((float)y);
            _samples.Add((float)heading);
        }
    }

    /// <summary>Where the ghost is at this moment of the run; false once the recording has ended.</summary>
    public bool At(double seconds, out double x, out double y, out double heading)
    {
        (x, y, heading) = (0, 0, 0);
        var f = seconds / Step;
        var i = (int)Math.Floor(f);
        if (seconds < 0 || i >= Count - 1) return false;
        var (k, o) = (f - i, i * 3);
        x = _samples[o] + (_samples[o + 3] - _samples[o]) * k;
        y = _samples[o + 1] + (_samples[o + 4] - _samples[o + 1]) * k;
        heading = _samples[o + 2] + Math.IEEERemainder(_samples[o + 5] - _samples[o + 2], Math.PI * 2) * k;
        return true;
    }

    internal JsonArray Save()
    {
        var list = new JsonArray();
        foreach (var v in _samples) list.Add(Math.Round(v, 2));
        return list;
    }

    internal static GhostTrack Load(IEnumerable<JsonNode> saved)
    {
        var track = new GhostTrack();
        var list = saved.ToList();
        if (list.Count % 3 != 0) return track;
        foreach (var v in list) track._samples.Add((float)v.Num());
        return track;
    }
}

public sealed partial class ActivitySystem
{
    private readonly Dictionary<(int Player, string Key), GhostTrack> _ghosts = [];

    /// <summary>Only a run that is driven against the clock or for points leaves a ghost.</summary>
    private static bool Ghosted(ActivityRun run) => run is CheckpointRun or DriftRun;

    /// <summary>The best earlier run next to the one this player is in, and how far that one is.</summary>
    public bool Ghost(PlayerId player, out double x, out double y, out double heading)
    {
        (x, y, heading) = (0, 0, 0);
        return Seat(player, out var session) is { Track: { } track } seat && session!.Running
            && _ghosts.TryGetValue((player.Value, RecordKey(session.Definition.Id, seat.Difficulty, session.Option)), out var best)
            && best.At((track.Count - 1) * GhostTrack.Step, out x, out y, out heading);
    }

    private JsonArray SaveGhosts()
    {
        var list = new JsonArray();
        foreach (var ((player, key), track) in _ghosts) list.Add(new JsonObject { ["player"] = player, ["key"] = key, ["path"] = track.Save() });
        return list;
    }

    private void LoadGhosts(IEnumerable<JsonNode> list)
    {
        _ghosts.Clear();
        foreach (var g in list)
            _ghosts[(g["player"].Int(), g["key"].Text())] = GhostTrack.Load(g["path"].Items());
    }
}
