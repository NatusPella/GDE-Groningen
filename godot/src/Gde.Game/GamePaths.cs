using Godot;

namespace Gde.Game;

/// <summary>
/// Where the loose data is. In a package: a folder "gde" next to the program (on macOS in Contents/Resources), or
/// the folder named by GDE_PACKAGE. On Android: user://gde. In the repository: godot/ and the assets in game/.
/// </summary>
public static class GamePaths
{
    private static string? _root;

    /// <summary>Holds data-src/, text/ and data/.</summary>
    public static string Root => _root ??= Find();

    /// <summary>Audio, models, fonts and pictures.</summary>
    public static string Assets => Shared("game");

    /// <summary>The JSON data of the game (roads, sluices, timetables, measured places): see <see cref="Gde.World.SharedData"/>.</summary>
    public static string SharedData
    {
        get
        {
            var root = Root;
            return Packaged ? Assets : Gde.World.SharedData.Folder(Path.Combine(root, ".."));
        }
    }

    /// <summary>A folder of the repository that a package holds next to data-src/.</summary>
    public static string Shared(string folder)
    {
        // Root first: looking for it sets Packaged
        var root = Root;
        return Packaged ? Path.Combine(root, folder) : Path.Combine(root, "..", folder);
    }

    public static bool Packaged { get; private set; }

    public static string DataSource(params string[] parts) => Path.Combine([Root, "data-src", .. parts]);
    public static string Data(params string[] parts) => Path.Combine([DataFolder, .. parts]);
    public static string Asset(params string[] parts) => Path.Combine([Assets, .. parts]);

    /// <summary>The built world: as asked for with --world, else GDE_WORLD (as the server uses it) when it is a one-world folder, else the folder of the bake (ADR 0111).</summary>
    public static string World(string? asked, string baked) =>
        asked ?? (System.Environment.GetEnvironmentVariable("GDE_WORLD") is { Length: > 0 } set && Gde.World.WorldData.Missing(set, pictures: false) is null ? set : baked);

    private static string? _data;

    private static string DataFolder => _data ??= FindData();

    /// <summary>
    /// Where the game puts data it fetches on a computer (ADR 0126): a folder of the user, shared by every version
    /// and always writable, also when the program is in /Applications or inside an AppImage. GDE_DATA_HOME for tests.
    /// </summary>
    public static string DataHome => System.Environment.GetEnvironmentVariable("GDE_DATA_HOME") is { Length: > 0 } set ? set
        : Path.Combine(System.Environment.GetFolderPath(System.Environment.SpecialFolder.LocalApplicationData,
            System.Environment.SpecialFolderOption.DoNotVerify), "GDE Groningen", "spelgegevens");

    // next to the program, where the installer and a player who unpacks the zips himself put it. On macOS that is
    // next to the .app (inside would break its signature), for an AppImage next to the file.
    private static IEnumerable<string> Beside()
    {
        yield return Path.Combine(Root, "data");
        var program = Path.GetDirectoryName(OS.GetExecutablePath()) ?? ".";
        // program is GDE Groningen.app/Contents/MacOS
        if (OS.GetName() == "macOS") yield return Path.GetFullPath(Path.Combine(program, "..", "..", "..", "gde", "data"));
        // the runtime of an AppImage mounts the program elsewhere and names the file the player started in APPIMAGE
        if (OS.GetName() == "Linux" && System.Environment.GetEnvironmentVariable("APPIMAGE") is { Length: > 0 } image)
            yield return Path.Combine(Path.GetDirectoryName(image) ?? ".", "gde", "data");
    }

    // the folder above data/, as DataInstall asks for it
    private static bool Complete(string data) =>
        Mobile.DataInstall.Missing(Path.GetDirectoryName(data)!, Root, audio: false).Count == 0;

    private static string FindData()
    {
        var inside = Path.Combine(Root, "data");
        if (!Packaged || OS.HasFeature("android")) return inside;
        var home = Path.Combine(DataHome, "data");
        return Beside().FirstOrDefault(Complete)
            // without a window nothing can be fetched, and the world of the server zip has no tiles or manifest
            ?? (DisplayServer.GetName() == "headless" ? Beside().FirstOrDefault(f => File.Exists(Path.Combine(f, "wereld", "index.json"))) : null)
            ?? home;
    }

    /// <summary>
    /// Once the game has its data: an older world next to the program is only in the way, and is thrown away. Only
    /// the world of this program's own folders; where that is not allowed it stays.
    /// </summary>
    public static void DropOldData()
    {
        if (!Packaged || OS.HasFeature("android") || !File.Exists(Path.Combine(Root, "data.id")) || !Complete(DataFolder)) return;
        foreach (var old in Beside().Where(f => f != DataFolder && File.Exists(Path.Combine(f, "wereld", "index.json")) && !Complete(f)))
        {
            try
            {
                Mobile.DataInstall.Clear(Path.GetDirectoryName(old)!, world: true, audio: false);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                GD.PushWarning(e.Message);
            }
        }
    }

    private const string QuestData = "/sdcard/Android/data/nl.natuspella.gde.groningen.quest/files/gde";

    private static string Find()
    {
        // a phone has nothing next to the program: Mobile/DataInstall.cs fills the own storage of the app
        if (OS.HasFeature("android"))
        {
            Packaged = true;
            // the Quest has no 2D screen to pick zips on: the data may be pushed over USB instead (VR.md)
            if (OS.HasFeature("quest") && Directory.Exists(QuestData)) return QuestData;
            return ProjectSettings.GlobalizePath("user://gde");
        }
        var program = Path.GetDirectoryName(OS.GetExecutablePath()) ?? ".";
        string?[] packages = [System.Environment.GetEnvironmentVariable("GDE_PACKAGE"), Path.Combine(program, "gde"), Path.Combine(program, "..", "Resources", "gde")];
        foreach (var package in packages)
            if (package is not null && Directory.Exists(Path.Combine(package, "data-src")))
            {
                Packaged = true;
                return Path.GetFullPath(package);
            }
        return Path.GetFullPath(ProjectSettings.GlobalizePath("res://../../"));
    }
}
