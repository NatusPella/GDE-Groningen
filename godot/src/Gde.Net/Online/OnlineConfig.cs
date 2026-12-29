namespace Gde.Net.Online;

/// <summary>
/// The public servers of playing together over the internet (constitution 4a and 4b): STUN servers tell a player's
/// own public address, MQTT brokers carry sealed signalling and the public list. Same choices as
/// game/js/net/netconfig.js. Tests always pass their own, local ones; GDE_BROKERS and GDE_STUN override (comma
/// separated) for trying it on one machine. Nothing here is contacted before the player agreed (<see cref="OnlineConsent"/>).
/// </summary>
public sealed record OnlineConfig(IReadOnlyList<Uri> Brokers, IReadOnlyList<string> StunServers)
{
    public static OnlineConfig Public { get; } = new(
        [new("wss://broker.emqx.io:8084/mqtt"), new("wss://broker.hivemq.com:8884/mqtt"), new("wss://test.mosquitto.org:8081")],
        ["stun.l.google.com:19302", "stun1.l.google.com:19302", "stun.cloudflare.com:3478", "global.stun.twilio.com:3478"]);

    public static OnlineConfig FromEnvironment()
    {
        var brokers = Split("GDE_BROKERS");
        var stun = Split("GDE_STUN");
        // overriding one of the two never falls back to the public other one
        if (brokers.Length == 0 && stun.Length == 0) return Public;
        return new(brokers.Select(b => new Uri(b)).ToArray(), stun);
    }

    private static string[] Split(string name) =>
        (System.Environment.GetEnvironmentVariable(name) ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}

/// <summary>The player's yes to connecting over the internet. Kept in one small file; without it nothing connects.</summary>
public sealed class OnlineConsent(string path)
{
    public bool Given => File.Exists(path);

    public void Give()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path))!);
        File.WriteAllText(path, "ja\n");
    }

    public void Withdraw() => File.Delete(path);
}
