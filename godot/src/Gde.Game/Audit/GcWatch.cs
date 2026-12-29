using System.Diagnostics.Tracing;
using System.Globalization;

namespace Gde.Game.Audit;

/// <summary>
/// Why the runtime collected, from its own events: the generation, the reason and whether it stopped the game.
/// Only for the measurement of hangs; a collection the player feels is a fault, whoever asked for it.
/// </summary>
internal sealed class GcWatch : EventListener
{
    private const EventKeywords Collections = (EventKeywords)1;
    private static readonly string[] Reasons =
        ["alloc", "induced", "lowmemory", "empty", "alloc-loh", "oos-soh", "oos-loh", "induced-notforced", "stress", "low-memory-blocking", "induced-compacting", "lowmemory-host", "pm-full", "lowmemory-host-blocking", "bgc-tuning-soh", "bgc-tuning-loh", "bgc-stepping"];
    private static readonly string[] Kinds = ["blocking", "background", "foreground"];

    private readonly List<string> _seen = [];
    private readonly Dictionary<string, int> _counts = [];
    private readonly Dictionary<string, long> _types = [];

    protected override void OnEventSourceCreated(EventSource source)
    {
        if (source.Name == "Microsoft-Windows-DotNETRuntime") EnableEvents(source, EventLevel.Verbose, Collections);
    }

    protected override void OnEventWritten(EventWrittenEventArgs written)
    {
        var names = written.PayloadNames!;
        // one sample per 100 kB or so of allocations, with the type that crossed the line
        if (written.EventName?.StartsWith("GCAllocationTick", StringComparison.Ordinal) == true)
        {
            var (type, amount) = (names.IndexOf("TypeName"), names.IndexOf("AllocationAmount64"));
            if (type < 0 || amount < 0) return;
            var name = written.Payload![type] as string ?? "?";
            lock (_seen) _types[name] = _types.GetValueOrDefault(name) + Convert.ToInt64(written.Payload[amount], CultureInfo.InvariantCulture);
            return;
        }
        if (written.EventName?.StartsWith("GCStart", StringComparison.Ordinal) != true) return;
        uint Value(string name)
        {
            var at = names.IndexOf(name);
            return at < 0 ? 0 : Convert.ToUInt32(written.Payload![at], CultureInfo.InvariantCulture);
        }
        var reason = Value("Reason");
        var kind = Value("Type");
        var line = $"gen{Value("Depth")} {(reason < Reasons.Length ? Reasons[reason] : reason.ToString(CultureInfo.InvariantCulture))} {(kind < Kinds.Length ? Kinds[kind] : "?")}";
        lock (_seen)
        {
            _seen.Add(line);
            _counts[line] = _counts.GetValueOrDefault(line) + 1;
        }
    }

    /// <summary>Every kind of collection so far, with what the process allocated and holds.</summary>
    public string Totals()
    {
        var info = GC.GetGCMemoryInfo();
        lock (_seen)
            return string.Create(CultureInfo.InvariantCulture,
                $"gc: {string.Join(", ", _counts.OrderByDescending(c => c.Value).Select(c => $"{c.Value}x {c.Key}"))}; pause {GC.GetTotalPauseDuration().TotalMilliseconds:0} ms; allocated {GC.GetTotalAllocatedBytes() >> 20} MB (most: {string.Join(", ", _types.OrderByDescending(t => t.Value).Take(15).Select(t => $"{t.Key} {t.Value >> 20}"))}); heap {info.HeapSizeBytes >> 20} MB; memory load {100 * info.MemoryLoadBytes / Math.Max(1, info.TotalAvailableMemoryBytes)}%");
    }

    /// <summary>The collections since the last call, "" for none.</summary>
    public string Take()
    {
        lock (_seen)
        {
            if (_seen.Count == 0) return "";
            var text = string.Join(", ", _seen.Take(8));
            if (_seen.Count > 8) text += $" en {_seen.Count - 8} meer";
            _seen.Clear();
            return text;
        }
    }
}
