using Gde.WorldBuilder.Derive;
namespace Gde.WorldBuilder.City;

/// <summary>
/// The data files of the city build. They live under godot/data-src/city, outside game/, which goes away with the
/// JavaScript game; a file the JavaScript game still reads itself (stad.json, mapextras.json) is taken from game/
/// until it moves there too.
/// </summary>
internal static class DataFiles
{
    public static string Dir(string root) => Path.Combine(root, "godot", "data-src", "city");

    public static string Game(string root, string name)
    {
        var moved = Path.Combine(Dir(root), name);
        return File.Exists(moved) ? moved : Path.Combine(root, "game", name);
    }

    private static Row Read(string file) => (Row)Typed(Json.Parse(File.ReadAllBytes(file)))!;

    private static object? Typed(object? v)
    {
        switch (v)
        {
            case Row row:
                foreach (var key in row.Keys.ToList()) row[key] = Typed(row[key]);
                return row;
            case List<object?> list:
                var items = list.Select(Typed).ToList();
                if (items.Count > 0 && items.All(x => x is double)) return items.Select(x => (double)x!).ToArray();
                if (items.Count > 0 && items.All(x => x is double[])) return items.Cast<double[]>().ToArray();
                return items;
            default: return v;
        }
    }

    public static CityBuild.Files Load(string root, Row? extras = null)
    {
        var municipal = Path.Combine(Dir(root), "stadsmeubilair_groningen.json.gz");
        var trees = (List<object?>)Json.Parse(File.ReadAllBytes(Path.Combine(Dir(root), "stad_bomen.json")))!;
        return new CityBuild.Files(
            extras ?? Read(Game(root, "mapextras.json")),
            Read(Path.Combine(Dir(root), "landmarks.json")),
            Read(Path.Combine(Dir(root), "binnenplaatsen.json")),
            trees.Select(t => ((List<object?>)t!).Select(q => q is double n ? n : 0).ToArray()).ToList(),
            File.Exists(municipal) ? Json.ReadGzip(municipal) : null,
            Clearings.Load(Path.Combine(root, "godot", "data-src", "world", "vliegplekken.json"), Game(root, "stad.json")));
    }
}
