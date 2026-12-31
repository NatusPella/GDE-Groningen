using Godot;

namespace Gde.Game.Release;

/// <summary>
/// The game has no installer of its own (the launcher fetches it, or it is unpacked), so it registers gde:// itself:
/// on Windows a key for this user, on Linux a desktop file; only the real download. macOS has it in the property list
/// of the export.
/// </summary>
public static class InviteRegistration
{
    private const string File = "gde-groningen-uitnodiging.desktop";

    public static void Install()
    {
        if (OS.HasFeature("android") || !OS.HasFeature("template") || !GamePaths.Packaged || DisplayServer.GetName() == "headless") return;
        if (OperatingSystem.IsWindows())
        {
            InstallWindows(OS.GetExecutablePath().Replace('/', '\\'));
            return;
        }
        if (!OS.HasFeature("linux")) return;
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

    /// <summary>The newest start wins, so the link follows the version that is played.</summary>
    [System.Runtime.Versioning.SupportedOSPlatform("windows")]
    private static void InstallWindows(string program)
    {
        try
        {
            using var key = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(InviteLink.WindowsKey);
            key.SetValue("", "URL:GDE Groningen uitnodiging");
            key.SetValue("URL Protocol", "");
            using var command = key.CreateSubKey(@"shell\open\command");
            command.SetValue("", InviteLink.WindowsCommand(program));
        }
        catch (Exception e) when (e is System.IO.IOException or UnauthorizedAccessException or System.Security.SecurityException)
        {
            GD.PushWarning("gde:// registration failed: " + e.Message);
        }
    }
}
