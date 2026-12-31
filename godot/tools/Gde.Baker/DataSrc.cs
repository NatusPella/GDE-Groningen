namespace Gde.Baker;

/// <summary>
/// The build input that lives in godot/data-src, found from the game folder the baker is given (#1919). The only way the
/// baker gets at data-src: what is not declared in data-inputs.txt is refused, because it would not be in the key of the
/// baked tiles (ADR 0125).
/// </summary>
internal static class DataSrc
{
    private static readonly string[] Declared = Read();

    public static string Place(string game, string name) => Resolve(game, "places/" + name);

    public static string Scenery(string game, string name) => Resolve(game, "scenery/" + name);

    public static string Landmarks(string game, string name) => Resolve(game, "landmarks/" + name);

    /// <summary>A file of the JSON data of the game (<see cref="Gde.World.SharedData"/>), found from the same folder.</summary>
    public static string Shared(string game, params string[] parts)
    {
        Check("shared/" + string.Join('/', parts));
        return Gde.World.SharedData.File(Path.Combine(game, ".."), parts);
    }

    private static string Resolve(string game, string name)
    {
        Check(name);
        return Path.Combine(game, "..", "godot", "data-src", name);
    }

    internal static bool IsDeclared(string name) =>
        Declared.Any(d => d.EndsWith('/') ? (name + "/").StartsWith(d, StringComparison.Ordinal) : d == name);

    private static void Check(string name)
    {
        if (!IsDeclared(name))
            throw new InvalidOperationException($"godot/data-src/{name} is not declared in tools/Gde.Baker/data-inputs.txt (ADR 0125)");
    }

    private static string[] Read()
    {
        using var reader = new StreamReader(typeof(DataSrc).Assembly.GetManifestResourceStream("data-inputs.txt")!);
        return reader.ReadToEnd().Split('\n').Select(l => l.Trim()).Where(l => l.Length > 0 && l[0] != '#').ToArray();
    }
}
