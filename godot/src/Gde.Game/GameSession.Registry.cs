using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Interiors;
using Gde.Interiors;
using Gde.Places;
using Gde.World;

namespace Gde.Game;

/// <summary>
/// Tells the economy and the businesses what stands where: which parcels lie by a road and in which streek
/// (game/js/bezit_index, regioleven.js), and which buildings and snack bars are for sale.
/// </summary>
public sealed partial class GameSession
{
    private const double AtRoad = 12, NearRoad = 60, BarReach = 4, DoorReach = 6;

    // the middle and reach of the streken of game/js/regioleven.js, in world metres
    private static readonly (string Id, double X, double Y, double Reach)[] Streken =
    [
        ("eemsdelta", 21455, -12366, 9000), ("veenkolonien", 20597, 10696, 11000), ("oldambt", 32569, 7095, 9000),
        ("westerkwartier", -10944, 5676, 11000), ("hogeland", 5324, -20182, 11000), ("westerwolde", 32385, 28250, 13000),
        ("lauwerskust", -16574, -15952, 10000), ("hunsingo", 834, -10087, 9000),
    ];

    private readonly List<long> _nearBuildings = [];

    private static string StreekAt(double x, double y)
    {
        var best = "overig";
        var bestDistance = double.PositiveInfinity;
        foreach (var s in Streken)
        {
            var d = Math.Sqrt((s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y));
            if (d <= s.Reach && d < bestDistance) (best, bestDistance) = (s.Id, d);
        }
        return best;
    }

    /// <summary>The road class of every parcel, from the roads of the tiles around it.</summary>
    private void RegisterParcels(WorldIndex index)
    {
        var tiles = new HashSet<WorldTile>();
        foreach (var p in PlaceCatalog.Parcels)
        {
            var (i, j) = WorldIndex.TileOf(p.X, p.Y);
            for (var a = i - 1; a <= i + 1; a++)
            for (var b = j - 1; b <= j + 1; b++)
                if (index.Tiles.TryGetValue((a, b), out var tile)) tiles.Add(tile);
        }
        var roads = WorldIndex.Read(tiles).SelectMany(t => t.Roads).ToArray();
        foreach (var p in PlaceCatalog.Parcels)
        {
            // measured from the edge of the field, taken as a square around its point
            var half = Math.Sqrt(p.Ha * 10000) / 2;
            double road = double.PositiveInfinity, path = double.PositiveInfinity;
            foreach (var r in roads)
            {
                var d = Math.Max(0, Distance(p.X, p.Y, r.A, r.B) - half);
                if ((r.Access & Access.Car) != 0) road = Math.Min(road, d);
                else path = Math.Min(path, d);
            }
            // every parcel here is one the game offers: none is out of reach for good
            var access = road <= AtRoad ? "weg" : path <= AtRoad ? "pad" : road <= NearRoad ? "wegNabij" : "padNabij";
            Economy.Property.AddParcel(new ParcelDef(p.Id, p.Kind, p.Ha, access, StreekAt(p.X, p.Y), p.Soil));
        }
    }

    private static double Distance(double x, double y, NavNode a, NavNode b)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y, length = dx * dx + dy * dy;
        var t = length > 0 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / length, 0, 1) : 0;
        double ex = a.X + dx * t - x, ey = a.Y + dy * t - y;
        return Math.Sqrt(ex * ex + ey * ey);
    }

    private void RegisterBusinesses(BuildingIndex buildings)
    {
        var sites = Enumerable.Range(0, PlaceCatalog.Sites.Count).Select(i => PlaceCatalog.Sites[i]).ToArray();
        foreach (var site in sites)
            if (site.Kind == SiteKind.Shop && site.Sub == "snack")
                Business.Chain.AddBar(new SnackBarDef(BarId(site), new WorldPos(site.X, site.Y)));

        // the kind of shop behind a door, from the counters and shop fronts inside the footprint
        var shops = new Dictionary<long, string>();
        foreach (var site in sites)
        {
            if (site.Kind is not (SiteKind.Shop or SiteKind.Storefront or SiteKind.Eatery)) continue;
            var type = site.Sub switch { "snack" => "snackbar", "super" => "supermarkt", "fietsenmaker" => "fietsen", _ => site.Sub };
            if (BuildingAround(buildings, site.X, site.Y, 1) is { } found) shops.TryAdd(found.Id, type);
        }

        var towns = new Dictionary<long, string>();
        var houses = new Dictionary<string, int>(StringComparer.Ordinal);
        var homes = Business.Catalog.Premises.Osm.Home;
        foreach (var b in buildings.All)
        {
            var (x, y) = b.Ring[0];
            var town = PlaceCatalog.TownNear(x, y)?.Id ?? "";
            towns[b.Id] = town;
            if (homes.Contains(b.Type)) houses[town] = houses.GetValueOrDefault(town) + 1;
        }
        foreach (var b in buildings.All)
        {
            var town = towns[b.Id];
            Business.Premises.AddBuilding(new BuildingDef(b.Id, b.Type, Surface(b.Ring), b.Height, town,
                houses.GetValueOrDefault(town), shops.GetValueOrDefault(b.Id)));
        }
    }

    private static string BarId(Site site) => $"{Math.Round(site.X)}_{Math.Round(site.Y)}";

    private static double Surface(IReadOnlyList<(double X, double Y)> ring)
    {
        double area = 0;
        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            area += a.X * b.Y - b.X * a.Y;
        }
        return Math.Abs(area) / 2;
    }

    // the building that holds the spot, or else the nearest wall within reach
    private BuildingInfo? BuildingAround(BuildingIndex buildings, double x, double y, double reach)
    {
        buildings.Near(x, y, _nearBuildings);
        BuildingInfo? best = null;
        var bestDistance = reach;
        foreach (var id in _nearBuildings)
        {
            var b = buildings.Info(id)!;
            var inside = false;
            var nearest = double.PositiveInfinity;
            for (var i = 0; i < b.Ring.Count; i++)
            {
                var (p, q) = (b.Ring[i], b.Ring[(i + 1) % b.Ring.Count]);
                if (p.Y > y != q.Y > y && x < (q.X - p.X) * (y - p.Y) / (q.Y - p.Y) + p.X) inside = !inside;
                nearest = Math.Min(nearest, Distance(x, y, new NavNode(p.X, p.Y), new NavNode(q.X, q.Y)));
            }
            if (inside) return b;
            if (nearest <= bestDistance) (best, bestDistance) = (b, nearest);
        }
        return best;
    }

    /// <summary>The building whose door or wall the spot is at, to buy.</summary>
    public long? PremisesAt(double x, double y) => BuildingAround(InteriorSurroundings.Buildings, x, y, DoorReach)?.Id;

    /// <summary>The snack bar counter within reach.</summary>
    public string? SnackBarAt(double x, double y) =>
        PlaceCatalog.ShopAt(x, y, BarReach) is { Sub: "snack" } site ? BarId(site) : null;

    /// <summary>The parcel the spot is on.</summary>
    public string? ParcelAt(double x, double y)
    {
        foreach (var p in PlaceCatalog.Parcels)
        {
            var half = Math.Sqrt(p.Ha * 10000) / 2;
            if (Math.Abs(p.X - x) <= half && Math.Abs(p.Y - y) <= half) return p.Id;
        }
        return null;
    }
}
