using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

public enum CareKind { Insure, Uninsure, Ants, Wasps }

/// <summary>Care for the own parcels; an empty parcel means all of them.</summary>
public sealed record CareForLandCommand(PlayerId Player, CareKind Kind, string Parcel = "") : ICommand;

public sealed record LandCared(PlayerId Player, CareKind Kind, int Parcels, long Cost) : IEvent;
/// <summary>News about a district where the player has land.</summary>
public sealed record LandNews(PlayerId Player, LandEvent Kind, string District) : IEvent;
/// <summary>The night's account of the land: premiums paid and how many parcels are losing yield.</summary>
public sealed record HoldingReport(PlayerId Player, long Premiums, int Hit) : IEvent;

/// <summary>
/// Insurance and pest control per parcel (parcelcare.js), and the news of the land (bezitnews.js). Per player: a guest
/// only arranges and hears about their own parcels.
/// </summary>
public sealed class ParcelCareSystem(PropertySystem property, WalletSystem wallet) : ISystem
{
    public const int KeptNews = 5;

    private sealed class Care
    {
        public int Insured, Ants, Wasps;   // calendar days: insured from, treated up to and including
    }

    public sealed record News(int Day, LandEvent Kind, string District);

    private sealed class Book
    {
        public readonly Dictionary<string, Care> Parcels = new(StringComparer.Ordinal);
        public readonly List<News> Lines = [];
        public int PaidOn = -1;               // the day of play the premium was last paid
    }

    private readonly Dictionary<PlayerId, Book> _books = [];
    private int _day = 1;

    public string Key => "economy.care";

    private Book Get(PlayerId player)
    {
        if (!_books.TryGetValue(player, out var b)) _books[player] = b = new Book();
        return b;
    }

    private Care? Find(PlayerId player, string parcel) => _books.TryGetValue(player, out var b) ? b.Parcels.GetValueOrDefault(parcel) : null;

    public IReadOnlyList<News> Lines(PlayerId player) => _books.TryGetValue(player, out var b) ? b.Lines : [];

    public bool Insured(PlayerId player, string parcel) => Find(player, parcel) is { Insured: > 0 };

    public bool Treated(PlayerId player, string parcel, bool wasps) => Find(player, parcel) is { } c && _day <= (wasps ? c.Wasps : c.Ants);

    /// <summary>The share of the yield that is left on a parcel today: 1 when nothing goes on.</summary>
    public double Yield(PlayerId player, string parcel)
    {
        if (property.Land(parcel) is not { } land) return 1;
        var c = Find(player, parcel);
        return 1 - LandEvents.Loss(land.District, land.Kind, _day, c is { Insured: > 0 } && _day >= c.Insured, c is not null && _day <= c.Ants, c is not null && _day <= c.Wasps);
    }

    /// <summary>What it costs now to treat one parcel; 0 when the pest does not live on that kind of land.</summary>
    public long Cost(string parcel, CareKind kind) => property.Land(parcel) is not { } land ? 0 : kind switch
    {
        CareKind.Ants when land.Kind is "a" or "w" => (long)Math.Round(land.Ha * LandEvents.AntCostPerHa),
        CareKind.Wasps when land.Kind == "b" => LandEvents.WaspNestCost,
        _ => 0,
    };

    public long Premium(string parcel) => property.Land(parcel) is { } land ? (long)Math.Round(land.Ha * LandEvents.PremiumPerHaDay) : 0;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not CareForLandCommand c) return;
        _day = context.Clock?.Day ?? _day;
        int done = 0, short_ = 0;
        long cost = 0;
        foreach (var parcel in property.ParcelsOf(c.Player).Order(StringComparer.Ordinal).ToArray())
        {
            if (c.Parcel.Length > 0 && parcel != c.Parcel) continue;
            var care = Find(c.Player, parcel) ?? new Care();
            if (c.Kind == CareKind.Insure && care.Insured == 0) care.Insured = _day + LandEvents.InsuranceDelay;
            else if (c.Kind == CareKind.Uninsure && care.Insured > 0) care.Insured = 0;
            else if (c.Kind is CareKind.Ants or CareKind.Wasps)
            {
                var price = Cost(parcel, c.Kind);
                // it can be renewed on its last day
                if (price == 0 || (c.Kind == CareKind.Ants ? care.Ants : care.Wasps) > _day) continue;
                if (!wallet.TrySpend(c.Player, price, Texts.Land, context)) { short_++; continue; }
                cost += price;
                if (c.Kind == CareKind.Ants) care.Ants = _day + LandEvents.TreatDays - 1;
                else care.Wasps = _day + LandEvents.TreatDays - 1;
            }
            else continue;
            Get(c.Player).Parcels[parcel] = care;
            done++;
        }
        if (done == 0) context.Publish(new Refused(c.Player, short_ > 0 ? Texts.NoMoney : Texts.Unknown));
        else context.Publish(new LandCared(c.Player, c.Kind, done, cost));
    }

    public void Tick(SimContext context)
    {
        if (context.Clock is { } clock) _day = clock.Day;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not NightPassed) return;
        _day = context.Clock?.Day ?? _day + 1;
        foreach (var player in context.Players)
        {
            if (!player.Connected) continue;
            var owned = property.ParcelsOf(player.Id).Order(StringComparer.Ordinal).ToArray();
            if (owned.Length == 0) continue;
            // the premium is due once per day of play, however many nights are slept in it
            var book = Get(player.Id);
            var due = EconomyMath.PlayedDay(context.Tick) != book.PaidOn;
            long premiums = 0;
            var hit = 0;
            foreach (var parcel in owned)
            {
                if (due && Find(player.Id, parcel) is { Insured: > 0 } c && _day >= c.Insured) premiums += Premium(parcel);
                if (Yield(player.Id, parcel) < 1) hit++;
            }
            if (premiums > 0)
            {
                premiums = wallet.Charge(player.Id, premiums, Texts.Land, context);
                book.PaidOn = EconomyMath.PlayedDay(context.Tick);
            }
            foreach (var district in owned.Select(p => property.Land(p)?.District).OfType<string>().Distinct().Order(StringComparer.Ordinal))
                foreach (var e in Enum.GetValues<LandEvent>())
                {
                    if (LandEvents.Active(e, district, _day) is not { First: true }) continue;
                    var lines = Get(player.Id).Lines;
                    lines.Insert(0, new News(_day, e, district));
                    if (lines.Count > KeptNews) lines.RemoveAt(KeptNews);
                    context.Publish(new LandNews(player.Id, e, district));
                }
            if (premiums > 0 || hit > 0) context.Publish(new HoldingReport(player.Id, premiums, hit));
        }
    }

    public JsonNode Save()
    {
        var result = SaveJson.Players(_books, b =>
        {
            var parcels = new JsonObject();
            foreach (var (id, c) in b.Parcels.OrderBy(x => x.Key, StringComparer.Ordinal)) parcels[id] = new JsonArray(c.Insured, c.Ants, c.Wasps);
            return new JsonObject { ["paid"] = b.PaidOn, ["parcels"] = parcels, ["news"] = new JsonArray([.. b.Lines.Select(n => (JsonNode)new JsonArray(n.Day, (int)n.Kind, n.District))]) };
        });
        return result;
    }

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _books, o =>
    {
        var book = new Book { PaidOn = SaveJson.Int(o["paid"], -1) };
        foreach (var (id, node) in o["parcels"] as JsonObject ?? [])
            if (node is JsonArray { Count: 3 } a)
                book.Parcels[id] = new Care { Insured = SaveJson.Int(a[0]), Ants = SaveJson.Int(a[1]), Wasps = SaveJson.Int(a[2]) };
        foreach (var n in (o["news"] as JsonArray ?? []).OfType<JsonArray>().Take(KeptNews))
            if (n.Count == 3 && Enum.IsDefined((LandEvent)SaveJson.Int(n[1])))
                book.Lines.Add(new News(SaveJson.Int(n[0]), (LandEvent)SaveJson.Int(n[1]), SaveJson.String(n[2]) ?? ""));
        return book;
    });
}
