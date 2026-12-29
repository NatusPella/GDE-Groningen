using System.Text.Json;
using Gde.Core;

namespace Gde.Places;

/// <summary>A verzonnen home in a village or district; Area is the area id the economy's property system knows.</summary>
public sealed record Safehouse(string Id, string Area, TextKey Name, TextKey Address, TextKey Agent, double X, double Y);

public enum LandOffer { Start, Both, Buy, Rent, Gift }

/// <summary>A fixed field for sale or rent. Kind: a (arable), w (meadow), b (orchard).</summary>
public sealed record LandParcel(string Id, TextKey Name, string Kind, TextKey Place, double X, double Y, double Ha, double Soil,
    long Price, long RentPerDay, TextKey Owner, LandOffer Offer);

/// <summary>A farm yard to keep harvest and machines.</summary>
public sealed record Yard(string Id, TextKey Name, TextKey Place, double X, double Y, bool House, bool Barn, bool Silo,
    int StorageKg, int MachineSlots, long Price, long RentPerDay, TextKey Owner, LandOffer Offer);

/// <summary>The content of the province outside the code: areas, sites, safehouses and land. Read-only while playing.</summary>
public sealed class PlaceCatalog
{
    private static readonly JsonSerializerOptions Options = new() { PropertyNameCaseInsensitive = true };

    private sealed record AreaRow(string Id, string Level, int Name, string? Parent, double X, double Y, int[][][] Polygons);
    private sealed record AreaFile(AreaRow[] Areas, JsonElement[][] Neighbours);
    private sealed record PointFile(JsonElement[][] Points);
    private sealed record ParcelRow(string Id, int Name, string Kind, int Place, double X, double Y, double Ha, double Soil, long Price, long RentPerDay, int Owner, string Offer);
    private sealed record YardRow(string Id, int Name, int Place, double X, double Y, bool House, bool Barn, bool Silo, int StorageKg, int MachineSlots, long Price, long RentPerDay, int Owner, string Offer);
    private sealed record LandFile(ParcelRow[] Parcels, YardRow[] Yards);
    private sealed record SafehouseRow(string Id, string Area, int Name, int Address, int Agent, double X, double Y);
    private sealed record SafehouseFile(SafehouseRow[] Safehouses);

    private readonly Dictionary<string, Area> _areas = new(StringComparer.Ordinal);
    private readonly Area[][] _levels = new Area[Enum.GetValues<AreaLevel>().Length][];

    private PlaceCatalog() { }

    public IReadOnlyList<NeighbourPlace> Neighbours { get; private set; } = [];
    public IReadOnlyList<Safehouse> Safehouses { get; private set; } = [];
    public IReadOnlyList<LandParcel> Parcels { get; private set; } = [];
    public IReadOnlyList<Yard> Yards { get; private set; } = [];
    public SiteIndex Sites { get; private set; } = new([]);

    public static PlaceCatalog Load(string directory) => Parse(file => File.ReadAllText(Path.Combine(directory, file)));

    public static PlaceCatalog Parse(Func<string, string> read)
    {
        T Get<T>(string file) => JsonSerializer.Deserialize<T>(read(file), Options) ?? throw new InvalidDataException($"{file}: empty");
        T? Optional<T>(string file) where T : class
        {
            try { return JsonSerializer.Deserialize<T>(read(file), Options); }
            catch (FileNotFoundException) { return null; }
        }
        static TextKey Name(int index) => index >= 0 ? new TextKey("places.name." + index) : throw new InvalidDataException("places: name missing");

        var catalog = new PlaceCatalog();
        var areas = Get<AreaFile>("areas.json");
        foreach (var a in areas.Areas)
            catalog._areas.Add(a.Id, new Area(a.Id, Enum.Parse<AreaLevel>(a.Level, true), Name(a.Name), a.Parent, a.X, a.Y, a.Polygons));
        foreach (var level in Enum.GetValues<AreaLevel>())
            catalog._levels[(int)level] = [.. catalog._areas.Values.Where(a => a.Level == level)];
        catalog.Neighbours = [.. areas.Neighbours.Select(n =>
            new NeighbourPlace(Name(n[0].GetInt32()), n[1].GetString() is "town" or "city", n[2].GetDouble(), n[3].GetDouble()))];

        var sites = new List<Site>();
        foreach (var p in Get<PointFile>("points.json").Points)
        {
            var name = p[2].GetInt32();
            var shaped = p.Length > 5;
            sites.Add(new Site(Enum.Parse<SiteKind>(p[0].GetString()!, true), p[1].GetString()!, name >= 0 ? Name(name) : null, p[3].GetDouble(), p[4].GetDouble(),
                shaped ? p[5].GetDouble() : 0, shaped ? p[6].GetDouble() : 0, shaped ? p[7].GetDouble() : 0));
        }

        // the content holds the middle of the area; the door found in the built world wins (Gde.Baker place-spots)
        var doors = Optional<Dictionary<string, double[]>>("safehouse_doors.json") ?? [];
        catalog.Safehouses = [.. Get<SafehouseFile>("safehouses.json").Safehouses.Select(s =>
        {
            if (!catalog._areas.ContainsKey(s.Area)) throw new InvalidDataException($"safehouse {s.Id}: unknown area");
            var (x, y) = doors.TryGetValue(s.Id, out var door) ? (door[0], door[1]) : (s.X, s.Y);
            return new Safehouse(s.Id, s.Area, Name(s.Name), Name(s.Address), Name(s.Agent), x, y);
        })];
        var eateries = sites.Where(s => s.Kind == SiteKind.Eatery).ToList();
        catalog.Terraces = Optional<double[][]>("terraces.json") is { } spots
            ? [.. spots.Select(t => (t[1], t[2], t[3]))]
            : [.. eateries.Select(s => (s.X, s.Y, s.Angle))];
        var land = Get<LandFile>("land.json");
        catalog.Parcels = [.. land.Parcels.Select(p => new LandParcel(p.Id, Name(p.Name), p.Kind, Name(p.Place), p.X, p.Y, p.Ha, p.Soil,
            p.Price, p.RentPerDay, Name(p.Owner), Enum.Parse<LandOffer>(p.Offer, true)))];
        catalog.Yards = [.. land.Yards.Select(y => new Yard(y.Id, Name(y.Name), Name(y.Place), y.X, y.Y, y.House, y.Barn, y.Silo,
            y.StorageKg, y.MachineSlots, y.Price, y.RentPerDay, Name(y.Owner), Enum.Parse<LandOffer>(y.Offer, true)))];

        sites.AddRange(catalog.Safehouses.Select(s => new Site(SiteKind.Safehouse, s.Id, s.Name, s.X, s.Y)));
        sites.AddRange(catalog.Parcels.Select(p => new Site(SiteKind.Parcel, p.Id, p.Name, p.X, p.Y)));
        sites.AddRange(catalog.Yards.Select(y => new Site(SiteKind.Yard, y.Id, y.Name, y.X, y.Y)));
        catalog.Sites = new SiteIndex(sites);
        return catalog;
    }

    /// <summary>The wall each café terrace stands against and the way it looks from there (radians).</summary>
    public IReadOnlyList<(double X, double Y, double Angle)> Terraces { get; private set; } = [];

    public IEnumerable<Area> Areas => _areas.Values;
    public Area? Area(string id) => _areas.GetValueOrDefault(id);
    public ReadOnlySpan<Area> AreasOf(AreaLevel level) => _levels[(int)level];

    /// <summary>The area of a level that holds this spot, or null (water, outside the province, no district here).</summary>
    public Area? AreaAt(AreaLevel level, double x, double y)
    {
        foreach (var area in _levels[(int)level])
            if (area.Contains(x, y)) return area;
        return null;
    }

    /// <summary>The village or town here, or else the one whose centre is nearest within reach.</summary>
    public Area? TownNear(double x, double y, double reach = 5000)
    {
        if (AreaAt(AreaLevel.Town, x, y) is { } inside) return inside;
        Area? best = null;
        var bestSquared = reach * reach;
        foreach (var town in _levels[(int)AreaLevel.Town])
        {
            var d = (town.X - x) * (town.X - x) + (town.Y - y) * (town.Y - y);
            if (d <= bestSquared) (best, bestSquared) = (town, d);
        }
        return best;
    }

    /// <summary>The shop counter within reach of a spot; its Sub is the shop id the economy sells from.</summary>
    /// <summary>Stopped at a garage or a paint shop: there the paint booth is (garages.js, Spuit &amp; Klaar).</summary>
    public bool PaintBoothAt(double x, double y) =>
        Sites.Nearest(SiteSet.Of(SiteKind.Garage), x, y, 20) >= 0 || ShopAt(x, y, 8) is { Sub: "spuit" };

    public Site? ShopAt(double x, double y, double reach = 3) =>
        Sites.Nearest(SiteSet.Of(SiteKind.Shop), x, y, reach) is var i && i >= 0 ? Sites[i] : null;

    /// <summary>The areas with a home, with the level words the economy's property system uses.</summary>
    public IEnumerable<(string Area, string Level)> HouseAreas() =>
        Safehouses.Select(s => (s.Area, _areas[s.Area].Level == AreaLevel.District ? "wijk" : "woonplaats"));

    /// <summary>Every text key the data refers to, to check against the text table.</summary>
    public IEnumerable<TextKey> TextKeys()
    {
        foreach (var a in _areas.Values) yield return a.Name;
        foreach (var n in Neighbours) yield return n.Name;
        for (var i = 0; i < Sites.Count; i++)
            if (Sites[i].Name is { } name) yield return name;
        foreach (var s in Safehouses) { yield return s.Address; yield return s.Agent; }
        foreach (var p in Parcels) { yield return p.Place; yield return p.Owner; }
        foreach (var y in Yards) { yield return y.Place; yield return y.Owner; }
        foreach (var c in Enum.GetValues<MarkerCategory>()) yield return CategoryName(c);
    }

    public static TextKey CategoryName(MarkerCategory category) => new("places.category." + category.ToString().ToLowerInvariant());
}
