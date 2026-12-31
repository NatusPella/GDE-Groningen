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

    // The data comes in zips of its own, unpacked into the folder of the game. On macOS that is next to the .app:
    // adding files inside it would break its signature. An AppImage is read-only: there it is next to the file.
    private static string DataFolder => _data ??= FindData();

    private static string FindData()
    {
        var inside = Path.Combine(Root, "data");
        if (!Packaged || Directory.Exists(inside)) return inside;
        var program = Path.GetDirectoryName(OS.GetExecutablePath()) ?? ".";
        // program is GDE Groningen.app/Contents/MacOS
        var beside = Path.GetFullPath(Path.Combine(program, "..", "..", "..", "gde", "data"));
        if (OS.GetName() == "macOS" && Directory.Exists(beside)) return beside;
        // the runtime of an AppImage mounts the program elsewhere and names the file the player started in APPIMAGE
        if (OS.GetName() == "Linux" && System.Environment.GetEnvironmentVariable("APPIMAGE") is { Length: > 0 } image)
        {
            var next = Path.Combine(Path.GetDirectoryName(image) ?? ".", "gde", "data");
            if (Directory.Exists(next)) return next;
        }
        return inside;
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
