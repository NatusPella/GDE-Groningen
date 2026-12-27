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

    public bool Valid(string field, string value) => Values(field).Contains(value) || value.Length == 0;

    /// <summary>Back to standard is free; a replaced part gives half of its price back on the new one.</summary>
    public long Price(IReadOnlyDictionary<string, string> from, IReadOnlyDictionary<string, string> to)
    {
        long sum = 0;
        foreach (var field in Fields)
        {
            var before = from.GetValueOrDefault(field, "");
            var after = to.GetValueOrDefault(field, "");
            if (before == after) continue;
            var cost = PriceOf(field, after);
            if (cost > 0) sum += Math.Max(0, cost - PriceOf(field, before) / 2);
        }
        return sum;
    }
}

public sealed class LookSystem(LookCatalog catalog, EconomyCatalog economy, WalletSystem wallet, GarageSystem garage) : ISystem
{
    public const int Presets = 3;

    private sealed class Car
    {
        public Dictionary<string, string> Look = new(StringComparer.Ordinal);
        public readonly Dictionary<string, string>?[] Saved = new Dictionary<string, string>?[Presets];
    }

    private readonly Dictionary<PlayerId, Dictionary<string, Car>> _players = [];
    private static readonly IReadOnlyDictionary<string, string> Stock = new Dictionary<string, string>();

    public string Key => "economy.look";

    public LookCatalog Catalog => catalog;

    private Car? Find(PlayerId player, string vehicle) => _players.GetValueOrDefault(player)?.GetValueOrDefault(vehicle);

    /// <summary>Only the fields that differ from the standard.</summary>
    public IReadOnlyDictionary<string, string> Of(PlayerId player, string vehicle) => Find(player, vehicle)?.Look ?? Stock;

    public IReadOnlyDictionary<string, string>? Preset(PlayerId player, string vehicle, int slot) =>
        slot is >= 0 and < Presets ? Find(player, vehicle)?.Saved[slot] : null;

    private Car Get(PlayerId player, string vehicle)
    {
        if (!_players.TryGetValue(player, out var cars)) _players[player] = cars = new(StringComparer.Ordinal);
        if (!cars.TryGetValue(vehicle, out var car)) cars[vehicle] = car = new Car();
        return car;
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
        else
        {
            var price = catalog.Price(from, next);
            if (price > 0 && !wallet.TrySpend(player, price, Texts.Purchase, context))
            {
                context.Publish(new Refused(player, Texts.NoMoney));
                return;
            }
            Get(player, vehicle).Look = next;
            context.Publish(new LookChanged(player, vehicle, price));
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
        if (happened is VehicleRemoved r) _players.GetValueOrDefault(r.Player)?.Remove(r.Vehicle);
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

    public JsonNode Save() => SaveJson.Players(_players, cars =>
    {
        var result = new JsonObject();
        foreach (var (id, car) in cars.OrderBy(p => p.Key, StringComparer.Ordinal))
            result[id] = new JsonObject
            {
                ["look"] = Write(car.Look),
                ["presets"] = new JsonArray([.. car.Saved.Select(p => p is null ? null : (JsonNode)Write(p))]),
            };
        return result;
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _players, o =>
    {
        var cars = new Dictionary<string, Car>(StringComparer.Ordinal);
        foreach (var (id, node) in o)
        {
            if (node is not JsonObject state) continue;
            var car = new Car { Look = Read(state["look"]) };
            if (state["presets"] is JsonArray presets)
                for (var i = 0; i < Math.Min(Presets, presets.Count); i++)
                    if (presets[i] is not null) car.Saved[i] = Read(presets[i]);
            cars[id] = car;
        }
        return cars;
    });
}
