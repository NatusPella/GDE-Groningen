using System.Text.Json;
using Gde.Core;
using Gde.Linked.Multiplayer;
using Gde.Net;

namespace Gde.Tests;

public static class ReplicationTests
{
    [Test]
    public static void EveryCommandOfAPlayerCrossesTheNetworkAsItsSender()
    {
        var types = JsonCodecs.Types(typeof(ICommand), new HashSet<Type>()).ToList();
        Check.That(types.Count > 100, $"only {types.Count} commands found");
        foreach (var type in types)
        {
            // as an own sender claiming to be player 7
            var sent = JsonCodecs.Read(type, JsonSerializer.Serialize(Sample(type, 0), type), new PlayerId(7));
            Check.That(sent is not null, $"{type.Name} cannot be read");
            var received = JsonCodecs.Read(type, JsonCodecs.Write(sent!), new PlayerId(2));
            Check.That(received is ICommand { Player.Value: 2 }, $"{type.Name} does not arrive as its sender");
        }
    }

    [Test]
    public static void EveryEventCrossesTheNetwork()
    {
        var types = JsonCodecs.Types(typeof(IEvent), new HashSet<Type>()).ToList();
        foreach (var type in types)
        {
            var sent = JsonCodecs.Read(type, JsonSerializer.Serialize(Sample(type, 0), type));
            Check.That(sent is not null && JsonCodecs.Read(type, JsonCodecs.Write(sent)) is IEvent, $"{type.Name} cannot cross");
        }
        // about the world, not about one player
        Check.That(types.Contains(typeof(Gde.Environment.TimeSkipProposed)), "a guest would not be asked about the time");
    }

    // the codecs refuse a message with fields missing, so every field gets something
    private static object? Sample(Type type, int depth)
    {
        if (type == typeof(string)) return "";
        if (Nullable.GetUnderlyingType(type) is not null) return null;
        if (type.IsArray) return Array.CreateInstance(type.GetElementType()!, 0);
        if (type.IsGenericType && type.IsInterface)
        {
            var args = type.GetGenericArguments();
            return args.Length == 1 ? Array.CreateInstance(args[0], 0) : Activator.CreateInstance(typeof(Dictionary<,>).MakeGenericType(args));
        }
        var constructor = type.GetConstructors().OrderByDescending(c => c.GetParameters().Length).FirstOrDefault();
        if (type.IsPrimitive || type.IsEnum || constructor is null || depth > 4) return Activator.CreateInstance(type);
        return constructor.Invoke([.. constructor.GetParameters().Select(p => Sample(p.ParameterType, depth + 1))]);
    }

    [Test]
    public static void ContentOfACommandArrives()
    {
        var sent = new Gde.Activities.ActivityControls(new PlayerId(1), 0.5, -1, Gde.Activities.Buttons.Jump | Gde.Activities.Buttons.Grab);
        var received = JsonCodecs.Read(sent.GetType(), JsonCodecs.Write(sent), new PlayerId(3));
        Check.That(Equals(received, sent with { Player = new PlayerId(3) }), $"arrived as {received}");
        Check.That(JsonCodecs.Read(sent.GetType(), "not json", new PlayerId(3)) is null, "nonsense must be dropped");
    }

    [Test]
    public static void BothSidesRegisterTheSameSet()
    {
        var data = Path.Combine(Check.World(), "index.json");
        Check.That(File.Exists(data), "no world");
        var session = new Gde.Linked.GameSession(Check.World(), DataDirectory(), Path.GetTempPath());
        Replication.Create(session);
    }

    private static string DataDirectory()
    {
        for (var at = new DirectoryInfo(AppContext.BaseDirectory); at is not null; at = at.Parent)
            if (Directory.Exists(Path.Combine(at.FullName, "data-src"))) return Path.Combine(at.FullName, "data-src");
        throw new DirectoryNotFoundException("data-src");
    }
}
