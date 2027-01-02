using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed record Road(Vector2[] Points, float[] Z, int[] Structure, float Half, string Category, string Type, string Paving, bool Bridge, bool Tunnel, bool OneWay, int Lanes, bool BuiltUp, bool Draw)
{
    public string Name { get; init; } = "";
    public RoadTraits Traits { get; init; }
    /// <summary>Turn arrows per lane, forwards and back (turn:lanes, lanes separated by commas of the list).</summary>
    public string[] TurnForward { get; init; } = [];
    public string[] TurnBack { get; init; } = [];
    public bool BusOnly { get; init; }
    public bool BusLaneForward { get; init; }
    public bool BusLaneBack { get; init; }
    public Pavement Surface { get; init; } = Pavement.Asphalt;
    public bool Sidewalk { get; init; } = true;
    public bool Roundabout { get; init; }
    /// <summary>The profile alone, height above street level per vertex; Z is absolute.</summary>
    public float[] Above { get; init; } = [];
    /// <summary>Where each vertex of the map ended up in Points.</summary>
    public int[] Original { get; init; } = [];
    /// <summary>Drawn by the game itself (the leaf of a movable bridge, the deck of the museum), so in no tile.</summary>
    public bool Elsewhere { get; init; }
}

internal sealed partial class TileBaker
{
    private const float SidewalkWidth = RoadHeights.SidewalkWidth;
    private static readonly uint Asphalt = Style.Rgb(0x55575c), Sidewalk = Style.Rgb(0x999388, (byte)(Gde.World.Surface.Paving | TileStyle)),
        Concrete = Style.Rgb(0x9a968e), Rail = Style.Rgb(0x50545a), Paint = Style.Rgb(0xe6e4da), Verge = Style.Rgb(0x5f7a3c);

    private readonly List<Road> _roads = [];
    private readonly Dictionary<(int, int), List<(int Road, int Segment)>> _roadGrid = [];

    internal void ReadRoads(Table t)
    {
        Profile? HeightsOf(int row) =>
            heights.TryGetValue((long)t.Number("gid", row, -1), out var p) && !BridgeFixes.Flattens((long)t.Number("gid", row, -1), t.Points("pts", row)) ? p : null;
        // the deck of a movable bridge is the leaf the game draws (BridgeMeshes), not part of the baked world
        var onLeaf = MovableDecks.OnLeaf(t, row => HeightsOf(row) is { } p && p.Z.Any(z => Math.Abs(z) > 0.01));
        for (var row = 0; row < t.Rows; row++)
        {
            var source = t.Points("pts", row);
            if (source.Length < 2) continue;
            var bridge = t.Get("bridge", row) is true;
            var tunnel = t.Get("tunnel", row) is true;
            // the parking aisles of the data run through the home garage, where nothing of the street is drawn
            if (t.Text("cat", row) == "service" && source.Any(p => Gde.World.HomeFootprint.InPlinth(p.X, p.Y))) continue;
            var profile = HeightsOf(row);
            if (profile?.Z.Length != source.Length) profile = null;
            // a tunnel without a profile has no known depth and stays out
            if (tunnel && profile is null) continue;
            var half = (float)MuseumDeck.Width(t.Text("name", row), bridge, t.Number("width", row, 4)) / 2;
            var line = RoadHeights.Drape(source, profile?.Z ?? Rampart.Profile(source, t.Text("cat", row)), profile?.Structure, bridge || tunnel,
                RoadHeights.Reach(half, t.Number("kom", row, 0), t.Text("cat", row), t.Number("sw", row, 0)), ground);
            var points = Array.ConvertAll(line.Points, Local);
            var road = new Road(points, line.Height, line.Structure, half, t.Text("cat", row), t.Text("type", row), t.Text("surf", row),
                bridge, tunnel, t.Get("oneway", row) is true, (int)t.Number("lanes", row, 2), t.Number("kom", row, 0) > 0, Owns(source) && !onLeaf[row] && !MuseumDeck.Carries(bridge, source)) { Name = t.Text("name", row), Elsewhere = onLeaf[row] || MuseumDeck.Carries(bridge, source) };
            var bus = t.Get("busLane", row) as System.Text.Json.JsonElement?;
            bool Lane(string name) => bus is { ValueKind: System.Text.Json.JsonValueKind.Object } b && b.TryGetProperty(name, out var v)
                && v.ValueKind is not (System.Text.Json.JsonValueKind.False or System.Text.Json.JsonValueKind.Null);
            string[] Turns(string column) => t.Get(column, row) is System.Text.Json.JsonElement { ValueKind: System.Text.Json.JsonValueKind.Array } list
                ? list.EnumerateArray().Select(e => e.GetString() ?? "").ToArray() : [];
            road = road with
            {
                Above = line.Above, Original = line.Original,
                Traits = new RoadTraits(road.Category, road.Type, road.Half * 2, road.OneWay, road.BuiltUp, (int)t.Number("vmax", row, 0), t.Text("zone", row),
                    (int)t.Number("cyc", row, 0), (int)t.Number("lanesFwd", row, -1), (int)t.Number("lanesBwd", row, 0), (float)t.Number("laneW", row, 0)),
                TurnForward = Turns("turnFwd"), TurnBack = Turns("turnBwd"),
                BusOnly = t.Get("busOnly", row) is true, BusLaneForward = Lane("fwd"), BusLaneBack = Lane("bwd"),
                // the hash goes by the start of the whole street (sp), so that its pieces are paved alike
                Surface = PavementOf(road.Category, road.Type, road.Paving, t.Text("srf", row),
                    t.Points("sp", row) is [var sp, ..] ? new((float)sp.X, (float)sp.Y) : new((float)source[0].X, (float)source[0].Y),
                    new((float)source[source.Length / 2].X, (float)source[source.Length / 2].Y)),
                Sidewalk = ((int)t.Number("sw", row, 0) & 4) == 0,
                Roundabout = t.Get("roundabout", row) is true,
            };
            if (Monuments.At(originX + road.Points[road.Points.Length / 2].X, originY + road.Points[road.Points.Length / 2].Y) is { } area)
                road = road with
                {
                    Surface = area.Paving(road.Type) switch
                    {
                        MonumentPaving.KlinkerRed => Pavement.KlinkerRed,
                        MonumentPaving.Gravel => Pavement.Gravel,
                        _ => Pavement.KlinkerGrey,
                    },
                };
            if (road.Name == "Korenbloemstraat")
                for (var i = 1; i < points.Length; i++) _terraceStreet.Add((points[i - 1], points[i]));
            _roads.Add(road);
            IndexNodes(road);
            _byGid[(long)t.Number("gid", row, -1)] = road;
            for (var i = 1; i < points.Length; i++)
            {
                Vector2 min = Vector2.Min(points[i - 1], points[i]) - new Vector2(12), max = Vector2.Max(points[i - 1], points[i]) + new Vector2(12);
                for (var x = (int)MathF.Floor(min.X / 40); x <= (int)MathF.Floor(max.X / 40); x++)
                for (var y = (int)MathF.Floor(min.Y / 40); y <= (int)MathF.Floor(max.Y / 40); y++)
                {
                    if (!_roadGrid.TryGetValue((x, y), out var list)) _roadGrid[(x, y)] = list = [];
                    list.Add((_roads.Count - 1, i - 1));
                }
                if (line.Structure[i - 1] == Profile.Cutting) Cut(road, i - 1);
            }
        }
    }

    // a road below street level needs a hole in the ground
    private void Cut(Road road, int i)
    {
        Vector2 a = road.Points[i], b = road.Points[i + 1];
        if (Vector2.DistanceSquared(a, b) < 0.01f) return;
        var d = Vector2.Normalize(b - a);
        var side = new Vector2(-d.Y, d.X) * (road.Half + 0.6f);
        a -= d * 0.3f;
        b += d * 0.3f;
        _holes.Add(a - side, b - side, b + side);
        _holes.Add(a - side, b + side, a + side);
    }

    private readonly record struct Near(Road Road, float Distance, float Height, Vector2 Direction, Vector2 Closest);

    /// <summary>The nearest road segment within reach that passes the filter.</summary>
    private Near? NearestRoad(Vector2 p, float reach, Func<Road, int, bool>? filter = null)
    {
        Near? best = null;
        if (!_roadGrid.TryGetValue(((int)MathF.Floor(p.X / 40), (int)MathF.Floor(p.Y / 40)), out var list)) return null;
        foreach (var (r, i) in list)
        {
            var road = _roads[r];
            if (filter is not null && !filter(road, i)) continue;
            Vector2 a = road.Points[i], d = road.Points[i + 1] - a;
            var s = d.LengthSquared() < 1e-4f ? 0 : Math.Clamp(Vector2.Dot(p - a, d) / d.LengthSquared(), 0, 1);
            var closest = a + d * s;
            var distance = Vector2.Distance(p, closest) - road.Half;
            if (distance > reach || distance >= (best?.Distance ?? float.MaxValue)) continue;
            best = new Near(road, distance, road.Z[i] + (road.Z[i + 1] - road.Z[i]) * s, d.LengthSquared() < 1e-4f ? Vector2.UnitX : Vector2.Normalize(d), closest);
        }
        return best;
    }

    /// <summary>Height of what stands next to a road: the road's own height close by, the terrain elsewhere.</summary>
    private float Standing(Vector2 p) => NearestRoad(p, 1.5f, (r, i) => r.Structure[i] is Profile.Deck or Profile.Embankment) is { } near ? near.Height : Terrain(p);

    // offsets per vertex, mitred so that bends have neither gaps nor overlaps
    private static Vector2[] Sides(Vector2[] points)
    {
        var sides = new Vector2[points.Length];
        Vector2 Normal(int i)
        {
            var d = points[i + 1] - points[i];
            return d.LengthSquared() < 1e-6f ? Vector2.Zero : Vector2.Normalize(new Vector2(-d.Y, d.X));
        }
        for (var i = 0; i < points.Length; i++)
        {
            var a = i > 0 ? Normal(i - 1) : Vector2.Zero;
            var b = i < points.Length - 1 ? Normal(i) : Vector2.Zero;
            var sum = a + b;
            if (sum.LengthSquared() < 1e-4f) sum = a == Vector2.Zero ? b : a;
            if (sum == Vector2.Zero) continue;
            sum = Vector2.Normalize(sum);
            var cos = Vector2.Dot(sum, b == Vector2.Zero ? a : b);
            sides[i] = sum / Math.Clamp(cos, 0.5f, 1);
        }
        return sides;
    }

    private static void Ribbon(BakedMesh mesh, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float ya, float yb, float half, uint color, float u0 = 0, float u1 = 0) =>
        Geometry.Quad(mesh, Geometry.At(a - sa * half, ya), Geometry.At(b - sb * half, yb), Geometry.At(b + sb * half, yb), Geometry.At(a + sa * half, ya),
            Normal(a, b, ya, yb), color, new(u0, -half), new(u1, -half), new(u1, half), new(u0, half));

    private static Vector3 Normal(Vector2 a, Vector2 b, float ya, float yb)
    {
        var d = new Vector3(b.X - a.X, yb - ya, b.Y - a.Y);
        var n = Vector3.Cross(d, Vector3.Cross(Vector3.UnitY, d));
        return n.LengthSquared() < 1e-8f ? Vector3.UnitY : Vector3.Normalize(n);
    }

    internal void Roads()
    {
        static bool Square(Road road) => !road.Elsewhere && road.Type == "pedestrian" && road.Points.Length > 3 && road.Points[0] == road.Points[^1];
        var squares = _roads.Where(Square).Select(r => (Road: r, Ring: Ring(r.Points))).ToList();
        foreach (var road in _roads)
        {
            // a square is cut to the tile, so every tile it touches paves its own part; a street belongs to the tile of its first point
            if (!road.Draw && !Square(road)) continue;
            if (Square(road))
            {
                // a paved area inside a larger square lies on top of it: at one height the two pavings showed through each other in patches
                var ring = Ring(road.Points);
                var inner = squares.Exists(s => s.Road != road && MathF.Abs(Polygons.Area(s.Ring)) > MathF.Abs(Polygons.Area(ring)) && InRing(s.Ring, ring[0]) && InRing(s.Ring, ring[ring.Count / 2]));
                foreach (var (a, b, c) in Polygons.Triangulate(ring))
                    // cut to the tile: a square is stored in every tile it touches, and only the tile itself knows its water
                    Flat(a, b, c, inner ? 0.022f : 0.012f, SurfaceColour(road), true, _holes, MeshKind.Ground);
                continue;
            }
            Road(road);
        }
    }

    private void Road(Road road)
    {
        var (color, layer) = (SurfaceColour(road), Layer(road));
        var sidewalk = Sidewalked(road);
        var shared = Shared(road) && road.BuiltUp;
        var sides = Sides(road.Points);
        var along = 0f;
        var total = 0f;
        var passage = road.Category is "foot" or "cycle" && road.Points.Any(p => StationData.IsStationPassage(originX + p.X, originY + p.Y));
        for (var i = 1; i < road.Points.Length; i++) total += Vector2.Distance(road.Points[i - 1], road.Points[i]);
        var (startMix, endMix) = (BlendAt(road, 0, color), BlendAt(road, road.Points.Length - 1, color));
        for (var i = 0; i < road.Points.Length - 1; i++)
        {
            Vector2 a = road.Points[i], b = road.Points[i + 1], sa = sides[i], sb = sides[i + 1];
            var length = Vector2.Distance(a, b);
            if (length < 0.05f) continue;
            float za = road.Z[i], zb = road.Z[i + 1];
            var structure = road.Structure[i];
            var cell = Cell((a + b) / 2);
            var mesh = Mesh(cell, MeshKind.Ground);
            var half = road.Half;
            Blended(mesh, a, b, sa, sb, za + layer, zb + layer, half, color, along, length, total, startMix, endMix);
            if (sidewalk && structure is not (Profile.Tunnel or Profile.Cutting))
            {
                Beside(road, mesh, a, b, sa, sb, za + 0.015f, zb + 0.015f, SidewalkWidth, YellowBrick(road) ? YellowPaving : Sidewalk, along, length);
            }
            // in a woonerf the street runs on to the houses, in one paving and without a step
            else if (shared && structure is not (Profile.Tunnel or Profile.Cutting))
                Beside(road, mesh, a, b, sa, sb, za + layer - 0.003f, zb + layer - 0.003f, SidewalkWidth, color, along, length);
            along += length;

            if (MathF.Abs(road.Above[i]) > 0.2f || MathF.Abs(road.Above[i + 1]) > 0.2f) Ribbon(Mesh(cell, MeshKind.Drive), a, b, sa, sb, za + layer, zb + layer, half, 0);
            if (road.Category is "major" or "normal" && !road.Tunnel)
                Ribbon(_far, a, b, sa, sb, za - 0.1f, zb - 0.1f, half, Asphalt);

            if (road.Bridge || structure == Profile.Deck) Deck(road, cell, a, b, sa, sb, za + layer, zb + layer);
            else if (structure == Profile.Embankment)
            {
                Embankment(mesh, a, b, sa, sb, za, zb, half + 0.3f, road.Above[i], road.Above[i + 1], road);
                EmbankmentEnd(mesh, road, i, i, sa, Vector2.Normalize(a - b));
                EmbankmentEnd(mesh, road, i, i + 1, sb, Vector2.Normalize(b - a));
            }
            else if (structure is Profile.Cutting or Profile.Tunnel)
            {
                if (Motorway(road)) RingTrench(road, cell, a, b, sa, sb, za, zb, along - length, structure == Profile.Tunnel);
                else Trench(mesh, a, b, sa, sb, za, zb, half + 0.6f, structure == Profile.Tunnel);
            }
            if (structure == Profile.Tunnel && road.Category == "major") ExitSigns(cell, a, b, za, zb, half + 0.6f, along - length, length);
            if (passage && structure is Profile.Tunnel or Profile.Cutting)
                StationPassage(mesh, a, b, sa, sb, za + layer, zb + layer, half + 0.6f, structure == Profile.Tunnel);
        }
        if (road.Tunnel) return;
        EndCaps(road, color, layer, false);
        if (sidewalk) EndCaps(road, YellowBrick(road) ? YellowPaving : Sidewalk, 0.015f, true);
    }

    // where two pavements meet each takes half the other over its last metres (game/js/surfaceblend.js)
    private const float BlendLength = 5;
    private const int BlendSteps = 4;

    /// <summary>The colour an end of a road runs out in: halfway to the other pavement that meets it there.</summary>
    private uint BlendAt(Road road, int end, uint own)
    {
        if (!_nodes.TryGetValue(Node(road.Points[end]), out var list)) return own;
        foreach (var (other, j) in list)
        {
            if (other == road || other.Tunnel || (other.Category == "foot") != (road.Category == "foot") || MathF.Abs(other.Z[j] - road.Z[end]) > 1) continue;
            var theirs = SurfaceColour(other);
            if ((theirs & 0xffffff) != (own & 0xffffff)) return Mix(own, theirs, 0.5f);
        }
        return own;
    }

    private static uint Mix(uint own, uint other, float t)
    {
        uint Channel(int shift) => (uint)MathF.Round(((own >> shift) & 255) + ((int)((other >> shift) & 255) - (int)((own >> shift) & 255)) * t) << shift;
        return Channel(0) | Channel(8) | Channel(16) | (own & 0xff000000);
    }

    private static void Blended(BakedMesh mesh, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float ya, float yb, float half, uint color,
        float along, float length, float total, uint startMix, uint endMix)
    {
        var near = startMix != color && along < BlendLength || endMix != color && total - along - length < BlendLength;
        if (!near)
        {
            Ribbon(mesh, a, b, sa, sb, ya, yb, half, color, along, along + length);
            return;
        }
        var pieces = Math.Max(1, (int)MathF.Ceiling(length / (BlendLength / BlendSteps)));
        for (var k = 0; k < pieces; k++)
        {
            float t0 = (float)k / pieces, t1 = (float)(k + 1) / pieces, middle = along + length * (t0 + t1) / 2;
            var shade = middle < BlendLength ? Mix(startMix, color, middle / BlendLength) : color;
            if (total - middle < BlendLength) shade = Mix(endMix, color, (total - middle) / BlendLength);
            Ribbon(mesh, Vector2.Lerp(a, b, t0), Vector2.Lerp(a, b, t1), Vector2.Lerp(sa, sb, t0), Vector2.Lerp(sa, sb, t1),
                float.Lerp(ya, yb, t0), float.Lerp(ya, yb, t1), half, shade, along + length * t0, along + length * t1);
        }
    }

    private void Deck(Road road, BakedCell cell, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float ya, float yb)
    {
        var detail = Mesh(cell, MeshKind.Detail);
        var mesh = Mesh(cell, MeshKind.Ground);
        // a flat bridge has its sidewalk and the game's own railing sections outside it (bridgerails.js): no second one here
        var flat = road.Above.All(z => MathF.Abs(z) < 0.3f);
        var sections = flat && scenery.HasStreet;
        var half = road.Half + (sections && road.BuiltUp && road.Category is "major" or "normal" ? 1.85f : 0.15f);
        var concrete = Style.WithSurface(Concrete, Surface.Brickwork);
        var high = MathF.Max(ya - (float)Terrain(a), yb - (float)Terrain(b)) > 1.2f;
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector2 p = a + sa * half * sign, q = b + sb * half * sign;
            var outward = Vector2.Normalize(sa + sb) * sign;
            Geometry.Wall(mesh, p, q, ya - 0.7f, yb - 0.7f, ya, yb, outward, concrete);
            // no railing where another bridge road joins on this side
            var probe = (p + q) / 2 + outward * 0.4f;
            if (sections || NearestRoad(probe, 0.1f, (r, i) => r != road && (r.Bridge || r.Structure[i] == Profile.Deck) && MathF.Abs(r.Z[i] - ya) < 1) is not null) continue;
            Geometry.Wall(detail, p, q, ya + 0.95f, yb + 0.95f, ya + 1.05f, yb + 1.05f, outward, Rail);
            Geometry.Wall(detail, p, q, ya + 0.95f, yb + 0.95f, ya + 1.05f, yb + 1.05f, -outward, Rail);
            Geometry.Wall(detail, p, q, ya, yb, ya + 0.12f, yb + 0.12f, -outward, concrete);
            var length = Vector2.Distance(p, q);
            for (var s = 0.5f; s < length; s += 2.4f)
                Geometry.Box(detail, Vector2.Lerp(p, q, s / length), ya + (yb - ya) * s / length, ya + (yb - ya) * s / length + 1, 0.05f, 0.05f, 0, Rail);
        }
        if (Motorway(road)) Guard(road, detail, a, b, sa, sb, ya, yb);
        if (!high) return;
        // the underside, and a pier now and then where nothing runs below
        Geometry.Quad(mesh, Geometry.At(a - sa * half, ya - 0.7f), Geometry.At(b - sb * half, yb - 0.7f), Geometry.At(b + sb * half, yb - 0.7f), Geometry.At(a + sa * half, ya - 0.7f), -Vector3.UnitY, concrete);
        // girders under the deck, every 2.4 m across (roadstructures3d.js)
        for (var across = -half + 0.5f; across <= half - 0.4f; across += 2.4f)
            foreach (var edge in (ReadOnlySpan<float>)[-0.2f, 0.2f])
                Geometry.Wall(detail, a + sa * (across + edge), b + sb * (across + edge), ya - 1.25f, yb - 1.25f, ya - 0.7f, yb - 0.7f,
                    Vector2.Normalize(sa + sb) * MathF.Sign(edge), Style.WithSurface(Style.Rgb(0x8a867d), Surface.Brickwork));
        var span = Vector2.Distance(a, b);
        for (var s = 4f; s < span; s += 22)
        {
            var at = Vector2.Lerp(a, b, s / span);
            var top = ya + (yb - ya) * s / span - 0.7f;
            var ground = _water.Contains(at) ? WaterLevelAt(at, WaterDefault) - 0.6f : Terrain(at);
            if (top - ground < 2 || NearestRoad(at, 1, (r, i) => r != road && r.Z[i] < top - 1.5f) is not null) continue;
            Geometry.Box(mesh, at, ground, top, 0.6f, MathF.Max(0.6f, road.Half - 0.8f), MathF.Atan2((b - a).Y, (b - a).X), concrete);
        }
    }

    private void Embankment(BakedMesh mesh, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float za, float zb, float half, float upA, float upB, Road? road = null)
    {
        var pieces = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(a, b) / 4));
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
            for (var k = 0; k < pieces; k++)
            {
                BankSection At(float t)
                {
                    var n = Vector2.Lerp(sa, sb, t) * sign;
                    var p = Vector2.Lerp(a, b, t) + n * half;
                    var run = n * MathF.Max(0, upA + (upB - upA) * t) * 1.4f;
                    return Section(road, p, run, za + (zb - za) * t);
                }
                float t = (float)k / pieces, u = (float)(k + 1) / pieces;
                // a road underneath may cross a piece between its ends, so look every metre
                var steps = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(a, b) * (u - t)));
                var sections = new BankSection[steps + 1];
                var whole = true;
                for (var s = 0; s <= steps; s++) whole &= (sections[s] = At(t + (u - t) * s / steps)).Open == 1;
                if (whole)
                    BankQuad(mesh, sections[0], sections[steps]);
                else
                    for (var s = 0; s < steps; s++) BankQuad(mesh, sections[s], sections[s + 1]);
            }
        Underpass(mesh, road, a, b, sa, sb, za, zb, half);
    }

    /// <summary>
    /// A way that runs on under a bank goes through it: a wall along both its sides, as far as the bank is wide, and a
    /// ceiling, so nobody looks into the hollow shell.
    /// </summary>
    private void Underpass(BakedMesh mesh, Road? road, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float za, float zb, float half)
    {
        ReadOnlySpan<Vector2> foot = [a + sa * half, b + sb * half, b - sb * half, a - sa * half];
        var centre = (foot[0] + foot[1] + foot[2] + foot[3]) / 4;
        var reach = Vector2.Distance(a, b) / 2 + half;
        var below = new HashSet<(int, int)>();
        for (var x = (int)MathF.Floor((centre.X - reach) / 40); x <= (int)MathF.Floor((centre.X + reach) / 40); x++)
        for (var y = (int)MathF.Floor((centre.Y - reach) / 40); y <= (int)MathF.Floor((centre.Y + reach) / 40); y++)
            if (_roadGrid.TryGetValue((x, y), out var list))
                foreach (var (r, i) in list)
                    if (_roads[r] != road && _roads[r].Structure[i] != Profile.Tunnel && MathF.Max(_roads[r].Z[i], _roads[r].Z[i + 1]) < MathF.Min(za, zb) - Beneath)
                        below.Add((r, i));
        var stone = Style.WithSurface(Concrete, Surface.Brickwork);
        var along = b - a;
        float Top(Vector2 p) => float.Lerp(za, zb, Math.Clamp(Vector2.Dot(p - a, along) / along.LengthSquared(), 0, 1));
        var crossed = false;
        // a ceiling only where there is room to walk under it
        var roofed = false;
        var lowest = MathF.Min(za, zb) - Headroom;
        foreach (var (r, i) in below.Order())
        {
            var under = _roads[r];
            Vector2 from = under.Points[i], to = under.Points[i + 1];
            if (Vector2.DistanceSquared(from, to) < 0.01f) continue;
            var d = Vector2.Normalize(to - from);
            var side = new Vector2(-d.Y, d.X) * (under.Half + Margin(under));
            // the lanes themselves reach the bank, also when both walls fall outside it
            var room = MathF.Max(under.Z[i], under.Z[i + 1]) < lowest;
            crossed |= Clip(from, to, foot) is not null;
            roofed |= room && Clip(from, to, foot) is not null;
            foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
            {
                if (Clip(from + side * sign, to + side * sign, foot) is not var (p, q)) continue;
                var pieces = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(p, q)));
                for (var k = 0; k < pieces; k++)
                {
                    Vector2 u = Vector2.Lerp(p, q, (float)k / pieces), v = Vector2.Lerp(p, q, (float)(k + 1) / pieces), middle = (u + v) / 2;
                    // no wall across what else runs below: a cycle path beside the street shares the passage
                    if (below.Any(o => o != (r, i) && OnSegment(_roads[o.Item1], o.Item2, middle, -0.05f))) continue;
                    crossed = true;
                    roofed |= room;
                    Geometry.Wall(mesh, u, v, Terrain(u) - 0.05f, Terrain(v) - 0.05f, Top(u) - 0.05f, Top(v) - 0.05f, new Vector2(d.Y, -d.X) * sign, stone);
                }
            }
        }
        if (crossed && roofed)
            Geometry.Quad(mesh, Geometry.At(foot[0], za - Ceiling), Geometry.At(foot[1], zb - Ceiling), Geometry.At(foot[2], zb - Ceiling), Geometry.At(foot[3], za - Ceiling), -Vector3.UnitY, stone);
    }

    private const float Beneath = 0.5f, Ceiling = 0.4f, Headroom = 2.2f;

    // the part of a line inside a convex four-sided foot
    private static (Vector2, Vector2)? Clip(Vector2 from, Vector2 to, ReadOnlySpan<Vector2> foot)
    {
        var turn = MathF.Sign(Polygons.Cross(foot[1] - foot[0], foot[2] - foot[1]));
        var d = to - from;
        float t0 = 0, t1 = 1;
        for (var k = 0; k < 4; k++)
        {
            var edge = foot[(k + 1) % 4] - foot[k];
            var at = turn * Polygons.Cross(edge, from - foot[k]);
            var change = turn * Polygons.Cross(edge, d);
            if (MathF.Abs(change) < 1e-6f)
            {
                if (at < 0) return null;
                continue;
            }
            var t = -at / change;
            if (change > 0) t0 = MathF.Max(t0, t);
            else t1 = MathF.Min(t1, t);
        }
        return t1 - t0 < 1e-3f ? null : (from + d * t0, from + d * t1);
    }

    // what lies beside a lane and stays clear as well: the pavement of a street
    private static float Margin(Road r) => Sidewalked(r) || Shared(r) && r.BuiltUp ? SidewalkWidth : 0.15f;

    private static bool OnSegment(Road r, int segment, Vector2 at, float margin)
    {
        Vector2 a = r.Points[segment], d = r.Points[segment + 1] - a;
        var s = d.LengthSquared() < 1e-4f ? 0 : Math.Clamp(Vector2.Dot(at - a, d) / d.LengthSquared(), 0, 1);
        return Vector2.Distance(at, a + d * s) <= r.Half + Margin(r) + margin;
    }

    /// <summary>One cross-section of a bank: from the edge at the top to the toe, as far as nothing runs below it.</summary>
    /// <param name="Open">The part of the slope that is drawn: 1 the whole, 0 none.</param>
    private readonly record struct BankSection(Vector2 Edge, float Top, Vector2 End, float Height, float Ground, float Open);

    private BankSection Section(Road? road, Vector2 edge, Vector2 run, float top)
    {
        var toe = edge + run;
        var low = Terrain(toe) - 0.04f;
        var open = Open(road, edge, toe, top, low);
        var end = edge + run * open;
        var height = float.Lerp(top, low, open);
        return new(edge, top, end, height, open == 1 ? low : MathF.Min(height, Terrain(end) - 0.04f), open);
    }

    private void BankQuad(BakedMesh mesh, BankSection from, BankSection to)
    {
        if (from.Open <= 0 && to.Open <= 0) return;
        var grass = Style.WithSurface(Verge, Surface.Grass);
        Geometry.Slope(mesh, Geometry.At(from.Edge, from.Top), Geometry.At(to.Edge, to.Top), Geometry.At(to.End, to.Height), grass, from.Edge, to.Edge, to.End);
        Geometry.Slope(mesh, Geometry.At(from.Edge, from.Top), Geometry.At(to.End, to.Height), Geometry.At(from.End, from.Height), grass, from.Edge, to.End, from.End);
        // where the slope is cut short for a road or a path, a wall holds the ground up beside it
        if (from.Height - from.Ground < 0.15f && to.Height - to.Ground < 0.15f) return;
        var out_ = from.End - from.Edge + (to.End - to.Edge);
        var along = to.End - from.End;
        if (along.LengthSquared() < 1e-4f) return;
        var normal = Vector2.Normalize(new Vector2(-along.Y, along.X));
        if (Vector2.Dot(normal, out_) < 0) normal = -normal;
        Geometry.Wall(mesh, from.End, to.End, from.Ground, to.Ground, from.Height, to.Height, normal, Style.WithSurface(Concrete, Surface.Brickwork));
    }

    /// <summary>How far down a slope from its edge to its toe it stays clear of everything that runs below it (0 to 1).</summary>
    private float Open(Road? road, Vector2 edge, Vector2 toe, float top, float low)
    {
        var length = Vector2.Distance(edge, toe);
        var steps = Math.Max(1, (int)MathF.Ceiling(length / 0.25f));
        for (var i = 0; i <= steps; i++)
        {
            var s = (float)i / steps;
            if (BankOnLane(road, Vector2.Lerp(edge, toe, s), top, float.Lerp(top, low, s))) return MathF.Max(0, (float)(i - 1) / steps);
        }
        return 1;
    }

    // No bank over what runs beside or below it. Level with the top only the lanes of a road count (a slip road that joins
    // keeps its bank up to there); lower down a street, its pavement and the paths count too. A road only has lanes beside
    // itself, not in a circle round its end. Under a deck there is room for one.
    private bool BankOnLane(Road? road, Vector2 at, float top, float height) =>
        NearestRoad(at, SidewalkWidth, (r, i) =>
        {
            if (r == road || r.Structure[i] == Profile.Tunnel || r.Z[i] >= top + 0.3f) return false;
            var below = MathF.Max(r.Z[i], r.Z[i + 1]) < top - Beneath;
            if (!below && !Cars(r)) return false;
            var margin = !below ? -0.1f : Margin(r);
            Vector2 a = r.Points[i], d = r.Points[i + 1] - a;
            var s = d.LengthSquared() < 1e-4f ? 0 : Math.Clamp(Vector2.Dot(at - a, d) / d.LengthSquared(), 0, 1);
            return Vector2.Distance(at, a + d * s) <= r.Half + margin && Alongside(r, i, at)
                && !(OnDeck(r, i) && MathF.Min(r.Z[i], r.Z[i + 1]) - DeckDepth > height);
        }) is not null;

    private const float DeckDepth = 1.25f;

    private static bool OnDeck(Road road, int segment) => road.Bridge || road.Structure[segment] == Profile.Deck;

    private static bool Alongside(Road road, int segment, Vector2 at)
    {
        Vector2 a = road.Points[segment], d = road.Points[segment + 1] - a;
        var s = Vector2.Dot(at - a, d);
        // only the two ends of the road: in a bend the lanes do run on round the corner
        return (segment > 0 || s >= 0) && (segment < road.Points.Length - 2 || s <= d.LengthSquared());
    }

    /// <summary>
    /// Closes the end of an embankment, which is a shell: with an abutment where a deck takes over, and with a grass corner where
    /// it meets a road of another width. Where it just runs on nothing is added.
    /// </summary>
    /// <param name="end">The vertex of the segment that may be an end.</param>
    /// <param name="outward">Along the road, away from the embankment.</param>
    private void EmbankmentEnd(BakedMesh mesh, Road road, int segment, int end, Vector2 side, Vector2 outward)
    {
        var at = road.Points[end];
        float top = road.Z[end], up = road.Above[end];
        if (up < 0.5f) return;
        bool deck = false, open = true;
        var next = end == segment ? segment - 1 : segment + 1;
        if (next >= 0 && next < road.Structure.Length)
            (deck, open) = (OnDeck(road, next), road.Structure[next] != Profile.Embankment);
        else if (_nodes.TryGetValue(Node(at), out var met))
            foreach (var (other, j) in met)
            {
                if (other == road || other.Tunnel || MathF.Abs(other.Z[j] - top) > 0.5f) continue;
                for (var i = Math.Max(0, j - 1); i <= j && i < other.Structure.Length; i++)
                {
                    deck |= OnDeck(other, i);
                    var way = Vector2.Normalize(other.Points[j == i ? i + 1 : i] - at);
                    if (other.Structure[i] == Profile.Embankment && MathF.Abs(other.Half - road.Half) < 0.2f && Vector2.Dot(way, outward) > 0.9f) open = false;
                }
            }
        if (!deck && !open) return;
        var half = road.Half + 0.3f;
        if (deck)
        {
            Abutment(mesh, road, at, side, outward, half, top, up);
            return;
        }
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            var edge = at + side * half * sign;
            var toe = edge + side * up * 1.4f * sign;
            if (Open(road, edge, toe, top, Terrain(toe) - 0.04f) < 1) continue;
            var grass = Style.WithSurface(Verge, Surface.Grass);
            var last = toe;
            for (var k = 1; k <= 3; k++)
            {
                var (sin, cos) = MathF.SinCos(k * MathF.PI / 6);
                var corner = edge + (side * sign * cos + outward * sin) * up * 1.4f;
                if (Open(road, edge, corner, top, Terrain(corner) - 0.04f) < 1) break;
                Geometry.Slope(mesh, Geometry.At(edge, top), Geometry.At(last, Terrain(last) - 0.04f), Geometry.At(corner, Terrain(corner) - 0.04f), grass, edge, last, corner);
                last = corner;
            }
        }
    }

    // the stone wall across the end of a bank where a deck takes over, with the slopes on both sides in it
    private void Abutment(BakedMesh mesh, Road? road, Vector2 at, Vector2 side, Vector2 outward, float half, float top, float up)
    {
        var stone = Style.WithSurface(Concrete, Surface.Brickwork);
        var ground = Terrain(at) - 0.04f;
        Geometry.Wall(mesh, at - side * half, at + side * half, ground, ground, top - 0.02f, top - 0.02f, outward, stone);
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            var cut = Section(road, at + side * half * sign, side * up * 1.4f * sign, top - 0.02f);
            if (cut.Open <= 0) continue;
            var normal = new Vector3(outward.X, 0, outward.Y);
            var run = cut.Open * up * 1.4f;
            Geometry.Triangle(mesh, Geometry.At(cut.Edge, cut.Top), Geometry.At(cut.End, cut.Height), Geometry.At(cut.Edge, ground), normal, stone,
                new(0, top), new(run, cut.Height), new(0, ground));
            if (cut.Height - cut.Ground >= 0.15f)
                Geometry.Triangle(mesh, Geometry.At(cut.End, cut.Height), Geometry.At(cut.End, cut.Ground), Geometry.At(cut.Edge, ground), normal, stone,
                    new(run, cut.Height), new(run, cut.Ground), new(0, ground));
        }
    }

    // a strip beside the asphalt on both sides (pavement, verge), in short pieces, left out where it would lie over
    // another carriageway
    private void Beside(Road road, BakedMesh mesh, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float za, float zb, float width, uint color, float along, float length)
    {
        var pieces = Math.Max(1, (int)MathF.Ceiling(length / 2));
        float inner = MathF.Max(0, road.Half - 0.15f), outer = road.Half + width;
        foreach (var side in (ReadOnlySpan<float>)[1, -1])
            for (var k = 0; k < pieces; k++)
            {
                float t = (float)k / pieces, u = (float)(k + 1) / pieces;
                Vector2 pa = Vector2.Lerp(a, b, t), pb = Vector2.Lerp(a, b, u), na = Vector2.Lerp(sa, sb, t) * side, nb = Vector2.Lerp(sa, sb, u) * side;
                float ya = za + (zb - za) * t, yb = za + (zb - za) * u;
                Vector2 middle = (pa + pb) / 2, out_ = (na + nb) / 2;
                if (OnDrive(middle + out_ * (road.Half + width / 2))) continue;
                // a grass verge does not hang over a way that runs lower beside the road
                if ((color >> 24 & 15) == Gde.World.Surface.Grass && (BankOnLane(road, middle + out_ * (road.Half + width / 2), ya, ya)
                    || BankOnLane(road, middle + out_ * outer, ya, ya))) continue;
                if (Covers(road, middle + out_ * (road.Half + 0.2f), ya) || Covers(road, middle + out_ * (road.Half + width / 2), ya) || Covers(road, middle + out_ * (outer - 0.1f), ya)) continue;
                Vector2 p = pa + na * inner, q = pb + nb * inner, q1 = pb + nb * outer, p1 = pa + na * outer;
                float u0 = along + length * t, u1 = along + length * u;
                if (side > 0) Geometry.Quad(mesh, Geometry.At(p, ya), Geometry.At(q, yb), Geometry.At(q1, yb), Geometry.At(p1, ya), Vector3.UnitY, color, new(u0, inner), new(u1, inner), new(u1, outer), new(u0, outer));
                else Geometry.Quad(mesh, Geometry.At(p1, ya), Geometry.At(q1, yb), Geometry.At(q, yb), Geometry.At(p, ya), Vector3.UnitY, color, new(u0, -outer), new(u1, -outer), new(u1, -inner), new(u0, -inner));
            }
    }

    // is this spot on the carriageway of another road at about this height?
    private bool Covers(Road road, Vector2 p, float height) =>
        NearestRoad(p, -0.1f, (r, i) => r != road && Cars(r) && MathF.Abs(r.Z[i] - height) < 2) is not null;

    // green "emergency exit" signs with the running figure on both walls of a road tunnel, every 50 m
    private void ExitSigns(BakedCell cell, Vector2 a, Vector2 b, float za, float zb, float half, float from, float length)
    {
        var mesh = Mesh(cell, MeshKind.Detail);
        var along = (b - a) / length;
        var side = new Vector2(-along.Y, along.X);
        uint green = Style.Rgb(0x1f8a4c), white = Style.Rgb(0xf6f6f1);
        for (var s = MathF.Ceiling(from / 50) * 50; s < from + length; s += 50)
            foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
            {
                var at = a + along * (s - from) + side * ((half - 0.04f) * sign);
                var height = za + (zb - za) * (s - from) / length + 1.5f;
                var normal = -side * sign;
                Rectangle(mesh, at, height, normal, 0.01f, 0, 0, 0.55f, 0.28f, green);
                Rectangle(mesh, at, height, normal, 0.02f, -0.28f, 0.14f, 0.05f, 0.05f, white);
                Rectangle(mesh, at, height, normal, 0.02f, -0.28f, -0.02f, 0.05f, 0.1f, white);
                Rectangle(mesh, at, height, normal, 0.02f, -0.32f, -0.17f, 0.04f, 0.07f, white);
                Rectangle(mesh, at, height, normal, 0.02f, -0.22f, -0.17f, 0.04f, 0.07f, white);
                Rectangle(mesh, at, height, normal, 0.02f, 0.18f, 0, 0.18f, 0.05f, white);
            }
    }

    private void Trench(BakedMesh mesh, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float za, float zb, float half, bool covered)
    {
        var wall = Style.WithSurface(Concrete, Surface.Brickwork);
        Ribbon(mesh, a, b, sa, sb, za - 0.02f, zb - 0.02f, half, Style.Rgb(0x6a6862));
        float ta = Terrain(a) - 0.04f, tb = Terrain(b) - 0.04f;
        if (covered) (ta, tb) = (MathF.Min(ta, za + 4.8f), MathF.Min(tb, zb + 4.8f));
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector2 p = a + sa * half * sign, q = b + sb * half * sign;
            Geometry.Wall(mesh, p, q, za - 0.02f, zb - 0.02f, MathF.Max(ta, za), MathF.Max(tb, zb), -Vector2.Normalize(sa + sb) * sign, wall);
        }
        SunShade(a, b, sa, sb, za, zb, ta, tb, half, covered);
        if (!covered) return;
        // portal faces, so that no gap shows between the ceiling and the ground where the tunnel opens
        Vector2 left = sa * half, right = sb * half;
        foreach (var (p, q, y, top, facing) in new[] { (a - left, a + left, ta, Terrain(a) - 0.04f, a - b), (b - right, b + right, tb, Terrain(b) - 0.04f, b - a) })
        {
            if (top - y < 0.05f) continue;
            Geometry.Wall(mesh, p, q, y, y, top, top, Vector2.Normalize(facing), wall);
            Geometry.Wall(mesh, p, q, y, y, top, top, -Vector2.Normalize(facing), wall);
        }
        Geometry.Quad(mesh, Geometry.At(a - sa * half, ta), Geometry.At(b - sb * half, tb), Geometry.At(b + sb * half, tb), Geometry.At(a + sa * half, ta), -Vector3.UnitY, Style.Rgb(0x55534e));
    }

    // Ground meshes throw no shadow, so the sun shone through the earth: the trees above a tunnel or beside a cutting laid
    // hard blots on the road below. The building meshes do cast: faces just behind the walls and in the roof, unseen.
    private void SunShade(Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float za, float zb, float ta, float tb, float half, bool covered)
    {
        var mesh = Mesh(Cell((a + b) / 2), MeshKind.BuildingNear);
        var colour = Style.Rgb(0x55534e);
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector2 p = a + sa * (half + 0.08f) * sign, q = b + sb * (half + 0.08f) * sign;
            var outward = Vector2.Normalize(sa + sb) * sign;
            foreach (var facing in new[] { outward, -outward })
                Geometry.Wall(mesh, p, q, za - 0.02f, zb - 0.02f, MathF.Max(ta, za), MathF.Max(tb, zb), facing, colour);
        }
        if (covered)
            Geometry.Quad(mesh, Geometry.At(a - sa * half, ta + 0.01f), Geometry.At(b - sb * half, tb + 0.01f), Geometry.At(b + sb * half, tb + 0.01f), Geometry.At(a + sa * half, ta + 0.01f), Vector3.UnitY, colour);
    }

    // on a viaduct of a motorway: a steel rail inside the parapet and close bars in the railing
    private void Guard(Road road, BakedMesh detail, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float ya, float yb)
    {
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector2 p = a + sa * (road.Half + 0.05f) * sign, q = b + sb * (road.Half + 0.05f) * sign;
            var inward = -Vector2.Normalize(sa + sb) * sign;
            if (NearestRoad((p + q) / 2 - inward * 0.6f, 0.1f, (r, i) => r != road && (r.Bridge || r.Structure[i] == Profile.Deck) && MathF.Abs(r.Z[i] - ya) < 1) is not null) continue;
            Geometry.Wall(detail, p, q, ya + 0.45f, yb + 0.45f, ya + 0.75f, yb + 0.75f, inward, Steel);
            Vector2 x = a + sa * (road.Half + 0.15f) * sign, y = b + sb * (road.Half + 0.15f) * sign;
            var length = Vector2.Distance(x, y);
            for (var s = 0.2f; s < length; s += 0.6f)
            {
                var at = Vector2.Lerp(x, y, s / length);
                var next = Vector2.Lerp(x, y, MathF.Min(1, (s + 0.06f) / length));
                var g = ya + (yb - ya) * s / length;
                Geometry.Wall(detail, at, next, g + 0.12f, g + 0.12f, g + 0.95f, g + 0.95f, inward, Coping);
                Geometry.Wall(detail, at, next, g + 0.12f, g + 0.12f, g + 0.95f, g + 0.95f, -inward, Coping);
            }
        }
    }

    private static readonly uint CladBrick = Style.Rgb(0x8b4c3a, Gde.World.Surface.Brickwork), CladDark = Style.Rgb(0x6f6b66),
        CladRib = Style.Rgb(0x5a5753), TunnelWall = Style.Rgb(0xbcb390), TunnelRoof = Style.Rgb(0x8a8678), LampGlow = Style.Rgb(0xfff0b0, 1 << 4);

    /// <summary>
    /// A sunken motorway: clad walls with a coping and a fence, a low concrete barrier where the other carriageway lies
    /// beside it, and in a tunnel pale walls under two rows of lamps.
    /// </summary>
    private void RingTrench(Road road, BakedCell cell, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float za, float zb, float along, bool covered)
    {
        var mesh = Mesh(cell, MeshKind.Ground);
        var detail = Mesh(cell, MeshKind.Detail);
        var half = road.Half + 0.6f;
        Ribbon(mesh, a, b, sa, sb, za - 0.02f, zb - 0.02f, half, Style.Rgb(0x6a6862));
        float ta = Terrain(a) - 0.04f, tb = Terrain(b) - 0.04f;
        if (covered) (ta, tb) = (MathF.Min(ta, za + 4.8f), MathF.Min(tb, zb + 4.8f));
        var mid = (a + b) / 2;
        var brick = Side.BrickCladding(originX + mid.X, originY + mid.Y);
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector2 p = a + sa * half * sign, q = b + sb * half * sign;
            var outward = Vector2.Normalize(sa + sb) * sign;
            // the other carriageway in the same cutting: no wall between them, only a low barrier
            if (!covered && NearestRoad((p + q) / 2 + outward * 2, 2, (r, i) => r != road && Motorway(r)
                    && r.Structure[i] is Profile.Cutting && MathF.Abs(r.Z[i] - za) < 1.5f) is not null)
            {
                ConcreteKerb(detail, p, q, za, zb, outward);
                continue;
            }
            float topA = MathF.Max(ta, za), topB = MathF.Max(tb, zb);
            Geometry.Wall(mesh, p, q, za - 0.02f, zb - 0.02f, topA, topB, -outward, covered ? TunnelWall : brick ? CladBrick : CladDark);
            // a light foot, as along the whole ring
            Geometry.Wall(detail, p - outward * 0.04f, q - outward * 0.04f, za, zb, za + 0.9f, zb + 0.9f, -outward, Barrier);
            if (covered) continue;
            var length = Vector2.Distance(p, q);
            if (!brick)
                for (var s = 1.4f - along % 1.4f; s < length; s += 1.4f)
                {
                    Vector2 x = Vector2.Lerp(p, q, s / length), y = Vector2.Lerp(p, q, MathF.Min(1, (s + 0.25f) / length));
                    float low = za + (zb - za) * s / length, high = topA + (topB - topA) * s / length;
                    if (high - low > 1.2f) Geometry.Wall(detail, x - outward * 0.05f, y - outward * 0.05f, low + 0.9f, low + 0.9f, high, high, -outward, CladRib);
                }
            if (topA - za < 1 && topB - zb < 1) continue;
            // the coping and a fence on top of the wall
            Geometry.Wall(detail, p - outward * 0.1f, q - outward * 0.1f, topA - 0.1f, topB - 0.1f, topA + 0.2f, topB + 0.2f, -outward, Coping);
            Geometry.Wall(detail, p, q, topA + 1.1f, topB + 1.1f, topA + 1.18f, topB + 1.18f, -outward, Rail);
            Geometry.Wall(detail, p, q, topA + 1.1f, topB + 1.1f, topA + 1.18f, topB + 1.18f, outward, Rail);
            for (var s = 1f; s < length; s += 2.5f)
            {
                var at = Vector2.Lerp(p, q, s / length);
                var g = topA + (topB - topA) * s / length;
                Geometry.Box(detail, at, g, g + 1.18f, 0.04f, 0.04f, 0, Rail);
            }
        }
        SunShade(a, b, sa, sb, za, zb, ta, tb, half, covered);
        if (!covered) return;
        Vector2 left = sa * half, right = sb * half;
        foreach (var (p, q, y, top, facing) in new[] { (a - left, a + left, ta, Terrain(a) - 0.04f, a - b), (b - right, b + right, tb, Terrain(b) - 0.04f, b - a) })
        {
            if (top - y < 0.05f) continue;
            var face = brick ? CladBrick : CladDark;
            Geometry.Wall(mesh, p, q, y, y, top, top, Vector2.Normalize(facing), face);
            Geometry.Wall(mesh, p, q, y, y, top, top, -Vector2.Normalize(facing), face);
        }
        Geometry.Quad(mesh, Geometry.At(a - sa * half, ta), Geometry.At(b - sb * half, tb), Geometry.At(b + sb * half, tb), Geometry.At(a + sa * half, ta), -Vector3.UnitY, TunnelRoof);
        // two rows of lamps under the roof, one every six metres
        var run = Vector2.Distance(a, b);
        var direction = (b - a) / run;
        for (var s = 6 - along % 6; s < run; s += 6)
        {
            var at = Vector2.Lerp(a, b, s / run);
            var height = float.Lerp(ta, tb, s / run) - 0.06f;
            foreach (var row in (ReadOnlySpan<float>)[-0.45f, 0.45f])
            {
                var centre = at + new Vector2(-direction.Y, direction.X) * (road.Half * row);
                Vector2 x = direction * 0.8f, y = new Vector2(-direction.Y, direction.X) * 0.18f;
                Geometry.Quad(detail, Geometry.At(centre - x - y, height), Geometry.At(centre + x - y, height), Geometry.At(centre + x + y, height), Geometry.At(centre - x + y, height), -Vector3.UnitY, LampGlow);
            }
        }
    }

    private static void ConcreteKerb(BakedMesh mesh, Vector2 p, Vector2 q, float za, float zb, Vector2 outward)
    {
        Geometry.Wall(mesh, p, q, za, zb, za + 0.85f, zb + 0.85f, -outward, Barrier);
        Geometry.Wall(mesh, p, q, za, zb, za + 0.85f, zb + 0.85f, outward, Barrier);
    }

    private void Zebra(Vector2 p)
    {
        if (NearestRoad(p, 1, (r, _) => r.Category is "major" or "normal" or "minor") is not { } near) return;
        // the junction model already painted a crossing here
        if (_zebras.Any(z => Vector2.DistanceSquared(z, near.Closest) < 64)) return;
        _zebras.Add(near.Closest);
        var side = new Vector2(-near.Direction.Y, near.Direction.X);
        var mesh = Mesh(Cell(near.Closest), MeshKind.Detail);
        for (var s = -near.Road.Half + 0.4f; s < near.Road.Half - 0.3f; s += 1)
        {
            var c = near.Closest + side * s;
            Vector2 x = near.Direction * 1.6f, y = side * 0.25f;
            var h = near.Height + Layer(near.Road) + 0.014f;
            Geometry.Quad(mesh, Geometry.At(c - x - y, h), Geometry.At(c + x - y, h), Geometry.At(c + x + y, h), Geometry.At(c - x + y, h), Vector3.UnitY, Paint);
        }
    }
}
