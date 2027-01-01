using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;

namespace Gde.Telemetry;

/// <summary>A line for the Sentry logs: "info", "warn" or "error", already scrubbed.</summary>
public sealed record LogLine(string Level, string Body, DateTime At);

/// <summary>One measurement: "counter" or "distribution". The attributes are ids and numbers only.</summary>
public sealed record Metric(string Name, string Type, double Value, string? Unit, DateTime At, IReadOnlyList<(string Key, string Value)> Attributes);

/// <summary>A part of a timed piece of work.</summary>
public sealed record SpanPart(string Op, DateTime Start, DateTime End);

/// <summary>A timed piece of work (a Sentry transaction) with its parts.</summary>
public sealed record TimedWork(string Name, DateTime Start, DateTime End, IReadOnlyList<SpanPart> Parts, string Status = "ok");

/// <summary>The envelopes for logs, application metrics and tracing. None carries an identity, a server name or an address.</summary>
public static class SentryData
{
    public static byte[] Logs(TelemetryApp app, Guid trace, IReadOnlyList<LogLine> lines)
    {
        var items = new JsonArray();
        foreach (var line in lines)
            items.Add(new JsonObject
            {
                ["timestamp"] = Seconds(line.At), ["trace_id"] = trace.ToString("N"), ["level"] = line.Level, ["body"] = line.Body,
                ["attributes"] = Attributes(app, []),
            });
        return Container("log", "application/vnd.sentry.items.log+json", items);
    }

    public static byte[] Metrics(TelemetryApp app, Guid trace, IReadOnlyList<Metric> metrics)
    {
        var items = new JsonArray();
        foreach (var metric in metrics)
        {
            var item = new JsonObject
            {
                ["timestamp"] = Seconds(metric.At), ["trace_id"] = trace.ToString("N"), ["name"] = metric.Name,
                ["type"] = metric.Type, ["value"] = metric.Value, ["attributes"] = Attributes(app, metric.Attributes),
            };
            if (metric.Unit is not null) item["unit"] = metric.Unit;
            items.Add(item);
        }
        return Container("trace_metric", "application/vnd.sentry.items.trace-metric+json", items);
    }

    public static byte[] Transaction(TelemetryApp app, Guid trace, TimedWork work)
    {
        var id = Guid.NewGuid().ToString("N");
        var root = SpanId();
        var spans = new JsonArray();
        foreach (var part in work.Parts)
            spans.Add(new JsonObject
            {
                ["span_id"] = SpanId(), ["parent_span_id"] = root, ["trace_id"] = trace.ToString("N"), ["op"] = part.Op,
                ["start_timestamp"] = Seconds(part.Start), ["timestamp"] = Seconds(part.End),
            });
        var payload = new JsonObject
        {
            ["event_id"] = id, ["type"] = "transaction", ["transaction"] = work.Name, ["transaction_info"] = new JsonObject { ["source"] = "custom" },
            ["start_timestamp"] = Seconds(work.Start), ["timestamp"] = Seconds(work.End), ["platform"] = "csharp",
            ["release"] = app.Release, ["environment"] = app.Environment,
            ["tags"] = new JsonObject { ["program"] = app.Program, ["platform"] = app.Platform },
            ["contexts"] = new JsonObject
            {
                ["trace"] = new JsonObject { ["trace_id"] = trace.ToString("N"), ["span_id"] = root, ["op"] = work.Name, ["status"] = work.Status },
                ["os"] = new JsonObject { ["name"] = app.Platform, ["version"] = app.OsVersion },
            },
            ["sdk"] = app.Sdk(),
            ["user"] = TelemetryApp.NoAddress(),
            ["spans"] = spans,
        }.ToJsonString();
        return Envelope(new JsonObject { ["event_id"] = id }, new JsonObject { ["type"] = "transaction" }, payload);
    }

    /// <summary>A header line, an item header with the length of the payload, and the payload.</summary>
    public static byte[] Envelope(JsonObject header, JsonObject item, string payload)
    {
        item["length"] = Encoding.UTF8.GetByteCount(payload);
        return Encoding.UTF8.GetBytes($"{header.ToJsonString()}\n{item.ToJsonString()}\n{payload}\n");
    }

    private static byte[] Container(string type, string contentType, JsonArray items)
    {
        var count = items.Count;
        var payload = new JsonObject
        {
            ["version"] = 2, ["ingest_settings"] = new JsonObject { ["infer_ip"] = "never", ["infer_user_agent"] = "never" }, ["items"] = items,
        }.ToJsonString();
        return Envelope([], new JsonObject { ["type"] = type, ["item_count"] = count, ["content_type"] = contentType }, payload);
    }

    private static JsonObject Attributes(TelemetryApp app, IReadOnlyList<(string Key, string Value)> own)
    {
        static JsonObject Text(string value) => new() { ["value"] = value, ["type"] = "string" };
        var all = new JsonObject
        {
            ["sentry.release"] = Text(app.Release), ["sentry.environment"] = Text(app.Environment),
            ["sentry.sdk.name"] = Text("gde"), ["sentry.sdk.version"] = Text("1.0"),
            ["program"] = Text(app.Program), ["platform"] = Text(app.Platform),
        };
        foreach (var (key, value) in own) all[key] = Text(value);
        return all;
    }

    private static double Seconds(DateTime at) => (at.ToUniversalTime() - DateTime.UnixEpoch).TotalSeconds;

    private static string SpanId() => Guid.NewGuid().ToString("N")[..16].ToString(CultureInfo.InvariantCulture);
}
