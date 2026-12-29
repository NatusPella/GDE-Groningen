using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

// The housing market (game/js/woningaanbod.js, woningmarkt.js). Multiplayer: the offer of a building is computed
// from the building itself, so every peer sees the same board; contracts, rent and money are each player's own.
// Nobody has a host right over another's home. Failing to pay only ends the contract: no debt, no fine.

public sealed record RentHomeCommand(PlayerId Player, string Key) : ICommand;
public sealed record BuyListedHomeCommand(PlayerId Player, string Key) : ICommand;
public sealed record CancelRentCommand(PlayerId Player, string Key) : ICommand;
public sealed record SellListedHomeCommand(PlayerId Player, string Key) : ICommand;
public sealed record MoveIntoCommand(PlayerId Player, string Key) : ICommand;

public sealed record HomeRented(PlayerId Player, string Key, long PerDay) : IEvent;
public sealed record HomeListedBought(PlayerId Player, string Key, long Price) : IEvent;
public sealed record HomeEnded(PlayerId Player, string Key, bool Unpaid) : IEvent;
public sealed record RentPaid(PlayerId Player, long Amount) : IEvent;
/// <summary>Tomorrow's rent is more than the player has: the contract ends then.</summary>
public sealed record RentShort(PlayerId Player, long PerDay) : IEvent;

/// <summary>What one building is offered for. Type is the type of the building in the map.</summary>
public sealed record HomeOffer(string Key, bool ForRent, string Type, string District, int M2, int Rooms, long Price, long RentPerDay, double X, double Y);

public sealed record HomeContract(bool Rented, long Amount, long Since, double X, double Y);

public static class HomeOffers
{
    public const string StartPrefix = "start:";
    private const int PerM2 = 300, UnitM2 = 150, MaxFloors = 2;
    private const double RentRate = 0.0015;

    private static readonly HashSet<string> Dwellings = new(StringComparer.Ordinal)
        { "house", "apartments", "terrace", "detached", "semidetached_house", "residential", "bungalow", "dormitory", "yes" };

    private static readonly Dictionary<string, int> MaxM2 = new(StringComparer.Ordinal)
        { ["terrace"] = 150, ["semidetached_house"] = 190, ["house"] = 220, ["residential"] = 220, ["yes"] = 220, ["detached"] = 260, ["bungalow"] = 200 };

    /// <summary>A fixed number from 0 to 1 for a building and a purpose, the same on every machine.</summary>
    private static double Hash(string salt, long id)
    {
        var h = 2166136261u;
        foreach (var c in salt) h = (h ^ c) * 16777619u;
        foreach (var c in id.ToString(CultureInfo.InvariantCulture)) h = (h ^ c) * 16777619u;
        h ^= h >> 13;
        h *= 0x5bd1e995u;
        h ^= h >> 15;
        return h / 4294967296.0;
    }

    private static long Round(double value, int step) => (long)Math.Floor(value / step + 0.5) * step;

    /// <summary>The offer of a building, or null when nobody lives in it.</summary>
    public static HomeOffer? For(long building, string type, double footprintM2, double height, string district, double x, double y, double factor = 1)
    {
        if (!Dwellings.Contains(type)) return null;
        var flat = type is "apartments" or "dormitory";
        var units = Math.Max(1, (int)Math.Floor(footprintM2 / UnitM2 + 0.5));
        var floors = Math.Clamp((int)Math.Floor(height / 3 + 0.5), 1, MaxFloors);
        var m2 = flat ? (int)Math.Floor(45 + 50 * Hash("aanbod-flat-m2", building) + 0.5)
            : (int)Math.Floor(Math.Clamp(footprintM2 / units * floors, 45, MaxM2.GetValueOrDefault(type, 220)) + 0.5);
        var price = Math.Max(2000, Round(m2 * PerM2 * factor * (0.9 + 0.2 * Hash("aanbod-prijs", building)), 50));
        var rent = Hash("aanbod-modus", building) < (flat ? 0.7 : 0.35);
        return new HomeOffer(building.ToString(CultureInfo.InvariantCulture), rent, type, district.Trim(), m2,
            Math.Clamp((int)Math.Floor(m2 / 35.0 + 0.5), 1, 8), price, Round(price * RentRate, 1), x, y);
    }

    /// <summary>The four flats of the start, offered for rent at the price of the choice card.</summary>
    public static HomeOffer Start(StartHomeDef home) => new(StartPrefix + home.Id, true, "apartments", "Paddepoel", 55 + home.Rooms * 10, home.Rooms,
        Round(home.Rent / RentRate, 50), home.Rent, 0, 0);
}

public sealed class HousingSystem(HomeCatalog catalog, WalletSystem wallet) : ISystem
{
    public const int MaxContracts = 40, CatchUpDays = 30;
    public const double SellShare = 0.9;
    /// <summary>How far from the building the board still sells it.</summary>
    public const double BoardReach = 850;

    private sealed class State
    {
        public readonly Dictionary<string, HomeContract> Homes = new(StringComparer.Ordinal);
        public string? Main;
        public long? Day;
    }

    private readonly Dictionary<PlayerId, State> _players = [];

    public string Key => "economy.housing";

    /// <summary>The offer of a building id; set by the game, which knows the buildings.</summary>
    public Func<long, HomeOffer?> OfferOfBuilding { get; set; } = static _ => null;

    public HomeOffer? Offer(string key)
    {
        if (key.StartsWith(HomeOffers.StartPrefix, StringComparison.Ordinal))
        {
            var id = key[HomeOffers.StartPrefix.Length..];
            foreach (var home in catalog.StartHomes)
                if (home.Id == id) return HomeOffers.Start(home);
            return null;
        }
        if (Tower.Parse(key) is { } flat) return Tower.Offer(flat);
        return long.TryParse(key, CultureInfo.InvariantCulture, out var building) ? OfferOfBuilding(building) : null;
    }

    public IReadOnlyDictionary<string, HomeContract> Of(PlayerId player) =>
        _players.TryGetValue(player, out var s) ? s.Homes : System.Collections.ObjectModel.ReadOnlyDictionary<string, HomeContract>.Empty;

    public string? MainHome(PlayerId player) => _players.TryGetValue(player, out var s) ? s.Main : null;

    public static long SaleValue(HomeContract c) => (long)Math.Floor(c.Amount * SellShare + 0.5);

    private State Get(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var s)) _players[player] = s = new State();
        return s;
    }

    private static long DayOf(SimContext context) => EconomyMath.PlayedDay(context.Tick);

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case RentHomeCommand c: Take(c.Player, c.Key, true, context); break;
            case BuyListedHomeCommand c: Take(c.Player, c.Key, false, context); break;
            case CancelRentCommand c: End(c.Player, c.Key, rented: true, context); break;
            case SellListedHomeCommand c: End(c.Player, c.Key, rented: false, context); break;
            case MoveIntoCommand c:
                if (_players.TryGetValue(c.Player, out var s) && s.Homes.ContainsKey(c.Key)) s.Main = c.Key;
                else context.Publish(new Refused(c.Player, Texts.NotOwned));
                break;
        }
    }

    private void Take(PlayerId player, string key, bool rent, SimContext context)
    {
        if (Offer(key) is not { } offer || offer.ForRent != rent) context.Publish(new Refused(player, Texts.Unknown));
        else if (Of(player).ContainsKey(key)) context.Publish(new Refused(player, Texts.Owned));
        else if (Of(player).Count >= MaxContracts) context.Publish(new Refused(player, Texts.Full));
        else if (!key.StartsWith(HomeOffers.StartPrefix, StringComparison.Ordinal)
                 && context.Find(player) is { } who && who.Position.DistanceTo(new WorldPos(offer.X, offer.Y, who.Position.Height)) > BoardReach)
            context.Publish(new Refused(player, Texts.Unknown));
        else
        {
            var amount = rent ? offer.RentPerDay : offer.Price;
            if (!wallet.TrySpend(player, amount, rent ? Texts.Lease : Texts.House, context))
            {
                context.Publish(new Refused(player, Texts.NoMoney));
                return;
            }
            var state = Get(player);
            state.Homes[key] = new HomeContract(rent, amount, DayOf(context), offer.X, offer.Y);
            state.Day ??= DayOf(context);
            state.Main ??= key;
            context.Publish(rent ? new HomeRented(player, key, amount) : new HomeListedBought(player, key, amount));
        }
    }

    private void End(PlayerId player, string key, bool rented, SimContext context)
    {
        if (!_players.TryGetValue(player, out var s) || !s.Homes.TryGetValue(key, out var c) || c.Rented != rented)
        {
            context.Publish(new Refused(player, Texts.NotOwned));
            return;
        }
        Remove(s, key);
        if (!rented) wallet.Earn(player, SaleValue(c), Texts.Sale, context);
        context.Publish(new HomeEnded(player, key, false));
    }

    private static void Remove(State s, string key)
    {
        s.Homes.Remove(key);
        if (s.Main != key) return;
        // a home of one's own before a rented one
        s.Main = s.Homes.OrderBy(h => h.Value.Rented).ThenBy(h => h.Key, StringComparer.Ordinal).Select(h => h.Key).FirstOrDefault();
    }

    public void Tick(SimContext context)
    {
        // once a second is plenty for a daily rent, and nothing is allocated on a day that is already paid
        if (context.Tick % 30 != 0) return;
        var today = DayOf(context);
        foreach (var (player, state) in _players)
        {
            // a save from before days of play starts counting today
            state.Day ??= today;
            if (state.Day is not { } paid || paid >= today || context.Find(player) is not { Connected: true }) continue;
            Charge(player, state, Math.Max(paid, today - CatchUpDays), today, context);
        }
    }

    private void Charge(PlayerId player, State state, long from, long today, SimContext context)
    {
        long total = 0;
        var order = state.Homes.Where(h => h.Value.Rented).OrderBy(h => h.Value.Since).ThenBy(h => h.Key, StringComparer.Ordinal).ToList();
        for (var day = from + 1; day <= today; day++)
            foreach (var (key, c) in order)
            {
                // the day of signing is already paid
                // a day of signing in the old numbering of nights lies in the future and is ignored
                if (c.Since >= day && c.Since <= today || !state.Homes.ContainsKey(key)) continue;
                if (wallet.TrySpend(player, c.Amount, Texts.Lease, context)) total += c.Amount;
                else
                {
                    Remove(state, key);
                    context.Publish(new HomeEnded(player, key, true));
                }
            }
        state.Day = today;
        if (total > 0) context.Publish(new RentPaid(player, total));
        // a lease ends without warning the day it cannot be paid: say so the day before
        long due = 0;
        foreach (var c in state.Homes.Values)
            if (c.Rented) due += c.Amount;
        if (due > wallet.Balance(player)) context.Publish(new RentShort(player, due));
    }

    /// <summary>A contract of an old game (woningmarkt.js). Never takes anything away.</summary>
    public void Import(PlayerId player, string key, HomeContract contract, bool main)
    {
        var state = Get(player);
        if (key.Length is 0 or > 40 || contract.Amount <= 0 || state.Homes.Count >= MaxContracts || !state.Homes.TryAdd(key, contract)) return;
        state.Day ??= contract.Since;
        if (main || state.Main is null) state.Main = key;
    }

    public JsonNode Save() => SaveJson.Players(_players, s =>
    {
        var homes = new JsonObject();
        foreach (var (key, c) in s.Homes.OrderBy(h => h.Key, StringComparer.Ordinal))
            homes[key] = new JsonObject { ["rent"] = c.Rented, ["amount"] = c.Amount, ["since"] = c.Since, ["x"] = c.X, ["y"] = c.Y };
        var o = new JsonObject { ["homes"] = homes };
        if (s.Main is not null) o["main"] = s.Main;
        if (s.Day is { } day) o["played"] = day;
        return o;
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _players, o =>
    {
        var s = new State { Day = o["played"] is null ? null : SaveJson.Long(o["played"]) };
        foreach (var (key, c) in o["homes"] as JsonObject ?? [])
            if (c is not null && SaveJson.Long(c["amount"]) > 0)
                s.Homes[key] = new HomeContract(SaveJson.Bool(c["rent"]), SaveJson.Long(c["amount"]), SaveJson.Long(c["since"]), SaveJson.Double(c["x"]), SaveJson.Double(c["y"]));
        s.Main = SaveJson.String(o["main"]) is { } main && s.Homes.ContainsKey(main) ? main : null;
        return s;
    });
}
