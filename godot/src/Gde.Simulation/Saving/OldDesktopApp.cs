namespace Gde.Saving;

/// <summary>
/// Whether the desktop app of the JavaScript game left its data on this computer, so the save screen can say how to
/// bring it along. It only asks whether folders exist: the app's files are never opened, written or deleted. Reading
/// them directly would mean decoding Chromium's LevelDB and IndexedDB, possibly while the app is writing them; the
/// player exports from the app instead (ADR 0103).
/// </summary>
public static class OldDesktopApp
{
    /// <summary>Electron's userData folders: the current one and the one before 0.29 (desktop/userdata.js).</summary>
    private static readonly string[] Folders = ["GDE Groningen", "GTE VI"];

    /// <param name="appData">Where programs keep their data on this system (%APPDATA% on Windows).</param>
    public static bool Present(string? appData) =>
        !string.IsNullOrEmpty(appData) && Folders.Any(folder => Directory.Exists(Path.Combine(appData, folder, "Local Storage")));
}
