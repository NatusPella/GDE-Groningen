using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The credits and licences, scrollable with mouse, keys and pad.</summary>
public static class CreditsPage
{
    /// <param name="makersOnly">Only who made it and who helped.</param>
    public static Control Build(Texts texts, bool makersOnly = false)
    {
        var manifest = GamePaths.Asset("audio", "sfx", "manifest.json");
        var text = makersOnly ? Credits.Makers(key => texts[key])
            // the engine asks for its licence to travel with the game
            : Credits.Build(key => texts[key], File.Exists(manifest) ? File.ReadAllText(manifest) : null) + "\n\n" + Engine.GetLicenseText();
        var page = new RichTextLabel
        {
            Text = text,
            FocusMode = Control.FocusModeEnum.All,
            SizeFlagsVertical = Control.SizeFlags.ExpandFill,
            SizeFlagsHorizontal = Control.SizeFlags.ExpandFill,
        };
        page.AddThemeColorOverride("default_color", UiTheme.Ink);
        page.AddThemeFontSizeOverride("normal_font_size", makersOnly ? UiTheme.TextSize : UiTheme.HelpSize);
        return page;
    }
}
