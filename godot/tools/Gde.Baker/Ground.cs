using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    private const float WaterDefault = -2.3f;
    private static readonly uint Land = Style.Rgb(GreenKinds.Land, Gde.World.Surface.Grass), Stone = Style.Rgb(0x8a7264, Gde.World.Surface.Brickwork),
        Coping = Style.Rgb(0xb4ada0), Bank = Style.Rgb(GreenKinds.BankColour, Gde.World.Surface.Grass), Wet = Style.Rgb(0x1c3a30);

    private readonly List<(List<Vector2> Ring, float Level, bool Quay, bool Ditch, List<(Vector2, Vector2, Vector2)> Triangles)> _waters = [];
    // the rings of the sea: the tide lifts them
    private readonly HashSet<List<Vector2>> _seas = [];
    private readonly TriangleSet _water = new(), _holes = new();
    private readonly List<List<Vector2>> _ditches = [];

    // direction of the rows of the parcel being painted: its ground uv runs along them, for the furrows of ground.gdshaderinc
    private float _rows;

    // along the longest side, as the crops stand (Gde.Countryside.Fields.RowAngle)
    private static float RowAngle(List<Vector2> ring)
    {
        float best = 0, angle = 0;
        for (var i = 0; i < ring.Count; i++)
        {
            var side = ring[(i + 1) % ring.Count] - ring[i];
            if (side.LengthSquared() > best) (best, angle) = (side.LengthSquared(), MathF.Atan2(side.Y, side.X));
        }
        return angle;
    }

    // the ground as it is drawn: flat triangles between the corners of its grid, not the finer raster under it. A lawn or
    // bank that took the raster height between two corners stood above the road that lies on the drawn ground.
    // a tile without a raster of its own still meets the relief of the next tile along its far edges. One flat quad up to
    // there tilted over the roads of the whole cell, so it gets the fine grid too.
    private bool Relief => _relief ??= terrain is not null || new[] { (1, 0), (0, 1), (1, 1) }
        .Any(n => rasters.ContainsKey((Heroes.Tile(originX, originY).Item1 + n.Item1, Heroes.Tile(originX, originY).Item2 + n.Item2)));
    private bool? _relief;

    private float Terrain(Vector2 p) => (float)Gde.World.RoadHeights.Ground(ground, originX + p.X, originY + p.Y);

    // the terrain at a world point, also over the border: a road goes on where the tile ends
    private double ground(double x, double y)
    {
        var at = ((int)Math.Floor((x - 330) / 1000), (int)Math.Floor((y - 75) / 1000));
        var raster = at == Heroes.Tile(originX, originY) ? terrain : rasters.GetValueOrDefault(at);
        return raster?.Sample(x, y) ?? 0;
    }

    private float WaterLevelAt(Vector2 p, float fallback)
    {
        foreach (var w in _waters)
            foreach (var (a, b, c) in w.Triangles)
                if (Polygons.Cross(b - a, p - a) >= 0 && Polygons.Cross(c - b, p - b) >= 0 && Polygons.Cross(a - c, p - c) >= 0)
                    return w.Level;
        return fallback;
    }

    private void ReadWater(Table t, Table? roads)
    {
        var quays = Enumerable.Range(0, t.Rows).Where(r => t.Text("bank", r) == "kade").Select(r => t.Points("pts", r)).Where(p => p.Length > 2).ToList();
        var squares = Enumerable.Range(0, roads?.Rows ?? 0).Where(r => roads!.Text("type", r) == "pedestrian").Select(r => roads!.Points("pts", r)).ToList();
        for (var row = 0; row < t.Rows; row++)
        {
            var ring = Ring(t.Points("pts", row));
            if (ring.Count < 3) continue;
            if (Polygons.Area(ring) < 0) ring.Reverse();
            var triangles = Polygons.Triangulate(ring);
            foreach (var (a, b, c) in triangles)
            {
                _water.Add(a, b, c);
                _holes.Add(a, b, c);
            }
            var ditch = t.Text("kind", row) == "sloot";
            if (ditch) _ditches.Add(ring);
            if (t.Text("kind", row) == "zee") _seas.Add(ring);
            _waters.Add((ring, (float)t.Number("lv", row, WaterDefault), t.Text("bank", row) == "kade" || StoneEdges.Has(t.Text("kind", row), t.Points("pts", row), quays, squares), ditch, triangles));
        }
    }

    /// <summary>Cuts a triangle to the tile and its cells; with a hole set the holes are left out.</summary>
    private void Flat(Vector2 a, Vector2 b, Vector2 c, float lift, uint color, bool follow, TriangleSet? holes, MeshKind kind, bool clip = true)
    {
        const float size = BakedTileFile.CellSize;
        if (Polygons.Cross(b - a, c - a) < 0) (b, c) = (c, b);
        Vector2 min = Vector2.Min(a, Vector2.Min(b, c)), max = Vector2.Max(a, Vector2.Max(b, c));
        if (clip) (min, max) = (Vector2.Max(min, Vector2.Zero), Vector2.Min(max, new(1000)));
        if (min.X >= max.X || min.Y >= max.Y) return;
        for (var x = (int)MathF.Floor(min.X / size); x * size < max.X; x++)
        for (var y = (int)MathF.Floor(min.Y / size); y * size < max.Y; y++)
        {
            var piece = Polygons.ClipRect([a, b, c], new(x * size, y * size), new((x + 1) * size, (y + 1) * size));
            if (piece.Count < 3 || Polygons.Area(piece) < 0.05f) continue;
            var mesh = Mesh(Cell(new Vector2((x + 0.5f) * size, (y + 0.5f) * size)), kind);
            foreach (var part in holes?.Carve(piece) ?? [piece])
                if (follow && Relief) Drape(mesh, part, lift, color);
                else Fan(mesh, part, lift, color, follow);
        }
    }

    private const int GroundQuads = 25;

    // cut along the triangles of the ground grid, so that the surface lies in the same planes and the ground under it
    // never shows through between its corners
    private void Drape(BakedMesh mesh, List<Vector2> part, float lift, uint color)
    {
        const float step = BakedTileFile.CellSize / (float)GroundQuads;
        Vector2 min = part[0], max = part[0];
        foreach (var p in part) (min, max) = (Vector2.Min(min, p), Vector2.Max(max, p));
        for (var x = (int)MathF.Floor(min.X / step); x * step < max.X; x++)
        for (var y = (int)MathF.Floor(min.Y / step); y * step < max.Y; y++)
        {
            Vector2 o = new(x * step, y * step);
            var square = Polygons.ClipRect([.. part], o, o + new Vector2(step));
            if (square.Count < 3) continue;
            foreach (var side in (ReadOnlySpan<float>)[1, -1])
            {
                var half = HalfOfSquare(square, o, side);
                if (half.Count >= 3 && Polygons.Area(half) >= 0.05f) Fan(mesh, half, lift, color, true);
            }
        }
    }

    // the part of a polygon on one side of the diagonal from the near to the far corner of a ground square
    private static List<Vector2> HalfOfSquare(List<Vector2> ring, Vector2 corner, float side)
    {
        float Over(Vector2 p) => side * (p.X - corner.X - (p.Y - corner.Y));
        var result = new List<Vector2>(ring.Count + 1);
        for (var i = 0; i < ring.Count; i++)
        {
            Vector2 a = ring[i], b = ring[(i + 1) % ring.Count];
            float da = Over(a), db = Over(b);
            if (da >= 0) result.Add(a);
            if (da > 0 && db < 0 || da < 0 && db > 0) result.Add(Vector2.Lerp(a, b, da / (da - db)));
        }
        return result;
    }

    private void Fan(BakedMesh mesh, List<Vector2> part, float lift, uint color, bool follow)
    {
        Vector3 At(Vector2 p) => Geometry.At(p, lift + (follow ? Terrain(p) : 0));
        var (sin, cos) = MathF.SinCos(_rows);
        Vector2 Uv(Vector2 p) => new(p.X * cos + p.Y * sin, p.Y * cos - p.X * sin);
        for (var i = 2; i < part.Count; i++)
            Geometry.Triangle(mesh, At(part[0]), At(part[i - 1]), At(part[i]), Vector3.UnitY, color, Uv(part[0]), Uv(part[i - 1]), Uv(part[i]));
    }

    /// <summary>
    /// Inside the old city (within the canal ring) the ground that no map knows is paving of yards, alleys and terraces,
    /// not rough grass. Mapped parks, lawns and gardens are drawn on top of it.
    /// </summary>
    private static bool InOldCity(double x, double y) => x is > -420 and < 560 && y is > -380 and < 520;

    // the forecourt of the tunnel on the south side of the main station is paved too (StationData.Mouths, Groningen)
    private static bool AtStationTunnel(double x, double y) => double.Hypot(x + 39.91, y - 1110.01) < 40;

    private static readonly uint CityPaving = Style.Rgb(0x8a7a6b, (byte)(Gde.World.Surface.Paving | RoadStyle));

    // open country that no parcel or green area covers grows grass too, instead of lying bare (#1884)
    private static readonly uint RuralLand = Style.Rgb(GreenKinds.PastureColour, Gde.World.Surface.Grass);

    private void Ground()
    {
        const float size = BakedTileFile.CellSize;
        var land = _roads.Any(r => r.BuiltUp) ? Land : RuralLand;
        for (var cx = 0; cx < 1000 / BakedTileFile.CellSize; cx++)
        for (var cy = 0; cy < 1000 / BakedTileFile.CellSize; cy++)
        {
            var mesh = Mesh(Cell(new Vector2((cx + 0.5f) * size, (cy + 0.5f) * size)), MeshKind.Ground);
            Vector2 corner = new(cx * size, cy * size);
            // with relief the grid follows the raster; flat land without holes is one quad
            var quads = Relief ? GroundQuads : _holes.Touches(corner, corner + new Vector2(size)) ? 8 : 1;
            var step = size / quads;
            for (var x = 0; x < quads; x++)
            for (var y = 0; y < quads; y++)
            {
                Vector2 o = corner + new Vector2(x, y) * step;
                var paved = InOldCity(originX + o.X + step / 2, originY + o.Y + step / 2)
                    || AtStationTunnel(originX + o.X + step / 2, originY + o.Y + step / 2);
                foreach (var part in _holes.Carve([o, o + new Vector2(step, 0), o + new Vector2(step, step), o + new Vector2(0, step)]))
                    Fan(mesh, part, -0.04f, paved ? CityPaving : land, true);
            }
        }
    }

    private void Water()
    {
        Shores();
        foreach (var w in _waters)
        {
            var sea = _seas.Contains(w.Ring);
            foreach (var (a, b, c) in w.Triangles)
            {
                WaterSurface(a, b, c, w.Level, w.Ditch, w.Quay, sea);
                // alpha 4: open deep sea, which the tide lifts
                Coarse(_farWater, a, b, c, -0.2f, sea ? Style.WithSurface(Wet, 4) : Wet);
            }
        }
        var corners = ShoreCorners();
        var rings = _waters.ConvertAll(w =>
        {
            var ring = Spaced(w.Ring);
            var (min, max) = ring.Count < 3 ? (Vector2.Zero, Vector2.Zero) : Bounds(ring);
            return (ring, min, max);
        });
        for (var i = 0; i < _waters.Count; i++) Banks(i, rings, corners);
    }

    /// <summary>An edge along the border of the tile: where the sea was cut, not a shore (waterindex.js onTileCut).</summary>
    private static bool OnTileCut(Vector2 a, Vector2 b) =>
        MathF.Abs(a.X - b.X) < 0.02f && (MathF.Abs(a.X) < 0.02f || MathF.Abs(a.X - 1000) < 0.02f) ||
        MathF.Abs(a.Y - b.Y) < 0.02f && (MathF.Abs(a.Y) < 0.02f || MathF.Abs(a.Y - 1000) < 0.02f);

    private static Vector2 Outward(Vector2 from, Vector2 to) => Vector2.Normalize(new Vector2(to.Y - from.Y, from.X - to.X));

    /// <summary>The shift of a ring point that keeps both sides one metre away: neighbouring bank pieces then meet without a wedge.</summary>
    private static Vector2 Miter(Vector2 first, Vector2 second)
    {
        var sum = first + second;
        if (sum.LengthSquared() < 0.04f) return second;
        sum = Vector2.Normalize(sum);
        return sum / MathF.Max(0.5f, Vector2.Dot(sum, second));
    }

    // points on top of each other would give a corner without a direction
    private static List<Vector2> Spaced(List<Vector2> full)
    {
        var ring = new List<Vector2>(full.Count);
        foreach (var p in full)
            if (ring.Count == 0 || Vector2.Distance(ring[^1], p) >= 0.2f) ring.Add(p);
        if (ring.Count > 1 && Vector2.Distance(ring[^1], ring[0]) < 0.2f) ring.RemoveAt(ring.Count - 1);
        return ring;
    }

    private static (int, int) Corner(Vector2 p) => ((int)MathF.Round(p.X * 20), (int)MathF.Round(p.Y * 20));

    /// <summary>Which way the shores that meet at a corner face, over all waters of the tile. A cut to an islet and an edge
    /// where another water goes on are no shore: a bank that turned towards one of those left a hole beside its neighbour.</summary>
    private Dictionary<(int, int), List<(Vector2 Out, bool Quay)>> ShoreCorners()
    {
        var corners = new Dictionary<(int, int), List<(Vector2 Out, bool Quay)>>();
        foreach (var w in _waters)
        {
            var ring = Spaced(w.Ring);
            if (ring.Count < 3) continue;
            var edges = new HashSet<(Vector2, Vector2)>(ring.Count);
            for (var i = 0; i < ring.Count; i++) edges.Add((ring[i], ring[(i + 1) % ring.Count]));
            foreach (var (from, to) in edges)
            {
                var outward = Outward(from, to);
                if (edges.Contains((to, from)) || OnTileCut(from, to)) continue;
                foreach (var (end, along) in new[] { (from, to - from), (to, from - to) })
                {
                    // looked at near the corner itself: further on another water may begin
                    if (_water.Contains(end + along / along.Length() * MathF.Min(1, along.Length() / 2) + outward * 0.4f)) continue;
                    if (!corners.TryGetValue(Corner(end), out var facing)) corners[Corner(end)] = facing = [];
                    facing.Add((outward, w.Quay));
                }
            }
        }
        return corners;
    }

    // the shores that end at a corner; where there is only the one, also those of a water drawn up to 0.4 m beside it
    private static List<(Vector2 Out, bool Quay)> Meeting(Dictionary<(int, int), List<(Vector2 Out, bool Quay)>> corners, Vector2 at)
    {
        var (x, y) = Corner(at);
        var found = corners.TryGetValue((x, y), out var here) ? here : [];
        if (found.Count > 1) return found;
        var near = new List<(Vector2 Out, bool Quay)>(found);
        for (var dx = -8; dx <= 8; dx++)
            for (var dy = -8; dy <= 8; dy++)
                if ((dx, dy) != (0, 0) && dx * dx + dy * dy <= 64 && corners.TryGetValue((x + dx, y + dy), out var beside)) near.AddRange(beside);
        return near;
    }

    // the corner between this shore and the one it meets there; square to the shore where it meets none
    private static Vector2 Turn(Dictionary<(int, int), List<(Vector2 Out, bool Quay)>> corners, Vector2 at, Vector2 outward)
    {
        var facing = Meeting(corners, at);
        if (facing.Count != 2) return outward;
        return Miter(Vector2.DistanceSquared(facing[0].Out, outward) < 1e-6f ? facing[1].Out : facing[0].Out, outward);
    }

    // where the shores of other waters cross this edge, and which way they face: two waters may overlap, and their banks
    // then meet halfway an edge. In order along the edge, with its own ends.
    private List<(float T, (Vector2 Out, bool Quay)? Facing)> Crossings(int own, Vector2 from, Vector2 to, List<(List<Vector2> Ring, Vector2 Min, Vector2 Max)> rings)
    {
        var cuts = new List<(float T, (Vector2 Out, bool Quay)? Facing)> { (0, null), (1, null) };
        Vector2 min = Vector2.Min(from, to), max = Vector2.Max(from, to), d = to - from;
        var margin = 0.05f / d.Length();
        for (var n = 0; n < rings.Count; n++)
        {
            var other = rings[n];
            if (n == own || other.Ring.Count < 3 || other.Min.X > max.X || other.Max.X < min.X || other.Min.Y > max.Y || other.Max.Y < min.Y) continue;
            for (var i = 0; i < other.Ring.Count; i++)
            {
                Vector2 c = other.Ring[i], e = other.Ring[(i + 1) % other.Ring.Count] - c;
                var cross = Polygons.Cross(d, e);
                if (MathF.Abs(cross) < 1e-3f) continue;
                float t = Polygons.Cross(c - from, e) / cross, u = Polygons.Cross(c - from, d) / cross;
                if (t > margin && t < 1 - margin && u is >= 0 and <= 1) cuts.Add((t, (Outward(c, c + e), _waters[n].Quay)));
            }
        }
        cuts.Sort((a, b) => a.T.CompareTo(b.T));
        return cuts;
    }

    private static void Cap(BakedMesh mesh, Vector2 foot, Vector2 head, float top, float bottom, Vector2 facing) =>
        Geometry.Triangle(mesh, Geometry.At(foot, bottom), Geometry.At(head, bottom), Geometry.At(head, top), Geometry.At(facing, 0), Bank);

    private void Banks(int own, List<(List<Vector2> Ring, Vector2 Min, Vector2 Max)> rings, Dictionary<(int, int), List<(Vector2 Out, bool Quay)>> corners)
    {
        var (ring, level, quay) = (rings[own].Ring, _waters[own].Level, _waters[own].Quay);
        if (ring.Count < 3) return;
        // a water with islets is one ring cut open to them: what is walked both ways is that cut and no shore
        var edges = new HashSet<(Vector2, Vector2)>(ring.Count);
        for (var i = 0; i < ring.Count; i++) edges.Add((ring[i], ring[(i + 1) % ring.Count]));
        for (var i = 0; i < ring.Count; i++)
        {
            var (start, end) = (ring[i], ring[(i + 1) % ring.Count]);
            if (edges.Contains((end, start))) continue;
            var outward = Outward(start, end);
            var cuts = Crossings(own, start, end, rings);
            for (var s = 0; s + 1 < cuts.Count; s++)
            {
                Vector2 from = Vector2.Lerp(start, end, cuts[s].T), to = Vector2.Lerp(start, end, cuts[s + 1].T);
                var length = Vector2.Distance(from, to);
                if (length < 0.02f) continue;
                // where a sloping bank ends against an upright quay, the side of the slope is open to the sky
                bool MeetsQuay(Vector2 at, (Vector2 Out, bool Quay)? crossing) => !quay && (crossing is { } met ? met.Quay
                    : Meeting(corners, at).Exists(f => f.Quay));
                var (capFrom, capTo) = (MeetsQuay(from, cuts[s].Facing), MeetsQuay(to, cuts[s + 1].Facing));
                var atFrom = cuts[s].Facing is { } before ? Miter(before.Out, outward) : Turn(corners, from, outward);
                var atTo = cuts[s + 1].Facing is { } after ? Miter(after.Out, outward) : Turn(corners, to, outward);
                // short pieces, so that the top edge follows the land and does not zigzag
                var pieces = (int)MathF.Ceiling(length / 3);
                for (var k = 0; k < pieces; k++)
                {
                    var a = Vector2.Lerp(from, to, (float)k / pieces);
                    var b = Vector2.Lerp(from, to, (float)(k + 1) / pieces);
                    var middle = (a + b) / 2;
                    if (OnTileCut(a, b)) continue;
                    if (middle.X < 0 || middle.Y < 0 || middle.X >= 1000 || middle.Y >= 1000) continue;
                    // no wall where the water goes on in another polygon
                    if (_water.Contains(middle + outward * 0.4f)) continue;
                    var mesh = Mesh(Cell(middle), MeshKind.Ground);
                    float ta = Terrain(a) - 0.04f, tb = Terrain(b) - 0.04f;
                    if (!quay)
                    {
                        // a natural bank slopes into the water; only a quay stands upright
                        Vector2 na = k == 0 ? atFrom : outward, nb = k == pieces - 1 ? atTo : outward;
                        Vector2 inA = a - na * 0.9f, inB = b - nb * 0.9f;
                        // the top runs a little under the land, so that no slit shows between bank and ground
                        Vector2 topA = a + na * 0.15f, topB = b + nb * 0.15f;
                        Geometry.Slope(mesh, Geometry.At(inA, level - 0.25f), Geometry.At(inB, level - 0.25f), Geometry.At(topB, tb), Bank, inA, inB, topB);
                        Geometry.Slope(mesh, Geometry.At(inA, level - 0.25f), Geometry.At(topB, tb), Geometry.At(topA, ta), Bank, inA, topB, topA);
                        var along = (to - from) / length;
                        if (capFrom && k == 0) Cap(mesh, inA, topA, ta, level - 0.25f, -along);
                        if (capTo && k == pieces - 1) Cap(mesh, inB, topB, tb, level - 0.25f, along);
                        continue;
                    }
                    Geometry.Wall(mesh, a, b, level - 0.6f, level - 0.6f, ta, tb, -outward, Stone, 0, Vector2.Distance(a, b), level - 0.6f, ta);
                    var edge = Mesh(Cell(middle), MeshKind.Detail);
                    Geometry.Wall(edge, a, b, ta, tb, ta + 0.14f, tb + 0.14f, -outward, Coping);
                    Geometry.Quad(edge, Geometry.At(a, ta + 0.14f), Geometry.At(b, tb + 0.14f), Geometry.At(b + outward * 0.35f, tb + 0.14f), Geometry.At(a + outward * 0.35f, ta + 0.14f), Vector3.UnitY, Coping);
                }
            }
        }
    }

    // land use and green: flat colours just above the base ground, never over water or cuttings
    private void Draped(Vector2 a, Vector2 b, Vector2 c, float lift, uint color)
    {
        float ab = Vector2.Distance(a, b), bc = Vector2.Distance(b, c), ca = Vector2.Distance(c, a);
        if (MathF.Max(ab, MathF.Max(bc, ca)) <= 8) Flat(a, b, c, lift, color, true, _holes, MeshKind.Ground);
        else if (ab >= bc && ab >= ca) { Draped(a, (a + b) / 2, c, lift, color); Draped((a + b) / 2, b, c, lift, color); }
        else if (bc >= ca) { Draped(a, b, (b + c) / 2, lift, color); Draped(a, (b + c) / 2, c, lift, color); }
        else { Draped(a, b, (c + a) / 2, lift, color); Draped((c + a) / 2, b, c, lift, color); }
    }

    private void Areas(Table t, Func<string, (uint Color, float Lift)?> look, string key, bool far)
    {
        for (var row = 0; row < t.Rows; row++)
        {
            var kind = t.Text(key, row);
            if (look(kind) is not var (color, lift)) continue;
            var ring = Ring(t.Points("pts", row));
            if (ring.Count < 3) continue;
            _rows = key == "use" ? RowAngle(ring) : 0;
            foreach (var (a, b, c) in Polygons.Triangulate(ring))
            {
                // a pitch lies under the draped turf of the detail layer: one big plane would rise above it between its corners
                if (kind == "pitch" && Relief) Draped(a, b, c, lift, color);
                else Flat(a, b, c, lift, color, true, _holes, MeshKind.Ground);
                if (far && kind == "forest") Coarse(_far, a, b, c, -0.25f, color);
            }
            _rows = 0;
        }
    }

    private static (uint, float)? Green(string kind) => kind switch
    {
        "forest" => (Style.Rgb(GreenKinds.ForestColour, Gde.World.Surface.Grass), -0.012f),
        "meadow" => (Style.Rgb(GreenKinds.MeadowColour, Gde.World.Surface.Grass), -0.022f),
        "park" => (Style.Rgb(GreenKinds.ParkColour, Gde.World.Surface.Grass), -0.018f),
        "garden" => (Style.Rgb(GreenKinds.GardenColour, Gde.World.Surface.Grass), -0.01f),
        "cemetery" => (Style.Rgb(GreenKinds.CemeteryColour, Gde.World.Surface.Grass), -0.009f),
        "playground" => (Style.Rgb(0xbfa06c), -0.006f),
        "pitch" => (Style.Rgb(0x5c9a4c), -0.005f),
        "dog_park" => (Style.Rgb(GreenKinds.DogParkColour, Gde.World.Surface.Grass), -0.008f),
        _ => (Style.Rgb(GreenKinds.LawnColour, Gde.World.Surface.Grass), -0.02f),
    };

    private static (uint, float)? Parcel(string use) => use switch
    {
        "akker" => (Style.Rgb(GreenKinds.FieldColour, Gde.World.Surface.Grass), -0.032f),
        "weide" or "grasland" => (Style.Rgb(GreenKinds.PastureColour, Gde.World.Surface.Grass), -0.03f),
        "boomgaard" => (Style.Rgb(GreenKinds.OrchardColour, Gde.World.Surface.Grass), -0.028f),
        _ => null,
    };
}
