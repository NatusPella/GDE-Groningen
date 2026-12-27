using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

public sealed partial class SnackWagonSystem
{
    public const int MaxRank = 6;
    private readonly CateringRules _catering = catalog.Catering;

    /// <summary>Today's parties that are not taken or done yet.</summary>
    public IEnumerable<CateringOffer> OpenCatering(PlayerId player) => Of(player) is not { Own: not null } b ? []
        : SnackCatering.Offers(_catering, b.Day).Where(o => !b.DoneOrders.Contains(o.Id) && b.Orders.All(x => x.Id != o.Id));

    private void Accept(PlayerId player, string id, SimContext context)
    {
        if (Of(player) is not { Own: not null } b) Refuse(player, Texts.NoWagon, context);
        else if (OpenCatering(player).FirstOrDefault(o => o.Id == id) is not { } offer) Refuse(player, Economy.Texts.Unknown, context);
        else if (b.Orders.Count >= _catering.MaxActive) Refuse(player, Economy.Texts.Full, context);
        else b.Orders.Add(new CateringOrder(offer.Id, offer.Feast, offer.Good, offer.Kg, offer.Pay, b.Day + offer.Days));
    }

    // all or nothing, out of the goods in the wagon
    private void Deliver(PlayerId player, string id, SimContext context)
    {
        if (Of(player) is not { } b || b.Orders.FirstOrDefault(o => o.Id == id) is not { } order) Refuse(player, Economy.Texts.Unknown, context);
        else if (b.FarmStock.GetValueOrDefault(order.Good) < order.Kg) Refuse(player, Texts.ShortOfGoods, context);
        else
        {
            if (b.FarmStock[order.Good] - order.Kg >= 0.5) b.FarmStock[order.Good] -= order.Kg;
            else b.FarmStock.Remove(order.Good);
            b.Orders.Remove(order);
            b.DoneOrders.Add(order.Id);
            wallet.Earn(player, order.Pay, Texts.Catering, context);
        }
    }

    private int RankOf(SnackBusiness b)
    {
        var rank = 1;
        if (b.Permits.Count < 1 && b.Rank < 2) return rank;
        rank = 2;
        if (b.Sold < 1 && b.Rank < 3) return rank;
        rank = 3;
        if ((!b.Recipes.Contains("oma") || b.Sold < _catering.RecipeSales) && b.Rank < 4) return rank;
        rank = 4;
        if (b.Fleet.Count < 1 && b.Rank < 5) return rank;
        rank = 5;
        return b.Fleet.Count >= 4 && b.Takeovers >= 1 ? 6 : rank;
    }

    private void Ratchet(PlayerId player, SimContext context)
    {
        if (Of(player) is not { } b || RankOf(b) is var rank && rank <= b.Rank) return;
        b.Rank = RankOf(b);
        context.Publish(new BusinessNotice(player, new TextKey($"business.snack.rank.{b.Rank}")));
    }

    private static JsonObject WriteOrders(SnackBusiness b) => new()
    {
        ["active"] = new JsonArray(b.Orders.Select(o => (JsonNode)new JsonObject
        {
            ["id"] = o.Id, ["feast"] = o.Feast, ["good"] = o.Good, ["kg"] = o.Kg, ["pay"] = o.Pay, ["until"] = o.Until,
        }).ToArray()),
        ["done"] = SaveJson.Strings(b.DoneOrders),
    };

    private void ReadOrders(SnackBusiness b, JsonNode? node)
    {
        if (node is not JsonObject o) return;
        foreach (var e in o["active"] as JsonArray ?? [])
            if (e is not null && SaveJson.String(e["id"]) is { } id && b.Orders.Count < _catering.MaxActive)
                b.Orders.Add(new CateringOrder(id, SaveJson.String(e["feast"]) ?? "", SaveJson.String(e["good"]) ?? "",
                    Math.Clamp(SaveJson.Int(e["kg"]), 0, 500), Math.Clamp(SaveJson.Long(e["pay"]), 0, 100_000), SaveJson.Int(e["until"])));
        b.DoneOrders.UnionWith(SaveJson.Strings(o["done"]));
    }
}
