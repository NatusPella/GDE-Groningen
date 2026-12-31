using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Activities;

public sealed record Rod(string Id, long Price, double Wait, double Line);

/// <summary>A pack of bait; the species it is made for weigh three times as much in the draw.</summary>
public sealed record Bait(string Id, long Price, string[] Species);

/// <summary>Rods, bait and line upgrades (game/js/hengeltuig.js).</summary>
public static class Tackle
{
    public const int PerPack = 10, MaxBait = 999;
    public const double LinePerUpgrade = 0.1, BitePerLine = 0.6, BaitBoost = 3;
    public static readonly long[] UpgradePrices = [35, 90];
    public static readonly Rod[] Rods =
    [
        new("peur", 0, 1, 0.5), new("werp", 60, 0.9, 0.6), new("voer", 150, 0.8, 0.75), new("karper", 320, 0.7, 0.9),
    ];
    public static readonly Bait[] Baits =
    [
        new("maden", 2, ["voorn", "baars", "ruisvoorn", "stekelbaars", "bittervoorn", "spiering", "haring", "giebel"]),
        new("worm", 3, ["brasem", "zeelt", "paling", "kroeskarper", "modderkruiper", "kolblei"]),
        new("deeg", 3, ["karper", "brasem", "kroeskarper", "giebel", "kolblei"]),
        new("kunstaas", 6, ["snoek", "snoekbaars", "baars", "zeebaars", "kabeljauw", "meerval"]),
        new("zeepier", 5, ["bot", "schol", "tong", "wijting", "harder", "zeebaars"]),
        new("vliegje", 7, ["zeeforel", "houting", "winde", "spiering", "voorn"]),
    ];
}

/// <summary>What one player owns. Without anything bought every factor is exactly one.</summary>
public sealed class TackleBox
{
    public int Rod, Upgrades;
    public string? Bait;
    public int BaitLeft;

    public double Line => Math.Clamp(Tackle.Rods[Rod].Line + Tackle.LinePerUpgrade * Upgrades, 0, 1);
    public double WaitFactor => Tackle.Rods[Rod].Wait;
    public double BiteFactor => Math.Max(0.1, 1 + (Line - 0.5) * Tackle.BitePerLine);

    public double Weight(string species) =>
        Bait is { } id && Array.Find(Tackle.Baits, b => b.Id == id) is { } bait && Array.IndexOf(bait.Species, species) >= 0 ? Tackle.BaitBoost : 1;

    /// <summary>A bite uses one bait.</summary>
    public void Use()
    {
        if (Bait is null || --BaitLeft > 0) return;
        Bait = null;
        BaitLeft = 0;
    }
}

public enum TackleItem { Rod, Line, Bait }

/// <summary>Buy the next rod, the next line upgrade or a pack of bait (index into <see cref="Tackle.Baits"/>).</summary>
public sealed record BuyTackle(PlayerId Player, TackleItem Item, int Index = 0) : ICommand;

public sealed record TackleBought(PlayerId Player, TextKey Name, long Price) : IEvent;

public sealed partial class ActivitySystem
{
    private static readonly TextKey TackleMoney = new("activities.money.tackle");
    private readonly Dictionary<int, TackleBox> _tackle = [];

    public TackleBox Box(PlayerId player)
    {
        if (!_tackle.TryGetValue(player.Value, out var box)) _tackle[player.Value] = box = new();
        return box;
    }

    private void Buy(BuyTackle buy, SimContext context)
    {
        var box = Box(buy.Player);
        string name;
        long price;
        switch (buy.Item)
        {
            case TackleItem.Rod when box.Rod + 1 < Tackle.Rods.Length:
                (name, price) = ("rod." + Tackle.Rods[box.Rod + 1].Id, Tackle.Rods[box.Rod + 1].Price);
                break;
            case TackleItem.Line when box.Upgrades < Tackle.UpgradePrices.Length:
                (name, price) = ("line." + (box.Upgrades + 1), Tackle.UpgradePrices[box.Upgrades]);
                break;
            case TackleItem.Bait when buy.Index >= 0 && buy.Index < Tackle.Baits.Length:
                (name, price) = ("bait." + Tackle.Baits[buy.Index].Id, Tackle.Baits[buy.Index].Price);
                break;
            default: Refuse(buy.Player, "hengelen", "sold_out", context); return;
        }
        if (!wallet.TrySpend(buy.Player, price, TackleMoney, context)) { Refuse(buy.Player, "hengelen", "no_money", context); return; }
        if (buy.Item == TackleItem.Rod) box.Rod++;
        else if (buy.Item == TackleItem.Line) box.Upgrades++;
        else
        {
            // one sort in the bag: another sort replaces it
            var id = Tackle.Baits[buy.Index].Id;
            box.BaitLeft = Math.Min(Tackle.MaxBait, (box.Bait == id ? box.BaitLeft : 0) + Tackle.PerPack);
            box.Bait = id;
        }
        context.Publish(new TackleBought(buy.Player, new TextKey("activities.tackle." + name), price));
    }

    /// <summary>The fishing gear of the JavaScript game (hengeltuig.js): the better rod and line stay.</summary>
    public void ImportTackle(PlayerId player, string? rod, int upgrades, string? bait, int left)
    {
        var box = Box(player);
        box.Rod = Math.Max(box.Rod, Array.FindIndex(Tackle.Rods, r => r.Id == rod));
        box.Upgrades = Math.Max(box.Upgrades, Math.Clamp(upgrades, 0, Tackle.UpgradePrices.Length));
        if (box.Bait is null && left > 0 && Array.Exists(Tackle.Baits, b => b.Id == bait))
            (box.Bait, box.BaitLeft) = (bait, Math.Min(left, Tackle.MaxBait));
    }

    private JsonArray SaveTackle()
    {
        var all = new JsonArray();
        foreach (var (player, box) in _tackle)
            all.Add(new JsonObject { ["player"] = player, ["rod"] = box.Rod, ["upgrades"] = box.Upgrades, ["bait"] = box.Bait, ["left"] = box.BaitLeft });
        return all;
    }

    private void LoadTackle(IEnumerable<JsonNode> saved)
    {
        _tackle.Clear();
        foreach (var n in saved) LoadBox(n["player"].Int(), n);
    }

    private void LoadBox(int player, JsonNode n)
    {
        var bait = n["bait"]?.GetValue<string>();
        var left = Math.Clamp(n["left"].Int(), 0, Tackle.MaxBait);
        var known = left > 0 && Array.Exists(Tackle.Baits, b => b.Id == bait);
        _tackle[player] = new TackleBox
        {
            Rod = Math.Clamp(n["rod"].Int(), 0, Tackle.Rods.Length - 1),
            Upgrades = Math.Clamp(n["upgrades"].Int(), 0, Tackle.UpgradePrices.Length),
            Bait = known ? bait : null, BaitLeft = known ? left : 0,
        };
    }
}
