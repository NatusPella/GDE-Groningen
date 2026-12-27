using Godot;

namespace Gde.Game;

/// <summary>
/// Where the loose data is. In a package: a folder "gde" next to the program (on macOS in Contents/Resources), or
/// the folder named by GDE_PACKAGE. In the repository: godot/ and the assets of the JavaScript game.
/// </summary>
public static class GamePaths
{
    private static string? _root;

    /// <summary>Holds data-src/, text/ and data/.</summary>
    public static string Root => _root ??= Find();

    /// <summary>Audio, models, fonts and the JSON files shared with the JavaScript game.</summary>
    public static string Assets => Shared("game");

    /// <summary>A folder of the repository that a package holds next to data-src/.</summary>
    public static string Shared(string folder)
    {
        // Root first: looking for it sets Packaged
        var root = Root;
        return Packaged ? Path.Combine(root, folder) : Path.Combine(root, "..", folder);
    }

    public static bool Packaged { get; private set; }

    public static string DataSource(params string[] parts) => Path.Combine([Root, "data-src", .. parts]);
    public static string Data(params string[] parts) => Path.Combine([Root, "data", .. parts]);
    public static string Asset(params string[] parts) => Path.Combine([Assets, .. parts]);

    /// <summary>The built world: as asked for with --world, else GDE_WORLD (as the server uses it) when it is a one-world folder, else the folder of the bake (ADR 0111).</summary>
    public static string World(string? asked, string baked) =>
        asked ?? (System.Environment.GetEnvironmentVariable("GDE_WORLD") is { Length: > 0 } set && Gde.World.WorldData.Missing(set, pictures: false) is null ? set : baked);

    private static string Find()
    {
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
