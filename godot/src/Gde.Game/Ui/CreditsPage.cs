using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The credits and licences, scrollable with mouse, keys and pad.</summary>
public static class CreditsPage
{
    public static Control Build(Texts texts)
    {
        var manifest = ProjectSettings.GlobalizePath("res://../../../game/audio/sfx/manifest.json");
        var text = Credits.Build(key => texts[key], File.Exists(manifest) ? File.ReadAllText(manifest) : null);
        // the engine asks for its licence to travel with the game
        var page = new RichTextLabel
        {
            Text = text + "\n\n" + Engine.GetLicenseText(),
            FocusMode = Control.FocusModeEnum.All,
            SizeFlagsVertical = Control.SizeFlags.ExpandFill,
            SizeFlagsHorizontal = Control.SizeFlags.ExpandFill,
        };
        page.AddThemeColorOverride("default_color", UiTheme.Ink);
        page.AddThemeFontSizeOverride("normal_font_size", UiTheme.HelpSize);
        return page;
    }
}
