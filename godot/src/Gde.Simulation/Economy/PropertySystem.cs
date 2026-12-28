using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

/// <summary>A parcel from the world data. Kind: w (meadow), a (arable), b (orchard). Access "geen" is not for sale.</summary>
public sealed record ParcelDef(string Id, string Kind, double Ha, string Access, string District, double Soil = 0.6, long Rent = 0, bool ForSale = true);

/// <summary>
/// Safehouses and land per player. Each player builds their own holdings; a parcel owned by a connected player
/// is not for sale to the others for as long as they are there. Leased land pays each game day of connected time.
/// </summary>
public sealed class PropertySystem(EconomyCatalog catalog, WalletSystem wallet) : ISystem
{
    private sealed class Parcel
    {
        public long Paid;
        public bool Leased;
        public long Rent;
        public int Missed;
        public string Kind = "a";
        public double Ha, Soil;
    }

    private sealed class Estate
    {
        public readonly HashSet<string> Houses = new(StringComparer.Ordinal);
        public readonly Dictionary<string, double> Progress = new(StringComparer.Ordinal);
        public readonly Dictionary<string, Parcel> Parcels = new(StringComparer.Ordinal);
        public long ConnectedTicks;
    }

    private readonly Dictionary<PlayerId, Estate> _estates = [];
    private readonly Dictionary<string, string> _areas = new(StringComparer.Ordinal);
    private readonly Dictionary<string, ParcelDef> _parcels = new(StringComparer.Ordinal);

    public string Key => "economy.property";

    /// <summary>World data: an area with a house. Level is "wijk" or "woonplaats"; others have no house.</summary>
    public void AddArea(string area, string level)
    {
        if (catalog.Rules.Houses.Prices.ContainsKey(level)) _areas[area] = level;
    }

    public void AddParcel(ParcelDef parcel) => _parcels[parcel.Id] = parcel;

    /// <summary>World data of a parcel, or null.</summary>
    public ParcelDef? Land(string parcel) => _parcels.GetValueOrDefault(parcel);

    private Estate Get(PlayerId player)
    {
        if (!_estates.TryGetValue(player, out var e)) _estates[player] = e = new Estate();
        return e;
    }

    public bool OwnsHouse(PlayerId player, string area) => _estates.TryGetValue(player, out var e) && e.Houses.Contains(area);
    public bool OwnsParcel(PlayerId player, string parcel) => _estates.TryGetValue(player, out var e) && e.Parcels.ContainsKey(parcel);

    /// <summary>How much land the players own together; changes when somebody buys or sells.</summary>
    public int OwnedCount(IReadOnlyList<Player> players)
    {
        var count = 0;
        for (var i = 0; i < players.Count; i++)
            if (_estates.TryGetValue(players[i].Id, out var e)) count += e.Parcels.Count;
        return count;
    }

    /// <summary>What a player paid for the land they own.</summary>
    public long PaidFor(PlayerId player)
    {
        if (!_estates.TryGetValue(player, out var e)) return 0;
        long sum = 0;
        foreach (var p in e.Parcels.Values) sum += p.Paid;
        return sum;
    }

    /// <summary>The level of a player on what land and buildings cost and bring (bezitdifficulty.js); 1 is neutral.</summary>
    public Func<PlayerId, double>? PriceScale { get; set; }
    public Func<PlayerId, double>? IncomeScale { get; set; }

    public IEnumerable<string> ParcelsOf(PlayerId player) => _estates.TryGetValue(player, out var e) ? e.Parcels.Keys : [];

    /// <summary>Field data of an owned parcel, for the farm.</summary>
    public FieldDef? Field(PlayerId player, string parcel)
    {
        if (!_estates.TryGetValue(player, out var e) || !e.Parcels.TryGetValue(parcel, out var p) || p.Leased) return null;
        return new FieldDef(parcel, p.Kind == "w" ? "weiland" : p.Kind == "b" ? "boomgaard" : "akker", p.Ha, p.Soil);
    }

    public long HousePrice(PlayerId player, string area) => _areas.TryGetValue(area, out var level)
        ? EconomyMath.HousePrice(catalog.Rules.Houses, level, _estates.TryGetValue(player, out var e) ? e.Progress.GetValueOrDefault(area) : 0)
        : 0;

    public string DistrictOf(string parcel) => _parcels.TryGetValue(parcel, out var p) ? p.District : "overig";

    /// <summary>The auction of the day in a district: 1, or less.</summary>
    public Func<string, double>? DistrictScale { get; set; }

    /// <summary>Price for this player now: the more you own, the dearer the next one. 0 when it is not for sale.</summary>
    public long ParcelPrice(PlayerId player, string parcel)
    {
        var r = catalog.Rules.Parcels;
        if (!_parcels.TryGetValue(parcel, out var p) || !p.ForSale || !r.Access.TryGetValue(p.Access, out var access) || !r.PerHectare.TryGetValue(p.Kind, out var perHa)) return 0;
        var district = r.District.ContainsKey(p.District) ? p.District : "overig";
        var size = p.Ha <= 5 ? 1 : p.Ha <= 20 ? 0.95 : 0.85;
        var raw = p.Ha * perHa * r.District[district] * (0.7 + 0.6 * p.Soil) * access * size;
        var basis = Math.Max(r.MinPrice, EconomyMath.Round(raw / 50) * 50);
        var owned = _estates.TryGetValue(player, out var e) ? e.Parcels.Count : 0;
        var level = Math.Clamp(PriceScale?.Invoke(player) ?? 1, 0.75, 1.25);
        return EconomyMath.Round(basis * (1 + Math.Min(owned, r.ScaleCap) / 100.0) * (DistrictScale?.Invoke(district) ?? 1) * level / 50) * 50;
    }

    /// <summary>What renting this parcel costs per game day; 0 when it is not for rent.</summary>
    public long RentPrice(string parcel) => _parcels.TryGetValue(parcel, out var p) ? p.Rent : 0;

    /// <summary>What the player pays per day for this parcel; 0 when it is not rented.</summary>
    public long RentOf(PlayerId player, string parcel) => _estates.TryGetValue(player, out var e) && e.Parcels.TryGetValue(parcel, out var p) ? p.Rent : 0;

    // rent is paid by the day; after two missed days the field goes back to its owner (percelen.js)
    private void PayRent(PlayerId player, SimContext context)
    {
        if (!_estates.TryGetValue(player, out var e)) return;
        foreach (var (id, p) in e.Parcels.Where(x => x.Value.Rent > 0).OrderBy(x => x.Key, StringComparer.Ordinal).ToList())
        {
            if (wallet.TrySpend(player, p.Rent * (p.Missed + 1), Texts.Lease, context)) p.Missed = 0;
            else if (++p.Missed >= 2) e.Parcels.Remove(id);
        }
    }

    /// <summary>What all leased land of a player brings per game day, softly capped.</summary>
    public long LeasePerDay(PlayerId player)
    {
        if (!_estates.TryGetValue(player, out var e)) return 0;
        var r = catalog.Rules.Parcels;
        long sum = 0;
        foreach (var p in e.Parcels.Values)
            if (p.Leased) sum += EconomyMath.Round5(p.Paid * r.LeaseRate);
        var level = Math.Clamp(IncomeScale?.Invoke(player) ?? 1, 0.75, 1.25);
        return sum <= 0 ? 0 : EconomyMath.Round(r.PassiveCapPerDay * (1 - Math.Exp(-(double)sum / r.PassiveCapPerDay)) * level);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BuyHouseCommand c: BuyHouse(c, context); break;
            case BuyParcelCommand c: BuyParcel(c, context); break;
            case SellParcelCommand c:
                if (!OwnsParcel(c.Player, c.Parcel) || RentOf(c.Player, c.Parcel) > 0) context.Publish(new Refused(c.Player, Texts.NotOwned));
                else
                {
                    var parcels = Get(c.Player).Parcels;
                    wallet.Earn(c.Player, EconomyMath.Round5(parcels[c.Parcel].Paid * catalog.Rules.Parcels.SellShare), Texts.Sale, context);
                    parcels.Remove(c.Parcel);
                }
                break;
            case LeaseParcelCommand c:
                if (!OwnsParcel(c.Player, c.Parcel) || RentOf(c.Player, c.Parcel) > 0) context.Publish(new Refused(c.Player, Texts.NotOwned));
                else Get(c.Player).Parcels[c.Parcel].Leased = c.Leased;
                break;
            case RentParcelCommand c: RentParcel(c, context); break;
        }
    }

    private void BuyHouse(BuyHouseCommand c, SimContext context)
    {
        if (!_areas.ContainsKey(c.Area)) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (OwnsHouse(c.Player, c.Area)) context.Publish(new Refused(c.Player, Texts.Owned));
        else if (!wallet.TrySpend(c.Player, HousePrice(c.Player, c.Area), Texts.House, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            Get(c.Player).Houses.Add(c.Area);
            context.Publish(new HouseBought(c.Player, c.Area));
        }
    }

    private void BuyParcel(BuyParcelCommand c, SimContext context)
    {
        var price = ParcelPrice(c.Player, c.Parcel);
        if (price == 0) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (OwnsParcel(c.Player, c.Parcel)) context.Publish(new Refused(c.Player, Texts.Owned));
        else if (ClaimedByOther(c.Player, c.Parcel, context)) context.Publish(new Refused(c.Player, Texts.Claimed));
        else if (!wallet.TrySpend(c.Player, price, Texts.Land, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            var def = _parcels[c.Parcel];
            Get(c.Player).Parcels[c.Parcel] = new Parcel { Paid = price, Kind = def.Kind, Ha = def.Ha, Soil = def.Soil };
            context.Publish(new ParcelBought(c.Player, c.Parcel, Get(c.Player).Parcels.Count));
        }
    }

    private void RentParcel(RentParcelCommand c, SimContext context)
    {
        var rent = RentPrice(c.Parcel);
        if (!c.Rent)
        {
            if (RentOf(c.Player, c.Parcel) > 0) Get(c.Player).Parcels.Remove(c.Parcel);
            else context.Publish(new Refused(c.Player, Texts.NotOwned));
        }
        else if (rent <= 0) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (OwnsParcel(c.Player, c.Parcel)) context.Publish(new Refused(c.Player, Texts.Owned));
        else if (ClaimedByOther(c.Player, c.Parcel, context)) context.Publish(new Refused(c.Player, Texts.Claimed));
        else if (!wallet.TrySpend(c.Player, rent, Texts.Lease, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            var def = _parcels[c.Parcel];
            Get(c.Player).Parcels[c.Parcel] = new Parcel { Rent = rent, Kind = def.Kind, Ha = def.Ha, Soil = def.Soil };
        }
    }

    private bool ClaimedByOther(PlayerId player, string parcel, SimContext context)
    {
        foreach (var other in context.Players)
            if (other.Connected && other.Id != player && OwnsParcel(other.Id, parcel)) return true;
        return false;
    }

    public IEnumerable<string> HousesOf(PlayerId player) => _estates.TryGetValue(player, out var e) ? e.Houses : [];

    /// <summary>A guest: the safehouses the host says are theirs.</summary>
    public void MirrorHouses(PlayerId player, IReadOnlyCollection<string> houses)
    {
        if (houses.Count == 0 && !_estates.ContainsKey(player)) return;
        var own = Get(player).Houses;
        own.Clear();
        own.UnionWith(houses);
    }

    /// <summary>A safehouse of an old game.</summary>
    public void ImportHouse(PlayerId player, string area)
    {
        if (_areas.ContainsKey(area)) Get(player).Houses.Add(area);
    }

    /// <summary>A parcel of an old game, also one this world has no offer for.</summary>
    public void ImportParcel(PlayerId player, string parcel, long paid, bool leased, string kind, double ha)
    {
        if (OwnsParcel(player, parcel)) return;
        _parcels.TryGetValue(parcel, out var def);
        Get(player).Parcels[parcel] = new Parcel
        {
            Paid = Math.Clamp(paid, 0, EconomyMath.MaxMoney), Leased = leased, Kind = def?.Kind ?? kind,
            Ha = def?.Ha ?? Math.Clamp(ha, 0, 1000), Soil = def?.Soil ?? 0.6,
        };
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected || !_estates.TryGetValue(players[i].Id, out var e)) continue;
            // with a clock the rent comes in when the night passes, without one after a day connected
            if (context.Clock is not null || ++e.ConnectedTicks < EconomyMath.DayTicks) continue;
            e.ConnectedTicks = 0;
            PayRent(players[i].Id, context);
            wallet.Earn(players[i].Id, LeasePerDay(players[i].Id), Texts.Lease, context);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case NightPassed:
                for (var i = 0; i < context.Players.Count; i++)
                    if (context.Players[i] is { Connected: true } player && _estates.ContainsKey(player.Id))
                    {
                        PayRent(player.Id, context);
                        wallet.Earn(player.Id, LeasePerDay(player.Id), Texts.Lease, context);
                    }
                break;
            case AreaProgressed p when double.IsFinite(p.Fraction):
                var progress = Get(p.Player).Progress;
                progress[p.Area] = Math.Clamp(Math.Max(progress.GetValueOrDefault(p.Area), p.Fraction), 0, 1);
                break;
            case AreaConquered c when _areas.ContainsKey(c.Area):
                Get(c.Player).Houses.Add(c.Area);
                break;
        }
    }

    public JsonNode Save() => SaveJson.Players(_estates, e =>
    {
        var progress = new JsonObject();
        foreach (var (area, f) in e.Progress.OrderBy(x => x.Key, StringComparer.Ordinal)) progress[area] = f;
        var parcels = new JsonObject();
        foreach (var (id, p) in e.Parcels.OrderBy(x => x.Key, StringComparer.Ordinal))
            parcels[id] = new JsonObject { ["paid"] = p.Paid, ["leased"] = p.Leased, ["rent"] = p.Rent, ["missed"] = p.Missed, ["kind"] = p.Kind, ["ha"] = p.Ha, ["soil"] = p.Soil };
        return new JsonObject { ["houses"] = SaveJson.Strings(e.Houses), ["progress"] = progress, ["parcels"] = parcels, ["ticks"] = e.ConnectedTicks };
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _estates, o =>
    {
        var e = new Estate { ConnectedTicks = Math.Clamp(SaveJson.Long(o["ticks"]), 0, EconomyMath.DayTicks - 1) };
        e.Houses.UnionWith(SaveJson.Strings(o["houses"]));
        foreach (var (area, f) in o["progress"] as JsonObject ?? []) e.Progress[area] = Math.Clamp(SaveJson.Double(f), 0, 1);
        foreach (var (id, node) in o["parcels"] as JsonObject ?? [])
            if (node is not null)
                e.Parcels[id] = new Parcel
                {
                    Paid = Math.Clamp(SaveJson.Long(node["paid"]), 0, EconomyMath.MaxMoney), Leased = SaveJson.Bool(node["leased"]),
                    Rent = Math.Clamp(SaveJson.Long(node["rent"]), 0, EconomyMath.MaxMoney), Missed = (int)Math.Clamp(SaveJson.Long(node["missed"]), 0, 1),
                    Kind = SaveJson.String(node["kind"]) ?? "a", Ha = SaveJson.Double(node["ha"]), Soil = SaveJson.Double(node["soil"]),
                };
        return e;
    });
}
