using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;

namespace Gde.Economy;

// The counters of shops.js that sell more than goods: the tobacconist's games, paper and stamp card, the pawn
// shop's back room, the tackle shop, boats and a tractor for hire, and ordering at a café (horeca.js).
// Multiplayer: everything is paid from and kept for the player who asks; no host right.

public enum GambleGame { Scratch, Lottery, Pigeon }
public enum ReadItem { Paper, AreaMap, Comic, Postcard }
public enum Bargain { Vest, Pistol }
public enum TackleKind { Rod, Bait, Line }

public sealed record GambleCommand(PlayerId Player, GambleGame Game) : ICommand;
public sealed record BuyReadingCommand(PlayerId Player, ReadItem Item) : ICommand;
public sealed record RedeemStampsCommand(PlayerId Player) : ICommand;
public sealed record BuyBargainCommand(PlayerId Player, Bargain Item) : ICommand;
public sealed record BuyTackleCommand(PlayerId Player, TackleKind Kind, string Id) : ICommand;
public sealed record RentBoatCommand(PlayerId Player, string Offer) : ICommand;
public sealed record HireTractorCommand(PlayerId Player) : ICommand;
public sealed record ReturnTractorCommand(PlayerId Player) : ICommand;
public sealed record OrderDrinkCommand(PlayerId Player) : ICommand;

public sealed record Gambled(PlayerId Player, GambleGame Game, int Prize) : IEvent;
/// <summary>Variant picks the headline of the paper.</summary>
public sealed record ReadingBought(PlayerId Player, ReadItem Item, int Variant) : IEvent;
public sealed record AreaMapBought(PlayerId Player, double X, double Y, double Radius) : IEvent;
public sealed record StampsRedeemed(PlayerId Player, int Amount) : IEvent;
public sealed record CounterTackleBought(PlayerId Player, TackleKind Kind, string Id) : IEvent;
public sealed record BoatHired(PlayerId Player, string Offer) : IEvent;
public sealed record TractorHired(PlayerId Player, double SecondsLeft) : IEvent;
public sealed record TractorHireEnded(PlayerId Player, bool Returned) : IEvent;
public sealed record DrinkServed(PlayerId Player, int Cost, int Heal) : IEvent;

public sealed record RentalOffer(string Id, string Spec, int Price);
public sealed record Rod(string Id, int Rank, int Price, double Wait, double Line);
public sealed record Tackle(string Rod, string? Bait, int Bites, int Upgrades);

public sealed class LeisureSystem(HomeCatalog catalog, WalletSystem wallet, ShopSystem shop) : ISystem
{
    public const int StampCard = 10, StampPrize = 10, Headlines = 8, PistolPrice = 80, PistolRounds = 12, VestPrice = 20, VestArmor = 30;
    public const int HireDayPrice = 25, HireDaySeconds = 24 * 60, HireMaxDays = 3, DrinkMin = 12, DrinkMax = 35, DrinkHeal = 15, DrinkCooldown = 60;
    public const int BaitPack = 10, BaitMax = 999, LineUpgrades = 2;
    public const double MapRadius = 3200;

    public static readonly IReadOnlyList<RentalOffer> Boats =
    [
        new("sloep", "sloep", 40), new("speed", "speedboot", 90), new("kano", "kano", 15), new("kajak", "kajak", 12),
        new("waterfiets", "waterfiets", 20), new("dinghy", "bijboot", 25), new("rubber", "rubberboot", 70), new("rondvaart", "rondvaartboot", 150),
    ];

    public static readonly IReadOnlyList<Rod> Rods =
        [new("peur", 0, 0, 1, 0.5), new("werp", 1, 60, 0.9, 0.6), new("voer", 2, 150, 0.8, 0.75), new("karper", 3, 320, 0.7, 0.9)];

    public static readonly IReadOnlyDictionary<string, int> Baits = new Dictionary<string, int>(StringComparer.Ordinal)
        { ["maden"] = 2, ["worm"] = 3, ["deeg"] = 3, ["kunstaas"] = 6, ["zeepier"] = 5, ["vliegje"] = 7 };

    public static readonly int[] LinePrices = [35, 90];

    private sealed class State
    {
        public int Stamps;
        public string Rod = "peur";
        public string? Bait;
        public int Bites, Upgrades;
        public long DrinkAt = -1;
        public EntityId? Boat, Tractor;
        public long TractorUntil;
    }

    private readonly Dictionary<PlayerId, State> _players = [];

    public string Key => "economy.leisure";

    public Func<PlayerId, double> Armor { get; set; } = static _ => 0;
    /// <summary>Whether the spot is at a boat hire or at the dealer of tractors, or at a place that serves food.</summary>
    public Func<WorldPos, bool> AtBoatHire { get; set; } = static _ => true;
    public Func<WorldPos, bool> AtTractorDealer { get; set; } = static _ => true;
    public Func<WorldPos, bool> AtEatery { get; set; } = static _ => true;
    /// <summary>Puts a rented vehicle down near the spot; null when there is no room.</summary>
    public Func<string, WorldPos, EntityId?> Deliver { get; set; } = static (_, _) => null;
    /// <summary>Takes a rented vehicle away; false while somebody sits in it.</summary>
    public Func<EntityId, bool> Collect { get; set; } = static _ => true;

    private State Get(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var s)) _players[player] = s = new State();
        return s;
    }

    public int Stamps(PlayerId player) => _players.GetValueOrDefault(player)?.Stamps ?? 0;

    public EntityId? RentedBoat(PlayerId player) => _players.GetValueOrDefault(player)?.Boat;

    public Tackle TackleOf(PlayerId player) =>
        _players.GetValueOrDefault(player) is { } s ? new Tackle(s.Rod, s.Bait, s.Bites, s.Upgrades) : new Tackle("peur", null, 0, 0);

    /// <summary>The strength of the line, 0 to 1, and how long a bite takes, for the fishing rules (hengeltuig.js).</summary>
    public (double Line, double Wait) Fishing(PlayerId player)
    {
        var t = TackleOf(player);
        var rod = Rods.First(r => r.Id == t.Rod);
        return (Math.Min(1, rod.Line + 0.1 * t.Upgrades), rod.Wait);
    }

    public double TractorSecondsLeft(PlayerId player, long tick) =>
        _players.GetValueOrDefault(player) is { Tractor: not null } s ? Math.Max(0, (s.TractorUntil - tick) * Simulation.TickSeconds) : 0;

    public static double Price(GambleGame game) => game switch { GambleGame.Scratch => 5, GambleGame.Lottery => 25, _ => 2 };

    public static int Price(ReadItem item) => item switch { ReadItem.Paper => 2, ReadItem.AreaMap => 15, ReadItem.Comic => 7, _ => 1 };

    /// <summary>The prize of a draw from 0 to 1 in a table of [chance, prize] rows.</summary>
    public static int Draw(double[][] table, double roll)
    {
        foreach (var row in table)
        {
            if (roll < row[0]) return (int)row[1];
            roll -= row[0];
        }
        return 0;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case GambleCommand c when Enum.IsDefined(c.Game): Gamble(c, context); break;
            case BuyReadingCommand c when Enum.IsDefined(c.Item): Read(c, context); break;
            case RedeemStampsCommand c: Redeem(c.Player, context); break;
            case BuyBargainCommand c when Enum.IsDefined(c.Item): Bargain(c, context); break;
            case BuyTackleCommand c: BuyTackle(c, context); break;
            case RentBoatCommand c: RentBoat(c, context); break;
            case HireTractorCommand c: Hire(c.Player, context); break;
            case ReturnTractorCommand c: Return(c.Player, context); break;
            case OrderDrinkCommand c: Order(c.Player, context); break;
        }
    }

    private bool Pay(PlayerId player, long price, SimContext context)
    {
        if (wallet.TrySpend(player, price, Texts.Purchase, context)) return true;
        context.Publish(new Refused(player, Texts.NoMoney));
        return false;
    }

    private void Gamble(GambleCommand c, SimContext context)
    {
        if (!Pay(c.Player, (long)Price(c.Game), context)) return;
        var table = c.Game switch { GambleGame.Scratch => catalog.Scratch, GambleGame.Lottery => catalog.Lottery, _ => catalog.Pigeon };
        var prize = Draw(table, context.Random.NextDouble());
        if (prize > 0) wallet.Earn(c.Player, prize, Texts.Sale, context);
        context.Publish(new Gambled(c.Player, c.Game, prize));
    }

    private void Stamp(PlayerId player)
    {
        var s = Get(player);
        s.Stamps = Math.Min(StampCard, s.Stamps + 1);
    }

    private void Read(BuyReadingCommand c, SimContext context)
    {
        if (!Pay(c.Player, Price(c.Item), context)) return;
        Stamp(c.Player);
        context.Publish(new ReadingBought(c.Player, c.Item, context.Random.Below(Headlines)));
        if (c.Item == ReadItem.AreaMap && context.Find(c.Player) is { } who)
            context.Publish(new AreaMapBought(c.Player, who.Position.X, who.Position.Y, MapRadius));
    }

    private void Redeem(PlayerId player, SimContext context)
    {
        if (Stamps(player) < StampCard)
        {
            context.Publish(new Refused(player, Texts.NoTask));
            return;
        }
        Get(player).Stamps = 0;
        wallet.Earn(player, StampPrize, Texts.Sale, context);
        context.Publish(new StampsRedeemed(player, StampPrize));
    }

    private void Bargain(BuyBargainCommand c, SimContext context)
    {
        if (c.Item == Economy.Bargain.Vest)
        {
            if (Armor(c.Player) >= 100) context.Publish(new Refused(c.Player, Texts.Full));
            else if (Pay(c.Player, VestPrice, context)) context.Publish(new ArmorBought(c.Player, VestArmor));
        }
        else if (shop.HasWeapon(c.Player, "pistol") && shop.Ammo(c.Player, "pistol") >= shop.Cap("pistol")) context.Publish(new Refused(c.Player, Texts.Full));
        else if (Pay(c.Player, PistolPrice, context))
        {
            shop.Grant(c.Player, "pistol", PistolRounds);
            context.Publish(new ItemBought(c.Player, "pistol", PistolPrice));
        }
    }

    private void BuyTackle(BuyTackleCommand c, SimContext context)
    {
        var t = TackleOf(c.Player);
        switch (c.Kind)
        {
            case TackleKind.Rod when Rods.FirstOrDefault(r => r.Id == c.Id) is { } rod:
                // never back to a simpler rod
                if (rod.Rank <= Rods.First(r => r.Id == t.Rod).Rank) context.Publish(new Refused(c.Player, Texts.Owned));
                else if (Pay(c.Player, rod.Price, context)) Get(c.Player).Rod = rod.Id;
                else return;
                break;
            case TackleKind.Bait when Baits.TryGetValue(c.Id, out var price):
                if (t.Bait == c.Id && t.Bites + BaitPack > BaitMax) context.Publish(new Refused(c.Player, Texts.Full));
                else if (Pay(c.Player, price, context))
                {
                    var s = Get(c.Player);
                    s.Bites = (s.Bait == c.Id ? s.Bites : 0) + BaitPack;
                    s.Bait = c.Id;
                }
                else return;
                break;
            case TackleKind.Line:
                if (t.Upgrades >= LineUpgrades) context.Publish(new Refused(c.Player, Texts.Owned));
                else if (Pay(c.Player, LinePrices[t.Upgrades], context)) Get(c.Player).Upgrades++;
                else return;
                break;
            default:
                context.Publish(new Refused(c.Player, Texts.Unknown));
                return;
        }
        context.Publish(new CounterTackleBought(c.Player, c.Kind, c.Id));
    }

    /// <summary>A bite uses one piece of bait; the fishing rules call this.</summary>
    public void UseBait(PlayerId player)
    {
        if (_players.GetValueOrDefault(player) is not { Bait: not null } s) return;
        if (--s.Bites <= 0) (s.Bait, s.Bites) = (null, 0);
    }

    private void RentBoat(RentBoatCommand c, SimContext context)
    {
        var offer = Boats.FirstOrDefault(b => b.Id == c.Offer);
        if (offer is null || context.Find(c.Player) is not { } who || !AtBoatHire(who.Position))
        {
            context.Publish(new Refused(c.Player, Texts.Unknown));
            return;
        }
        if (wallet.Balance(c.Player) < offer.Price)
        {
            context.Publish(new Refused(c.Player, Texts.NoMoney));
            return;
        }
        var state = Get(c.Player);
        // the previous one goes back, unless somebody sits in it
        if (state.Boat is { } old && !Collect(old)) context.Publish(new Refused(c.Player, Texts.Busy));
        else if (Deliver(offer.Spec, who.Position) is not { } boat)
        {
            state.Boat = null;
            context.Publish(new Refused(c.Player, new TextKey("living.no.room")));
        }
        else if (Pay(c.Player, offer.Price, context))
        {
            state.Boat = boat;
            context.Publish(new BoatHired(c.Player, offer.Id));
        }
    }

    private void Hire(PlayerId player, SimContext context)
    {
        if (context.Find(player) is not { } who || !AtTractorDealer(who.Position))
        {
            context.Publish(new Refused(player, Texts.Unknown));
            return;
        }
        var state = Get(player);
        var day = (long)(HireDaySeconds / Simulation.TickSeconds);
        var left = state.Tractor is null ? 0 : Math.Max(0, state.TractorUntil - context.Tick);
        if (left + day > day * HireMaxDays) context.Publish(new Refused(player, Texts.Full));
        else if (wallet.Balance(player) < HireDayPrice) context.Publish(new Refused(player, Texts.NoMoney));
        else if (state.Tractor is null && (state.Tractor = Deliver("trekker", who.Position)) is null)
            context.Publish(new Refused(player, new TextKey("living.no.room")));
        else if (Pay(player, HireDayPrice, context))
        {
            state.TractorUntil = context.Tick + left + day;
            context.Publish(new TractorHired(player, (left + day) * Simulation.TickSeconds));
        }
    }

    private void Return(PlayerId player, SimContext context)
    {
        var state = Get(player);
        if (state.Tractor is not { } tractor) context.Publish(new Refused(player, Texts.NoTask));
        else if (context.Find(player) is not { } who || !AtTractorDealer(who.Position) || !Collect(tractor)) context.Publish(new Refused(player, Texts.Busy));
        else
        {
            state.Tractor = null;
            context.Publish(new TractorHireEnded(player, true));
        }
    }

    private void Order(PlayerId player, SimContext context)
    {
        var state = Get(player);
        if (context.Find(player) is not { } who || !AtEatery(who.Position)) context.Publish(new Refused(player, Texts.Unknown));
        else if (state.DrinkAt >= 0 && context.Tick - state.DrinkAt < DrinkCooldown / Simulation.TickSeconds)
            context.Publish(new Refused(player, new TextKey("living.no.justHad")));
        else if (wallet.Balance(player) < DrinkMin) context.Publish(new Refused(player, Texts.NoMoney));
        else
        {
            var cost = (int)Math.Min(wallet.Balance(player), DrinkMin + context.Random.Below(DrinkMax - DrinkMin + 1));
            if (!Pay(player, cost, context)) return;
            state.DrinkAt = context.Tick;
            context.Publish(new HealPlayer(player, DrinkHeal));
            context.Publish(new DrinkServed(player, cost, DrinkHeal));
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        // a snack at the tobacconist is a stamp too
        if (happened is ItemBought b && b.Item.StartsWith("tabak_", StringComparison.Ordinal)) Stamp(b.Player);
    }

    public void Tick(SimContext context)
    {
        if (context.Tick % 30 != 0) return;
        foreach (var (player, state) in _players)
        {
            // while somebody sits in it, it waits until they get out
            if (state.Tractor is not { } tractor || context.Tick < state.TractorUntil || !Collect(tractor)) continue;
            state.Tractor = null;
            context.Publish(new TractorHireEnded(player, false));
        }
    }

    // the stamps and the tackle stay; the hired boat is in here too, so that every screen knows who has one (the
    // heist asks for it) and whoever takes over hosting still knows it. A hired tractor keeps its end time, or it would
    // stay in the world for good after a load.
    public JsonNode Save() => SaveJson.Players(_players, s =>
    {
        var o = new JsonObject { ["stamps"] = s.Stamps, ["rod"] = s.Rod, ["upgrades"] = s.Upgrades };
        if (s.Bait is not null) (o["bait"], o["bites"]) = (s.Bait, s.Bites);
        if (s.Boat is { } boat) o["boat"] = boat.Value;
        if (s.Tractor is { } tractor) (o["tractor"], o["until"]) = (tractor.Value, s.TractorUntil);
        return o;
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _players, o =>
    {
        var bait = SaveJson.String(o["bait"]) is { } b && Baits.ContainsKey(b) ? b : null;
        var bites = Math.Clamp(SaveJson.Int(o["bites"]), 0, BaitMax);
        return new State
        {
            Stamps = Math.Clamp(SaveJson.Int(o["stamps"]), 0, StampCard),
            Rod = SaveJson.String(o["rod"]) is { } r && Rods.Any(x => x.Id == r) ? r : "peur",
            Upgrades = Math.Clamp(SaveJson.Int(o["upgrades"]), 0, LineUpgrades),
            Bait = bites > 0 ? bait : null, Bites = bait is null ? 0 : bites,
            Boat = SaveJson.Long(o["boat"]) is > 0 and var boat ? new EntityId(boat) : null,
            Tractor = SaveJson.Long(o["tractor"]) is > 0 and var tractor ? new EntityId(tractor) : null,
            TractorUntil = SaveJson.Long(o["until"]),
        };
    });
}
