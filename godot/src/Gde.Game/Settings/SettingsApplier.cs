using Gde.Game.Ui;
using Gde.Settings;
using Gde.Ui;
using Godot;

namespace Gde.Game.Settings;

/// <summary>Puts the settings that the engine owns into effect. Sound goes through the audio director; HUD and minimap are read by their users.</summary>
public static class SettingsApplier
{
    public static void Apply(GameSettings settings, Window root)
    {
        var fullscreen = DisplayServer.WindowGetMode() == DisplayServer.WindowMode.Fullscreen;
        if (fullscreen != settings.Fullscreen)
            DisplayServer.WindowSetMode(settings.Fullscreen ? DisplayServer.WindowMode.Fullscreen : DisplayServer.WindowMode.Windowed);
        DisplayServer.WindowSetVsyncMode(settings.VSync ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled);
        Fit(settings, root);
    }

    /// <summary>After a change of the settings or the window size: the scale and the safe area.</summary>
    public static void Fit(GameSettings settings, Window root)
    {
        var factor = (float)ScreenLayout.ContentFactor(root.Size.X, root.Size.Y, settings.UiScale);
        if (!Mathf.IsEqualApprox(root.ContentScaleFactor, factor)) root.ContentScaleFactor = factor;
        SafeArea.Update(root, settings);
        UiTheme.UseText(root, (float)ScreenLayout.TextFactor(root.Size.X, root.Size.Y, settings.UiScale, settings.TextFactor));
    }
}
