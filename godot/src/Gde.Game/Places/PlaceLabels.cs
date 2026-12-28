using Gde.Game.Map;
using Gde.Game.Ui;
using Gde.Places;

namespace Gde.Game.Places;

/// <summary>
/// Puts the province on the map: the map data only reads the city tiles, so villages, neighbouring villages and
/// landmarks come from the place catalogue. Names that are on the map already are not added again.
/// </summary>
public static class PlaceLabels
{
    private const double SameSpot = 600;

    public static void AddTo(MapData map, PlaceCatalog catalog, Texts texts)
    {
        var known = map.Places.ToLookup(p => p.Name, StringComparer.OrdinalIgnoreCase);
        var added = new List<Place>();

        void Add(PlaceKind kind, string name, double x, double y)
        {
            if (!known[name].Any(p => Math.Abs(p.X - x) < SameSpot && Math.Abs(p.Y - y) < SameSpot)) added.Add(new Place(kind, name, x, y));
        }

        foreach (var town in catalog.AreasOf(AreaLevel.Town)) Add(PlaceKind.Neighbourhood, texts[town.Name], town.X, town.Y);
        foreach (var n in catalog.Neighbours) Add(PlaceKind.Neighbourhood, texts[n.Name], n.X, n.Y);
        for (var i = 0; i < catalog.Sites.Count; i++)
            if (catalog.Sites[i] is { Kind: SiteKind.Landmark, Name: { } name } site) Add(PlaceKind.Landmark, texts[name], site.X, site.Y);
        map.Places.AddRange(added);

        // the label of a town belongs on its shopping street, not in the middle of its boundary (ankerpunten.js)
        for (var i = 0; i < map.Places.Count; i++)
            if (map.Places[i] is { Kind: not PlaceKind.Landmark } place && Anchors.TryGetValue(place.Name, out var at))
                map.Places[i] = place with { X = at.X, Y = at.Y };
    }

    private static readonly Dictionary<string, (double X, double Y)> Anchors = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Delfzijl"] = (23852, -13004),
    };
}
