using System.Net.Sockets;

namespace Gde.Net.Online;

public enum CheckState : byte { Good, Warning, Bad, Skipped }

/// <summary>One line of the test: text keys are net.check.{Id}.{Text}, a tip when it is not good.</summary>
public readonly record struct CheckItem(string Id, string Text, CheckState State, int Reached, int Total);

public readonly record struct CheckMeasurement(int StunReached, int StunTotal, int BrokersReached, int BrokersTotal);

/// <summary>
/// "Verbinding testen" (game/js/net/diagnose.js): internet, the STUN servers and the brokers, in plain words. No address or code ever leaves this class. Only run it after the player agreed to go online.
/// </summary>
public static class ConnectionCheck
{
    public static IReadOnlyList<CheckItem> Judge(CheckMeasurement m)
    {
        var internet = m.StunReached > 0 || m.BrokersReached > 0;
        return
        [
            new("internet", internet ? "good" : "bad", internet ? CheckState.Good : CheckState.Bad, 0, 0),
            Servers("stun", m.StunReached, m.StunTotal),
            Servers("brokers", m.BrokersReached, m.BrokersTotal),
        ];
    }

    private static CheckItem Servers(string id, int reached, int total) =>
        total == 0 ? new(id, "skipped", CheckState.Skipped, 0, 0)
        : reached == 0 ? new(id, "bad", CheckState.Bad, 0, total)
        : new(id, "good", CheckState.Good, reached, total);

    public static async Task<CheckMeasurement> Measure(OnlineConfig config, TimeSpan limit)
    {
        var stun = config.StunServers.Select(s => Stun.Discover([s], limit)).ToArray();
        var brokers = config.Brokers.Select(b => new BrokerConnection(b)).ToArray();
        try
        {
            var until = DateTime.UtcNow + limit;
            while (DateTime.UtcNow < until && brokers.Any(b => !b.Ready && !b.Failed)) await Task.Delay(100);
            var answered = 0;
            foreach (var task in stun)
                try
                {
                    if (await task is not null) answered++;
                }
                catch (Exception e) when (e is SocketException or ArgumentException or FormatException) { }
            return new(answered, stun.Length, brokers.Count(b => b.Ready), brokers.Length);
        }
        finally
        {
            foreach (var broker in brokers) broker.Dispose();
        }
    }
}
