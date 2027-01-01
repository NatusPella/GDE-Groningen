using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Baker;

/// <summary>
/// The detail file (GDC1): what no table of the tiles holds, all of it world content and the same for every player. The football
/// fields, the cobbled square of Bourtange, the sea with its sand flats, road barriers, windmills and masts (with rotors.json),
/// horeca fronts, water and land spots, platforms, parking lots, garages, sluice gates, street name plates, airfields, the frozen
/// models of DetailModels.cs, billboards, the atmosphere layer, the quays and the signals. The ticket and snack machines are not baked: the game draws them where E works.
/// </summary>
internal sealed partial class DetailParts
{
    private const byte Near = 0, Small = 1;
    private const byte OnGround = 0, AtHeight = 1, Following = 2, Anchored = 3;
    // while set, triangles belong to one object that stands on the ground height of this point
    private (double X, double Y)? _anchor;
    private const double Bucket = 100, TileM = 1000, GridX0 = 330, GridY0 = 75, SeaLevel = -2.3;
    private const int Block = 6;

    private sealed class Triangles
    {
        public byte Layer, Mode;
        public double X, Y;
        public readonly List<float> Corners = [];
        public readonly List<uint> Colors = [];
    }

    private readonly Dictionary<(byte, byte, double, double), Triangles> _buckets = [];
    private readonly List<Triangles> _order = [];
    private readonly MemoryStream _records = new();
    private readonly JsonArray _flats = [];
    private int _recordCount;
    // how many of each source lie in the world, for the tests of the port
    private readonly SortedDictionary<string, long> _sources = new(StringComparer.Ordinal);
    private string[]? _only;
    // the script also counts the triangles of each part, under the name of the part
    private string _part = "";

    private bool Wanted(string part)
    {
        _part = part;
        return _only is null || _only.Contains(part);
    }

    /// <summary>The numbers of these parts, under the names of the counts file of the script.</summary>
    public SortedDictionary<string, long> Counts { get; } = new(StringComparer.Ordinal);

    private void Count(string name) => Counts[name] = Counts.GetValueOrDefault(name) + 1;

    /// <summary>Writes the triangles and records to <paramref name="output"/> and the sand flats to <paramref name="flats"/>.</summary>
    public static DetailParts Write(string jsWorld, string game, string output, string? flats, string? rotors, string[]? only = null, ForecourtPlanned? forecourts = null)
    {
        var parts = new DetailParts { _only = only, _forecourtSites = forecourts?.Paved ?? [], _forecourtDrives = forecourts?.Drives ?? [] };
        parts.Build(jsWorld, game);
        parts.Save(output);
        if (rotors is not null && parts._rotors is not null) File.WriteAllText(rotors, parts._rotors);
        if (flats is not null) File.WriteAllText(flats, JsMath.Stringify(parts._flats) + "\n");
        return parts;
    }

    private void Build(string jsWorld, string game)
    {
        using var own = Json(Path.Combine(jsWorld, "index.json"));
        using var land = Json(Path.Combine(jsWorld, "index-provincie.json"));
        // the order of the tiles of the one world (WorldExport.cs): the pinned ones first
        var tiles = own.RootElement.GetProperty("tiles").EnumerateObject()
            .Concat(land.RootElement.GetProperty("tiles").EnumerateObject().Where(t => !t.Value.TryGetProperty("in", out var v) || v.ValueKind == JsonValueKind.Null))
            .Select(t => (I: t.Value.GetProperty("i").GetInt32(), J: t.Value.GetProperty("j").GetInt32()))
            .ToList();
        var has = tiles.ToHashSet();
        bool Present(double x, double y) => has.Contains(((int)Math.Floor((x - GridX0) / TileM), (int)Math.Floor((y - GridY0) / TileM)));
        var sea = Sea.From(land.RootElement.GetProperty("global"));

        using var fields = Json(DataSrc.Shared(game, "voetbalvelden.json"));
        var pitches = fields.RootElement.GetProperty("velden").EnumerateArray()
            .Select(v => new Pitch(Number(v, "x"), Number(v, "y"), Number(v, "L"), Number(v, "B"), Number(v, "a"), (int)Number(v, "k")))
            .ToList();

        _sources["soccerFields"] = pitches.Count(p => Present(p.X, p.Y));
        var map = new DetailMap(jsWorld);
        var businesses = Businesses(game);
        _sources["businesses"] = businesses.Count(b => Present(b.X, b.Y));
        _sources["barriers"] = Barriers.Count(b => Present(b.X, b.Y));
        if (Wanted("barriers")) RoadBarriers();
        FarProps(map, jsWorld);
        Frozen("shipyard");
        Frozen("skatepark");
        if (Wanted("airfields"))
            foreach (var strip in Runways(game)) Airfield(strip);
        var landSpots = Spots(game, "streekplekken.json");
        _sources["streekPlaces"] = landSpots.Count(p => Present(p.X, p.Y));
        var waterSpots = Spots(game, "waterplekken.json");
        _sources["waterSpots"] = waterSpots.Count(p => Present(p.X, p.Y));
        var locks = Locks(game);
        _sources["sluices"] = locks.Count(k => Present(k.X, k.Y));
        // with the platforms of the country halts, as the game has them
        var perrons = Stations.Perrons(map, jsWorld);
        _sources["platformRows"] = perrons.Count(r => Present(r.Line[0][0], r.Line[0][1]));
        var platforms = new HashSet<Perron>(ReferenceEqualityComparer.Instance);
        // facilities.js inBuiltWorld: a tile of either index
        var built = own.RootElement.GetProperty("tiles").EnumerateObject().Concat(land.RootElement.GetProperty("tiles").EnumerateObject())
            .Select(t => (t.Value.GetProperty("i").GetInt32(), t.Value.GetProperty("j").GetInt32())).ToHashSet();
        var facilities = new Facilities(game, map.Bounds,
            (x, y) => built.Contains(((int)Math.Floor((x - GridX0) / TileM), (int)Math.Floor((y - GridY0) / TileM))));
        var lots = Lots(facilities);
        RealBays(game);
        var painted = new HashSet<Lot>(ReferenceEqualityComparer.Instance);
        var garages = Garages(facilities);
        var sheds = new HashSet<(double, double)>();
        var padel = PadelDefs(map, game);
        if (Wanted("quays")) Waterside(map);
        if (Wanted("atmosphere")) Atmosphere(map, businesses);
        if (Wanted("signals")) SignalPosts(Stations.Signals(map, jsWorld, map.RailHeight()));
        var blocks = tiles.Select(t => (I: FloorDiv(t.I, Block), J: FloorDiv(t.J, Block))).Distinct().ToList();
        foreach (var (bi, bj) in blocks)
        {
            bool Inside(double x, double y) =>
                Math.Floor(Math.Floor((x - GridX0) / TileM) / Block) == bi && Math.Floor(Math.Floor((y - GridY0) / TileM) / Block) == bj;
            map.Block(bi * Block, bj * Block, Block);
            if (Wanted("parking"))
            {
                double size = TileM * Block, cx = GridX0 + size * bi + size / 2, cy = GridY0 + size * bj + size / 2, r = size / 2;
                foreach (var lot in lots)
                {
                    var f = lot.Place;
                    if (f.X < cx - r - 150 || f.X > cx + r + 150 || f.Y < cy - r - 150 || f.Y > cy + r + 150) continue;
                    if (lot.MaxX < cx - r || lot.MinX > cx + r || lot.MaxY < cy - r || lot.MinY > cy + r) continue;
                    if (Inside((lot.MinX + lot.MaxX) / 2, (lot.MinY + lot.MaxY) / 2) && painted.Add(lot)) Parking(map, lot);
                }
                StreetBays(map, lots, Inside, cx, cy, r);
            }
            if (Wanted("garages"))
                foreach (var garage in garages)
                    if (Inside(garage.Place.X, garage.Place.Y) && sheds.Add((JsMath.Round(garage.Place.X), JsMath.Round(garage.Place.Y)))) Shed(map, garage);
            if (Wanted("streetnames")) StreetNames(map, Inside);
            if (Wanted("horeca")) Horeca(map, businesses.Where(b => Inside(b.X, b.Y)));
            if (Wanted("landspots"))
                foreach (var spot in landSpots)
                    if (Inside(spot.X, spot.Y)) LandSpot(map, perrons, spot);
            if (Wanted("platforms"))
            {
                var rows = perrons.Where(r => Inside(r.Line[0][0], r.Line[0][1]) && platforms.Add(r)).ToList();
                Platforms(rows);
                if (rows.Count > 0) PlatformBoards(rows);
            }
            if (Wanted("waterspots"))
                foreach (var spot in waterSpots)
                    if (Inside(spot.X, spot.Y)) WaterSpot(map, spot);
            if (Wanted("sluices"))
                foreach (var k in locks)
                    if (Inside(k.X, k.Y)) Sluice(k);
            if (Wanted("paddepoel")) Paddepoel(map, Inside);
            if (Wanted("farmyards")) FarmYards(map, Inside);
            if (Wanted("beethall")) BeetHall(map, Inside);
            if (Wanted("carbid")) Carbid(map, Inside);
            if (Wanted("padel"))
                foreach (var def in padel)
                    if (Inside(def.X, def.Y)) Padel(map, def);
            if (Wanted("discgolf")) DiscGolf(map, Inside);
            if (Wanted("pitches"))
                foreach (var pitch in pitches)
                    if (Inside(pitch.X, pitch.Y)) Field(pitch);
            if (Wanted("squares"))
            {
                Squares(Inside);
                FishMarket(Inside);
                Footbridge(Inside);
            }
            if (Wanted("flavour"))
            {
                Billboards(map, Inside);
                Peerd(Inside);
                Plaque(map, Inside);
            }
            if (sea is null || !Wanted("sea")) continue;
            for (var i = bi * Block; i < (bi + 1) * Block; i++)
                for (var j = bj * Block; j < (bj + 1) * Block; j++)
                    if (has.Contains((i, j))) SeaTile(sea, i, j);
        }
    }

    /// <summary>The numbers of the parts and of their sources (details.counts.json).</summary>
    public void WriteCounts(string file)
    {
        var counts = new JsonObject();
        foreach (var (name, value) in Counts) counts[name] = value;
        var source = new JsonObject();
        foreach (var (name, value) in _sources) source[name] = value;
        counts["source"] = source;
        File.WriteAllText(file, counts.ToJsonString(new JsonSerializerOptions { WriteIndented = true }) + "\n");
    }

    private static int FloorDiv(int a, int b) => (int)Math.Floor((double)a / b);
    private static JsonDocument Json(string file) => JsonDocument.Parse(File.ReadAllBytes(file));
    private static double Number(JsonElement e, string name) => e.GetProperty(name).GetDouble();

    // ---------------------------------------------------------------- output

    private static int Srgb(double c) => (int)Math.Max(0, Math.Min(255, JsMath.Round((c <= 0.0031308 ? c * 12.92 : 1.055 * Math.Pow(c, 1 / 2.4) - 0.055) * 255)));
    private static uint Packed(double r, double g, double b) => (uint)(Srgb(r) | (Srgb(g) << 8) | (Srgb(b) << 16));
    private static uint FromHex(int hex) => (uint)(((hex >> 16) & 255) | (hex & 0xff00) | ((hex & 255) << 16));

    private readonly record struct P(double X, double Up, double Y);

    private void Triangle(byte layer, byte mode, P a, P b, P c, uint colour)
    {
        ReadOnlySpan<P> corners = [a, b, c];
        foreach (var p in corners)
            if (!double.IsFinite(p.X) || !double.IsFinite(p.Up) || !double.IsFinite(p.Y)) return;
        var bx = Math.Floor((a.X + b.X + c.X) / 3 / Bucket);
        var by = Math.Floor((a.Y + b.Y + c.Y) / 3 / Bucket);
        if (_anchor is { } anchor) (mode, bx, by) = (Anchored, anchor.X, anchor.Y);
        var bucket = BucketAt(layer, mode, bx, by);
        foreach (var p in corners)
        {
            bucket.Corners.Add((float)(p.X - bucket.X));
            bucket.Corners.Add((float)p.Up);
            bucket.Corners.Add((float)(p.Y - bucket.Y));
        }
        bucket.Colors.Add(colour);
        Count(_part);
    }

    private Triangles BucketAt(byte layer, byte mode, double bx, double by)
    {
        if (_buckets.TryGetValue((layer, mode, bx, by), out var bucket)) return bucket;
        bucket = new Triangles
        {
            Layer = layer, Mode = mode,
            X = mode == Anchored ? bx : (bx + 0.5) * Bucket, Y = mode == Anchored ? by : (by + 0.5) * Bucket,
        };
        _buckets[(layer, mode, bx, by)] = bucket;
        _order.Add(bucket);
        return bucket;
    }

    private void Quad(byte layer, byte mode, P a, P b, P c, P d, uint colour)
    {
        Triangle(layer, mode, a, b, c, colour);
        Triangle(layer, mode, a, c, d, colour);
    }

    private void Save(string output)
    {
        using var w = new BinaryWriter(new BufferedStream(File.Create(output), 1 << 20), Encoding.UTF8);
        w.Write("GDC1"u8);
        long triangles = 0;
        foreach (var b in _order)
        {
            triangles += b.Colors.Count;
            w.Write((byte)1);
            w.Write(b.Layer);
            w.Write(b.Mode);
            w.Write(b.X);
            w.Write(b.Y);
            w.Write(b.Colors.Count);
            foreach (var v in b.Corners) w.Write(v);
            foreach (var c in b.Colors) w.Write(c);
        }
        w.Write(_records.ToArray());
        Counts["triangles"] = triangles;
        Counts["records"] = _recordCount;
    }

    // ---------------------------------------------------------------- the footbridge of Delfzijl West (#1740)

    // over the track between the two stair towers, along the bridge outline of the map (OSM); 6.48 m is the upper
    // landing of the tower (StationCanopies.StairTower)
    private void Footbridge(Func<double, double, bool> inside)
    {
        const double ax = 22596, ay = -12956.5, bx = 22554, by = -12945, deck = 6.48, half = 1.5;
        if (!inside(ax, ay)) return;
        double length = Math.Sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)), ux = (bx - ax) / length, uy = (by - ay) / length;
        // a box along the bridge, from and to in metres along it, sideways and up; both sides of every face are drawn
        void Beam(double from, double to, double left, double right, double low, double high, int colour)
        {
            P At(double along, double across, double up) => new(ax + ux * along - uy * across, up, ay + uy * along + ux * across);
            void Face(P a, P b, P c, P d)
            {
                Quad(Near, Following, a, b, c, d, FromHex(colour));
                Quad(Near, Following, d, c, b, a, FromHex(colour));
            }
            foreach (var up in (ReadOnlySpan<double>)[low, high]) Face(At(from, left, up), At(from, right, up), At(to, right, up), At(to, left, up));
            foreach (var across in (ReadOnlySpan<double>)[left, right]) Face(At(from, across, low), At(from, across, high), At(to, across, high), At(to, across, low));
            foreach (var along in (ReadOnlySpan<double>)[from, to]) Face(At(along, left, low), At(along, left, high), At(along, right, high), At(along, right, low));
        }
        Beam(0, length, -half, half, deck - 0.3, deck, 0x8d9094);
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            var edge = side * (half - 0.06);
            Beam(0, length, edge - 0.04, edge + 0.04, deck + 1.05, deck + 1.12, 0x3f5a78);
            Beam(0, length, edge - 0.02, edge + 0.02, deck + 0.55, deck + 0.6, 0x3f5a78);
            for (var at = 0.1; at < length; at += 2) Beam(at, at + 0.07, edge - 0.035, edge + 0.035, deck, deck + 1.1, 0x3f5a78);
        }
        foreach (var at in (ReadOnlySpan<double>)[5, length - 5.4])
            Beam(at, at + 0.4, -0.2, 0.2, 0, deck - 0.3, 0x6e7276);
        Count("footbridges");
    }

    // ---------------------------------------------------------------- the floor of the Vismarkt (#1221)

    // the pedestrian ring of the Vismarkt in the map (OSM): the open square between the Korenbeurs and the Herestraat
    private static readonly (double X, double Y)[] FishSquare =
    [
        (76, 216), (64, 224), (53, 232), (31, 248), (8, 263), (-15, 278), (-39, 292), (-62, 306), (-77, 276), (-44, 260),
        (-10, 244), (15, 230), (41, 216), (54, 208), (67, 200), (75, 200), (81, 206), (79, 214),
    ];

    private void FishMarket(Func<double, double, bool> inside)
    {
        if (!inside(0, 250)) return;
        // yellow-brown bricks laid on edge, in courses along the length of the square, each course shifted half a brick
        int[] bricks = [0xa98a5c, 0x9c7d52, 0xb29566, 0x93744c, 0xa4845a, 0x8d6e4a];
        const double length = 0.62, width = 0.31, joint = 0.012;
        const double ux = -0.8473, uy = 0.5311; // the long side of the square
        bool On(double px, double py)
        {
            var within = false;
            for (int i = 0, j = FishSquare.Length - 1; i < FishSquare.Length; j = i++)
            {
                var (a, b) = (FishSquare[i], FishSquare[j]);
                if (a.Y > py != b.Y > py && px < (b.X - a.X) * (py - a.Y) / (b.Y - a.Y) + a.X) within = !within;
            }
            return within;
        }
        P At(double along, double across) => new(ux * along - uy * across, 0.05, 250 + uy * along + ux * across);
        for (var row = -200; row <= 200; row++)
        for (var k = -180; k <= 180; k++)
        {
            double a0 = k * length + (row & 1) * length / 2, o0 = row * width;
            var middle = At(a0 + length / 2, o0 + width / 2);
            if (!On(middle.X, middle.Y)) continue;
            var seed = (row * 7919 + k * 104729) & 0x7fffffff;
            Quad(Near, Following, At(a0 + joint, o0 + joint), At(a0 + joint, o0 + width - joint), At(a0 + length - joint, o0 + width - joint),
                At(a0 + length - joint, o0 + joint), FromHex(bricks[seed % bricks.Length]));
        }
        Count("squareFloors");
    }

    // ---------------------------------------------------------------- the square of Bourtange (heritagearea.js, the only one)

    private void Squares(Func<double, double, bool> inside)
    {
        const double x = 42470, y = 22806, radius = 21;
        if (!inside(x, y)) return;
        // field stones, grey-brown as in summer pictures of the market square: small rounded stones close together in
        // rings, with narrow sandy joints, so that it reads as cobbles and not as loose tiles
        int[] cobbles = [0x86827a, 0x8c877e, 0x827d75, 0x8a837a, 0x807a72, 0x908a80];
        const double step = 0.3, joint = 0.01, bed = 0.035, stone = 0.052;
        P At(double rad, double angle, double up) => new(x + Math.Cos(angle) * rad, up, y + Math.Sin(angle) * rad);
        for (var k = 0; k < 48; k++)
        {
            double a0 = k * Math.PI / 24, a1 = (k + 1) * Math.PI / 24;
            Quad(Near, Following, At(0.01, a0, bed), At(0.01, a1, bed), At(radius, a1, bed), At(radius, a0, bed), FromHex(0x78726a));
        }
        for (var r = 0; (r + 1) * step <= radius; r++)
        {
            double r0 = r * step + joint, r1 = (r + 1) * step - joint;
            var n = (int)Math.Max(6, JsMath.Round(Math.PI * 2 * (r0 + r1) / 2 / (step * 1.05)));
            for (var k = 0; k < n; k++)
            {
                // every ring starts somewhere else and every stone is its own size, or the joints would line up
                var seed = r * 7919 + k * 104729;
                var turn = (r * 0.618 % 1 + k) / n * Math.PI * 2;
                var length = Math.PI * 2 / n;
                double a0 = turn + joint / r1, a1 = turn + length - joint / r1;
                // a lumpy round stone of eight corners, each pushed in by its own amount: no two are alike and no grid shows
                double middle = (r0 + r1) / 2, wide = (r1 - r0) / 2, arc = (a1 - a0) / 2, spin = (seed % 11) / 11.0 * 0.6;
                var centre = At(middle, (a0 + a1) / 2, stone + 0.006);
                P Rim(int c)
                {
                    var turned = (c + spin) * Math.PI / 4;
                    var reach = 0.96 + 0.14 * ((seed + c * 37) % 9) / 8.0;
                    return At(middle + Math.Sin(turned) * wide * reach, (a0 + a1) / 2 + Math.Cos(turned) * arc * reach, stone);
                }
                var colour = FromHex(cobbles[seed % cobbles.Length]);
                for (var c = 0; c < 8; c++) Triangle(Near, Following, centre, Rim(c), Rim(c + 1 & 7), colour);
            }
        }
        Count("squareFloors");
    }
}
