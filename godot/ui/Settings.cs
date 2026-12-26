using Godot;

// Player settings in user://settings.cfg, applied at once. Per player, never shared.
public static class Settings
{
    private const string Path = "user://settings.cfg";
    private static ConfigFile _file;

    private static ConfigFile File
    {
        get
        {
            if (_file != null) return _file;
            _file = new ConfigFile();
            _file.Load(Path); // a missing file means the defaults
            return _file;
        }
    }

    public static bool Fullscreen { get => Get("fullscreen", false); set => Set("fullscreen", value); }
    public static bool VSync { get => Get("vsync", true); set => Set("vsync", value); }
    public static bool Minimap { get => Get("minimap", true); set => Set("minimap", value); }
    public static float Volume { get => Get("volume", 1f); set => Set("volume", value); }
    public static float Scale { get => Get("scale", 1f); set => Set("scale", value); }

    private static bool Get(string key, bool fallback) => File.GetValue("game", key, fallback).AsBool();
    private static float Get(string key, float fallback) => File.GetValue("game", key, fallback).AsSingle();

    private static void Set(string key, Variant value)
    {
        File.SetValue("game", key, value);
        File.Save(Path);
        Apply();
    }

    public static void Apply()
    {
        var mode = Fullscreen ? DisplayServer.WindowMode.Fullscreen : DisplayServer.WindowMode.Windowed;
        if ((DisplayServer.WindowGetMode() == DisplayServer.WindowMode.Fullscreen) != Fullscreen) DisplayServer.WindowSetMode(mode);
        DisplayServer.WindowSetVsyncMode(VSync ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled);
        AudioServer.SetBusVolumeDb(0, Mathf.LinearToDb(Mathf.Max(Volume, 0.0001f)));
        ((SceneTree)Engine.GetMainLoop()).Root.ContentScaleFactor = Scale;
    }
}
