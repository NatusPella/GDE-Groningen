using System.Diagnostics;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>
/// What a tick of the whole game may cost on the real city. A tick is 33 ms; the simulation gets a small
/// part of it, the rest is for drawing and the network. No saving or loading in the measured window.
/// </summary>
public static class BudgetTests
{
    private const int Ticks = 30 * 60 * 3;

    // Unoptimised builds run the same code several times slower and their tails are JIT and collector noise:
    // only the typical tick is judged there. Run with -c Release for the real budgets. Allocations always count.
    private static readonly bool Unoptimised =
        typeof(Gde.Core.Simulation).Assembly.GetCustomAttributes(typeof(DebuggableAttribute), false) is [DebuggableAttribute { IsJITOptimizerDisabled: true }];

    /// <summary>
    /// How much longer a slow run of a fixed bit of work takes than a fast one. A free machine stays near 1;
    /// when it is shared with builds and other runs, wall-clock tails say nothing about the game.
    /// </summary>
    private static double Jitter()
    {
        var times = new double[400];
        var sink = 0.0;
        for (var i = 0; i < times.Length; i++)
        {
            var start = Stopwatch.GetTimestamp();
            for (var k = 1; k < 300_000; k++) sink += Math.Sqrt(k);
            times[i] = Stopwatch.GetElapsedTime(start).TotalMilliseconds;
        }
        GC.KeepAlive(sink);
        Array.Sort(times);
        return times[times.Length * 99 / 100] / times[times.Length / 10];
    }

    /// <summary>
    /// One rare outlier on a shared runner may not cost a release: when only the far tail (p99.9, max) is over,
    /// the measurement is done once more and the second one decides. Everything else fails at once.
    /// </summary>
    private static void Within(int players, double p50, double p99, double p999, double max, double meanBytes, long p99Bytes)
    {
        var (over, tailOnly) = Measure(players, p50, p99, p999, max, meanBytes, p99Bytes);
        if (tailOnly)
        {
            Console.WriteLine($"budget {players}p: tail over ({string.Join("; ", over)}), measuring once more");
            (over, _) = Measure(players, p50, p99, p999, max, meanBytes, p99Bytes);
        }
        Check.That(over.Count == 0, $"over budget with {players} players: {string.Join("; ", over)}");
    }

    private static (List<string> Over, bool TailOnly) Measure(int players, double p50, double p99, double p999, double max, double meanBytes, long p99Bytes)
    {
        using var rig = new SoakRig(players, seed: 3);
        var before = Jitter();
        var stats = rig.Run(Ticks);
        var jitter = Math.Max(before, Jitter());
        var busy = jitter > 1.6;
        var slack = Unoptimised ? 6 : busy ? 4 : 1;
        if (Unoptimised || busy)
            Console.WriteLine($"budget {players}p: tails not judged ({(Unoptimised ? "unoptimised build" : $"busy machine, jitter {jitter:F1}")}), times x{slack}");
        Console.WriteLine($"budget {players}p: {stats}");
        Console.WriteLine(rig.CostTable());
        var over = new List<string>();
        var tail = 0;
        void Limit(string what, double value, double budget)
        {
            if (value > budget) over.Add($"{what} {value:F3} > {budget:F3}");
        }
        Limit("p50 ms", stats.P50, p50 * slack);
        // on a busy machine even one slow tick in a hundred is the scheduler's, not ours
        if (!busy) Limit("p99 ms", stats.P99, p99 * slack);
        if (!Unoptimised && !busy)
        {
            var before999 = over.Count;
            Limit("p99.9 ms", stats.P999, p999);
            Limit("max ms", stats.Max, max);
            tail = over.Count - before999;
        }
        Limit("mean bytes/tick", stats.MeanBytes, meanBytes);
        Limit("p99 bytes/tick", stats.P99Bytes, p99Bytes);
        Limit("heap growth MB", stats.HeapGrowth / 1048576.0, 16);
        if (!busy) Limit("session load s", stats.LoadSeconds, 15 * slack);
        return (over, tail > 0 && tail == over.Count);
    }

    private sealed record Nothing : IEvent;

    /// <summary>
    /// Every system sees every command and every event. What is none of its business may not cost anything:
    /// an easy mistake, because a lambda on a local of one case makes every call of the method allocate.
    /// </summary>
    [Test]
    public static void OthersBusinessCostsNothing()
    {
        using var rig = new SoakRig(1, seed: 5);
        var simulation = rig.Session.Simulation;
        var context = new SimContext(simulation);
        var player = new PlayerId(1);
        ICommand[] commands = [new MoveCommand(player, default, 0), new DriveCommand(player, 1, 0, 0)];
        IEvent happened = new Nothing();
        var over = new List<string>();
        foreach (var system in rig.Systems)
            foreach (var command in commands)
            {
                if (Check.Allocated(() => system.Handle(command, context)) is > 0 and var handled) over.Add($"{system.Key} handles {command.GetType().Name}: {handled} B");
                if (Check.Allocated(() => system.On(happened, context)) is > 0 and var seen) over.Add($"{system.Key} sees an event: {seen} B");
            }
        Check.That(over.Count == 0, string.Join("; ", over.Distinct()));
    }

    [Test]
    public static void OnePlayer() => Within(1, p50: 0.5, p99: 3, p999: 25, max: 50, meanBytes: 512, p99Bytes: 4096);

    [Test]
    public static void FourPlayers() => Within(4, p50: 1.5, p99: 6, p999: 30, max: 50, meanBytes: 1536, p99Bytes: 8192);

    /// <summary>The save is written on the game thread, so it has to fit between two frames or thereabouts.</summary>
    [Test]
    public static void SaveAfterLongPlay()
    {
        using var rig = new SoakRig(4, seed: 4);
        for (var i = 0; i < Ticks; i++) rig.Step();
        rig.SaveAndLoad(newSession: false);
        var start = Stopwatch.GetTimestamp();
        var size = rig.SaveAndLoad(newSession: false);
        var milliseconds = Stopwatch.GetElapsedTime(start).TotalMilliseconds;
        Console.WriteLine($"budget save: {size / 1024.0:F0} kB, save + load + compare {milliseconds:F1} ms");
        Check.That(size < 256 * 1024, $"save of {size} bytes");
        if (Jitter() <= 1.6) Check.That(milliseconds < (Unoptimised ? 1500 : 250), $"save and load took {milliseconds:F0} ms");
    }
}
