using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Folk;

public enum FolkKind { Seller, Asker, Bernhard, Carrier }

/// <summary>Carried: 0 a sofa, 1 a mattress, 2 a plant.</summary>
public readonly record struct Folk(FolkKind Kind, double X, double Y, double Heading, int Seed, int Carried);

/// <summary>
/// The street characters of game/js/streetlife.js: the seller of the newspaper De Reep, somebody asking for a coin,
/// Bernhard with his cart and students carrying their things. Where they are follows from the day and the clock.
/// Nobody here is a real person and the names are invented.
/// </summary>
public static class StreetFolk
{
    public const int Count = 5;
    public const long PaperPrice = 2, Coin = 1;
    public const double Reach = 2.2;

    public static double Roll(int day, int slot, int salt)
    {
        var v = (ulong)(day * 73856093L ^ slot * 19349663L ^ salt * 83492791L) + 0x9e3779b97f4a7c15;
        v ^= v >> 30;
        v *= 0xbf58476d1ce4e5b9;
        v ^= v >> 27;
        v *= 0x94d049bb133111eb;
        return (v ^ (v >> 31)) / (double)ulong.MaxValue;
    }

    private static readonly (double X, double Y)[] SellerSpots = [(196, 22), (206, -6), (32, 248)];
    private static readonly (double X, double Y)[] AskerSpots = [(8, 268), (205, 30), (-38, 940)];
    private static readonly (double X, double Y)[] CartSpots = [(226, 24), (20, 262)];
    private static readonly (double X, double Y, double Dx, double Dy)[] Carry = [(10, 250, 16, 2), (198, -2, 18, -2)];

    /// <summary>Who is out now; returns how many were written. At night the streets are theirs no more.</summary>
    public static int At(int day, double hour, double daySeconds, Span<Folk> into)
    {
        var count = 0;
        if (hour is >= 8 and < 19) Stand(FolkKind.Seller, SellerSpots, into);
        if (hour is >= 10 and < 22) Stand(FolkKind.Asker, AskerSpots, into);
        if (hour is >= 9 and < 20) Stand(FolkKind.Bernhard, CartSpots, into);
        if (hour is >= 9 and < 20)
            for (var i = 0; i < Carry.Length && count < into.Length; i++)
            {
                var (x, y, dx, dy) = Carry[i];
                var length = Math.Sqrt(dx * dx + dy * dy);
                var t = (daySeconds * 0.9 + i * 31) % (2 * length);
                var back = t > length;
                var k = (back ? 2 * length - t : t) / length;
                var heading = Math.Atan2(dy, dx) + (back ? Math.PI : 0);
                into[count++] = new Folk(FolkKind.Carrier, x + dx * k, y + dy * k, heading, 60_100 + i, (day + i) % 3);
            }
        return count;

        void Stand(FolkKind kind, (double X, double Y)[] spots, Span<Folk> found)
        {
            if (count >= found.Length) return;
            var (x, y) = spots[(day + (int)kind) % spots.Length];
            found[count++] = new Folk(kind, x, y, Roll(day, (int)kind, 3) * Math.Tau, 60_000 + (int)kind, 0);
        }
    }
}

public sealed record BuyPaperCommand(PlayerId Player) : ICommand;
public sealed record GiveCoinCommand(PlayerId Player) : ICommand;
public sealed record TalkBernhardCommand(PlayerId Player) : ICommand;

/// <summary>What one of them says to a player: the key of the line.</summary>
public sealed record FolkSaid(PlayerId Player, FolkKind Who, TextKey Line) : IEvent;

/// <summary>Buying the paper, giving a coin and hearing Bernhard out; per player.</summary>
public sealed class StreetFolkSystem(IClock clock, IWallet wallet) : ISystem
{
    public const int Headlines = 4, Thanks = 4, Tales = 5;

    private sealed class Record
    {
        public int Papers, Coins, Tales;
    }

    private readonly Dictionary<PlayerId, Record> _records = [];

    private bool _asked;

    public string Key => "folk.street";

    public (int Papers, int Coins, int Tales) Of(PlayerId player) =>
        _records.TryGetValue(player, out var r) ? (r.Papers, r.Coins, r.Tales) : default;

    private bool Near(Player player, FolkKind kind)
    {
        Span<Folk> out_ = stackalloc Folk[StreetFolk.Count];
        var count = StreetFolk.At(clock.Day, clock.Hour, clock.DaySeconds, out_);
        for (var i = 0; i < count; i++)
            if (out_[i].Kind == kind && Math.Abs(out_[i].X - player.Position.X) < StreetFolk.Reach + 1 && Math.Abs(out_[i].Y - player.Position.Y) < StreetFolk.Reach + 1)
                return true;
        return false;
    }

    public void Handle(ICommand command, SimContext context)
    {
        var kind = command switch
        {
            BuyPaperCommand => FolkKind.Seller,
            GiveCoinCommand => FolkKind.Asker,
            TalkBernhardCommand => FolkKind.Bernhard,
            _ => (FolkKind?)null,
        };
        if (kind is not { } who || context.Find(command.Player) is not { } player || !Near(player, who)) return;
        if (!_records.TryGetValue(player.Id, out var record)) _records[player.Id] = record = new Record();
        switch (who)
        {
            case FolkKind.Seller:
                if (!wallet.TrySpend(player.Id, StreetFolk.PaperPrice, new TextKey("folk.paper.name"), context))
                    Say("folk.paper.broke");
                else Say($"folk.paper.headline.{record.Papers++ % Headlines}");
                break;
            case FolkKind.Asker:
                if (!wallet.TrySpend(player.Id, StreetFolk.Coin, new TextKey("folk.coin.name"), context)) Say("folk.coin.none");
                else Say($"folk.coin.thanks.{record.Coins++ % Thanks}");
                break;
            default:
                Say($"folk.bernhard.{record.Tales++ % Tales}");
                break;
        }

        void Say(string key) => context.Publish(new FolkSaid(player.Id, who, new TextKey(key)));
    }

    public void Tick(SimContext context) { }

    // The state goes to guests every second, so nothing to say is no section at all. Only the first call, at
    // registration, gives the empty one: that is what Simulation.Load resets to when the section is missing.
    public JsonNode? Save()
    {
        if (_records.Count == 0 && _asked) return null;
        _asked = true;
        var all = new JsonArray();
        foreach (var (player, r) in _records.OrderBy(p => p.Key.Value)) all.Add(new JsonArray(player.Value, r.Papers, r.Coins, r.Tales));
        return new JsonObject { ["players"] = all };
    }

    public void Load(JsonNode data)
    {
        _records.Clear();
        foreach (var n in data["players"].Items())
            _records[new PlayerId(n[0].Int())] = new Record { Papers = n[1].Int(), Coins = n[2].Int(), Tales = n[3].Int() };
    }

    public void Reset() => _records.Clear();
}
