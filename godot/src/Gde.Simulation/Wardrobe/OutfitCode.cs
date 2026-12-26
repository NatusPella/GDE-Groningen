using System.Globalization;
using System.Text;

namespace Gde.Wardrobe;

/// <summary>
/// The compact outfit code of the JavaScript game. A worn map is slot -> piece, plus "hair" ("style.color") and "body".
/// </summary>
public sealed class OutfitCode(WardrobeCatalog catalog)
{
    private const string Digits = "0123456789abcdefghijklmnopqrstuvwxyz";
    public const int MaxLength = 80;

    public string Encode(IReadOnlyDictionary<string, string> worn)
    {
        var s = new StringBuilder("k").Append(catalog.Data.CodeVersion.ToString(CultureInfo.InvariantCulture));
        if (TryHair(worn.GetValueOrDefault("hair"), out var style, out var color))
            s.Append(Base36(Array.IndexOf(catalog.Hair.Styles, style), 2)).Append(Base36(Array.FindIndex(catalog.Hair.Colors, c => c.Id == color), 1));
        else s.Append("---");
        s.Append(Base36(Math.Max(0, Array.FindIndex(catalog.Hair.Bodies, b => b.Id == worn.GetValueOrDefault("body"))), 1));
        foreach (var slot in catalog.Data.Slots)
            if (catalog.TryPiece(worn.GetValueOrDefault(slot), out var p))
                s.Append(Base36(catalog.ItemIndex[p.Item.Id], 2)).Append(Base36(Array.FindIndex(catalog.Data.Palette, c => c.Id == p.Color), 2));
        return s.ToString();
    }

    public Dictionary<string, string>? Decode(string? code)
    {
        if (code is null || code.Length < 2 || code.Length > MaxLength || code[0] != 'k' || !char.IsAsciiDigit(code[1])) return null;
        var worn = new Dictionary<string, string>(StringComparer.Ordinal);
        var body = code[2..];
        if (code[1] == '2')
        {
            AddHair(worn, Parse(body, 0, 1), Parse(body, 1, 1));
            body = body.Length > 2 ? body[2..] : "";
        }
        else if (code[1] >= '3')
        {
            AddHair(worn, Parse(body, 0, 2), Parse(body, 2, 1));
            var b = Parse(body, 3, 1);
            if (b > 0 && b < catalog.Hair.Bodies.Length) worn["body"] = catalog.Hair.Bodies[b].Id;
            body = body.Length > 4 ? body[4..] : "";
        }
        for (var i = 0; i + 4 <= body.Length; i += 4)
        {
            var index = Parse(body, i, 2);
            var color = Parse(body, i + 2, 2);
            if (index < 0 || index >= catalog.Data.Items.Length || color < 0 || color >= catalog.Data.Palette.Length) continue;
            var item = catalog.Data.Items[index];
            var colorId = catalog.Data.Palette[color].Id;
            if (item.Colors.Contains(colorId)) worn[item.Slot] = $"{item.Id}.{colorId}";
        }
        return worn.Count > 0 ? worn : null;
    }

    /// <summary>Only a valid, short code of someone else passes.</summary>
    public string? Clean(string? code) => Decode(code) is null ? null : code;

    /// <summary>The starting clothes of a story hero are no choice of the player.</summary>
    public bool IsStartOutfit(string? code)
    {
        if (Decode(code) is not { } worn) return false;
        var canon = Encode(worn);
        foreach (var (hero, start) in catalog.Data.DefaultWorn)
            if (canon == Encode(new Dictionary<string, string>(start) { ["hair"] = catalog.Hair.DefaultHair[hero] })) return true;
        return false;
    }

    public bool TryHair(string? hair, out string style, out string color)
    {
        (style, color) = ("", "");
        if (hair is null) return false;
        var parts = hair.Split('.');
        if (parts.Length < 2 || !catalog.Hair.Styles.Contains(parts[0]) || catalog.HairColor(parts[1]) is null) return false;
        (style, color) = (parts[0], parts[1]);
        return true;
    }

    private void AddHair(Dictionary<string, string> worn, int style, int color)
    {
        if (style >= 0 && style < catalog.Hair.Styles.Length && color >= 0 && color < catalog.Hair.Colors.Length)
            worn["hair"] = $"{catalog.Hair.Styles[style]}.{catalog.Hair.Colors[color].Id}";
    }

    private static string Base36(int n, int length)
    {
        var s = "";
        do { s = Digits[n % 36] + s; n /= 36; } while (n > 0);
        return s.PadLeft(length, '0');
    }

    // like parseInt(text.substring, 36): the leading digits count, -1 when there are none
    private static int Parse(string text, int start, int length)
    {
        var value = -1;
        for (var i = start; i < start + length && i < text.Length; i++)
        {
            var d = Digits.IndexOf(char.ToLowerInvariant(text[i]));
            if (d < 0) break;
            value = Math.Max(value, 0) * 36 + d;
        }
        return value;
    }
}
