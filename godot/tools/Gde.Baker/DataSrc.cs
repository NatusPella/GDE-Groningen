namespace Gde.Baker;

/// <summary>The build input that lives in godot/data-src, found from the game folder the baker is given (#1919).</summary>
internal static class DataSrc
{
    public static string Place(string game, string name) => Path.Combine(game, "..", "godot", "data-src", "places", name);

    /// <summary>A file of the JSON data of the game (<see cref="Gde.World.SharedData"/>), found from the same folder.</summary>
    public static string Shared(string game, params string[] parts) => Gde.World.SharedData.File(Path.Combine(game, ".."), parts);
}
