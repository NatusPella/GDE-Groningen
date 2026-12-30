using System.IO.Compression;
using System.Text.Json;

namespace Gde.Baker;

/// <summary>Real sign positions from street imagery (godot/data-src/scenery/mapillary_borden.json.gz, mapillarysigns.js).</summary>
internal sealed class Mapillary
{
    private const double MatchReach = 12, Cell = 40;

    internal sealed record Item(double X, double Y, string Id, double? A, int Index);

    private readonly ILookup<(int, int), Item> _grid;
    public IReadOnlyList<Item> Items { get; }

    private Mapillary(List<Item> items) => (Items, _grid) = (items, items.ToLookup(i => ((int)Math.Floor(i.X / Cell), (int)Math.Floor(i.Y / Cell))));

    public static Mapillary? Load(string file)
    {
        if (!File.Exists(file)) return null;
        using var stream = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        using var json = JsonDocument.Parse(stream);
        var t = json.RootElement;
        int[] Column(string name) => [.. t.GetProperty(name).EnumerateArray().Select(n => n.GetInt32())];
        var kinds = t.GetProperty("kinds").EnumerateArray().Select(k => k.GetString()!).ToArray();
        int[] dx = Column("x"), dy = Column("y"), kind = Column("t"), heading = Column("h");
        var items = new List<Item>();
        long x = 0, y = 0;
        for (var i = 0; i < t.GetProperty("n").GetInt32(); i++)
        {
            x += dx[i];
            y += dy[i];
            double? angle = null;
            if (heading[i] >= 0)
            {
                // compass to world: 0 is +x, y points south
                var radians = heading[i] * 5 * Math.PI / 180;
                angle = Math.Atan2(-Math.Cos(radians), Math.Sin(radians));
            }
            items.Add(new Item(x / 10.0 - 233670, 582075 - y / 10.0, kinds[kind[i]], angle, i));
        }
        return new Mapillary(items);
    }

    private static bool SameKind(string a, string b) => a == b || (IsSpeed(a) && IsSpeed(b));

    private static bool IsSpeed(string id) => id.Length > 3 && id.StartsWith("A1-", StringComparison.Ordinal) && id.Skip(3).All(char.IsAsciiDigit);

    /// <summary>A planned sign moves to the nearest real one of its kind (mergeSigns without additions).</summary>
    public List<Sign> Merge(List<Sign> planned)
    {
        var used = new HashSet<Item>(ReferenceEqualityComparer.Instance);
        var result = new List<Sign>(planned.Count);
        foreach (var p in planned)
        {
            var best = Near(p.X, p.Y).FirstOrDefault(i => !used.Contains(i) && SameKind(i.Id, p.Id));
            if (best is null) result.Add(p);
            else
            {
                used.Add(best);
                result.Add(p with { X = best.X, Y = best.Y, Angle = best.A ?? p.Angle, Real = true });
            }
        }
        return result;
    }

    private IEnumerable<Item> Near(double x, double y)
    {
        var found = new List<(Item Item, double Distance)>();
        for (var cx = (int)Math.Floor((x - MatchReach) / Cell); cx <= (int)Math.Floor((x + MatchReach) / Cell); cx++)
            for (var cy = (int)Math.Floor((y - MatchReach) / Cell); cy <= (int)Math.Floor((y + MatchReach) / Cell); cy++)
                foreach (var item in _grid[(cx, cy)])
                {
                    var d = JsMath.Hypot(item.X - x, item.Y - y);
                    if (d <= MatchReach) found.Add((item, d));
                }
        return found.OrderBy(f => f.Distance).Select(f => f.Item);
    }
}
