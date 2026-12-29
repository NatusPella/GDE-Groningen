namespace Gde.Wardrobe;

/// <summary>
/// The compact codes of the JavaScript game, used over the network, for shared outfits and for saves: "k3..." for clothes,
/// hair and body; "u1..." for skin, length, eyes and the rest of the appearance. The catalogues are append-only.
/// </summary>
public static class Codes
{
    private const string Digits = "0123456789abcdefghijklmnopqrstuvwxyz";
    private const int OutfitMax = 80, AppearanceLength = 16;

    /// <summary>Order of the fields in an appearance code; hair style takes two characters.</summary>
    private static readonly string[] Fields = ["bouw", "lengte", "huid", "ogen", "sproeten", "lippen", "oogmakeup", "nagels", "ondertop", "onderbroek", "haarstijl", "haarkleur", "gezicht"];

    private static string Base36(int n, int width)
    {
        var s = "";
        do s = Digits[n % 36] + s;
        while ((n /= 36) > 0);
        return s.PadLeft(width, '0');
    }

    private static int Number(string s)
    {
        var n = 0;
        foreach (var c in s)
        {
            var d = Digits.IndexOf(c);
            if (d < 0) return -1;
            n = n * 36 + d;
        }
        return s.Length == 0 ? -1 : n;
    }

    private static T? At<T>(IReadOnlyList<T> list, int i) where T : class => i >= 0 && i < list.Count ? list[i] : null;

    public static string EncodeOutfit(WardrobeCatalog catalog, IReadOnlyDictionary<string, string> worn)
    {
        var a = catalog.Appearance;
        var s = "k3";
        s += catalog.ParseHair(worn.GetValueOrDefault(ClothingRules.Hair)) is { } hair
            ? Base36(Array.IndexOf(a.HairStyles, hair.Style), 2) + Base36(Array.FindIndex(a.HairColors, c => c.Id == hair.Color), 1)
            : "---";
        s += Base36(Math.Max(0, Array.FindIndex(a.Bodies, b => b.Id == worn.GetValueOrDefault(ClothingRules.Body))), 1);
        foreach (var slot in catalog.Data.Slots)
            if (catalog.Parse(worn.GetValueOrDefault(slot)) is { } p)
                s += Base36(Array.IndexOf(catalog.Data.Items, p.Item), 2) + Base36(Array.FindIndex(catalog.Data.Palette, c => c.Id == p.Color), 2);
        return s;
    }

    /// <summary>Null for a code that cannot be read; unknown numbers (newer catalogue) are skipped.</summary>
    public static Dictionary<string, string>? DecodeOutfit(WardrobeCatalog catalog, string? code)
    {
        if (code is null || code.Length < 2 || code.Length > OutfitMax || code[0] != 'k' || !char.IsAsciiDigit(code[1])) return null;
        var a = catalog.Appearance;
        var worn = new Dictionary<string, string>(StringComparer.Ordinal);
        var body = code[2..];

        void Hair(string style, string color)
        {
            if (At(a.HairStyles, Number(style)) is { } st && At(a.HairColors, Number(color)) is { } co) worn[ClothingRules.Hair] = $"{st}.{co.Id}";
        }

        if (code[1] == '2' && body.Length >= 2)
        {
            Hair(body[..1], body[1..2]);
            body = body[2..];
        }
        else if (code[1] >= '3' && body.Length >= 4)
        {
            Hair(body[..2], body[2..3]);
            if (At(a.Bodies, Number(body[3..4])) is { } b && b.Id != ClothingRules.NormalBody) worn[ClothingRules.Body] = b.Id;
            body = body[4..];
        }
        for (var i = 0; i + 4 <= body.Length; i += 4)
        {
            if (At(catalog.Data.Items, Number(body[i..(i + 2)])) is { } item && At(catalog.Data.Palette, Number(body[(i + 2)..(i + 4)])) is { } color
                && item.Colors.Contains(color.Id))
                worn[item.Slot] = $"{item.Id}.{color.Id}";
        }
        return worn.Count > 0 ? worn : null;
    }

    /// <summary>The start clothes of a story role are nobody's own choice: others then show the player's own figure.</summary>
    public static bool IsStartOutfit(WardrobeCatalog catalog, string code)
    {
        if (DecodeOutfit(catalog, code) is not { } worn) return false;
        var canonical = EncodeOutfit(catalog, worn);
        return catalog.Data.DefaultWorn.Any(d => canonical == EncodeOutfit(catalog,
            new Dictionary<string, string>(d.Value) { [ClothingRules.Hair] = catalog.Data.DefaultHair[d.Key] }));
    }

    private static AppearanceOption[] Options(WardrobeCatalog catalog, string field) => catalog.Appearance.Fields.First(f => f.Id == field).Options;

    public static string EncodeAppearance(WardrobeCatalog catalog, Appearance appearance)
    {
        var s = "u1";
        foreach (var field in Fields)
            s += Base36(Math.Max(0, Array.FindIndex(Options(catalog, field), o => o.Id == appearance[field])), field == "haarstijl" ? 2 : 1);
        return s;
    }

    /// <summary>Null for a code that cannot be read; what the code does not know keeps the default of the character.</summary>
    public static Appearance? DecodeAppearance(WardrobeCatalog catalog, string? code, Hero hero)
    {
        if (code is null || code.Length < AppearanceLength || code.Length > 40 || !code.StartsWith("u1", StringComparison.Ordinal) || code.Any(ch => !Digits.Contains(ch))) return null;
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        var at = 2;
        foreach (var field in Fields)
        {
            var width = field == "haarstijl" ? 2 : 1;
            if (At(Options(catalog, field), Number(code.Substring(at, width))) is { } option) values[field] = option.Id;
            at += width;
        }
        return Appearance.Clean(catalog, hero, values);
    }
}
