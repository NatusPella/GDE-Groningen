using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>
/// Every command of a player and every event that has no hand-written codec crosses the network as JSON, so a new
/// screen works for a guest without more code here, and a guest hears what happens to the world. The sender of a command is always the player of
/// the connection, whatever the text says.
/// </summary>
public static class JsonCodecs
{
    private const int MaxBytes = 8192;
    // strict: what comes over the line is untrusted, and one null text or 1e999 would break the host or its save
    private static readonly JsonSerializerOptions Options = new()
    {
        IncludeFields = false,
        AllowDuplicateProperties = false,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
        Converters = { new FiniteDouble(), new FiniteSingle() },
    };

    /// <summary>No number in the game is anywhere near this; beyond it sums overflow to infinity.</summary>
    private const double MaxNumber = 1e12;

    private sealed class FiniteDouble : JsonConverter<double>
    {
        public override double Read(ref Utf8JsonReader reader, Type type, JsonSerializerOptions options) =>
            reader.GetDouble() is var v && Math.Abs(v) <= MaxNumber ? v : throw new JsonException("number out of range");

        public override void Write(Utf8JsonWriter writer, double value, JsonSerializerOptions options) => writer.WriteNumberValue(value);
    }

    private sealed class FiniteSingle : JsonConverter<float>
    {
        public override float Read(ref Utf8JsonReader reader, Type type, JsonSerializerOptions options) =>
            reader.GetSingle() is var v && Math.Abs(v) <= MaxNumber ? v : throw new JsonException("number out of range");

        public override void Write(Utf8JsonWriter writer, float value, JsonSerializerOptions options) => writer.WriteNumberValue(value);
    }

    // an old save is far too big for a command; a guest brings it along before joining
    private static readonly HashSet<string> Excluded = ["ImportGameCommand", "MoveCommand"];

    /// <summary>Sent every tick: only the newest one matters.</summary>
    private static readonly HashSet<string> Latest = ["BalloonControl", "GliderControl", "PigeonControl", "HomeStand", "BusWalkCommand"];

    /// <summary>The command types with a player and all event types, without the ones in <paramref name="handWritten"/>.</summary>
    public static IEnumerable<Type> Types(Type contract, IReadOnlySet<Type> handWritten) =>
        new[] { typeof(PlayerId).Assembly, typeof(Gde.Vehicles.EnterVehicle).Assembly, typeof(JsonCodecs).Assembly }
            .Distinct()
            .SelectMany(a => a.GetTypes())
            .Where(t => t is { IsClass: true, IsAbstract: false } && contract.IsAssignableFrom(t) && !handWritten.Contains(t)
                && !Excluded.Contains(t.Name) && (contract == typeof(IEvent) || t.GetProperty("Player", typeof(PlayerId)) is not null))
            .OrderBy(t => t.FullName, StringComparer.Ordinal);

    public static string Write(object message) => JsonSerializer.Serialize(message, message.GetType(), Options);

    /// <summary>Null when the text is not such a message. With a sender, the player is that sender.</summary>
    public static object? Read(Type type, string json, PlayerId? sender = null)
    {
        try
        {
            var message = JsonSerializer.Deserialize(json, type, Options);
            if (message is not null && sender is { } player) type.GetProperty("Player")!.SetValue(message, player);
            return message;
        }
        catch (Exception e) when (e is JsonException or NotSupportedException or ArgumentException or InvalidOperationException or FormatException or NullReferenceException)
        {
            return null;
        }
    }

    public static void Register(NetRegistry registry, IReadOnlySet<Type> handWritten)
    {
        var self = typeof(JsonCodecs);
        foreach (var type in Types(typeof(ICommand), handWritten))
            self.GetMethod(nameof(Command), BindingFlags.NonPublic | BindingFlags.Static)!.MakeGenericMethod(type).Invoke(null, [registry]);
        foreach (var type in Types(typeof(IEvent), handWritten))
            self.GetMethod(nameof(Event), BindingFlags.NonPublic | BindingFlags.Static)!.MakeGenericMethod(type).Invoke(null, [registry]);
    }

    private static void Command<T>(NetRegistry registry) where T : class, ICommand =>
        registry.Command<T>("game.json." + typeof(T).FullName,
            static (w, c) => w.String(Write(c)),
            static (ref PacketReader r, PlayerId p) => (ICommand?)Read(typeof(T), r.String(MaxBytes), p),
            Latest.Contains(typeof(T).Name) ? Delivery.Latest : Delivery.Reliable);

    private static void Event<T>(NetRegistry registry) where T : class, IEvent =>
        registry.Event<T>("game.json." + typeof(T).FullName,
            static (w, e) => w.String(Write(e)),
            static (ref PacketReader r) => (IEvent?)Read(typeof(T), r.String(MaxBytes)));
}
