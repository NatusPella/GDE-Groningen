using System.Text;
using Godot;

namespace Gde.Game;

/// <summary>
/// Where the time of starting goes: a line per step with the seconds since the engine started, the pipelines made so far
/// by source and the longest frame since the step before. In the log of every start, so that a slow one can be read.
/// </summary>
internal static class LoadClock
{
    private static readonly StringBuilder Steps = new();
    private static ulong _last, _frame;
    private static double _longest;
    private static int _frames;
    private static bool _done;

    /// <summary>A frame of the loading screen.</summary>
    public static void Frame()
    {
        if (_done) return;
        var now = Time.GetTicksMsec();
        if (_frame != 0) _longest = Math.Max(_longest, now - _frame);
        _frame = now;
        _frames++;
    }

    public static void Step(string name)
    {
        if (_done) return;
        var now = Time.GetTicksMsec();
        var made = new int[5];
        for (var i = 0; i < made.Length; i++) made[i] = (int)Performance.GetMonitor(Performance.Monitor.PipelineCompilationsCanvas + i);
        Steps.Append(System.Globalization.CultureInfo.InvariantCulture,
            $"\n  {name}: {now / 1000.0:0.0} s (+{(now - _last) / 1000.0:0.0}), pipelines {string.Join('/', made)}, {_frames} frames, longest {_longest:0} ms");
        (_last, _frames, _longest) = (now, 0, 0);
    }

    public static void Done()
    {
        if (_done) return;
        Step("warmed up");
        _done = true;
        GD.Print("load (canvas/mesh/surface/draw/specialization):" + Steps);
    }
}
