using Gde.Settings;
using Godot;

namespace Gde.Game.Settings;

/// <summary>Puts the settings that the engine owns into effect. Mouse, HUD and minimap are read by their users.</summary>
public static class SettingsApplier
{
    public static void Apply(GameSettings settings, Window root)
    {
        var fullscreen = DisplayServer.WindowGetMode() == DisplayServer.WindowMode.Fullscreen;
        if (fullscreen != settings.Fullscreen)
            DisplayServer.WindowSetMode(settings.Fullscreen ? DisplayServer.WindowMode.Fullscreen : DisplayServer.WindowMode.Windowed);
        DisplayServer.WindowSetVsyncMode(settings.VSync ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled);
        AudioServer.SetBusVolumeDb(0, (float)Mathf.LinearToDb(Math.Max(settings.Volume, 0.0001)));
        root.ContentScaleFactor = (float)settings.UiScale;
    }
}
