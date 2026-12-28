namespace Gde.World;

/// <summary>
/// Ways through a landmark that the map has no passage for. The footprint of the Groninger Museum covers the open cycle
/// bridge that runs through its entrance building (game/js/museumplan.js: the rooms with bikes: true), so without this
/// the bridge ends in a wall. The model is cut open on the same spot by tools/Gde.Baker/hero_export.mjs (frozen in data-src/landmarks).
/// </summary>
public static class LandmarkWays
{
    /// <summary>A way through the landmark of this name: its middle line and half its width in metres.</summary>
    public sealed record Way(string Landmark, double Half, Point[] Points);

    public static readonly Way[] All =
    [
        new("Groninger Museum", 2.6, [new(61.1, 778), new(63.7, 799), new(64.2, 808), new(65.9, 829)]),
    ];

    /// <summary>The ways through the landmarks among these buildings (section BUILDINGS of a tile).</summary>
    public static IEnumerable<Way> Of(Table buildings)
    {
        for (var r = 0; r < buildings.Rows; r++)
        {
            var name = buildings.Text("landmark", r);
            foreach (var way in All)
                if (way.Landmark == name) yield return way;
        }
    }
}
