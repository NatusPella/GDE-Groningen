using System.Text.Json;
using Gde.Core;

namespace Gde.Wardrobe;

/// <summary>Who a player plays. Anita is the data id of Tessa, kept from the JavaScript game.</summary>
public enum Hero { Tammo, Anita }

public static class Heroes
{
    /// <summary>
    /// Whose closet dresses a hero on <paramref name="me"/>'s screen: my own if I play them, else that of the first
    /// other player who does, else mine (the companion).
    /// </summary>
    public static Gde.Core.PlayerId PlayedBy(Hero hero, Gde.Core.PlayerId me, Func<Gde.Core.PlayerId, Hero> played, IEnumerable<Gde.Core.PlayerId> present)
    {
        if (played(me) == hero) return me;
        foreach (var other in present.OrderBy(p => p.Value))
            if (other != me && played(other) == hero) return other;
        return me;
    }

    public static string Id(this Hero hero) => hero == Hero.Anita ? "anita" : "tammo";
    public static TextKey Name(this Hero hero) => new($"wardrobe.character.{hero.Id()}");
}

public sealed record ColorDef(string Id, int Hex)
{
    public TextKey Name => new($"wardrobe.color.{Id}");
}

/// <summary>One garment; a piece is "item.colour". Brand is an invented parody brand, or null. Npc items are never sold.</summary>
public sealed record ItemDef(string Id, string Slot, string Kind, int Price, string Rarity, string[] Profiles, string[] Colors, bool Npc, string? Brand)
{
    public TextKey Name => new($"wardrobe.item.{Id}.name");
    public TextKey Description => new($"wardrobe.item.{Id}.desc");
}

public sealed record SetDef(string Id, string Key, string? Character, int? Price, string[] Pieces, int Stealth, bool Story)
{
    public TextKey Name => new($"wardrobe.set.{Id.Replace(':', '.')}.name");
    public TextKey Description => new($"wardrobe.set.{Id.Replace(':', '.')}.desc");
}

public sealed record BrandDef(string Id, string Color);

public sealed record WardrobeRules(int ShopStock, double RareChance, double SaleDiscount, int PresetCount, int PresetNameMax,
    int HairStylePrice, int BaldPrice, int UndoSeconds, int StyleMatchPieces, double ComplimentChance);

public sealed record HairColorDef(string Id, int Price, int? Hex)
{
    public TextKey Name => new($"wardrobe.hair.color.{Id}");
}

public sealed record BodyDef(string Id, string Build, double Bs, double Hs)
{
    public TextKey Name => new($"wardrobe.body.{Id}");
}

public sealed record HairGroupDef(string Id, string[] Styles)
{
    public TextKey Name => new($"wardrobe.hair.group.{Id}");
}

/// <summary>A choice of the character creator. Options that are not drawn yet stay hidden.</summary>
public sealed record AppearanceOption(string Id, int? Hex, bool Drawn, string? Piece, bool Playful);
public sealed record AppearanceField(string Id, AppearanceOption[] Options);
public sealed record StartLook(string Id, Dictionary<string, string> Worn);

public sealed record AppearanceData(string[] HairStyles, HairGroupDef[] HairGroups, HairColorDef[] HairColors, string[] PlayfulColors, BodyDef[] Bodies,
    AppearanceField[] Fields, Dictionary<string, Dictionary<string, string>> Defaults, string[] StartColorSlots, Dictionary<string, StartLook[]> StartOutfits);

public sealed record ClothingData(string[] Slots, string[] RequiredSlots, ColorDef[] Palette, string[] Profiles, ItemDef[] Items, SetDef[] Sets,
    string[] Disguises, Dictionary<string, Dictionary<string, string>> DefaultWorn, Dictionary<string, string> DefaultHair, string[] Rewards,
    BrandDef[] Brands, int Slogans, Dictionary<string, string[]> Workwear, Dictionary<string, string> JobWear,
    Dictionary<string, string> Neighbourhoods, WardrobeRules Rules, Dictionary<string, string[]>? StartOwned = null);

/// <summary>A parsed piece: the garment and its colour.</summary>
public readonly record struct Piece(ItemDef Item, string Color);

/// <summary>All clothing, hair and appearance data from data-src/wardrobe. Read-only while playing.</summary>
public sealed class WardrobeCatalog
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
    };

    private readonly Dictionary<string, ItemDef> _items;
    private readonly Dictionary<string, SetDef> _sets;

    private WardrobeCatalog(ClothingData data, AppearanceData appearance)
    {
        Data = data;
        Appearance = appearance;
        _items = data.Items.ToDictionary(i => i.Id, StringComparer.Ordinal);
        _sets = data.Sets.ToDictionary(s => s.Id, StringComparer.Ordinal);
        foreach (var piece in data.Sets.SelectMany(s => s.Pieces)
                     .Concat(data.DefaultWorn.Values.SelectMany(w => w.Values))
                     .Concat(data.StartOwned?.Values.SelectMany(w => w) ?? [])
                     .Concat(data.Rewards)
                     .Concat(data.Workwear.Values.SelectMany(w => w))
                     .Concat(appearance.StartOutfits.Values.SelectMany(l => l).SelectMany(l => l.Worn.Values)))
            if (Parse(piece) is null) throw new InvalidDataException($"wardrobe: unknown piece '{piece}'");
    }

    public ClothingData Data { get; }

    /// <summary>What a character has in the wardrobe at the start without wearing it: the jacket stays indoors in summer.</summary>
    public IReadOnlyList<string> AtHome(Hero hero) => Data.StartOwned?.GetValueOrDefault(hero.Id()) ?? [];

    public AppearanceData Appearance { get; }
    public WardrobeRules Rules => Data.Rules;

    // style hints of the creator's filter: "v" or "m", then the field ("items", "haarstijl", "gezicht") and its ids
    private Dictionary<string, Dictionary<string, string[]>> _styles = [];

    /// <summary>"m" or "v" where a garment ("items"), hair style or beard is typically that; null for everybody's.
    /// Only a hint for a filter: everybody can wear everything.</summary>
    public string? StyleOf(string field, string id) => _styles.FirstOrDefault(s => s.Value.GetValueOrDefault(field)?.Contains(id) == true).Key;

    public static WardrobeCatalog Load(string directory)
    {
        T Get<T>(string file)
        {
            try { return JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(directory, file)), Options) ?? throw new InvalidDataException($"{file}: empty"); }
            catch (JsonException e) { throw new InvalidDataException($"{file}: {e.Message}", e); }
        }

        return new WardrobeCatalog(Get<ClothingData>("wardrobe.json"), Get<AppearanceData>("appearance.json"))
        {
            _styles = Get<Dictionary<string, Dictionary<string, string[]>>>("styles.json"),
        };
    }

    public ItemDef? Item(string id) => _items.GetValueOrDefault(id);
    public SetDef? Set(string id) => _sets.GetValueOrDefault(id);

    /// <summary>The set of this character with that key, else the set or look with that id.</summary>
    public SetDef? SetFor(Hero hero, string keyOrId) =>
        Data.Sets.FirstOrDefault(s => s.Character == hero.Id() && s.Key == keyOrId) ?? Set(keyOrId);

    /// <summary>"jack.blauw" to garment and colour; null when either is unknown.</summary>
    public Piece? Parse(string? piece)
    {
        var dot = piece?.IndexOf('.') ?? -1;
        if (dot < 1 || Item(piece![..dot]) is not { } item) return null;
        var color = piece[(dot + 1)..];
        return item.Colors.Contains(color) ? new Piece(item, color) : null;
    }

    public string? SlotOf(string? piece) => Parse(piece)?.Item.Slot;

    public HairColorDef? HairColor(string id) => Appearance.HairColors.FirstOrDefault(c => c.Id == id);

    /// <summary>"style.colour" split; null when either is unknown.</summary>
    public (string Style, string Color)? ParseHair(string? hair)
    {
        var parts = hair?.Split('.');
        return parts is [var style, var color] && Appearance.HairStyles.Contains(style) && HairColor(color) is not null ? (style, color) : null;
    }

    public bool IsBody(string? id) => Appearance.Bodies.Any(b => b.Id == id);

    public int HairStylePrice(string style) => style == "bald" ? Rules.BaldPrice : Rules.HairStylePrice;
}
