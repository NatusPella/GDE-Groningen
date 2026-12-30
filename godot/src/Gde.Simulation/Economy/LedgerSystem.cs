using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

/// <summary>What one category of money brought and cost.</summary>
public readonly record struct LedgerLine(string Category, long In, long Out);

/// <summary>
/// The cash book (game/js/finance.js): every <see cref="MoneyChanged"/> per player, totals per category and the last
/// <see cref="Days"/> days. A day is a night of the clock, so it also turns while the story holds the calendar.
/// Multiplayer: each player has their own book, kept by the simulation; a guest reads it from the shared save.
/// </summary>
public sealed class LedgerSystem : ISystem
{
    public const int Days = 14, Week = 7;

    private sealed class Book
    {
        public readonly SortedDictionary<string, long> In = new(StringComparer.Ordinal), Out = new(StringComparer.Ordinal);
        public readonly SortedDictionary<int, (long In, long Out)> ByDay = [];
    }

    private readonly Dictionary<PlayerId, Book> _books = [];

    public string Key => "economy.ledger";

    /// <summary>The category of a reason; the Dutch name is "ledger.cat." + this.</summary>
    public static string Category(TextKey reason) => reason.Id switch
    {
        "economy.reason.job" or "economy.reason.career" or "economy.reason.premium" => "work",
        "economy.reason.sale" or "economy.reason.pawn" => "sale",
        "economy.reason.purchase" or "economy.reason.delivery" or "vehicle.msg.fuel_bought" => "shop",
        "economy.reason.repair" or "economy.reason.paint" or "parking.paid_reason" or "parking.garage_reason" => "vehicle",
        "economy.reason.fine" or "rage.paid" => "fine",
        "economy.reason.hospital" => "care",
        "economy.reason.house" or "economy.reason.land" or "economy.reason.lease" or "business.reason.premises" => "property",
        "economy.reason.farm" or "economy.reason.contract" or "business.reason.herd" => "farm",
        "map.travel.reason" or "transit.train.ticket" or "phone.taxi.reason" => "travel",
        var id when id.StartsWith("police.", StringComparison.Ordinal) => "fine",
        var id when id.StartsWith("business.", StringComparison.Ordinal) => "business",
        var id when id.StartsWith("football.", StringComparison.Ordinal) => "football",
        var id when id.StartsWith("wardrobe.", StringComparison.Ordinal) => "clothes",
        var id when id.StartsWith("multiplayer.", StringComparison.Ordinal) => "gift",
        var id when id.StartsWith("activities.", StringComparison.Ordinal) || id.StartsWith("craft.", StringComparison.Ordinal) => "leisure",
        _ => "other",
    };

    /// <summary>Totals since the start, largest first.</summary>
    public IReadOnlyList<LedgerLine> Totals(PlayerId player)
    {
        if (!_books.TryGetValue(player, out var book)) return [];
        return book.In.Keys.Union(book.Out.Keys)
            .Select(c => new LedgerLine(c, book.In.GetValueOrDefault(c), book.Out.GetValueOrDefault(c)))
            .OrderByDescending(l => l.In + l.Out).ThenBy(l => l.Category, StringComparer.Ordinal).ToList();
    }

    /// <summary>Money in and out over the last <paramref name="days"/> days, up to and including the night count <paramref name="today"/>.</summary>
    public (long In, long Out) Recent(PlayerId player, int today, int days)
    {
        (long In, long Out) sum = default;
        if (_books.TryGetValue(player, out var book))
            foreach (var (day, money) in book.ByDay)
                if (day > today - days && day <= today) sum = (sum.In + money.In, sum.Out + money.Out);
        return sum;
    }

    // the old cash book names its categories in Dutch (finance.js noteMoney); what has no category here is "other"
    private static string OldCategory(string name) => name switch
    {
        "Missies" or "Bijbaantjes" or "Vracht" => "work",
        "Verkoop" => "sale",
        "Winkels" or "Eten en drinken" or "Brandstof" => "shop",
        "Garage" or "Rijden" => "vehicle",
        "Boetes" => "fine",
        "Ziekenhuis" => "care",
        "Bezit" => "property",
        "Reizen" => "travel",
        "Snackketen" => "business",
        "Cadeaus" => "gift",
        "Vrije tijd" => "leisure",
        _ => "other",
    };

    /// <summary>
    /// The cash book of the JavaScript game (finance.js ledgerSave). Its totals are added once; its days move along so
    /// that its last day is today.
    /// </summary>
    public void Import(PlayerId player, JsonObject old, int today)
    {
        if (!_books.TryGetValue(player, out var book)) _books[player] = book = new Book();
        static double Number(JsonNode? node) => node is JsonValue v && v.TryGetValue(out double x) && double.IsFinite(x) ? Math.Clamp(x, 0, 1e12) : 0;
        static long Sum(JsonNode? node) => (long)((node as JsonObject)?.Sum(p => Number(p.Value)) ?? 0);
        foreach (var (side, map) in new[] { ("in", book.In), ("out", book.Out) })
            foreach (var (category, value) in (old["total"] as JsonObject)?[side] as JsonObject ?? [])
                if (Number(value) is >= 1 and var amount)
                    map[OldCategory(category)] = map.GetValueOrDefault(OldCategory(category)) + (long)amount;
        var shift = today - (int)Number(old["day"]);
        foreach (var day in (old["days"] as JsonArray ?? []).OfType<JsonObject>())
        {
            var at = (int)Number(day["day"]) + shift;
            var sum = (In: Sum(day["in"]), Out: Sum(day["out"]));
            if (at <= today && at > today - Days && sum != default) book.ByDay.TryAdd(at, sum);
        }
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not MoneyChanged { Delta: not 0 } m) return;
        var today = EconomyMath.PlayedDay(context.Tick);
        if (!_books.TryGetValue(m.Player, out var book)) _books[m.Player] = book = new Book();
        var (into, size) = m.Delta > 0 ? (book.In, m.Delta) : (book.Out, -m.Delta);
        var category = Category(m.Reason);
        into[category] = into.GetValueOrDefault(category) + size;
        // days of an older save were counted in nights and may lie ahead
        while (book.ByDay.Count > 0 && book.ByDay.Keys.Last() > today) book.ByDay.Remove(book.ByDay.Keys.Last());
        var day = book.ByDay.GetValueOrDefault(today);
        book.ByDay[today] = m.Delta > 0 ? (day.In + size, day.Out) : (day.In, day.Out + size);
        while (book.ByDay.Count > Days) book.ByDay.Remove(book.ByDay.Keys.First());
    }

    public JsonNode Save()
    {
        return SaveJson.Players(_books, book =>
        {
            var days = new JsonObject();
            foreach (var (day, money) in book.ByDay)
                days[day.ToString(CultureInfo.InvariantCulture)] = new JsonObject { ["in"] = money.In, ["out"] = money.Out };
            return new JsonObject { ["in"] = Map(book.In), ["out"] = Map(book.Out), ["days"] = days };
        });

        static JsonObject Map(SortedDictionary<string, long> map) =>
            new(map.Select(p => KeyValuePair.Create(p.Key, (JsonNode?)JsonValue.Create(p.Value))));
    }

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _books, o =>
    {
        var book = new Book();
        foreach (var (category, value) in o["in"] as JsonObject ?? []) book.In[category] = Math.Max(0, SaveJson.Long(value));
        foreach (var (category, value) in o["out"] as JsonObject ?? []) book.Out[category] = Math.Max(0, SaveJson.Long(value));
        foreach (var (key, value) in o["days"] as JsonObject ?? [])
            if (int.TryParse(key, CultureInfo.InvariantCulture, out var day) && value is JsonObject money)
                book.ByDay[day] = (Math.Max(0, SaveJson.Long(money["in"])), Math.Max(0, SaveJson.Long(money["out"])));
        while (book.ByDay.Count > Days) book.ByDay.Remove(book.ByDay.Keys.First());
        return book;
    });

    public void Reset() => _books.Clear();
}
