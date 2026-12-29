using Godot;

namespace Gde.Game.Controls;

/// <summary>Loads the Kenney input fonts from the assets of the JavaScript game, once per set.</summary>
public static class KenneyFonts
{
    private static readonly Dictionary<string, (FontFile Font, Dictionary<string, string> Chars)?> Sets = [];

    public static (FontFile Font, string Char)? Get(Glyph glyph, PadLayout layout)
    {
        if (KenneyNames.Of(glyph, layout) is not var (set, name)) return null;
        if (!Sets.TryGetValue(set, out var loaded)) Sets[set] = loaded = Load(set);
        return loaded is { } l && l.Chars.TryGetValue(name, out var character) ? (l.Font, character) : null;
    }

    private static (FontFile, Dictionary<string, string>)? Load(string set)
    {
        var ttf = GamePaths.Asset("fonts", "input", $"input-{set}.ttf");
        var map = GamePaths.Asset("fonts", "input", $"input-{set}-map.txt");
        var font = new FontFile();
        if (!File.Exists(map) || font.LoadDynamicFont(ttf) != Error.Ok) return null;
        var chars = new Dictionary<string, string>();
        // "name: U+E004"
        foreach (var line in File.ReadLines(map))
            if (line.Split(": U+") is [var name, var code]) chars[name] = char.ConvertFromUtf32(Convert.ToInt32(code.Trim(), 16));
        return (font, chars);
    }
}
