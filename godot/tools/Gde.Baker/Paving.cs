using System.Numerics;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>What a road is paved with; the order is the rank that decides who lies on top where two of one layer overlap.</summary>
internal enum Pavement { Gravel, KlinkerGrey, Concrete, KlinkerRed, Tiles, Asphalt }

/// <summary>Road surfaces per type (game/js/roadsurface.js roadSurface) and what closes the junctions between the ribbons.</summary>
internal sealed partial class TileBaker
{
    // the style bits of the surface code, read by building.gdshader
    private const int RoadStyle = 1 << 4, TileStyle = 2 << 4, GravelStyle = 3 << 4, ConcreteStyle = 4 << 4;

    private readonly Dictionary<(int, int), List<(Road Road, int Vertex)>> _nodes = [];

    /// <summary>The paving of a road: the OSM tag, else what the BGT says, else by road class and a number per street.</summary>
    private static Pavement PavementOf(string category, string type, string tag, string bgt, Vector2 first, Vector2 middle)
    {
        Pavement? tagged = category == "cycle" ? null : tag switch
        {
            "asphalt" or "paved" => Pavement.Asphalt,
            "concrete" or "concrete:plates" or "concrete:lanes" => Pavement.Concrete,
            "paving_stones" or "bricks" or "brick" or "clinker" => Pavement.KlinkerRed,
            "sett" or "cobblestone" or "unhewn_cobblestone" or "cobblestone:flattened" => Pavement.KlinkerGrey,
            "gravel" or "fine_gravel" or "compacted" or "unpaved" or "dirt" or "ground" or "pebblestone" or "shells" or "sand" => Pavement.Gravel,
            _ => null,
        };
        if (tagged is { } known && (category != "foot" || known != Pavement.Asphalt)) return known;
        var v = Math.Sin(first.X * 12.9898 + first.Y * 78.233) * 43758.5453;
        var h = v - Math.Floor(v);
        switch (bgt)
        {
            case "klinker": return h < 0.55 ? Pavement.KlinkerRed : Pavement.KlinkerGrey;
            case "asphalt": return Pavement.Asphalt;
            case "klinker_red": return Pavement.KlinkerRed;
            case "klinker_grey": return Pavement.KlinkerGrey;
            case "gravel": return Pavement.Gravel;
            case "tiles": return Pavement.Tiles;
        }
        // the city centre lays more bricks
        var inner = Vector2.Distance(middle, new(100.63f, 76.18f)) < 1500;
        return category switch
        {
            "foot" => type == "pedestrian" ? Pavement.KlinkerGrey : Pavement.Tiles,
            "normal" when type == "residential" && h < (inner ? 0.85 : 0.35) => Pavement.KlinkerRed,
            "normal" when type == "unclassified" && inner && h < 0.3 => Pavement.KlinkerRed,
            "minor" when type == "living_street" => Pavement.KlinkerRed,
            "minor" when type == "track" => Pavement.Gravel,
            "minor" when h < (inner ? 0.9 : 0.5) => h < 0.45 ? Pavement.KlinkerGrey : Pavement.KlinkerRed,
            _ => Pavement.Asphalt,
        };
    }

    // Seen in summer street pictures (docs/GODOT-WERKELIJKHEID.md): the Vismarkt and the streets south of the Grote
    // Markt are laid in yellow-brown brick, not red. World metres; the Grote Markt itself (north of y 200) stays red.
    private bool YellowBrick(Road road)
    {
        if (road.Points.Length == 0) return false;
        var middle = road.Points[road.Points.Length / 2];
        double x = originX + middle.X, y = originY + middle.Y;
        return x is > -130 and < 360 && y is > 200 and < 520;
    }

    private static readonly uint YellowPaving = Style.Rgb(0x9b845e, (byte)(Surface.Paving | RoadStyle));

    private uint SurfaceColour(Road road) => road.Category == "cycle" ? Style.Rgb(0x974335, (byte)(Surface.Asphalt | RoadStyle)) : road.Surface switch
    {
        // porous asphalt on the motorways is darker
        Pavement.Asphalt => Style.Rgb(road.Type is "motorway" or "motorway_link" or "trunk" or "trunk_link" ? 0x46484c : road.Category switch { "major" => 0x57595c, "normal" => 0x505256, _ => 0x55575a },
            (byte)(Surface.Asphalt | RoadStyle)),
        Pavement.KlinkerRed or Pavement.KlinkerGrey when YellowBrick(road) => YellowPaving,
        // the clinkers of the streets in the pictures are a muted brown-rose, lighter than fresh brick
        Pavement.KlinkerRed => Style.Rgb(0x8b665a, (byte)(Surface.Paving | RoadStyle)),
        Pavement.KlinkerGrey => Style.Rgb(0x7f7a72, (byte)(Surface.Paving | RoadStyle)),
        Pavement.Tiles => Style.Rgb(0x999388, (byte)(Surface.Paving | TileStyle)),
        Pavement.Concrete => Style.Rgb(0x9c998f, (byte)(Surface.Paving | ConcreteStyle)),
        _ => Style.Rgb(0xa8977a, (byte)(Surface.Paving | GravelStyle)),
    };

    /// <summary>Height of the surface above the profile of the road: by class, and a hair by paving.</summary>
    private static float Layer(Road road) => road.Category switch { "foot" => 0.025f, "cycle" => 0.04f, "minor" => 0.05f, "normal" => 0.06f, _ => 0.07f } + (int)road.Surface * 0.0007f;

    private static (int, int) Node(Vector2 p) => ((int)MathF.Round(p.X * 10), (int)MathF.Round(p.Y * 10));

    private void IndexNodes(Road road)
    {
        foreach (var i in road.Original)
        {
            var key = Node(road.Points[i]);
            if (!_nodes.TryGetValue(key, out var list)) _nodes[key] = list = [];
            list.Add((road, i));
        }
    }

    /// <summary>
    /// Half discs at the ends of a way where it meets others at an angle: square ribbon ends would leave wedges of bare
    /// ground in every junction and bend between two ways.
    /// </summary>
    private void EndCaps(Road road, uint color, float layer, bool sidewalk)
    {
        foreach (var end in (ReadOnlySpan<int>)[0, road.Points.Length - 1])
        {
            if (!_nodes.TryGetValue(Node(road.Points[end]), out var list)) continue;
            var p = road.Points[end];
            var inward = road.Points[end == 0 ? 1 : end - 1] - p;
            if (inward.LengthSquared() < 0.01f) continue;
            var outward = -Vector2.Normalize(inward);
            float widest = 0, straightest = -1;
            var arms = 0;
            foreach (var (other, j) in list)
            {
                if (other == road && j == end) continue;
                if (other.Tunnel || (other.Category == "foot") != (road.Category == "foot") || MathF.Abs(other.Z[j] - road.Z[end]) > 1) continue;
                widest = MathF.Max(widest, other.Half);
                foreach (var d in (ReadOnlySpan<int>)[-1, 1])
                {
                    if (j + d < 0 || j + d >= other.Points.Length) continue;
                    var away = other.Points[j + d] - p;
                    if (away.LengthSquared() < 0.01f) continue;
                    arms++;
                    straightest = MathF.Max(straightest, Vector2.Dot(Vector2.Normalize(away), outward));
                }
            }
            // nothing to close at a dead end or where one way simply carries on
            if (arms == 0 || arms == 1 && straightest > 0.999f) continue;
            var radius = MathF.Min(road.Half, widest) + (sidewalk ? SidewalkWidth : 0);
            var y = road.Z[end] + layer;
            var mesh = Mesh(Cell(p), MeshKind.Ground);
            var side = new Vector2(-outward.Y, outward.X);
            Vector2 At(int k) => p + (outward * MathF.Sin(k * MathF.PI / 8) + side * MathF.Cos(k * MathF.PI / 8)) * radius;
            for (var k = 0; k < 8; k++)
            {
                if (sidewalk && (Covers(road, (At(k) + At(k + 1)) / 2, y) || Covers(road, (p + At(k) + At(k + 1)) / 3, y))) continue;
                Geometry.Triangle(mesh, Geometry.At(p, y), Geometry.At(At(k), y), Geometry.At(At(k + 1), y), Vector3.UnitY, color);
            }
            if (MathF.Abs(road.Above[end]) > 0.2f && !sidewalk)
                for (var k = 0; k < 8; k++)
                    Geometry.Triangle(Mesh(Cell(p), MeshKind.Drive), Geometry.At(p, y), Geometry.At(At(k), y), Geometry.At(At(k + 1), y), Vector3.UnitY, 0);
        }
    }

    // ---------------------------------------------------------------- junction paint

    private readonly Dictionary<long, Road> _byGid = [];
    private readonly List<Vector2> _junctionPaint = [], _zebras = [];

    private readonly record struct Arm(Road Road, int Vertex, int Step, int Rule, float Stop, bool Enters);
    private const int SignalRule = 1, YieldRule = 3;

    /// <summary>Shark teeth, stop lines and crossings of the junction model of the tile (junctions.js, section JUNCTIONS).</summary>
    private void JunctionPaint(Table? rows, Table? furniture)
    {
        var placed = new Dictionary<Road, List<float>>();
        foreach (var (key, arms) in Junctions(rows, furniture))
        {
            var main = arms.Max(a => Priority(a.Road));
            foreach (var (road, vertex, d, rule, stop, enters) in arms)
            {
                if (road.Tunnel || !Cars(road) || rule is not (SignalRule or YieldRule) || _exits.Contains((road, vertex))) continue;
                var path = new Path(road, Sides(road.Points), Layer(road));
                var node = 0f;
                for (var i = 1; i <= vertex; i++) node += Vector2.Distance(road.Points[i - 1], road.Points[i]);
                float hw = road.Half, divider = RoadRules.Layout(road.Traits).Divider;
                if (float.IsNaN(divider)) divider = 0;
                // the approach: the whole width of a one-way road, else the half right of travel towards the node
                var (from, to) = road.OneWay ? (0.3f - hw, hw - 0.3f) : d < 0 ? (divider + 0.2f, hw - 0.3f) : (0.3f - hw, divider - 0.2f);
                if (rule == YieldRule)
                {
                    var s = node + d * (stop + 0.3f);
                    // an arm cut into short ways (the splitter island of a roundabout): the teeth move to the end of this one
                    if (!enters || s < -4 || s > path.Length + 4 || path.Length < 2) continue;
                    s = Math.Clamp(s, 0.7f, path.Length - 0.7f);
                    var (p, height, direction) = path.Point(s, 0);
                    _junctionPaint.Add(p);
                    // a stop line instead of teeth at some blind crossings of a main road (the stop signs stand there)
                    if (main >= 5 && Priority(road) <= 2 && arms.Count >= 4 && Hash(key) % 4 == 0)
                    {
                        Strip(path, s - 0.15f, s + 0.15f, (from + to) / 2, (to - from) / 2, Paint, PaintLift, false);
                        continue;
                    }
                    var ahead = direction * -d;
                    for (var o = from + 0.25f; o <= to - 0.25f; o += 0.75f)
                    {
                        var (tooth, h, _) = path.Point(s, o);
                        Stamp(tooth, h + PaintLift, ahead, Paint, new(0, -0.25f), new(0, 0.25f), new(-0.6f, 0));
                    }
                    continue;
                }
                if (road.Category is not ("major" or "normal")) continue;
                var centre = node + d * (stop + 2.2f);
                if (centre < 2 || centre > path.Length - 2 || Inner(road, vertex, d, stop + 5)) continue;
                if (!placed.TryGetValue(road, out var taken)) placed[road] = taken = [];
                if (taken.Any(s => MathF.Abs(s - centre) < 8)) continue;
                taken.Add(centre);
                var (middle, _, _) = path.Point(centre, 0);
                _junctionPaint.Add(middle);
                _zebras.Add(middle);
                for (var o = -hw + 0.6f; o <= hw - 0.6f; o += 1) Strip(path, centre - 1.5f, centre + 1.5f, o + 0.25f, 0.25f, Paint, PaintLift, false);
                var line = centre + d * 2.6f;
                if (enters && line > 0.5f && line < path.Length - 0.5f) Strip(path, line - 0.15f, line + 0.15f, (from + to) / 2, (to - from) / 2, Paint, PaintLift, false);
            }
        }
    }

    /// <summary>
    /// The junctions of the tile. The pinned city tiles hold only a part of the JUNCTIONS rows (the JavaScript game computes
    /// its city junctions while playing), so the rest follows the same rules here (junctions.js cityNodeEntry).
    /// </summary>
    private IEnumerable<(string Key, List<Arm> Arms)> Junctions(Table? rows, Table? furniture)
    {
        var stored = new HashSet<(int, int)>();
        for (var row = 0; row < (rows?.Rows ?? 0); row++)
        {
            if (rows!.Points("p", row) is not [var at, ..]) continue;
            stored.Add(Node(Local(at)));
            if (!Inside(at) || rows.Get("a", row) is not JsonElement { ValueKind: JsonValueKind.Array } list) continue;
            var arms = new List<Arm>();
            foreach (var a in list.EnumerateArray())
            {
                if (!_byGid.TryGetValue(a[0].GetInt64(), out var road)) continue;
                var vertex = a[1].GetInt32();
                if (vertex < 0 || vertex >= road.Original.Length) continue;
                vertex = road.Original[vertex];
                arms.Add(new Arm(road, vertex, a[2].GetInt32(), a[3].GetInt32(), (float)a[4].GetDouble(), a[5].GetInt32() == 1));
            }
            if (arms.Count > 0) yield return (rows.Text("k", row), arms);
        }

        var lights = new List<Vector2>();
        for (var row = 0; row < (furniture?.Rows ?? 0); row++)
            if (furniture!.Text("k", row) == "signals" && furniture.Points("pts", row) is [var at, ..]) lights.Add(Local(at));

        foreach (var (node, list) in _nodes)
        {
            if (stored.Contains(node)) continue;
            var p = list[0].Road.Points[list[0].Vertex];
            if (!Inside(p)) continue;
            var found = new List<(Road Road, int Vertex, int Step, Vector2 Direction)>();
            foreach (var (road, vertex) in list)
            {
                if (!Cars(road)) continue;
                foreach (var d in (ReadOnlySpan<int>)[-1, 1])
                {
                    if (vertex + d < 0 || vertex + d >= road.Points.Length) continue;
                    // the direction a few metres out, so a small kink at the node does not count
                    var j = vertex + d;
                    var reach = Vector2.Distance(p, road.Points[j]);
                    while (reach < 6 && j + d >= 0 && j + d < road.Points.Length)
                    {
                        reach += Vector2.Distance(road.Points[j], road.Points[j + d]);
                        j += d;
                    }
                    var away = road.Points[j] - p;
                    if (away.LengthSquared() > 0.01f) found.Add((road, vertex, d, Vector2.Normalize(away)));
                }
            }
            if (found.Count < 3 || found.Any(a => MathF.Abs(a.Road.Above[a.Vertex]) > 0.3f)) continue;
            var signalled = lights.Any(l => Vector2.DistanceSquared(l, p) < 900);
            var arms = new List<Arm>();
            foreach (var (road, vertex, d, direction) in found)
            {
                var enters = !road.OneWay || d < 0;
                var rank = Priority(road);
                float stop = 0, best = -1;
                foreach (var other in found)
                {
                    if (other.Road == road) continue;
                    best = MathF.Max(best, Priority(other.Road));
                    var cos = Vector2.Dot(direction, other.Direction);
                    if (MathF.Abs(cos) > 0.9f) continue;
                    stop = MathF.Max(stop, other.Road.Half / MathF.Sqrt(1 - cos * cos) + road.Half * MathF.Abs(cos) + 1);
                }
                var rule = signalled ? SignalRule : rank >= 2 && rank < best && !road.Roundabout ? YieldRule : 0;
                arms.Add(new Arm(road, vertex, d, rule, Math.Clamp(stop, 3, 16), enters));
            }
            yield return (FormattableString.Invariant($"{(int)Math.Round((originX + p.X) * 10)},{(int)Math.Round((originY + p.Y) * 10)}"), arms);
        }
    }

    // another junction within reach along the arm: the two carriageways of a dual road, nothing is painted in between
    private bool Inner(Road road, int vertex, int d, float reach)
    {
        var along = 0f;
        for (var j = vertex + d; j >= 0 && j < road.Points.Length; j += d)
        {
            along += Vector2.Distance(road.Points[j - d], road.Points[j]);
            if (along >= reach) return false;
            if (_nodes.TryGetValue(Node(road.Points[j]), out var list) && list.Count(e => e.Road != road && Cars(e.Road)) > 0) return true;
        }
        return false;
    }

    private static int Priority(Road road) => road.Roundabout ? 9 : road.Type switch
    {
        "motorway" or "trunk" => 7,
        "primary" => 6,
        "secondary" or "motorway_link" or "trunk_link" or "primary_link" => 5,
        "tertiary" or "secondary_link" => 4,
        "tertiary_link" => 3,
        "unclassified" or "residential" or "busway" => 2,
        "service" or "track" => 0,
        _ => 1,
    };

    private static int Hash(string key)
    {
        var h = 0;
        foreach (var c in key) h = unchecked(h * 31 + c);
        return h == int.MinValue ? 0 : Math.Abs(h);
    }

    // ---------------------------------------------------------------- roundabouts

    /// <summary>The raised ring of bricks a lorry may run over, along the island of a roundabout (left of travel).</summary>
    private void Roundabouts()
    {
        var apron = Style.Rgb(0x8a6a5c, (byte)(Surface.Paving | RoadStyle));
        foreach (var road in _roads)
        {
            if (!road.Draw || !road.Roundabout || !road.OneWay || road.Tunnel || !Cars(road) || road.Half < 2) continue;
            var path = new Path(road, Sides(road.Points), Layer(road));
            Strip(path, 0, path.Length, -(road.Half + 0.55f), 0.55f, apron, 0.025f);
            Strip(path, 0, path.Length, -(road.Half + 1.18f), 0.08f, Kerb, 0.1f);
            for (var s = 0f; s < path.Length; s += 2)
            {
                var (a, ha, _) = path.Point(s, -(road.Half + 1.1f));
                var (b, hb, direction) = path.Point(MathF.Min(s + 2, path.Length), -(road.Half + 1.1f));
                if (Crossed(road, (a + b) / 2, ha - path.Surface)) continue;
                Geometry.Wall(Mesh(Cell(a), MeshKind.Detail), a, b, ha, hb, ha + 0.1f, hb + 0.1f, new Vector2(-direction.Y, direction.X), Kerb);
            }
        }
    }

    // ---------------------------------------------------------------- names on the road

    private static bool InRing(List<Vector2> ring, Vector2 p)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
            if (ring[i].Y > p.Y != ring[j].Y > p.Y && p.X < (ring[j].X - ring[i].X) * (p.Y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X) inside = !inside;
        return inside;
    }

    /// <summary>Street names painted at the start of a street where no facade stands to carry the plate (streetsigns.js).</summary>
    private void RoadNames(Table? buildings)
    {
        const float inset = 4, textAt = 7, search = 9;
        var walls = new Dictionary<(int, int), List<(Vector2 A, Vector2 B, List<Vector2> Ring)>>();
        for (var row = 0; row < (buildings?.Rows ?? 0); row++)
        {
            var ring = Ring(buildings!.Points("pts", row));
            for (var i = 0; i < ring.Count; i++)
            {
                Vector2 a = ring[i], b = ring[(i + 1) % ring.Count], m = (a + b) / 2;
                if (Vector2.Distance(a, b) < 2.5f) continue;
                var cell = ((int)MathF.Floor(m.X / 40), (int)MathF.Floor(m.Y / 40));
                if (!walls.TryGetValue(cell, out var list)) walls[cell] = list = [];
                list.Add((a, b, ring));
            }
        }
        bool Facade(Vector2 p, Vector2 u, Vector2 centre, float reach)
        {
            for (var x = -1; x <= 1; x++)
            for (var y = -1; y <= 1; y++)
            {
                if (!walls.TryGetValue(((int)MathF.Floor(p.X / 40) + x, (int)MathF.Floor(p.Y / 40) + y), out var list)) continue;
                foreach (var (a, b, ring) in list)
                {
                    var e = b - a;
                    var length = e.Length();
                    if (MathF.Abs(Vector2.Dot(e, u) / length) < 0.85f) continue;
                    var t = Math.Clamp(Vector2.Dot(p - a, e) / (length * length), 0, 1);
                    var d = Vector2.Distance(p, a + e * t);
                    if (d > search || d >= reach) continue;
                    var at = a + e * t;
                    var n = new Vector2(-e.Y, e.X) / length;
                    if (InRing(ring, at + n * 0.3f)) n = -n;
                    if (Vector2.Dot(centre - at, n) > 0) return true;
                }
            }
            return false;
        }

        var seen = new Dictionary<string, List<Vector2>>();
        var paint = (Paint & 0xffffff) | (SignInk.Flat << 24);
        foreach (var road in _roads)
        {
            if (road.Name.Length == 0 || road.Bridge || road.Tunnel || !Cars(road) || road.Above.Any(z => MathF.Abs(z) > 0.3f)) continue;
            var n = road.Original.Length;
            Vector2 At(int i) => road.Points[road.Original[i]];
            foreach (var (a, b) in new[] { (At(0), At(1)), (At(n - 1), At(n - 2)) })
            {
                var length = Vector2.Distance(a, b);
                if (length < textAt * 1.5f) continue;
                var u = (b - a) / length;
                var plate = a + u * inset + new Vector2(-u.Y, u.X) * (road.Half + 1.5f);
                if (!seen.TryGetValue(road.Name, out var same)) seen[road.Name] = same = [];
                if (same.Any(q => Vector2.Distance(q, plate) < 25)) continue;
                same.Add(plate);
                var at = a + u * textAt;
                if (!Inside(at) || Facade(plate, u, a + u * inset, road.Half + 6)) continue;
                Cell(at).Signs.Add(new BakedSign(at.X, Terrain(at) + Layer(road) + 0.02f, at.Y, MathF.Atan2(-u.X, -u.Y), 1.4f, road.Half * 2 - 0.6f, paint, road.Name));
            }
        }
    }
}
