using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Baker;

/// <summary>
/// The parts of the detail file that need no code of the JavaScript game (ADR 0112): the football fields, the cobbled square of
/// Bourtange, the sea with its sand flats, road barriers, windmills and masts (with rotors.json), horeca fronts, water and land
/// spots, platforms, parking lots, garages, sluice gates, street name plates, airfields and the frozen models of
/// DetailModels.cs. The other parts still come from detail_export.mjs, in the same format (GDC1). The bytes are those the script
/// wrote for these parts, except for the street name plates (DetailStreetNames.cs).
/// </summary>
internal sealed partial class DetailParts
{
    private const byte Near = 0, Small = 1;
    private const byte OnGround = 0, AtHeight = 1, Following = 2;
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
    public static DetailParts Write(string jsWorld, string game, string output, string? flats, string? rotors, string[]? only = null)
    {
        var parts = new DetailParts { _only = only };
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

        using var fields = Json(Path.Combine(game, "voetbalvelden.json"));
        var pitches = fields.RootElement.GetProperty("velden").EnumerateArray()
            .Select(v => new Pitch(Number(v, "x"), Number(v, "y"), Number(v, "L"), Number(v, "B"), Number(v, "a"), (int)Number(v, "k")))
            .ToList();

        _sources["soccerFields"] = pitches.Count(p => Present(p.X, p.Y));
        var map = new DetailMap(jsWorld);
        var businesses = Businesses(game);
        _sources["businesses"] = businesses.Count(b => Present(b.X, b.Y));
        _sources["barriers"] = Barriers.Count(b => Present(b.X, b.Y));
        if (Wanted("barriers")) RoadBarriers();
        FarProps(jsWorld);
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
        var painted = new HashSet<Lot>(ReferenceEqualityComparer.Instance);
        var garages = Garages(facilities);
        var sheds = new HashSet<(double, double)>();
        var padel = PadelDefs(map, game);
        var snacks = SnackSpots(map, game);
        if (Wanted("atmosphere")) Atmosphere(map, businesses);
        if (Wanted("machines")) TicketMachines(Stations.Machines(map, jsWorld, (x, y, px, py) => Entrance(map, x, y, px, py)));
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
            if (Wanted("squares")) Squares(Inside);
            if (Wanted("flavour"))
            {
                Billboards(map, Inside);
                Peerd(Inside);
                Plaque(map, Inside);
            }
            if (Wanted("snacks")) Snacks(map, snacks, Inside);
            if (sea is null || !Wanted("sea")) continue;
            for (var i = bi * Block; i < (bi + 1) * Block; i++)
                for (var j = bj * Block; j < (bj + 1) * Block; j++)
                    if (has.Contains((i, j))) SeaTile(sea, i, j);
        }
    }

    /// <summary>Adds these numbers to the counts file of the script.</summary>
    public void AddCounts(string file)
    {
        if (!File.Exists(file)) return;
        var counts = JsonNode.Parse(File.ReadAllBytes(file))!.AsObject();
        foreach (var (name, value) in Counts)
            counts[name] = (name is "triangles" or "records" ? counts[name]?.GetValue<long>() ?? 0 : 0) + value;
        if (counts["source"] is JsonObject source)
            foreach (var (name, value) in _sources) source[name] = value;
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
        bucket = new Triangles { Layer = layer, Mode = mode, X = (bx + 0.5) * Bucket, Y = (by + 0.5) * Bucket };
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

    // ---------------------------------------------------------------- the square of Bourtange (heritagearea.js, the only one)

    private void Squares(Func<double, double, bool> inside)
    {
        const double x = 42470, y = 22806, radius = 21;
        if (!inside(x, y)) return;
        int[] bricks = [0x857b72, 0x817870, 0x89807a, 0x857068, 0x7f6a63]; // close tones: at 2 m a tile a strong contrast reads as patchwork
        var rings = (int)Math.Ceiling(radius / 2);
        for (var r = 0; r < rings; r++)
        {
            double r0 = radius * r / rings, r1 = radius * (r + 1) / rings;
            var n = (int)Math.Max(8, JsMath.Round(Math.PI * 2 * r1 / 2));
            for (var k = 0; k < n; k++)
            {
                P At(double rad, int i) => new(x + Math.Cos((double)i / n * Math.PI * 2) * rad, 0.04, y + Math.Sin((double)i / n * Math.PI * 2) * rad);
                Quad(Near, Following, At(r0, k), At(r0, k + 1), At(r1, k + 1), At(r1, k), FromHex(bricks[(r * 3 + k * 7) % bricks.Length]));
            }
        }
        Count("squareFloors");
    }
}
