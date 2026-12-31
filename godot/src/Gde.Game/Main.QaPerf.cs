using System.Globalization;
using Godot;

namespace Gde.Game;

/// <summary>
/// For the soak run (scripts/qa/soak_qa.mjs): with --qa-perf=seconds the play bot prints a line of memory, node and
/// object counts and frame times of the time since the line before, to see what keeps growing.
/// </summary>
public partial class Main
{
    private readonly List<double> _perfFrames = [];
    private double _perfAt;

    private void QaPerf(double frame)
    {
        if (!_botArgs.ContainsKey("--qa-perf") || !_ready || frame <= 0) return;
        _perfFrames.Add(frame * 1000);
        if (_botClock < _perfAt) return;
        _perfAt = _botClock + Number(_botArgs, "--qa-perf", 10);
        _perfFrames.Sort();
        static double Of(Performance.Monitor monitor) => Performance.GetMonitor(monitor);
        const double MB = 1048576;
        GD.Print(string.Create(CultureInfo.InvariantCulture,
            $"perf {_botClock:0} nodes={Of(Performance.Monitor.ObjectNodeCount):0} orphans={Of(Performance.Monitor.ObjectOrphanNodeCount):0} " +
            $"objects={Of(Performance.Monitor.ObjectCount):0} resources={Of(Performance.Monitor.ObjectResourceCount):0} " +
            $"static={Of(Performance.Monitor.MemoryStatic) / MB:0} video={Of(Performance.Monitor.RenderVideoMemUsed) / MB:0} " +
            $"managed={GC.GetTotalMemory(false) / MB:0} process={System.Environment.WorkingSet / MB:0} vehicles={_session.Vehicles.Vehicles.Count} " +
            $"p50={_perfFrames[_perfFrames.Count / 2]:0.0} p99={_perfFrames[_perfFrames.Count * 99 / 100]:0.0} max={_perfFrames[^1]:0} frames={_perfFrames.Count}"));
        _perfFrames.Clear();
    }
}
