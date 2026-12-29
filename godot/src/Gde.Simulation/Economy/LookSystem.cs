using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

// The look of an owned vehicle (game/js/vehiclelook.js, data-src/vehicles/look.json): finish, stripes, rims,
// spoiler, lights and so on, with three presets per vehicle. The body colour stays with the paint shop.
// Multiplayer: the look belongs to the owner, who pays; everyone gets the same events and saved state.

public sealed record SetLookCommand(PlayerId Player, string Vehicle, string Field, string Value) : ICommand;
public sealed record SaveLookPresetCommand(PlayerId Player, string Vehicle, int Slot) : ICommand;
public sealed record ApplyLookPresetCommand(PlayerId Player, string Vehicle, int Slot) : ICommand;

public sealed record LookChanged(PlayerId Player, string Vehicle, long Price) : IEvent;
public sealed record LookPresetSaved(PlayerId Player, string Vehicle, int Slot) : IEvent;
/// <summary>A look reached a star nobody of this player's cars had before; paid once.
/// Multiplayer: the owner of the car gets the stars and the money.</summary>
public sealed record LookStarsEarned(PlayerId Player, int Stars, long Reward) : IEvent;

/// <summary>Stars on your car (game/js/sterren.js): how much a look stands out, in half stars.</summary>
public static class LookStars
{
    public const int Most = 5;
    private static readonly long[] Rewards = [0, 0, 25, 50, 100, 200];

    /// <summary>0..1, out of the fields that differ from the standard (vehiclelook.js flashiness).</summary>
    public static double Flashiness(IReadOnlyDictionary<string, string> look)
    {
        var s = 0.0;
        if (look.ContainsKey("glow")) s += 0.25;
        if (look.TryGetValue("spoiler", out var spoiler)) s += spoiler == "gt" ? 0.2 : 0.12;
        if (look.ContainsKey("kit")) s += 0.15;
        if (look.ContainsKey("stripe")) s += 0.1;
        if (look.ContainsKey("decal")) s += 0.1;
        if (look.GetValueOrDefault("finish") is "pearl" or "metallic") s += 0.1;
        if (look.ContainsKey("rimStyle")) s += 0.08;
        if (look.ContainsKey("exhaust")) s += 0.05;
        return Math.Min(1, Math.Round(s, 2));
    }

    public static double Of(IReadOnlyDictionary<string, string> look) => Math.Round(Flashiness(look) * Most * 2, MidpointRounding.AwayFromZero) / 2;

    public static string Picture(double stars)
    {
        var full = (int)Math.Floor(stars);
        var half = stars - full >= 0.5 ? 1 : 0;
        return new string('★', full) + (half == 1 ? "½" : "") + new string('☆', Most - full - half);
    }

    public static long Reward(int before, int now)
    {
        long sum = 0;
        for (var k = before + 1; k <= Math.Min(Most, now); k++) sum += Rewards[k];
        return sum;
    }
}

public sealed record LookOption(string Id, int Price);
public sealed record LookCategory(string Id, string[] Fields);

public sealed record LookCatalog(string[] Fields, Dictionary<string, LookOption[]> Options, Dictionary<string, int> ColorPrice,
    Dictionary<string, string[]> Colors, Dictionary<string, string[]> Kinds, LookCategory[] Categories)
{
    public static LookCatalog Parse(string json) =>
        JsonSerializer.Deserialize<LookCatalog>(json, new JsonSerializerOptions
            { PropertyNameCaseInsensitive = true, RespectRequiredConstructorParameters = true, RespectNullableAnnotations = true })
        ?? throw new InvalidDataException("look.json: empty");

    // the order of the fields in a build code of the JavaScript game (vehiclelook.js lookCode)
    private static readonly string[] CodeChoices = ["finish", "stripe", "decal", "rimStyle", "rimSize", "tire", "spoiler", "kit",
        "diffuser", "roof", "lamps", "tint", "exhaust", "hanger", "awning", "display", "beacon", "air", "snackName"];
    private static readonly string[] CodeColors = ["color2", "rimColor", "lampColor", "glow"];
    private const string Digits = "0123456789abcdefghijklmnopqrstuvwxyz";

    /// <summary>A build code "L1..." of the old game; empty when it is not one. The number plate has no place here.</summary>
    public Dictionary<string, string> ParseOldCode(string? code)
    {
        var look = new Dictionary<string, string>(StringComparer.Ordinal);
        if (code is null || code.Length is < 2 or > 96 || !code.StartsWith("L1", StringComparison.Ordinal)) return look;
        var i = 2;
        void Choice(string field)
        {
            if (i >= code.Length) return;
            var index = Digits.IndexOf(code[i++]);
            var values = Values(field).ToList();
            if (index > 0 && index < values.Count) look[field] = values[index];
        }
        foreach (var field in CodeChoices) Choice(field);
        foreach (var field in CodeColors)
        {
            if (i >= code.Length) break;
            if (code[i] == '-') { i++; continue; }
            if (i + 6 > code.Length) break;
            var color = "#" + code.Substring(i, 6);
            if (Valid(field, color)) look[field] = color;
            i += 6;
        }
        if (i < code.Length && code[i] != '~') Choice("tow");
        return look;
    }

    public static LookCatalog Load(string directory) => Parse(File.ReadAllText(Path.Combine(directory, "look.json")));

    /// <summary>The kind of look a vehicle takes, or null when it cannot be changed.</summary>
    public static string? KindOf(VehicleDef v) => v.Kind switch
    {
        "heli" => null,
        "boat" => "boot",
        "bike" or "scooter" => "tweewieler",
        _ => v.Id.Contains("snackwagen", StringComparison.Ordinal) ? "snackwagen"
            : v.Id.Contains("bus", StringComparison.Ordinal) ? "bus"
            : v.Id.StartsWith("trekker", StringComparison.Ordinal) ? null : "auto",
    };

    public bool Fits(string kind, string field) => Kinds.TryGetValue(kind, out var fields) && fields.Contains(field);

    /// <summary>The choices of a field, the standard one first. For a colour the first is "" (none).</summary>
    public IEnumerable<string> Values(string field) =>
        Colors.TryGetValue(field, out var colors) ? colors.Prepend("") : Options.TryGetValue(field, out var o) ? o.Select(x => x.Id) : [];

    public bool IsStock(string field, string value) => value.Length == 0 || (Options.TryGetValue(field, out var o) && o[0].Id == value);

    public int PriceOf(string field, string value)
    {
        if (value.Length == 0) return 0;
        if (ColorPrice.TryGetValue(field, out var color)) return color;
        if (Options.TryGetValue(field, out var options))
            foreach (var o in options)
                if (o.Id == value) return o.Price;
        return 0;
    }

    public bool Valid(string field, string value) => value.Length == 0 || (field == "plate" ? value == PlateRules.Clean(value) : Values(field).Contains(value));

    public const int DealCount = 3;
    public const double DealDiscount = 0.25;

    /// <summary>The parts on offer today (tuningoffer.js): the same for everyone, another three every game day.</summary>
    public IReadOnlyList<(string Field, string Value)> Deals(int day)
    {
        var pool = new List<(string, string)>();
        foreach (var field in Fields)
            if (Options.TryGetValue(field, out var options))
                foreach (var o in options)
                    if (o.Price > 0) pool.Add((field, o.Id));
        var deals = new List<(string, string)>(DealCount);
        for (var n = 0; deals.Count < Math.Min(DealCount, pool.Count) && n < 60; n++)
        {
            // a fixed mix of the day and the draw: no random, so host and guest agree
            var mix = unchecked((uint)(day * 374761393 + n * 668265263));
            mix = unchecked((mix ^ (mix >> 13)) * 1274126177);
            var pick = pool[(int)((mix ^ (mix >> 16)) % (uint)pool.Count)];
            if (!deals.Contains(pick)) deals.Add(pick);
        }
        return deals;
    }

    public long DealPrice(string field, string value, int day) =>
        PriceOf(field, value) is var cost && cost > 0 && day > 0 && Deals(day).Contains((field, value))
            ? Math.Max(1, (long)Math.Round(cost * (1 - DealDiscount), MidpointRounding.AwayFromZero)) : PriceOf(field, value);

    /// <summary>Back to standard is free; a replaced part gives half of its price back on the new one.</summary>
    public long Price(IReadOnlyDictionary<string, string> from, IReadOnlyDictionary<string, string> to, int day = 0)
    {
        long sum = 0;
        foreach (var field in Fields)
        {
            var before = from.GetValueOrDefault(field, "");
            var after = to.GetValueOrDefault(field, "");
            if (before == after) continue;
            var cost = DealPrice(field, after, day);
            if (cost > 0) sum += Math.Max(0, cost - PriceOf(field, before) / 2);
        }
        return sum;
    }
}

public sealed class LookSystem(LookCatalog catalog, EconomyCatalog economy, WalletSystem wallet, GarageSystem garage) : ISystem
{
    public const int Presets = 3;

    /// <summary>The game day, for the offers of the workshop; without it there are none.</summary>
    public Func<int>? Day { get; set; }

    /// <summary>The level of the workshop at a spot; without it every workshop has everything.</summary>
    public Func<double, double, int>? Level { get; set; }

    private sealed class Car
    {
        public Dictionary<string, string> Look = new(StringComparer.Ordinal);
        public readonly Dictionary<string, string>?[] Saved = new Dictionary<string, string>?[Presets];
    }

    private sealed class Book
    {
        public Dictionary<string, Car> Cars = new(StringComparer.Ordinal);
        public int Stars;
    }

    private readonly Dictionary<PlayerId, Book> _players = [];
    private static readonly IReadOnlyDictionary<string, string> Stock = new Dictionary<string, string>();

    public string Key => "economy.look";

    public LookCatalog Catalog => catalog;

    private Car? Find(PlayerId player, string vehicle) => _players.GetValueOrDefault(player)?.Cars.GetValueOrDefault(vehicle);

    /// <summary>Only the fields that differ from the standard.</summary>
    public IReadOnlyDictionary<string, string> Of(PlayerId player, string vehicle) => Find(player, vehicle)?.Look ?? Stock;

    public IReadOnlyDictionary<string, string>? Preset(PlayerId player, string vehicle, int slot) =>
        slot is >= 0 and < Presets ? Find(player, vehicle)?.Saved[slot] : null;

    private Car Get(PlayerId player, string vehicle)
    {
        var cars = BookOf(player).Cars;
        if (!cars.TryGetValue(vehicle, out var car)) cars[vehicle] = car = new Car();
        return car;
    }

    private Book BookOf(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var book)) _players[player] = book = new Book();
        return book;
    }

    private void Stars(PlayerId player, IReadOnlyDictionary<string, string> look, SimContext context)
    {
        var book = BookOf(player);
        var now = (int)LookStars.Of(look);
        if (now <= book.Stars) return;
        var reward = LookStars.Reward(book.Stars, now);
        book.Stars = now;
        if (reward <= 0) return;
        wallet.Earn(player, reward, new TextKey("economy.stars.reason"), context);
        context.Publish(new LookStarsEarned(player, now, reward));
    }

    private string? Kind(PlayerId player, string vehicle) =>
        garage.Find(player, vehicle) is { Lost: false } && economy.Vehicles.TryGetValue(vehicle, out var def) ? LookCatalog.KindOf(def) : null;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case SetLookCommand c:
            {
                if (Kind(c.Player, c.Vehicle) is not { } kind || !catalog.Fits(kind, c.Field) || !catalog.Valid(c.Field, c.Value))
                {
                    context.Publish(new Refused(c.Player, Texts.Unknown));
                    return;
                }
                var next = new Dictionary<string, string>(Of(c.Player, c.Vehicle), StringComparer.Ordinal);
                if (catalog.IsStock(c.Field, c.Value)) next.Remove(c.Field);
                else next[c.Field] = c.Value;
                Change(c.Player, c.Vehicle, next, context);
                break;
            }
            case SaveLookPresetCommand c when c.Slot is >= 0 and < Presets:
                if (Kind(c.Player, c.Vehicle) is null) context.Publish(new Refused(c.Player, Texts.NotOwned));
                else
                {
                    var car = Get(c.Player, c.Vehicle);
                    car.Saved[c.Slot] = new(car.Look, StringComparer.Ordinal);
                    context.Publish(new LookPresetSaved(c.Player, c.Vehicle, c.Slot));
                }
                break;
            case ApplyLookPresetCommand c:
                if (Kind(c.Player, c.Vehicle) is null || Preset(c.Player, c.Vehicle, c.Slot) is not { } preset) context.Publish(new Refused(c.Player, Texts.NotOwned));
                else Change(c.Player, c.Vehicle, new(preset, StringComparer.Ordinal), context);
                break;
        }
    }

    private void Change(PlayerId player, string vehicle, Dictionary<string, string> next, SimContext context)
    {
        var from = Of(player, vehicle);
        if (from.Count == next.Count && next.All(p => from.GetValueOrDefault(p.Key) == p.Value)) context.Publish(new Refused(player, Texts.Owned));
        else if (context.Find(player)?.Position is { } at && (Level?.Invoke(at.X, at.Y) ?? GarageLevels.Most) is var level
            && next.FirstOrDefault(p => from.GetValueOrDefault(p.Key) != p.Value && !GarageLevels.Offers(level, catalog, p.Key, p.Value)).Key is not null)
            context.Publish(new Refused(player, new TextKey("economy.look.locked")));
        else
        {
            var price = catalog.Price(from, next, Day?.Invoke() ?? 0);
            if (price > 0 && !wallet.TrySpend(player, price, Texts.Purchase, context))
            {
                context.Publish(new Refused(player, Texts.NoMoney));
                return;
            }
            Get(player, vehicle).Look = next;
            context.Publish(new LookChanged(player, vehicle, price));
            Stars(player, next, context);
        }
    }

    /// <summary>The look and saved builds of a vehicle of the old game, only where nothing was chosen here.</summary>
    public void Import(PlayerId player, string vehicle, string? code, IEnumerable<string?> builds)
    {
        if (Kind(player, vehicle) is not { } kind) return;
        Dictionary<string, string> Fitting(string? text) =>
            catalog.ParseOldCode(text).Where(p => catalog.Fits(kind, p.Key)).ToDictionary(StringComparer.Ordinal);
        var look = Fitting(code);
        var saved = builds.Select(Fitting).Where(b => b.Count > 0).Take(Presets).ToList();
        if (look.Count == 0 && saved.Count == 0) return;
        var car = Get(player, vehicle);
        if (car.Look.Count == 0) car.Look = look;
        for (var i = 0; i < saved.Count; i++) car.Saved[i] ??= saved[i];
    }

    public void On(IEvent happened, SimContext context)
    {
        // a sold car takes its look and presets with it
        if (happened is VehicleRemoved r) _players.GetValueOrDefault(r.Player)?.Cars.Remove(r.Vehicle);
    }

    public void Tick(SimContext context) { }

    private static JsonObject Write(IReadOnlyDictionary<string, string> look)
    {
        var o = new JsonObject();
        foreach (var (field, value) in look.OrderBy(p => p.Key, StringComparer.Ordinal)) o[field] = value;
        return o;
    }

    private Dictionary<string, string> Read(JsonNode? node)
    {
        var look = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var (field, value) in node as JsonObject ?? [])
            if (SaveJson.String(value) is { } v && catalog.Fields.Contains(field) && catalog.Valid(field, v)) look[field] = v;
        return look;
    }

    private const string StarsKey = "_stars";

    public JsonNode Save() => SaveJson.Players(_players, book =>
    {
        var result = new JsonObject();
        if (book.Stars > 0) result[StarsKey] = book.Stars;
        foreach (var (id, car) in book.Cars.OrderBy(p => p.Key, StringComparer.Ordinal))
            result[id] = new JsonObject
            {
                ["look"] = Write(car.Look),
                ["presets"] = new JsonArray([.. car.Saved.Select(p => p is null ? null : (JsonNode)Write(p))]),
            };
        return result;
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _players, o =>
    {
        var book = new Book();
        if (o[StarsKey] is JsonValue stars && stars.TryGetValue(out int best)) book.Stars = Math.Clamp(best, 0, LookStars.Most);
        foreach (var (id, node) in o)
        {
            if (node is not JsonObject state) continue;
            var car = new Car { Look = Read(state["look"]) };
            if (state["presets"] is JsonArray presets)
                for (var i = 0; i < Math.Min(Presets, presets.Count); i++)
                    if (presets[i] is not null) car.Saved[i] = Read(presets[i]);
            book.Cars[id] = car;
        }
        return book;
    });
}
