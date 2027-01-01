using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;

namespace Gde.Telemetry;

/// <summary>One play event: a fixed name, and only numbers, yes/no, content ids and names of hardware.</summary>
public sealed record PlayEvent(string Name, DateTime At, IReadOnlyList<(string Key, object Value)> Properties)
{
    /// <summary>A property with free text (anything that is not an id) is left out.</summary>
    public static PlayEvent Make(string name, DateTime at, params (string Key, object? Value)[] properties) =>
        new(name, at, [.. properties
            .Select(p => (p.Key, Value: p.Value is DeviceText { Value: not null } device ? (object?)device.Clean : p.Value is string text && !Scrub.IsId(text) ? null : p.Value))
            .Where(p => p.Value is int or long or bool or string { Length: > 0 } || p.Value is double d && double.IsFinite(d))
            .Select(p => (p.Key, p.Value!))]);
}

/// <summary>The batch call of PostHog (EU), with the public write-only project token.</summary>
public static class PostHog
{
    public const string Url = "https://eu.i.posthog.com/batch/";
    public const string Token = "phc_yVUkTRUwr5hgm6EEaHuq6Y4TW2VA8DBte6JkPHVtnhvx"; // public, write-only (docs/TELEMETRIE.md)

    /// <param name="session">A random number of this start of the program; nothing keeps it.</param>
    public static byte[] Batch(TelemetryApp app, Guid session, IEnumerable<PlayEvent> events)
    {
        var batch = new JsonArray();
        foreach (var happened in events)
        {
            var properties = new JsonObject
            {
                ["distinct_id"] = session.ToString(),
                ["program"] = app.Program,
                ["version"] = app.Version,
                ["platform"] = app.Platform,
                ["environment"] = app.Environment,
                // no profile of a person and no place from the address
                ["$process_person_profile"] = false,
                ["$geoip_disable"] = true,
            };
            foreach (var (key, value) in happened.Properties)
                properties[key] = value switch { int i => JsonValue.Create(i), long l => JsonValue.Create(l), bool b => JsonValue.Create(b), double d => JsonValue.Create(d), _ => JsonValue.Create((string)value) };
            batch.Add(new JsonObject { ["event"] = happened.Name, ["timestamp"] = happened.At.ToUniversalTime().ToString("o", CultureInfo.InvariantCulture), ["properties"] = properties });
        }
        return Encoding.UTF8.GetBytes(new JsonObject { ["api_key"] = Token, ["batch"] = batch }.ToJsonString());
    }
}
