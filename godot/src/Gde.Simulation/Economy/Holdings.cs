using System.Text.Json;

namespace Gde.Economy;

/// <summary>A parcel of the property index; X, Y is a point inside it.</summary>
public readonly record struct HoldingParcel(string Id, double X, double Y, double Ha, string Kind, string Access);

public readonly record struct HoldingBuilding(long Osm, double X, double Y, double M2, string Type, double Height, bool Landmark);

public readonly record struct HoldingPlace(string Name, double X, double Y, int Homes);

/// <summary>
/// Every parcel and business building of the province, as the world build wrote them (bezit-percelen.json and
/// bezit-panden.json, game/js/parcelindex.js). Read once; a coarse grid answers what is near a spot.
/// </summary>
public sealed class Holdings
{
    private const double Cell = 1000, PlaceReach = 4000;
    private readonly Dictionary<(int, int), List<int>> _parcelCells = [], _buildingCells = [];
    private readonly Dictionary<long, int> _byOsm = [];

    public HoldingParcel[] Parcels { get; private set; } = [];
    public HoldingBuilding[] Buildings { get; private set; } = [];
    public HoldingPlace[] Places { get; private set; } = [];

    public static Holdings Empty => new();

    /// <summary>Empty when the world has no property index.</summary>
    public static Holdings Load(string worldDirectory)
    {
        string? Read(string file) => File.Exists(Path.Combine(worldDirectory, file)) ? File.ReadAllText(Path.Combine(worldDirectory, file)) : null;
        return Parse(Read("bezit-percelen.json"), Read("bezit-panden.json"));
    }

    public static Holdings Parse(string? parcels, string? buildings)
    {
        var holdings = new Holdings();
        if (parcels is not null) holdings.ReadParcels(parcels);
        if (buildings is not null) holdings.ReadBuildings(buildings);
        return holdings;
    }

    private static string[] Words(JsonElement root, string name) =>
        root.TryGetProperty(name, out var list) ? [.. list.EnumerateArray().Select(e => e.GetString() ?? "")] : [];

    private static string Word(string[] words, JsonElement index, string fallback) =>
        index.TryGetInt32(out var i) && i >= 0 && i < words.Length ? words[i] : fallback;

    private static (int, int) At(double x, double y) => ((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell));

    private static void Put(Dictionary<(int, int), List<int>> grid, double x, double y, int index)
    {
        var key = At(x, y);
        if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
        list.Add(index);
    }

    private void ReadParcels(string text)
    {
        using var json = JsonDocument.Parse(text);
        var root = json.RootElement;
        if (!root.TryGetProperty("rows", out var rows)) return;
        var kinds = Words(root, "kinds");
        var access = Words(root, "access");
        var list = new List<HoldingParcel>(rows.GetArrayLength());
        foreach (var r in rows.EnumerateArray())
        {
            var p = new HoldingParcel(r[0].GetString()!, r[1].GetDouble(), r[2].GetDouble(), r[3].GetDouble() / 100,
                Word(kinds, r[4], "a"), Word(access, r[5], "geen"));
            Put(_parcelCells, p.X, p.Y, list.Count);
            list.Add(p);
        }
        Parcels = [.. list];
        if (root.TryGetProperty("places", out var places))
            Places = [.. places.EnumerateArray().Select(p => new HoldingPlace(p[0].GetString()!, p[1].GetDouble(), p[2].GetDouble(),
                p.GetArrayLength() > 3 ? p[3].GetInt32() : 0))];
    }

    private void ReadBuildings(string text)
    {
        using var json = JsonDocument.Parse(text);
        var root = json.RootElement;
        if (!root.TryGetProperty("rows", out var rows)) return;
        var types = Words(root, "types");
        var list = new List<HoldingBuilding>(rows.GetArrayLength());
        foreach (var r in rows.EnumerateArray())
        {
            var b = new HoldingBuilding(r[0].GetInt64(), r[1].GetDouble(), r[2].GetDouble(), r[3].GetDouble(),
                Word(types, r[4], "?"), r[5].GetDouble(), r[6].GetInt32() != 0);
            if (!_byOsm.TryAdd(b.Osm, list.Count)) continue;
            Put(_buildingCells, b.X, b.Y, list.Count);
            list.Add(b);
        }
        Buildings = [.. list];
    }

    public HoldingBuilding? Building(long osm) => _byOsm.TryGetValue(osm, out var i) ? Buildings[i] : null;

    /// <summary>The nearest village within reach, with its number of homes.</summary>
    public HoldingPlace? PlaceNear(double x, double y)
    {
        HoldingPlace? best = null;
        var bestSquared = PlaceReach * PlaceReach;
        foreach (var p in Places)
        {
            var d = (p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y);
            if (d <= bestSquared) (best, bestSquared) = (p, d);
        }
        return best;
    }

    /// <summary>The nearest parcels within the radius, closest first.</summary>
    public List<HoldingParcel> ParcelsNear(double x, double y, double radius, int most) =>
        Near(_parcelCells, x, y, radius, most, i => (Parcels[i].X, Parcels[i].Y), i => Parcels[i]);

    public List<HoldingBuilding> BuildingsNear(double x, double y, double radius, int most) =>
        Near(_buildingCells, x, y, radius, most, i => (Buildings[i].X, Buildings[i].Y), i => Buildings[i]);

    private static List<T> Near<T>(Dictionary<(int, int), List<int>> grid, double x, double y, double radius, int most,
        Func<int, (double X, double Y)> at, Func<int, T> item)
    {
        var found = new List<(double D, int I)>();
        var (x0, y0) = At(x - radius, y - radius);
        var (x1, y1) = At(x + radius, y + radius);
        for (var cx = x0; cx <= x1; cx++)
        for (var cy = y0; cy <= y1; cy++)
        {
            if (!grid.TryGetValue((cx, cy), out var list)) continue;
            foreach (var i in list)
            {
                var (px, py) = at(i);
                var d = (px - x) * (px - x) + (py - y) * (py - y);
                if (d <= radius * radius) found.Add((d, i));
            }
        }
        found.Sort();
        return [.. found.Take(most).Select(f => item(f.I))];
    }

    /// <summary>The parcel the spot is on, taking each as a square around its point. Allocates nothing.</summary>
    public HoldingParcel? ParcelAt(double x, double y)
    {
        var (cx, cy) = At(x, y);
        HoldingParcel? best = null;
        var bestDistance = double.PositiveInfinity;
        for (var a = cx - 1; a <= cx + 1; a++)
        for (var b = cy - 1; b <= cy + 1; b++)
        {
            if (!_parcelCells.TryGetValue((a, b), out var list)) continue;
            foreach (var i in list)
            {
                var p = Parcels[i];
                var d = Math.Max(Math.Abs(p.X - x), Math.Abs(p.Y - y));
                if (d <= Math.Sqrt(p.Ha * 10000) / 2 && d < bestDistance) (best, bestDistance) = (p, d);
            }
        }
        return best;
    }

    /// <summary>Soil of 0..1: the average of the streek plus a fixed spread of 0.1 from the id (bezitprijs.js).</summary>
    public static double Soil(string id, double average)
    {
        var digits = id.StartsWith('p') ? id[1..] : id;
        var first = digits.PadRight(6, '0')[..6];
        var number = int.TryParse(first, System.Globalization.NumberStyles.HexNumber, null, out var n) ? n : 0;
        var unit = number % 1000 / 1000.0;
        return Math.Round(Math.Clamp(average + (unit - 0.5) * 0.2, 0, 1) * 100, MidpointRounding.AwayFromZero) / 100;
    }
}
