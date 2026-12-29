using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

/// <summary>What the herds need to know about land, so they do not depend on how it is bought.</summary>
public interface ILandRegister
{
    bool Owns(PlayerId player, string parcel);
    /// <summary>A meadow the player works (not leased out) and its size.</summary>
    bool TryMeadow(PlayerId player, string parcel, out double hectares);
}

/// <summary>The land of the economy.</summary>
public sealed class EconomyLand(PropertySystem property) : ILandRegister
{
    public bool Owns(PlayerId player, string parcel) => property.OwnsParcel(player, parcel);

    public bool TryMeadow(PlayerId player, string parcel, out double hectares)
    {
        var field = property.Field(player, parcel);
        hectares = field?.Ha ?? 0;
        return field is { Kind: "weiland" };
    }
}

public sealed class Herd
{
    public string Species { get; internal init; } = "";
    public int Count { get; internal init; }
    public int SickDays { get; internal set; }
    /// <summary>Looked after by hand today: it counts at the next settlement.</summary>
    public bool Fed { get; internal set; }
    public bool Milked { get; internal set; }
}

/// <summary>Cattle per player, one herd on each meadow. Products are sold as they come; feed the meadow lacks is bought.</summary>
public sealed class HerdSystem(BusinessCatalog catalog, IWallet wallet, ILandRegister land) : ISystem
{
    private sealed class Farmstead
    {
        public readonly SortedDictionary<string, Herd> Herds = new(StringComparer.Ordinal);
        public int Day = 1;
    }

    // more product on a day you feed them yourself; milking yourself takes away the loss without a milking robot
    private const double FeedBonus = 1.05;

    private readonly Dictionary<PlayerId, Farmstead> _farms = [];
    private readonly HerdRules _rules = catalog.Herds;

    public string Key => "business.herds";

    private SpeciesDef? Species(string id) => _rules.Species.FirstOrDefault(s => s.Id == id);

    public Herd? Find(PlayerId player, string parcel) => _farms.TryGetValue(player, out var f) ? f.Herds.GetValueOrDefault(parcel) : null;

    public int Capacity(string species, double hectares) => Species(species) is not { } s ? 0
        : s.FixedCount > 0 ? hectares >= _rules.MinHectare ? s.FixedCount : 0
        : (int)Math.Floor(hectares * s.PerHectare + 1e-9);

    public long Price(string species, int count) => (Species(species)?.AnimalPrice ?? 0) * (long)count;

    public long SellValue(Herd herd) => EconomyMath.Round(Price(herd.Species, herd.Count) * _rules.SellFactor);

    public long VetCost(Herd herd) => Math.Max(_rules.VetMin, EconomyMath.Round5(_rules.VetBase + herd.Count * _rules.VetPerAnimal));

    private static void Refuse(PlayerId player, TextKey why, SimContext context) => context.Publish(new Refused(player, why));

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BuyHerdCommand c:
                if (!land.TryMeadow(c.Player, c.Parcel, out var ha)) Refuse(c.Player, Texts.NoLand, context);
                else if (Find(c.Player, c.Parcel) is not null) Refuse(c.Player, Texts.HasHerd, context);
                else if (Capacity(c.Species, ha) is var n && n <= 0) Refuse(c.Player, Economy.Texts.Unknown, context);
                else if (!wallet.TrySpend(c.Player, Price(c.Species, n), Texts.Herd, context)) Refuse(c.Player, Economy.Texts.NoMoney, context);
                else
                {
                    if (!_farms.TryGetValue(c.Player, out var farm)) _farms[c.Player] = farm = new Farmstead();
                    farm.Herds[c.Parcel] = new Herd { Species = c.Species, Count = n };
                }
                break;
            case SellHerdCommand c:
                if (Find(c.Player, c.Parcel) is not { } sold) Refuse(c.Player, Texts.NoHerd, context);
                else
                {
                    wallet.Earn(c.Player, SellValue(sold), Texts.Herd, context);
                    _farms[c.Player].Herds.Remove(c.Parcel);
                }
                break;
            case TendHerdCommand c:
                if (Find(c.Player, c.Parcel) is not { } tended) Refuse(c.Player, Texts.NoHerd, context);
                else if (c.Milk && tended.Species != _rules.Milker) Refuse(c.Player, Economy.Texts.Unknown, context);
                else if (c.Milk) tended.Milked = true;
                else tended.Fed = true;
                break;
            case CureHerdCommand c:
                if (Find(c.Player, c.Parcel) is not { } sick) Refuse(c.Player, Texts.NoHerd, context);
                else if (sick.SickDays <= 0) Refuse(c.Player, Texts.Healthy, context);
                else if (!wallet.TrySpend(c.Player, VetCost(sick), Texts.Herd, context)) Refuse(c.Player, Economy.Texts.NoMoney, context);
                else sick.SickDays = 0;
                break;
        }
    }

    /// <summary>One day of every herd: products minus bought feed.</summary>
    internal long SettleDay(PlayerId player, SimContext context)
    {
        if (!_farms.TryGetValue(player, out var farm)) return 0;
        var day = farm.Day++;
        double net = 0;
        foreach (var (parcel, herd) in farm.Herds.ToList())
        {
            // the herd goes with a sold parcel; on leased land it waits
            if (!land.Owns(player, parcel))
            {
                farm.Herds.Remove(parcel);
                wallet.Earn(player, SellValue(herd), Texts.Herd, context);
                continue;
            }
            if (!land.TryMeadow(player, parcel, out var ha) || Species(herd.Species) is not { } s) continue;
            if (herd.SickDays <= 0 && BusinessMath.Unit(parcel, day, player.Value) < _rules.SickChance)
            {
                herd.SickDays = _rules.SickDays;
                context.Publish(new BusinessNotice(player, Texts.SickHerd));
            }
            var need = herd.Count * s.FeedKg - (s.Grazes ? ha * _rules.PastureKgPerHaDay : 0);
            var factor = (herd.SickDays > 0 ? _rules.SickFactor : 1) * (s.Id == _rules.Milker && !herd.Milked ? _rules.UnmilkedFactor : 1)
                * (herd.Fed ? FeedBonus : 1);
            (herd.Fed, herd.Milked) = (false, false);
            net += herd.Count * s.PerDay * factor * s.ProductPrice - Math.Max(0, need) * (s.Grazes ? _rules.GrazeFeedPrice : _rules.GrainFeedPrice);
            if (herd.SickDays > 0) herd.SickDays--;
        }
        return EconomyMath.Round(net);
    }

    public void Tick(SimContext context) { }

    public JsonNode Save() => SaveJson.Players(_farms, f =>
    {
        var herds = new JsonObject();
        foreach (var (parcel, h) in f.Herds) herds[parcel] = new JsonObject { ["species"] = h.Species, ["count"] = h.Count, ["sick"] = h.SickDays, ["fed"] = h.Fed, ["milked"] = h.Milked };
        return new JsonObject { ["day"] = f.Day, ["herds"] = herds };
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _farms, o =>
    {
        var farm = new Farmstead { Day = Math.Max(1, SaveJson.Int(o["day"], 1)) };
        foreach (var (parcel, n) in o["herds"] as JsonObject ?? [])
            if (n is not null && SaveJson.String(n["species"]) is { } species && Species(species) is not null)
                farm.Herds[parcel] = new Herd
                {
                    Species = species, Count = Math.Clamp(SaveJson.Int(n["count"]), 1, 5000), SickDays = Math.Clamp(SaveJson.Int(n["sick"]), 0, 30),
                    Fed = SaveJson.Bool(n["fed"]), Milked = SaveJson.Bool(n["milked"]),
                };
        return farm;
    });
}
