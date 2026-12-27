using System.Text;
using Gde.Core;
using Gde.Ui;
using Godot;


namespace Gde.Game.Ui;

/// <summary>The credits and licences, scrollable with mouse, keys and pad.</summary>
public static class CreditsPage
{
    public static Control Build(Texts texts)
    {
        var manifest = GamePaths.Asset("audio", "sfx", "manifest.json");
        var found = File.Exists(manifest);
        // CC BY asks for the names: say so loudly when a package lacks them
        if (!found) GD.PushError($"credits: no sound manifest: {manifest}");
        var text = Credits.Build(key => texts[key], found ? File.ReadAllText(manifest) : null);
        var others = ThirdParty();
        GD.Print($"credits: sound list {(found ? "found" : "missing")}, {others.Count} licence texts");
        var page = new RichTextLabel
        {
            // the engine asks for its licence to travel with the game, and so do the parts of others
            Text = string.Join("\n\n", [text, texts[new TextKey("credits.head.thirdparty")].ToUpperInvariant(), .. others, Engine.GetLicenseText(), EngineParts()]),
            FocusMode = Control.FocusModeEnum.All,
            SizeFlagsVertical = Control.SizeFlags.ExpandFill,
            SizeFlagsHorizontal = Control.SizeFlags.ExpandFill,
        };
        page.AddThemeColorOverride("default_color", UiTheme.Ink);
        page.AddThemeFontSizeOverride("normal_font_size", UiTheme.HelpSize);
        return page;
    }

    // licenses/ of the repository, or of the package where licenses.sh adds the texts of .NET
    private static List<string> ThirdParty()
    {
        var folder = GamePaths.Shared("licenses");
        if (!Directory.Exists(folder)) return [];
        return [.. Directory.EnumerateFiles(folder)
            .Where(f => Path.GetFileName(f) is var name && (name.StartsWith("MIT-") || name.StartsWith("OFL-") || name.StartsWith("dotnet-")))
            .Order(StringComparer.Ordinal)
            .Select(f => $"== {Path.GetFileNameWithoutExtension(f)} ==\n{File.ReadAllText(f)}")];
    }

    private static string EngineParts()
    {
        var text = new StringBuilder();
        foreach (var component in Engine.GetCopyrightInfo())
        {
            text.Append("\n\n").Append(component["name"].AsString());
            foreach (var part in component["parts"].AsGodotArray<Godot.Collections.Dictionary>())
            {
                foreach (var holder in part["copyright"].AsStringArray()) text.Append("\n© ").Append(holder);
                text.Append('\n').Append(part["license"].AsString());
            }
        }
        foreach (var (name, licence) in Engine.GetLicenseInfo())
            text.Append("\n\n== ").Append(name.AsString()).Append(" ==\n").Append(licence.AsString());
        return text.ToString();
    }
}
