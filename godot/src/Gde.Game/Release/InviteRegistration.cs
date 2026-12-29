using Godot;

namespace Gde.Game.Release;

/// <summary>
/// Linux has no installer: the unpacked game writes its own desktop file, only the real download and only for this
/// user. Windows is registered by the installer (installer/gde.iss), macOS by the property list of the export.
/// </summary>
public static class InviteRegistration
{
    private const string File = "gde-groningen-uitnodiging.desktop";

    public static void Install()
    {
        if (!OS.HasFeature("linux") || OS.HasFeature("android") || !OS.HasFeature("template") || !GamePaths.Packaged || DisplayServer.GetName() == "headless") return;
        // an AppImage runs from a mount that is gone afterwards: register the file itself
        var program = System.Environment.GetEnvironmentVariable("APPIMAGE") is { Length: > 0 } image ? image : OS.GetExecutablePath();
        if (InviteLink.DesktopEntry(program) is not { } entry) return;
        var folder = System.IO.Path.Combine(System.Environment.GetFolderPath(System.Environment.SpecialFolder.LocalApplicationData), "applications");
        var path = System.IO.Path.Combine(folder, File);
        try
        {
            if (System.IO.File.Exists(path) && System.IO.File.ReadAllText(path) == entry) return;
            System.IO.Directory.CreateDirectory(folder);
            System.IO.File.WriteAllText(path, entry);
            OS.CreateProcess("xdg-mime", ["default", File, "x-scheme-handler/gde"]);
        }
        catch (Exception e) when (e is System.IO.IOException or UnauthorizedAccessException)
        {
            GD.PushWarning("gde:// registration failed: " + e.Message);
        }
    }
}
