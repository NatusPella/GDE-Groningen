namespace Gde.World;

/// <summary>
/// The JSON data of the game in the repository: godot/data-src/shared, and game/ for what has not moved there yet (the
/// move is part of taking the JavaScript game out, ADR 0123). A package keeps its own folder "game".
/// </summary>
public static class SharedData
{
    public static string Folder(string repository)
    {
        var moved = Path.Combine(repository, "godot", "data-src", "shared");
        return Directory.Exists(moved) ? moved : Path.Combine(repository, "game");
    }

    public static string File(string repository, params string[] parts) => Path.Combine([Folder(repository), .. parts]);
}
