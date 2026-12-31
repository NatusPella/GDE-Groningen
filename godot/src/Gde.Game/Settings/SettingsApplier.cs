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
        Screen(settings);
        DisplayServer.WindowSetVsyncMode(settings.VSync ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled);
        Fit(settings, root);
    }

    /// <summary>
    /// The game starts on the whole screen; a player may choose a window, a phone has none (and leaving full screen
    /// there brings the system bars back). Test, picture and bot runs keep the window they were given.
    /// </summary>
    public static void Screen(GameSettings settings)
    {
        var phone = OS.HasFeature("mobile");
        if (OS.HasFeature("quest") || !phone && (MouseGrab.Automated || OS.GetCmdlineArgs().Any(a => a is "--windowed" or "-w" or "--position" or "--resolution"))) return;
        var full = DisplayServer.WindowGetMode() is DisplayServer.WindowMode.Fullscreen or DisplayServer.WindowMode.ExclusiveFullscreen;
        // on a phone always again: the system may have brought its bars back
        if (phone) DisplayServer.WindowSetMode(DisplayServer.WindowMode.Fullscreen);
        else if (full == settings.Windowed)
            DisplayServer.WindowSetMode(settings.Windowed ? DisplayServer.WindowMode.Windowed : DisplayServer.WindowMode.Fullscreen);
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
