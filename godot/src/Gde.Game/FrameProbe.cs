using System.Diagnostics;
using System.Reflection;
using System.Text;
using System.Text.Json.Nodes;
using Gde.Core;
using Godot;

namespace Gde.Game;

/// <summary>Parts of a frame the benchmark times apart.</summary>
public enum FramePart { Net, Extras, Tick, World, Fill, Tiles, Camera, Sky, Actors, Views, Modules, Hud, Sound, Outside, Count }

/// <summary>
/// Where the time of a frame goes, for --bench: per part, per simulation system, allocations and collector
/// pauses, and the slowest frames in full. Does nothing, and costs a null check, outside a benchmark.
/// </summary>
public static class FrameProbe
{
    private const int Capacity = 100_000, Parts = (int)FramePart.Count, Worst = 25;

    private sealed class Data
    {
        public readonly float[] Frame = new float[Capacity], Process = new float[Capacity], Gpu = new float[Capacity], Cpu = new float[Capacity], Pause = new float[Capacity], Jit = new float[Capacity];
        public readonly int[] Pipelines = new int[Capacity];
        public readonly float[] Part = new float[Capacity * Parts];
        public readonly int[] MainBytes = new int[Capacity], AllBytes = new int[Capacity], Gen = new int[Capacity];
        public readonly float[] Current = new float[Parts];
        public int Count;
        public long Mark, Last, Bytes, AllAllocated;
        public TimeSpan Pauses, Compiled;
        public double Compiles;
        public int Gen0, Gen1, Gen2;
    }

    private static Data? _data;
    private static readonly List<SystemCost> Systems = [];

    public static void Start()
    {
        _data = new Data();
        Full.Clear();
        foreach (var system in Systems) system.Reset();
    }

    private static readonly List<string> Full = [];

    // what the runtime says about the last full collection, to see whether it blocked and why
    private static string Describe(int frame)
    {
        var text = new StringBuilder($"  gen2 in frame #{frame}:");
        foreach (var kind in (ReadOnlySpan<GCKind>)[GCKind.FullBlocking, GCKind.Background])
        {
            var i = GC.GetGCMemoryInfo(kind);
            text.Append($" {kind} #{i.Index} gen{i.Generation} compact={i.Compacted} heap={i.HeapSizeBytes >> 20}MB promoted={i.PromotedBytes >> 20}MB load={i.MemoryLoadBytes >> 20}/{i.HighMemoryLoadThresholdBytes >> 20}MB sizes={string.Join("/", i.GenerationInfo.ToArray().Select(g => g.SizeAfterBytes >> 20))} pauses={string.Join("+", i.PauseDurations.ToArray().Select(p => p.TotalMilliseconds.ToString("0")))};");
        }
        return text.ToString();
    }

    /// <summary>Times from here.</summary>
    public static void Begin()
    {
        if (_data is not { } d) return;
        d.Mark = Stopwatch.GetTimestamp();
        // what happened between two frames: other nodes, the servers, drawing and waiting for the screen
        if (d.Last != 0) d.Current[(int)FramePart.Outside] = (float)((d.Mark - d.Last) * 1000.0 / Stopwatch.Frequency);
    }

    /// <summary>The time since the last mark belongs to this part.</summary>
    public static void Mark(FramePart part)
    {
        if (_data is not { } d) return;
        var now = Stopwatch.GetTimestamp();
        d.Current[(int)part] += (float)((now - d.Mark) * 1000.0 / Stopwatch.Frequency);
        d.Mark = now;
    }

    public static void EndFrame(Rid viewport)
    {
        if (_data is not { } d) return;
        var now = Stopwatch.GetTimestamp();
        var (bytes, all) = (GC.GetAllocatedBytesForCurrentThread(), GC.GetTotalAllocatedBytes());
        var pauses = GC.GetTotalPauseDuration();
        var (g0, g1, g2) = (GC.CollectionCount(0), GC.CollectionCount(1), GC.CollectionCount(2));
        var compiled = System.Runtime.JitInfo.GetCompilationTime(currentThread: true);
        var compiles = Performance.GetMonitor(Performance.Monitor.PipelineCompilationsMesh) + Performance.GetMonitor(Performance.Monitor.PipelineCompilationsSurface)
            + Performance.GetMonitor(Performance.Monitor.PipelineCompilationsDraw) + Performance.GetMonitor(Performance.Monitor.PipelineCompilationsCanvas);
        if (d.Last != 0 && d.Count < Capacity)
        {
            var n = d.Count++;
            d.Frame[n] = (float)((now - d.Last) * 1000.0 / Stopwatch.Frequency);
            d.Process[n] = (float)(Performance.GetMonitor(Performance.Monitor.TimeProcess) * 1000);
            d.Cpu[n] = (float)RenderingServer.ViewportGetMeasuredRenderTimeCpu(viewport);
            d.Gpu[n] = (float)RenderingServer.ViewportGetMeasuredRenderTimeGpu(viewport);
            d.Pause[n] = (float)(pauses - d.Pauses).TotalMilliseconds;
            d.MainBytes[n] = (int)Math.Min(int.MaxValue, bytes - d.Bytes);
            d.AllBytes[n] = (int)Math.Min(int.MaxValue, all - d.AllAllocated);
            d.Gen[n] = g2 > d.Gen2 ? 2 : g1 > d.Gen1 ? 1 : g0 > d.Gen0 ? 0 : -1;
            d.Jit[n] = (float)(compiled - d.Compiled).TotalMilliseconds;
            d.Pipelines[n] = (int)(compiles - d.Compiles);
            d.Current.CopyTo(d.Part.AsSpan(n * Parts));
            if (g2 > d.Gen2) Full.Add(Describe(n));
        }
        Array.Clear(d.Current);
        (d.Compiled, d.Compiles) = (compiled, compiles);
        (d.Last, d.Bytes, d.AllAllocated, d.Pauses, d.Gen0, d.Gen1, d.Gen2) = (now, bytes, all, pauses, g0, g1, g2);
    }

    public static string Report()
    {
        if (_data is not { Count: > 0 } d) return "";
        var text = new StringBuilder();
        var n = d.Count;
        string Spread(Func<int, float> value)
        {
            var sorted = new float[n];
            double sum = 0;
            for (var i = 0; i < n; i++) sum += sorted[i] = value(i);
            Array.Sort(sorted);
            return $"mean {sum / n,8:0.00}  p50 {sorted[n / 2],8:0.00}  p99 {sorted[n * 99 / 100],8:0.00}  max {sorted[n - 1],8:0.00}";
        }
        text.AppendLine($"probe: {n} frames");
        text.AppendLine($"  {"frame ms",-10} {Spread(i => d.Frame[i])}");
        text.AppendLine($"  {"process ms",-10} {Spread(i => d.Process[i])}");
        text.AppendLine($"  {"gpu ms",-10} {Spread(i => d.Gpu[i])}");
        text.AppendLine($"  {"render cpu",-10} {Spread(i => d.Cpu[i])}");
        text.AppendLine($"  {"gc ms",-10} {Spread(i => d.Pause[i])}");
        text.AppendLine($"  {"main kB",-10} {Spread(i => d.MainBytes[i] / 1024f)}");
        text.AppendLine($"  {"all kB",-10} {Spread(i => d.AllBytes[i] / 1024f)}");
        text.AppendLine($"  {"jit ms",-10} {Spread(i => d.Jit[i])}");
        text.AppendLine($"  jit total {d.Jit.Take(n).Sum():0} ms, pipelines compiled while playing {d.Pipelines.Take(n).Sum()}");
        for (var p = 0; p < Parts; p++)
        {
            var part = p;
            var name = ((FramePart)p).ToString();
            var over = Gde.Ui.FrameBudget.Over(name, Enumerable.Range(0, n).Select(i => d.Part[i * Parts + part]));
            text.AppendLine($"  {name,-10} {Spread(i => d.Part[i * Parts + part])}  budget {Gde.Ui.FrameBudget.Of(name):0.0} ms, over {over}x");
        }
        text.AppendLine($"  collections: gen0 {d.Gen.Take(n).Count(g => g >= 0)}, gen1 {d.Gen.Take(n).Count(g => g >= 1)}, gen2 {d.Gen.Take(n).Count(g => g == 2)}; total pause {d.Pause.Take(n).Sum():0} ms");
        text.AppendLine($"  gc settings: {string.Join(", ", GC.GetConfigurationVariables().Select(v => $"{v.Key}={v.Value}"))}, latency {System.Runtime.GCSettings.LatencyMode}");
        foreach (var line in Full) text.AppendLine(line);
        text.AppendLine("  slowest frames (ms):");
        foreach (var i in Enumerable.Range(0, n).OrderByDescending(i => d.Frame[i]).Take(Worst))
        {
            text.Append($"   #{i,-6} {d.Frame[i],7:0.0} gpu {d.Gpu[i],5:0.0} gc {d.Pause[i],5:0.0} g{d.Gen[i],-2} jit {d.Jit[i],5:0.0} pl {d.Pipelines[i],2} kB {d.MainBytes[i] / 1024,6} |");
            for (var p = 0; p < Parts; p++)
                if (d.Part[i * Parts + p] >= 1) text.Append($" {(FramePart)p} {d.Part[i * Parts + p]:0.0}");
            text.AppendLine();
        }
        text.AppendLine("  systems (ms/frame, worst call, kB/frame):");
        foreach (var s in Systems.OrderByDescending(s => s.Time).Take(14))
            text.AppendLine($"   {s.Key,-22} {s.Time * 1000.0 / Stopwatch.Frequency / n,7:0.000} {s.Slowest * 1000.0 / Stopwatch.Frequency,8:0.00} {s.Bytes / 1024.0 / n,8:0.0}");
        return text.ToString();
    }

    /// <summary>Puts a stopwatch around every system of the simulation. Before the first tick.</summary>
    public static void Wrap(Simulation simulation)
    {
        var field = typeof(Simulation).GetField("_systems", BindingFlags.NonPublic | BindingFlags.Instance)!;
        var systems = (List<ISystem>)field.GetValue(simulation)!;
        Systems.Clear();
        for (var i = 0; i < systems.Count; i++)
        {
            var cost = new SystemCost(systems[i]);
            Systems.Add(cost);
            systems[i] = cost;
        }
    }

    private sealed class SystemCost(ISystem inner) : ISystem
    {
        public long Time, Slowest, Bytes;
        public string Key => inner.Key;
        public JsonNode? Save() => inner.Save();
        public void Load(JsonNode data) => inner.Load(data);
        public void Reset() => (Time, Slowest, Bytes) = (0, 0, 0);

        public void Handle(ICommand command, SimContext context)
        {
            var (time, bytes) = (Stopwatch.GetTimestamp(), GC.GetAllocatedBytesForCurrentThread());
            inner.Handle(command, context);
            Add(time, bytes);
        }

        public void Tick(SimContext context)
        {
            var (time, bytes) = (Stopwatch.GetTimestamp(), GC.GetAllocatedBytesForCurrentThread());
            inner.Tick(context);
            Add(time, bytes);
        }

        public void On(IEvent happened, SimContext context)
        {
            var (time, bytes) = (Stopwatch.GetTimestamp(), GC.GetAllocatedBytesForCurrentThread());
            inner.On(happened, context);
            Add(time, bytes);
        }

        private void Add(long time, long bytes)
        {
            Bytes += GC.GetAllocatedBytesForCurrentThread() - bytes;
            var spent = Stopwatch.GetTimestamp() - time;
            Time += spent;
            Slowest = Math.Max(Slowest, spent);
        }
    }
}
