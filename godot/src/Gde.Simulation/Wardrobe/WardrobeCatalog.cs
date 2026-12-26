using System.Text.Json;

namespace Gde.Wardrobe;

public sealed record PaletteColor(string Id, int Hex);

public sealed record ClothingItem(
    string Id, string Slot, string Kind, int Base, string Rarity, int Price, string[] Profiles, string[] Colors, bool Npc, bool Sport,
    Dictionary<string, double>? Advice = null, string? Prop = null, string? Fabric = null, string? Logo = null, int Heel = 0);

/// <summary>A fixed set of one hero (Char and Key filled), a look anyone can wear, or a story costume.</summary>
public sealed record ClothingSet(string Id, string[] Pieces, string? Char = null, string? Key = null, int? Price = null, int Stealth = 0);

/// <summary>A parsed piece such as "jack.blauw".</summary>
public readonly record struct Piece(ClothingItem Item, string Color, int Hex);

public sealed record HairColor(string Id, int Price, int? Hex = null);
public sealed record BodyType(string Id, string Build, double Bs, double Hs);
public sealed record HairGroup(string Id, string[] Styles);
public sealed record RoleEntry(string? Id, double Weight, string[]? Colors = null);
public sealed record RoleSet(string[] Pieces, double Weight);
public sealed record RolePool(Dictionary<string, RoleEntry[]>? Slots = null, RoleSet[]? Sets = null);
public sealed record KitLevel(string Id, string[] Shoe, string[] Patterns, string Number, bool Name, string Sponsor, double SponsorShare, bool Guards, bool Band, bool Keeper, bool Third);

public sealed record CatalogData(
    string[] Slots, string[] RequiredSlots, PaletteColor[] Palette, string[] Profiles, ClothingItem[] Items, string[] PieceOrder,
    ClothingSet[] Sets, ClothingSet[] Looks, ClothingSet[] StoryLooks, string[] DisguiseKeys, Dictionary<string, Dictionary<string, string>> DefaultWorn,
    Dictionary<string, JsonElement> KindLook, string[] AccessoryKinds, string[] RewardPieces, int ShopStock, double ShopRareChance, double SaleDiscount,
    int PresetCount, int PresetNameMax, int CodeVersion);

public sealed record HairData(
    string[] Styles, HairColor[] Colors, BodyType[] Bodies, JsonElement[][] NpcBody, JsonElement[][] NpcHair, JsonElement[][] NpcHairColors,
    Dictionary<string, string> DefaultHair, int StylePrice, int BaldPrice, HairGroup[] Groups, string[] PlayfulColors, string[] StyleReactions,
    int ReactionCount, Dictionary<string, int> CutLineCount);

public sealed record NpcData(
    Dictionary<string, RolePool> RolePools, string[] UniformRoles, Dictionary<string, string[]> Moods, Dictionary<string, JsonElement[][]> RoleMoods,
    double MoodWeight, double MoodAccent, Dictionary<string, JsonElement[][]> AreaRoles, Dictionary<string, Dictionary<string, double>> RoleBody,
    Dictionary<string, string> RoleAlias);

public sealed record KitData(
    KitLevel[] Levels, Dictionary<string, string> Divisions, string[] Colors, Dictionary<string, string> Pair, Dictionary<string, string> Patterns,
    string[] KeeperColors, string[] Sponsors, int[] SponsorColors);

public sealed record PlacesData(
    Dictionary<string, string> DistrictProfiles, int MatchingPieces, double ComplimentChance, Dictionary<string, string[]> Workwear,
    Dictionary<string, string> JobTrade, Dictionary<string, int> OutfitLineCounts);

/// <summary>The whole registry, read from data-src/wardrobe (exported from the JavaScript game).</summary>
public sealed class WardrobeCatalog
{
    private readonly Dictionary<string, ClothingItem> _items;
    private readonly Dictionary<string, Piece> _pieces = new(StringComparer.Ordinal);
    private readonly Dictionary<string, int> _pieceRank = new(StringComparer.Ordinal);

    private WardrobeCatalog(CatalogData data, HairData hair, NpcData npc, KitData kit, PlacesData places)
    {
        (Data, Hair, Npc, Kit, Places) = (data, hair, npc, kit, places);
        _items = data.Items.ToDictionary(i => i.Id, StringComparer.Ordinal);
        var hex = data.Palette.ToDictionary(c => c.Id, c => c.Hex, StringComparer.Ordinal);
        for (var i = 0; i < data.Items.Length; i++)
        {
            ItemIndex[data.Items[i].Id] = i;
            foreach (var color in data.Items[i].Colors) _pieces[$"{data.Items[i].Id}.{color}"] = new Piece(data.Items[i], color, hex[color]);
        }
        for (var i = 0; i < data.PieceOrder.Length; i++) _pieceRank[data.PieceOrder[i]] = i;
        RewardPieces = new HashSet<string>(data.RewardPieces, StringComparer.Ordinal);
        NpcHair = Weighted(hair.NpcHair);
        NpcHairColors = Weighted(hair.NpcHairColors);
        NpcBody = Weighted(hair.NpcBody);
        RoleMoods = npc.RoleMoods.ToDictionary(p => p.Key, p => Weighted(p.Value), StringComparer.Ordinal);
        AreaRoles = npc.AreaRoles.ToDictionary(p => p.Key, p => Weighted(p.Value), StringComparer.Ordinal);
        Check();
    }

    public CatalogData Data { get; }
    public HairData Hair { get; }
    public NpcData Npc { get; }
    public KitData Kit { get; }
    public PlacesData Places { get; }
    public Dictionary<string, int> ItemIndex { get; } = new(StringComparer.Ordinal);
    public HashSet<string> RewardPieces { get; }
    internal (string Id, double Weight)[] NpcHair { get; }
    internal (string Id, double Weight)[] NpcHairColors { get; }
    internal (string Id, double Weight)[] NpcBody { get; }
    internal Dictionary<string, (string Id, double Weight)[]> RoleMoods { get; }
    internal Dictionary<string, (string Id, double Weight)[]> AreaRoles { get; }

    public static WardrobeCatalog Load(string directory)
    {
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        T Read<T>(string file) => JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(directory, file)), options)
            ?? throw new InvalidDataException($"{file} is empty");
        return new WardrobeCatalog(Read<CatalogData>("catalog.json"), Read<HairData>("hair.json"), Read<NpcData>("npc.json"), Read<KitData>("kit.json"), Read<PlacesData>("places.json"));
    }

    public ClothingItem? Item(string id) => _items.GetValueOrDefault(id);
    public bool TryPiece(string? piece, out Piece result)
    {
        result = default;
        return piece is not null && _pieces.TryGetValue(piece, out result);
    }
    public bool Valid(string? piece) => piece is not null && _pieces.ContainsKey(piece);
    public string? SlotOf(string? piece) => TryPiece(piece, out var p) ? p.Item.Slot : null;
    public int Rank(string piece) => _pieceRank[piece];
    public int Price(string piece) => TryPiece(piece, out var p) ? p.Item.Price : 0;

    /// <summary>A set or look that can be worn from the wardrobe.</summary>
    public ClothingSet? Set(string id) => Array.Find(Data.Sets, s => s.Id == id) ?? Array.Find(Data.Looks, s => s.Id == id);
    public ClothingSet? SetByKey(string hero, string key) => Array.Find(Data.Sets, s => s.Char == hero && s.Key == key);
    public IEnumerable<ClothingSet> SetsFor(string hero) => Data.Sets.Where(s => s.Char == hero);
    public HairColor? HairColor(string id) => Array.Find(Hair.Colors, c => c.Id == id);
    public BodyType? Body(string? id) => Array.Find(Hair.Bodies, b => b.Id == id);

    private static (string, double)[] Weighted(JsonElement[][] list) => list.Select(e => (e[0].GetString()!, e[1].GetDouble())).ToArray();

    private void Check()
    {
        var sets = Data.Sets.Concat(Data.Looks).Concat(Data.StoryLooks).SelectMany(s => s.Pieces);
        var defaults = Data.DefaultWorn.Values.SelectMany(w => w.Values);
        var work = Places.Workwear.Values.SelectMany(w => w);
        var bad = sets.Concat(defaults).Concat(work).Concat(Data.RewardPieces).Where(p => !Valid(p)).ToList();
        if (bad.Count > 0) throw new InvalidDataException("unknown pieces: " + string.Join(", ", bad.Take(5)));
        if (Data.Items.Any(i => !Data.Slots.Contains(i.Slot))) throw new InvalidDataException("item in an unknown slot");
    }
}
