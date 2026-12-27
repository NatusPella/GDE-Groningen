using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

/// <summary>Makes an own building a link of a chain; building 0 lets the link go.</summary>
public sealed record BindSupplyLinkCommand(PlayerId Player, string Chain, string Link, long Building) : ICommand;

/// <summary>Hires or lets go a driver with a truck on a link.</summary>
public sealed record SupplyTruckCommand(PlayerId Player, string Chain, string Link, bool Hire) : ICommand;

/// <summary>What all chains of a player added (or cost) on one day.</summary>
public sealed record SupplyDayClosed(PlayerId Player, long Net) : IEvent;

/// <summary>
/// The production chains of every player (game/js/bezitchain.js): which own buildings are which link, the stock in
/// between and the daily close. Raw goods come from the own parcels that are not leased out and from the own herds.
/// Multiplayer: every player has their own chains; a guest reads them from the shared save and sends commands. The
/// books close for connected players only, when the night passes (without a clock: after a day connected).
/// </summary>
public sealed class SupplyChainSystem(BusinessModule business, EconomyModule economy) : ISystem
{
    public sealed class Chain
    {
        public required SupplyDef Def { get; init; }
        public required double[] Stock { get; init; }
        public required int[] Trucks { get; init; }
        public required long[] Buildings { get; init; }
        public long? LastNet { get; set; }
        public SupplyDay? Last { get; set; }
        internal bool Empty => Stock.All(s => s <= 0) && Trucks.All(t => t == 0) && Buildings.All(b => b == 0) && LastNet is null;
    }

    private sealed class Books
    {
        public readonly Dictionary<string, Chain> Chains = new(StringComparer.Ordinal);
        public long Ticks;
    }

    private readonly Dictionary<PlayerId, Books> _books = [];

    public string Key => "business.supply";

    /// <summary>Where a building stands, for the distance between links; unknown counts as the same yard.</summary>
    public Func<long, (double X, double Y)?> BuildingAt { get; set; } = _ => null;

    /// <summary>Where a parcel lies.</summary>
    public Func<string, (double X, double Y)?> ParcelAt { get; set; } = _ => null;

    /// <summary>The chain of a player; read only, a new one is returned as long as nothing was done with it.</summary>
    public Chain Of(PlayerId player, SupplyDef def) =>
        _books.GetValueOrDefault(player)?.Chains.GetValueOrDefault(def.Id) ?? Fresh(def);

    private static Chain Fresh(SupplyDef def) => new()
    {
        Def = def, Stock = new double[def.Links.Length], Trucks = new int[def.Links.Length], Buildings = new long[def.Links.Length],
    };

    private Chain Keep(PlayerId player, SupplyDef def)
    {
        if (!_books.TryGetValue(player, out var books)) _books[player] = books = new Books();
        if (!books.Chains.TryGetValue(def.Id, out var chain)) books.Chains[def.Id] = chain = Fresh(def);
        return chain;
    }

    /// <summary>A building that is still the player's and still of the right kind for the link.</summary>
    public bool Owns(PlayerId player, SupplyLink link, long building) =>
        building != 0 && business.Premises.Find(player, building) is { } p && link.Fits.Contains(p.Type);

    /// <summary>Kilos of raw goods per game day, and the middle of the land or herds they come from.</summary>
    public (double Kg, (double X, double Y)? From) Source(PlayerId player, string raw)
    {
        double kg = 0, x = 0, y = 0;
        var spots = 0;
        var farm = economy.Catalog.Farm;
        var crop = farm.Crops.FirstOrDefault(c => c.Id == raw);
        foreach (var parcel in economy.Property.ParcelsOf(player))
        {
            double share = 0;
            if (crop is not null)
            {
                if (economy.Farm.CropOn(player, parcel) == raw && economy.Property.Field(player, parcel) is { } land)
                    share = crop.Kg * EconomyMath.BodemFactor(land.Soil) * Math.Clamp(land.Ha / farm.ReferenceHa, 0.5, 4)
                        / (Math.Ceiling(crop.GrowHours / 24.0) + 1);
            }
            else if (business.Herds.Find(player, parcel) is { } herd
                && business.Catalog.Herds.Species.FirstOrDefault(s => s.Id == herd.Species) is { } species
                && (raw == "melk" && herd.Species == business.Catalog.Herds.Milker || raw == "eieren" && herd.Species == "kippen"))
                share = herd.Count * species.PerDay * (herd.SickDays > 0 ? business.Catalog.Herds.SickFactor : 1)
                    * (raw == "eieren" ? SupplyChain.EggKg : 1);
            if (share <= 0) continue;
            kg += share;
            if (ParcelAt(parcel) is not { } at) continue;
            (x, y, spots) = (x + at.X, y + at.Y, spots + 1);
        }
        return (Math.Floor(kg + 0.5), spots > 0 ? (x / spots, y / spots) : null);
    }

    /// <summary>Metres from each link to the next; less than a street counts as the same yard.</summary>
    public double[] Distances(PlayerId player, Chain chain)
    {
        var links = chain.Def.Links;
        var at = new (double X, double Y)?[links.Length];
        at[0] = Source(player, chain.Def.Raw).From;
        for (var i = 1; i < links.Length; i++)
            if (Owns(player, links[i], chain.Buildings[i])) at[i] = BuildingAt(chain.Buildings[i]);
        var result = new double[links.Length];
        for (var i = 0; i + 1 < links.Length; i++)
        {
            if (at[i] is not { } a || at[i + 1] is not { } b) continue;
            var d = Math.Floor(Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y)) + 0.5);
            result[i] = d < SupplyChain.YardMetres ? 0 : d;
        }
        return result;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BindSupplyLinkCommand c: Bind(c, context); break;
            case SupplyTruckCommand c: Truck(c, context); break;
        }
    }

    private static int IndexOf(SupplyDef def, string link) => Array.FindIndex(def.Links, l => l.Id == link);

    private void Bind(BindSupplyLinkCommand c, SimContext context)
    {
        if (SupplyChain.Find(c.Chain) is not { } def || IndexOf(def, c.Link) is var i && i < 0 || !def.Links[i].Ownable)
            context.Publish(new Refused(c.Player, Economy.Texts.Unknown));
        else if (c.Building == 0) Keep(c.Player, def).Buildings[i] = 0;
        else if (!Owns(c.Player, def.Links[i], c.Building)) context.Publish(new Refused(c.Player, Economy.Texts.NotOwned));
        else
        {
            var chain = Keep(c.Player, def);
            // one building is one link of a chain
            for (var j = 0; j < chain.Buildings.Length; j++)
                if (chain.Buildings[j] == c.Building) chain.Buildings[j] = 0;
            chain.Buildings[i] = c.Building;
        }
    }

    private void Truck(SupplyTruckCommand c, SimContext context)
    {
        if (SupplyChain.Find(c.Chain) is not { } def || IndexOf(def, c.Link) is var i && (i < 0 || i == def.Links.Length - 1))
        {
            context.Publish(new Refused(c.Player, Economy.Texts.Unknown));
            return;
        }
        var chain = Keep(c.Player, def);
        chain.Trucks[i] = Math.Clamp(chain.Trucks[i] + (c.Hire ? 1 : -1), 0, SupplyChain.MaxTrucks);
    }

    public void Tick(SimContext context)
    {
        if (context.Clock is not null) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected || !_books.TryGetValue(players[i].Id, out var books) || ++books.Ticks < EconomyMath.DayTicks) continue;
            books.Ticks = 0;
            Close(players[i].Id, context);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not NightPassed) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected) Close(players[i].Id, context);
    }

    private void Close(PlayerId player, SimContext context)
    {
        // a chain runs once something of it is the player's own: a building or a truck
        if (!_books.TryGetValue(player, out var books)) return;
        long net = 0;
        var ran = false;
        foreach (var def in SupplyChain.All)
        {
            if (!books.Chains.TryGetValue(def.Id, out var chain)) continue;
            for (var i = 0; i < def.Links.Length; i++)
                if (chain.Buildings[i] != 0 && !Owns(player, def.Links[i], chain.Buildings[i])) chain.Buildings[i] = 0;
            var price = SupplyChain.RawPrice(economy.Catalog, def.Raw);
            var day = SupplyChain.Step(def, chain.Stock, Distances(player, chain), chain.Trucks,
                id => chain.Buildings[IndexOf(def, id)] != 0, Source(player, def.Raw).Kg, price);
            var bonus = SupplyChain.Bonus(def, day, price);
            (chain.Last, chain.LastNet) = (day, bonus);
            net += bonus;
            ran |= bonus != 0;
        }
        if (net > 0) economy.Wallet.Earn(player, net, Texts.Supply, context);
        else if (net < 0) net = -economy.Wallet.Charge(player, -net, Texts.Supply, context);
        if (ran) context.Publish(new SupplyDayClosed(player, net));
    }

    public JsonNode Save() => SaveJson.Players(_books, books =>
    {
        var chains = new JsonObject();
        foreach (var (id, c) in books.Chains.OrderBy(p => p.Key, StringComparer.Ordinal))
        {
            if (c.Empty) continue;
            var links = new JsonObject();
            for (var i = 0; i < c.Def.Links.Length; i++)
                links[c.Def.Links[i].Id] = new JsonObject { ["stock"] = c.Stock[i], ["trucks"] = c.Trucks[i], ["building"] = c.Buildings[i] };
            var saved = new JsonObject { ["links"] = links };
            if (c.LastNet is { } net && c.Last is { } day)
            {
                saved["net"] = net;
                saved["day"] = new JsonObject
                {
                    ["blocked"] = day.Blocked, ["sold"] = day.Sold, ["margin"] = day.Margin, ["revenue"] = day.Revenue,
                    ["wages"] = day.Wages, ["diesel"] = day.Diesel,
                    ["moved"] = new JsonArray([.. day.Moved.Select(m => (JsonNode)JsonValue.Create(m)!)]),
                    ["stuck"] = new JsonArray([.. day.Stuck.Select(s => (JsonNode)new JsonObject { ["link"] = s.Link, ["transport"] = s.Transport })]),
                };
            }
            chains[id] = saved;
        }
        return new JsonObject { ["ticks"] = books.Ticks, ["chains"] = chains };
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _books, o =>
    {
        var books = new Books { Ticks = Math.Max(0, SaveJson.Long(o["ticks"])) };
        foreach (var (id, node) in o["chains"] as JsonObject ?? [])
        {
            if (SupplyChain.Find(id) is not { } def || node is not JsonObject saved) continue;
            var chain = Fresh(def);
            for (var i = 0; i < def.Links.Length; i++)
            {
                if (saved["links"]?[def.Links[i].Id] is not JsonObject link) continue;
                chain.Stock[i] = Math.Clamp(SaveJson.Double(link["stock"]), 0, def.Links[i].Cap);
                chain.Trucks[i] = Math.Clamp(SaveJson.Int(link["trucks"]), 0, SupplyChain.MaxTrucks);
                chain.Buildings[i] = def.Links[i].Ownable ? Math.Max(0, SaveJson.Long(link["building"])) : 0;
            }
            if (saved["day"] is JsonObject day)
            {
                var moved = new double[def.Links.Length];
                if (day["moved"] is JsonArray list)
                    for (var i = 0; i < moved.Length && i < list.Count; i++) moved[i] = SaveJson.Double(list[i]);
                chain.LastNet = SaveJson.Long(saved["net"]);
                chain.Last = new SupplyDay(SaveJson.Double(day["blocked"]), SaveJson.Double(day["sold"]), SaveJson.Double(day["margin"]),
                    SaveJson.Double(day["revenue"]), SaveJson.Long(day["wages"]), SaveJson.Long(day["diesel"]), moved,
                    [.. (day["stuck"] as JsonArray ?? []).Select(s => (Math.Clamp(SaveJson.Int(s?["link"]), 0, def.Links.Length - 1), SaveJson.Bool(s?["transport"])))]);
            }
            books.Chains[id] = chain;
        }
        return books;
    });

    public void Reset() => _books.Clear();
}
