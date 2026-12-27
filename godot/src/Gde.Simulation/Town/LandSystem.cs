using System.Text.Json.Nodes;
using Gde.Business;
using Gde.Core;
using Gde.Economy;

namespace Gde.Town;

public sealed record AnswerNeighborCommand(PlayerId Player, string Choice) : ICommand;

/// <summary>A line of news of the land for one player; Value fills the text, District too when set.</summary>
public sealed record LandNews(PlayerId Player, int Day, TextKey Text, string? District = null, long Value = 0) : IEvent;

public sealed record NeighborAnswered(PlayerId Player, TextKey Result) : IEvent;

/// <summary>
/// What happens to property (game/js/bezitevents.js, bezitnews.js, bezitworldhooks.js, areamarket.js,
/// businesssatisfaction.js). Weather, strikes, festivals, auctions and market prices are of the district and the same for
/// everybody; news, neighbours and the satisfaction of a shop belong to its owner.
/// </summary>
public sealed class LandSystem(TownData data, BusinessModule business, EconomyModule economy) : ISystem, IPlayerState
{
    public const int MostLines = 5, SceneDays = 2;

    public sealed record Line(int Day, string Key, string? District, long Value);

    private sealed class Land
    {
        public readonly List<Line> News = [];
        public string? Scene;
        public int SceneDay, Goodwill;
        public readonly Dictionary<long, double> Happy = [];
    }

    private readonly Dictionary<PlayerId, Land> _lands = [];
    private readonly Dictionary<string, (double Today, double Depression)> _market = new(StringComparer.Ordinal);
    private int _day = 1;

    /// <summary>The district of a parcel, a building and a spot; set by whoever knows the map.</summary>
    public Func<string, string> ParcelDistrict { get; set; } = _ => "overig";
    public Func<long, string> BuildingDistrict { get; set; } = _ => "overig";
    public Func<PlayerId, string> PlayerDistrict { get; set; } = _ => "overig";

    public string Key => "town.land";

    public int Day => _day;
    public IReadOnlyList<Line> News(PlayerId player) => _lands.TryGetValue(player, out var l) ? l.News : [];
    public int Goodwill(PlayerId player) => _lands.TryGetValue(player, out var l) ? l.Goodwill : 0;
    public NeighborDef? Scene(PlayerId player) => _lands.TryGetValue(player, out var l) ? data.Neighbors.FirstOrDefault(n => n.Id == l.Scene) : null;
    public double Happiness(PlayerId player, long building) =>
        _lands.TryGetValue(player, out var l) && l.Happy.TryGetValue(building, out var s) ? s : Satisfaction.Start;

    /// <summary>Puts the effects into the economy.</summary>
    public void Wire()
    {
        economy.Farm.YieldScale = field => LandRules.Yield(ParcelDistrict(field.Id), field.Kind, _day);
        economy.Farm.MarketPrice = Deliver;
        economy.Property.DistrictScale = district => LandRules.ParcelDiscount(district, _day);
        business.Premises.RevenueScale = Takings;
    }

    private double Takings(PlayerId player, Premises shop)
    {
        var district = BuildingDistrict(shop.Id);
        if (shop.Type is "supermarkt" or "kiosk" && LandRules.On(LandEvent.Strike, district, _day)) return 0;
        var happy = Happiness(player, shop.Id);
        // a happy shop catches more of a festival crowd
        var festival = LandRules.Festival(district, _day) && shop.Type is not ("kantoor" or "hotel") ? 1 + 0.2 * (0.5 + 0.5 * happy / 100) : 1;
        return Satisfaction.Factor(happy) * festival;
    }

    /// <summary>Today's price of a product in a district, relative to the list price.</summary>
    public double PriceFactor(string district, string product)
    {
        var (today, depression) = _market.GetValueOrDefault(district + ":" + product);
        return LandRules.PriceFactor(district, product, _day, today, depression);
    }

    // a large delivery earns no more than the same kilos in parts: the price drops while you unload
    private double Deliver(PlayerId player, string product, long kg)
    {
        var district = PlayerDistrict(player);
        var key = district + ":" + product;
        var (today, depression) = _market.GetValueOrDefault(key);
        double sum = 0, left = kg;
        while (left > 0)
        {
            var part = Math.Min(250, left);
            sum += part * LandRules.PriceFactor(district, product, _day, today, depression);
            today += part;
            depression = Math.Min(LandRules.MostDepressed, depression + part / 1000 * LandRules.DropPerTonne);
            left -= part;
        }
        _market[key] = (today, depression);
        return kg > 0 ? sum / kg : 1;
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not NightPassed night) return;
        var day = night.Night + 1;
        var passed = Math.Max(0, day - _day);
        _day = day;
        foreach (var (key, value) in _market.ToArray())
        {
            var left = value.Depression * Math.Pow(1 - LandRules.Recovery, passed);
            if (left > 0.001) _market[key] = (0, left);
            else _market.Remove(key);
        }
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) NewDay(context.Players[i].Id, context);
    }

    private void NewDay(PlayerId player, SimContext context)
    {
        var parcels = economy.Property.ParcelsOf(player).ToList();
        var shops = business.Premises.Owned(player);
        if (parcels.Count == 0 && shops.Count == 0) return;
        var land = Get(player);
        foreach (var shop in shops)
        {
            if (shop.Class != PremisesClass.Shop) continue;
            var (queue, shelves, price, upkeep) = business.Premises.Mood(shop);
            var skill = shop.Staff.Count == 0 ? 0 : shop.Staff.Average(s => s.Skill) / 70.0;
            var score = land.Happy.GetValueOrDefault(shop.Id, Satisfaction.Start);
            land.Happy[shop.Id] = shop.Hours <= 0 ? Math.Max(0, score - 4)
                : Satisfaction.Next(score, Satisfaction.Target(queue, shelves, skill, price, upkeep));
        }
        foreach (var district in parcels.Select(ParcelDistrict).Concat(shops.Select(s => BuildingDistrict(s.Id))).Where(d => d != "overig").Distinct())
        {
            foreach (var (what, text) in (ReadOnlySpan<(LandEvent, string)>)[(LandEvent.Drought, "drought"), (LandEvent.Storm, "storm"),
                (LandEvent.Ants, "ants"), (LandEvent.Wasps, "wasps"), (LandEvent.Strike, "strike"), (LandEvent.Auction, "auction")])
                if (LandRules.Active(what, district, _day) is { } running && running.Start == _day)
                    Tell(player, land, "land.event." + text, district, 0, context);
            if (LandRules.Festival(district, _day) && !LandRules.Festival(district, _day - 1))
                Tell(player, land, "land.event.festival", district, 0, context);
        }
        if (LandRules.Fair(_day) && !LandRules.Fair(_day - 1)) Tell(player, land, "land.event.fair", null, 0, context);
        var seed = "p" + player.Value;
        if (LandRules.Active(LandEvent.Inspection, seed, _day) is not null && shops.Count > 0) Inspect(player, land, shops, context);
        if (LandRules.Active(LandEvent.Neighbor, seed, _day) is not null && parcels.Count > 0 && data.Neighbors.Length > 0)
        {
            var scene = data.Neighbors[(int)(LandRules.Unit("scene", seed, _day) * data.Neighbors.Length)];
            (land.Scene, land.SceneDay) = (scene.Id, _day);
            Tell(player, land, scene.Text, null, 0, context);
        }
        // left lying, the neighbour goes home again
        if (land.Scene is not null && _day > land.SceneDay + SceneDays) land.Scene = null;
    }

    // a small fine for neglect, a small bonus for order, never more than that
    private void Inspect(PlayerId player, Land land, IReadOnlyList<Premises> shops, SimContext context)
    {
        var upkeep = shops.Average(s => s.Condition) / 100;
        var score = 0.6 * upkeep + 0.4;
        if (score < 0.75)
        {
            var fine = (long)(Math.Round((150 + 450 * (0.75 - score) / 0.75) / 10) * 10);
            economy.Wallet.Charge(player, fine, new TextKey("land.event.inspection.fine"), context);
            Tell(player, land, "land.event.inspection.fine", null, fine, context);
        }
        else if (score >= 0.92)
        {
            const long bonus = 100;
            economy.Wallet.Earn(player, bonus, new TextKey("land.event.inspection.praise"), context);
            Tell(player, land, "land.event.inspection.praise", null, bonus, context);
        }
        else Tell(player, land, "land.event.inspection.ok", null, 0, context);
    }

    private void Tell(PlayerId player, Land land, string key, string? district, long value, SimContext context)
    {
        land.News.Insert(0, new Line(_day, key, district, value));
        if (land.News.Count > MostLines) land.News.RemoveAt(MostLines);
        context.Publish(new LandNews(player, _day, new TextKey(key), district, value));
    }

    public void Handle(ICommand command, SimContext context)
    {
        // apart, so that the other commands cost nothing
        if (command is AnswerNeighborCommand answer) Answer(answer, context);
    }

    private void Answer(AnswerNeighborCommand answer, SimContext context)
    {
        if (!_lands.TryGetValue(answer.Player, out var land)) return;
        if (Scene(answer.Player)?.Choices.FirstOrDefault(c => c.Id == answer.Choice) is not { } choice) return;
        if (choice.Cost > 0 && !economy.Wallet.TrySpend(answer.Player, choice.Cost, new TextKey(choice.Label), context)) return;
        land.Scene = null;
        land.Goodwill = Math.Clamp(land.Goodwill + choice.Goodwill, -50, 500);
        context.Publish(new NeighborAnswered(answer.Player, new TextKey(choice.Result)));
    }

    private Land Get(PlayerId player)
    {
        if (!_lands.TryGetValue(player, out var l)) _lands[player] = l = new Land();
        return l;
    }

    public JsonNode Save()
    {
        var market = new JsonObject();
        foreach (var (key, value) in _market.OrderBy(p => p.Key, StringComparer.Ordinal))
            market[key] = new JsonArray(value.Today, value.Depression);
        return new JsonObject { ["day"] = _day, ["market"] = market, ["players"] = SaveJson.Players(_lands, Write) };
    }

    public void Load(JsonNode saved)
    {
        var o = SaveJson.Reparse(saved);
        _day = Math.Max(1, SaveJson.Int(o["day"], 1));
        _market.Clear();
        foreach (var (key, value) in o["market"] as JsonObject ?? [])
            if (value is JsonArray { Count: 2 } pair) _market[key] = (SaveJson.Double(pair[0]), SaveJson.Double(pair[1]));
        SaveJson.Players(o["players"], _lands, Read);
    }

    public void Reset()
    {
        _lands.Clear();
        _market.Clear();
        _day = 1;
    }

    private static JsonObject Write(Land land)
    {
        var happy = new JsonObject();
        foreach (var (building, score) in land.Happy.OrderBy(p => p.Key)) happy[building.ToString(System.Globalization.CultureInfo.InvariantCulture)] = score;
        return new JsonObject
        {
            ["news"] = new JsonArray(land.News.Select(n => (JsonNode)new JsonObject { ["day"] = n.Day, ["key"] = n.Key, ["district"] = n.District, ["value"] = n.Value }).ToArray()),
            ["scene"] = land.Scene, ["sceneDay"] = land.SceneDay, ["goodwill"] = land.Goodwill, ["happy"] = happy,
        };
    }

    private static Land Read(JsonObject o)
    {
        var land = new Land { Scene = SaveJson.String(o["scene"]), SceneDay = SaveJson.Int(o["sceneDay"]), Goodwill = SaveJson.Int(o["goodwill"]) };
        foreach (var n in (o["news"] as JsonArray ?? []).OfType<JsonObject>().Take(MostLines))
            land.News.Add(new Line(SaveJson.Int(n["day"]), SaveJson.String(n["key"]) ?? "", SaveJson.String(n["district"]), SaveJson.Long(n["value"])));
        foreach (var (building, score) in o["happy"] as JsonObject ?? [])
            if (long.TryParse(building, System.Globalization.CultureInfo.InvariantCulture, out var id)) land.Happy[id] = SaveJson.Double(score, Satisfaction.Start);
        return land;
    }

    // a guest also gets the market of the day, so the board on his screen shows the same prices
    public JsonNode? Describe(PlayerId player)
    {
        var o = Save().AsObject();
        o["players"] = null;
        o["own"] = _lands.TryGetValue(player, out var land) ? Write(land) : null;
        return o;
    }

    public void Mirror(PlayerId player, JsonNode? state)
    {
        if (state is not JsonObject o) return;
        _day = Math.Max(1, SaveJson.Int(o["day"], 1));
        _market.Clear();
        foreach (var (key, value) in o["market"] as JsonObject ?? [])
            if (value is JsonArray { Count: 2 } pair) _market[key] = (SaveJson.Double(pair[0]), SaveJson.Double(pair[1]));
        if (o["own"] is JsonObject own) _lands[player] = Read(own);
        else _lands.Remove(player);
    }
}
