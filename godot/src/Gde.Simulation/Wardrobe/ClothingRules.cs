namespace Gde.Wardrobe;

/// <summary>
/// Rules on a worn map: slot to piece, plus "hair" (style.colour) and "body". One piece per slot; a dress counts for shirt
/// and trousers, and a swimsuit needs no shirt over it; trousers and shoes can be swapped but not taken off; nobody goes out without shirt, jacket or dress.
/// </summary>
public static class ClothingRules
{
    public const string Hair = "hair", Body = "body", NormalBody = "gemiddeld";
    private static readonly string[] Cover = ["top", "outer"];

    public static bool HasTorso(IReadOnlyDictionary<string, string> worn) => worn.ContainsKey("top") || worn.ContainsKey("outer");

    private static bool IsDress(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn) =>
        worn.TryGetValue("top", out var top) && catalog.Parse(top)?.Item.Kind == "dress";

    /// <summary>A swimsuit sits in the place of the trousers and covers the trunk too; a shirt may go over it.</summary>
    public static bool OnePiece(IReadOnlyDictionary<string, string> worn) =>
        worn.GetValueOrDefault("bottom")?.StartsWith("badpak.", StringComparison.Ordinal) == true;

    /// <summary>Whether a shirt shows on the trunk: not with a dress, a swimsuit or only a jacket.</summary>
    public static bool WearsShirt(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn) =>
        worn.ContainsKey("top") && !IsDress(catalog, worn) && !OnePiece(worn);

    public static bool IsDressed(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn) =>
        (HasTorso(worn) || OnePiece(worn)) && (worn.ContainsKey("bottom") || IsDress(catalog, worn)) && worn.ContainsKey("shoes");

    /// <summary>Fills what is missing to go out from the start clothes of the character.</summary>
    public static Dictionary<string, string> EnsureDressed(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn, Hero hero)
    {
        var result = new Dictionary<string, string>(worn, StringComparer.Ordinal);
        var basis = catalog.Data.DefaultWorn[hero.Id()];
        if (!HasTorso(result) && !OnePiece(result)) result["top"] = basis.GetValueOrDefault("top", "tshirt.wit");
        if (!result.ContainsKey("bottom") && !IsDress(catalog, result)) result["bottom"] = basis["bottom"];
        if (!result.ContainsKey("shoes")) result["shoes"] = basis["shoes"];
        return result;
    }

    /// <summary>Whether all pieces are on at once.</summary>
    public static bool Wears(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn, IEnumerable<string> pieces) =>
        pieces.All(p => catalog.SlotOf(p) is { } slot && worn.GetValueOrDefault(slot) == p);

    /// <summary>The stealth bonus of the sets this character has on (the black incognito sets).</summary>
    public static int Stealth(WardrobeCatalog catalog, Hero hero, IReadOnlyDictionary<string, string> worn)
    {
        var stealth = 0;
        foreach (var set in catalog.Data.Sets)
            if (set.Stealth > stealth && set.Character == hero.Id() && Wears(catalog, worn, set.Pieces)) stealth = set.Stealth;
        return stealth;
    }

    private static bool WholeSet(WardrobeCatalog catalog, Hero hero, IReadOnlyDictionary<string, string> worn) =>
        catalog.Data.Sets.Any(s => !s.Story && (s.Character is null || s.Character == hero.Id()) && Wears(catalog, worn, s.Pieces));

    /// <summary>Wanted stars a change of clothes removes: only another shirt or jacket, or a whole set, is seen by the police.</summary>
    public static int DisguiseStars(WardrobeCatalog catalog, Hero hero, IReadOnlyDictionary<string, string> before, IReadOnlyDictionary<string, string> after)
    {
        var changed = Cover.Any(s => before.GetValueOrDefault(s) != after.GetValueOrDefault(s))
                      || (WholeSet(catalog, hero, after) && !WholeSet(catalog, hero, before));
        if (!changed) return 0;
        var stealth = Stealth(catalog, hero, after);
        return stealth > 0 ? stealth : 1;
    }

    /// <summary>Whether a saved outfit is what is worn now, hair and body included when the outfit knows them.</summary>
    public static bool Matches(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> saved, IReadOnlyDictionary<string, string> worn) =>
        catalog.Data.Slots.All(s => saved.GetValueOrDefault(s) == worn.GetValueOrDefault(s))
        && (!saved.TryGetValue(Hair, out var hair) || hair == worn.GetValueOrDefault(Hair))
        && (!saved.TryGetValue(Body, out var body) || body == worn.GetValueOrDefault(Body, NormalBody));

    /// <summary>The set or look that is worn as a whole ("set:boer", "look:agent"), or null (outfitreact.js). Sets go before looks.</summary>
    public static string? OutfitKey(WardrobeCatalog catalog, Hero hero, IReadOnlyDictionary<string, string> worn)
    {
        foreach (var set in catalog.Data.Sets)
            if (set.Character == hero.Id() && Wears(catalog, worn, set.Pieces)) return "set:" + set.Key;
        foreach (var look in catalog.Data.Sets)
            if (look.Character is null && !look.Story && Wears(catalog, worn, look.Pieces)) return "look:" + look.Id;
        return null;
    }

    private const double OutfitGreetShare = 0.55;
    private const int OutfitLines = 3;

    /// <summary>The text key of what a passer-by says about the set or look, or null (roll and pick 0..1).</summary>
    public static string? OutfitLine(string? outfit, double roll, double pick)
    {
        if (outfit is null || roll >= OutfitGreetShare) return null;
        // the lines of the newer looks are shared per department
        var name = outfit[(outfit.IndexOf(':') + 1)..];
        foreach (var group in (string[])["stud_", "bad_", "oud_", "sport_"])
            if (outfit.StartsWith("look:" + group, StringComparison.Ordinal)) name = group.TrimEnd('_');
        var line = Math.Min(OutfitLines - 1, (int)(Math.Clamp(pick, 0, 1) * OutfitLines));
        return $"outfit.{outfit[..outfit.IndexOf(':')]}.{name}.{line}";
    }

    /// <summary>
    /// The chance that somebody looks after you instead of greeting: a fake uniform at any hour, all black at night.
    /// </summary>
    public static double OutfitStare(string? outfit, double hour) =>
        outfit == "look:agent" ? 0.5 : outfit == "set:incognito" && (hour >= 21 || hour < 5) ? 0.4 : 0;

    /// <summary>The tabs of the closet and the shop (#1754): all clothes, or those for men, women or both.</summary>
    public static readonly string[] Cuts = ["alles", "heren", "dames", "uni"];

    /// <summary>
    /// Whether a garment hangs under this tab. It only sorts: everybody may wear everything. Dresses and skirts count
    /// as women's clothes, a jacket of a suit as men's, the rest is for both and shows in both.
    /// </summary>
    public static bool InCut(ItemDef item, string cut)
    {
        var own = item.Kind switch { "dress" or "skirt" => "dames", "blazer" => "heren", _ => "uni" };
        return cut == "alles" || own == cut || cut != "uni" && own == "uni";
    }

    /// <summary>Only what exists and sits in the right slot survives.</summary>
    public static Dictionary<string, string> Clean(WardrobeCatalog catalog, IEnumerable<KeyValuePair<string, string>> worn)
    {
        var result = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var (slot, value) in worn)
            if (slot == Hair ? catalog.ParseHair(value) is not null : slot == Body ? catalog.IsBody(value) : catalog.SlotOf(value) == slot)
                result[slot] = value;
        return result;
    }

    /// <summary>Clothes of the neighbourhood (#1671): how many worn pieces are of its department.</summary>
    public static int PiecesInStyle(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn, string? neighbourhood)
    {
        if (neighbourhood is null || !catalog.Data.Neighbourhoods.TryGetValue(neighbourhood, out var profile)) return 0;
        return worn.Count(w => catalog.Parse(w.Value)?.Item.Profiles.Contains(profile) == true);
    }

    /// <summary>The compliment a passer-by may give (roll 0..1), or null.</summary>
    public static Gde.Core.TextKey? Compliment(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn, string? neighbourhood, double roll) =>
        roll < catalog.Rules.ComplimentChance && PiecesInStyle(catalog, worn, neighbourhood) >= catalog.Rules.StyleMatchPieces
            ? new Gde.Core.TextKey($"wardrobe.compliment.{catalog.Data.Neighbourhoods[neighbourhood!]}")
            : null;
}
