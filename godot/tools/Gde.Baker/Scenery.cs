using System.Numerics;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

internal sealed record Shop(double X, double Y, string Kind, string Name);
/// <summary>The front of a shop of one type (winkelkit.js): its sign colour, awning and what stands outside.</summary>
internal sealed record ShopLook(string Kind, int Sign, int? Awning, string Outside)
{
    /// <summary>1 + the place in SHOP_KINDS, 0 for no type: the room behind the glass in building.gdshader.</summary>
    public int Room { get; init; }
}

internal sealed record SignType(string Shape, float Width, float Height, int Background, int Rim);
internal sealed record TrafficSign(double X, double Y, float Angle, float Clear, string Id);
internal sealed record PlaceBoard(double X, double Y, float Angle, string Name, bool Leaving);
internal sealed record PostPanel(float Degrees, List<(string Name, double Km)> Lines);
internal sealed record Post(double X, double Y, float Angle, List<PostPanel> Panels);
internal sealed record Marina(string Name, List<double[]> Fingers, List<(double X, double Y, float Angle, string Kind)> Berths);
internal sealed record Decor(string Kind, double X, double Y, float Angle);
/// <summary>One box, cylinder or cone of a water landmark (waterplekken.js): the height is that of its underside.</summary>
internal sealed record WaterPart(string Shape, double X, double Y, float Base, float Width, float Height, float Depth, float Yaw, int Colour);
/// <summary>A football pitch: its quads about the middle, per quad twelve numbers and a colour.</summary>
internal sealed record Pitch(double X, double Y, float[] Turf, float[] Props);
/// <summary>A neon sign beside a café or snack bar door: the angle points out of the facade, Side steps along it.</summary>
internal sealed record Neon(double X, double Y, float Angle, float Side, float Height, float Width, string Text, int Colour);
/// <summary>One piece of street detail or clutter (street_export.mjs): height above the ground, yaw and scale as of an instance.</summary>
internal readonly record struct StreetPiece(InstanceKind Kind, double X, double Y, float Height, float Yaw, float Scale);
/// <summary>What stands along a road and is built as geometry: a piece of guard rail or noise screen, a speed table, a gantry or a hectometre post.</summary>
internal sealed record Work(string Kind, double X, double Y, float Angle, float Length, float Height, string[] Text);

/// <summary>What scenery_export.mjs writes, findable per tile. Shop and marina names are the invented ones of the JavaScript game.</summary>
internal sealed class Scenery
{
    public static readonly Scenery None = new();

    private const double ShopCell = 32, ShopReach = 4;
    private readonly Dictionary<(long, long), List<Shop>> _shops = [];
    private readonly List<ShopLook> _looks = [];
    private static readonly ShopLook Plain = new("", 0x232323, null, "bord");

    public ShopLook Look(string kind) => _looks.Find(l => l.Kind == kind) ?? Plain;

    /// <summary>A shop front of a building without a known shop, picked by a number of the building.</summary>
    public ShopLook RandomLook(float u) => _looks.Count == 0 ? Plain : _looks[Math.Min(_looks.Count - 1, (int)(u * _looks.Count))];
    public Dictionary<string, SignType> Types { get; } = [];
    public ILookup<(int, int), TrafficSign> Signs { get; private set; } = Empty<TrafficSign>();
    public ILookup<(int, int), PlaceBoard> Places { get; private set; } = Empty<PlaceBoard>();
    public ILookup<(int, int), Post> Posts { get; private set; } = Empty<Post>();
    public ILookup<(int, int), Marina> Marinas { get; private set; } = Empty<Marina>();
    public ILookup<(int, int), Decor> Decor { get; private set; } = Empty<Decor>();
    public ILookup<(int, int), Neon> Neons { get; private set; } = Empty<Neon>();
    public ILookup<(int, int), WaterPart> WaterParts { get; private set; } = Empty<WaterPart>();
    public ILookup<(int, int), Pitch> Pitches { get; private set; } = Empty<Pitch>();
    public ILookup<(int, int), StreetPiece> Street { get; private set; } = Empty<StreetPiece>();
    public ILookup<(int, int), Work> Works { get; private set; } = Empty<Work>();
    public string Summary { get; private set; } = "";
    public bool HasStreet => Street.Count > 0;

    private static ILookup<(int, int), T> Empty<T>() => Array.Empty<T>().ToLookup(_ => (0, 0));

    public static Scenery Load(string path)
    {
        using var stream = File.OpenRead(path);
        using var json = JsonDocument.Parse(stream);
        var root = json.RootElement;
        var scenery = new Scenery();
        static double D(JsonElement e) => e.GetDouble();
        static float F(JsonElement e) => e.GetSingle();
        static int Colour(string s) => Style.ParseColour(s) ?? 0x808080;

        var shops = 0;
        foreach (var s in root.GetProperty("shops").EnumerateArray())
        {
            var shop = new Shop(D(s[0]), D(s[1]), s[2].GetString()!, s[3].GetString()!);
            var key = ((long)Math.Floor(shop.X / ShopCell), (long)Math.Floor(shop.Y / ShopCell));
            if (!scenery._shops.TryGetValue(key, out var list)) scenery._shops[key] = list = [];
            list.Add(shop);
            shops++;
        }
        foreach (var k in root.GetProperty("kinds").EnumerateArray()) scenery._looks.Add(new ShopLook(k.GetProperty("kind").GetString()!, k.GetProperty("sign").GetInt32(),
            k.TryGetProperty("awning", out var awning) && awning.ValueKind == JsonValueKind.Number ? awning.GetInt32() : null,
            k.TryGetProperty("outside", out var outside) ? outside.GetString()! : "bord") { Room = scenery._looks.Count + 1 });
        foreach (var t in root.GetProperty("catalog").EnumerateObject())
            scenery.Types[t.Name] = new SignType(t.Value.GetProperty("shape").GetString()!, F(t.Value.GetProperty("w")) / 1000, F(t.Value.GetProperty("h")) / 1000,
                Colour(t.Value.GetProperty("bg").GetString()!), Colour(t.Value.GetProperty("rim").GetString()!));

        var signs = root.GetProperty("signs").EnumerateArray().Select(s => new TrafficSign(D(s[0]), D(s[1]), F(s[2]), F(s[3]), s[4].GetString()!)).ToList();
        var places = root.GetProperty("places").EnumerateArray().Select(s => new PlaceBoard(D(s[0]), D(s[1]), F(s[2]), s[3].GetString()!, s[4].GetInt32() != 0)).ToList();
        var posts = root.GetProperty("boards").EnumerateArray().Select(b => new Post(D(b[0]), D(b[1]), F(b[2]),
            b[3].EnumerateArray().Select(p => new PostPanel(F(p[0]), p[1].EnumerateArray().Select(l => (l[0].GetString()!, D(l[1]))).ToList())).ToList())).ToList();
        var marinas = root.GetProperty("marinas").EnumerateArray().Select(m => new Marina(m.GetProperty("name").GetString()!,
            m.GetProperty("fingers").EnumerateArray().Select(f => f.EnumerateArray().Select(D).ToArray()).ToList(),
            m.GetProperty("berths").EnumerateArray().Select(b => (D(b[0]), D(b[1]), F(b[2]), b[3].GetString()!)).ToList())).ToList();
        var decor = root.GetProperty("decor").EnumerateArray().Select(d => new Decor(d[0].GetString()!, D(d[1]), D(d[2]), F(d[3]))).ToList();

        var works = root.GetProperty("works").EnumerateArray().Select(w => new Work(w[0].GetString()!, D(w[1]), D(w[2]), F(w[3]), F(w[4]), F(w[5]),
            w.GetArrayLength() > 6 ? w[6].EnumerateArray().Select(t => t.GetString()!).ToArray() : [])).ToList();
        var neons = root.TryGetProperty("neon", out var neon)
            ? neon.EnumerateArray().Select(n => new Neon(D(n[0]), D(n[1]), F(n[2]), F(n[3]), F(n[4]), F(n[5]), n[6].GetString()!, n[7].GetInt32())).ToList()
            : [];
        scenery.Neons = neons.ToLookup(n => Heroes.Tile(n.X, n.Y));
        if (root.TryGetProperty("water", out var water))
            scenery.WaterParts = water.EnumerateArray()
                .Select(w => new WaterPart(w[0].GetString()!, D(w[1]), D(w[2]), F(w[3]), F(w[4]), F(w[5]), F(w[6]), F(w[7]), w[8].GetInt32()))
                .ToLookup(w => Heroes.Tile(w.X, w.Y));
        static float[] Numbers(JsonElement e) => e.EnumerateArray().Select(F).ToArray();
        if (root.TryGetProperty("fields", out var fields))
            scenery.Pitches = fields.EnumerateArray().Select(f => new Pitch(D(f[0]), D(f[1]), Numbers(f[2]), Numbers(f[3])))
                .ToLookup(f => Heroes.Tile(f.X, f.Y));
        var street = Records(path + ".street", root.GetProperty("streetKinds").EnumerateArray().Select(k => Enum.Parse<InstanceKind>(k.GetString()!)).ToArray());
        scenery.Works = works.ToLookup(w => Heroes.Tile(w.X, w.Y));
        scenery.Street = street.ToLookup(s => Heroes.Tile(s.X, s.Y));

        scenery.Signs = signs.ToLookup(s => Heroes.Tile(s.X, s.Y));
        scenery.Places = places.ToLookup(s => Heroes.Tile(s.X, s.Y));
        scenery.Posts = posts.ToLookup(s => Heroes.Tile(s.X, s.Y));
        scenery.Marinas = marinas.Where(m => m.Fingers.Count > 0).ToLookup(m => Heroes.Tile(m.Fingers[0][0], m.Fingers[0][1]));
        scenery.Decor = decor.ToLookup(s => Heroes.Tile(s.X, s.Y));
        scenery.Summary = $"{shops} shops, {signs.Count} traffic signs, {places.Count} place boards, {posts.Count} signposts, {marinas.Count} marinas, {decor.Count} decor, {street.Count} street pieces, {works.Count} road works, {neons.Count} neon signs, {scenery.WaterParts.Sum(g => g.Count())} water parts, {scenery.Pitches.Sum(g => g.Count())} pitches";
        return scenery;
    }

    private static List<StreetPiece> Records(string path, InstanceKind[] kinds)
    {
        var pieces = new List<StreetPiece>();
        if (!File.Exists(path)) return pieces;
        using var r = new BinaryReader(File.OpenRead(path));
        while (r.BaseStream.Position < r.BaseStream.Length)
            pieces.Add(new StreetPiece(kinds[r.ReadByte()], r.ReadDouble(), r.ReadDouble(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle()));
        return pieces;
    }

    /// <summary>The shop inside the footprint (positions relative to the given origin), else the nearest one just outside (shopspots.js).</summary>
    public Shop? ShopAt(List<Vector2> ring, double originX, double originY)
    {
        if (_shops.Count == 0 || ring.Count < 3) return null;
        Vector2 min = ring[0], max = ring[0];
        foreach (var p in ring) (min, max) = (Vector2.Min(min, p), Vector2.Max(max, p));
        Shop? best = null;
        var bestDistance = (float)ShopReach;
        for (var i = (long)Math.Floor((originX + min.X - ShopReach) / ShopCell); i <= (long)Math.Floor((originX + max.X + ShopReach) / ShopCell); i++)
        for (var j = (long)Math.Floor((originY + min.Y - ShopReach) / ShopCell); j <= (long)Math.Floor((originY + max.Y + ShopReach) / ShopCell); j++)
        {
            if (!_shops.TryGetValue((i, j), out var list)) continue;
            foreach (var shop in list)
            {
                var p = new Vector2((float)(shop.X - originX), (float)(shop.Y - originY));
                var distance = Distance(ring, p);
                if (distance < bestDistance || distance <= 0 && best is null) (best, bestDistance) = (shop, distance);
            }
        }
        return best;
    }

    // 0 inside the ring
    private static float Distance(List<Vector2> ring, Vector2 p)
    {
        var inside = false;
        var nearest = float.MaxValue;
        for (var i = 0; i < ring.Count; i++)
        {
            Vector2 a = ring[i], b = ring[(i + 1) % ring.Count], d = b - a;
            if (a.Y > p.Y != b.Y > p.Y && p.X < a.X + d.X * (p.Y - a.Y) / d.Y) inside = !inside;
            var s = d.LengthSquared() < 1e-6f ? 0 : Math.Clamp(Vector2.Dot(p - a, d) / d.LengthSquared(), 0, 1);
            nearest = MathF.Min(nearest, Vector2.Distance(p, a + d * s));
        }
        return inside ? 0 : nearest;
    }
}
