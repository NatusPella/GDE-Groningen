using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Where the road ends and the pavement starts (#1712): kerbstones with a gutter, dropped at crossings, side paths and
/// parking bays; the pavement running on over the mouth of a quiet side street (uitritconstructie); one surface without
/// kerbs in a woonerf; a ragged shoulder beside a country road. All of it follows from the road data, and the wear is
/// drawn by building.gdshader, so it costs no triangles. Heights of the world are untouched: driving and walking over
/// these edges works as before.
/// </summary>
internal sealed partial class TileBaker
{
    // styles of Surface.Brickwork and Surface.Paving, read by building.gdshader
    private const int KerbStyle = 1 << 4, GutterStyle = 5 << 4, ShoulderStyle = 6 << 4;

    private const float KerbHeight = 0.135f, DroppedKerb = 0.02f, KerbWidth = 0.13f, GutterWidth = 0.3f;

    private static readonly uint Kerbstone = Style.Rgb(0x8d8a83, Gde.World.Surface.Brickwork | KerbStyle),
        Gutter = Style.Rgb(0x6f6a62, Gde.World.Surface.Paving | GutterStyle),
        Shoulder = Style.Rgb(0x5f7a3c, Gde.World.Surface.Paving | ShoulderStyle);

    /// <summary>Outlines of the parking bays beside the street: no raised kerb stands between them and the road.</summary>
    public IReadOnlyList<Vector2[]> StreetParking { get; init; } = [];

    // road ends where the pavement of the main road runs on (no give-way paint there)
    private readonly HashSet<(Road, int)> _exits = [];

    // a woonerf is one surface from house to house
    private static bool Shared(Road r) => r.Type == "living_street";

    private static bool Sidewalked(Road r) => r.Sidewalk && r.BuiltUp && !Motorway(r) && !Shared(r) && Cars(r);

    private static int Rank(Road r) => r.Category switch { "major" => 3, "normal" => 2, "minor" => 1, _ => 0 };

    // the streets a Dutch road manager builds an exit for: a woonerf, or a 30 km/h street, joining a bigger road
    private static bool Quiet(Road r) => Cars(r) && r.BuiltUp && (Shared(r) || r.Type == "residential" && r.Traits.Limit is > 0 and <= 30);

    private void Exits()
    {
        foreach (var side in _roads)
        {
            if (!side.Draw || side.Tunnel || side.Bridge || !Quiet(side) || side.Points.Length < 2) continue;
            for (var end = 0; end < 2; end++)
            {
                var vertex = end == 0 ? 0 : side.Points.Length - 1;
                if (!_nodes.TryGetValue(Node(side.Points[vertex]), out var list)) continue;
                Road? main = null;
                var at = 0;
                foreach (var (other, j) in list)
                    if (other != side && Cars(other) && Rank(other) > Rank(side) && Sidewalked(other) && !Quiet(other) && MathF.Abs(other.Z[j] - side.Z[vertex]) < 0.5f && Rank(other) > Rank(main ?? side))
                        (main, at) = (other, j);
                if (main is null) continue;
                var along = main.Points[Math.Min(at + 1, main.Points.Length - 1)] - main.Points[Math.Max(at - 1, 0)];
                var away = side.Points[end == 0 ? 1 : ^2] - side.Points[vertex];
                if (along.LengthSquared() < 0.01f || away.LengthSquared() < 0.01f) continue;
                along = Vector2.Normalize(along);
                away = Vector2.Normalize(away);
                var sine = MathF.Abs(Polygons.Cross(along, away));
                // a fork at a sharp angle is no side street
                if (sine < 0.5f) continue;
                var mouth = (main.Half + SidewalkWidth) / sine;
                if (Vector2.Distance(side.Points[vertex], side.Points[end == 0 ? ^1 : 0]) < mouth + 1) continue;
                _exits.Add((side, vertex));
                Exit(side.Points[vertex], along, away, sine, main, side, side.Z[vertex]);
            }
        }
    }

    private void Exit(Vector2 node, Vector2 along, Vector2 away, float sine, Road main, Road side, float z)
    {
        // across the mouth, at distances from the centre line of the main road
        var half = (side.Half + 0.45f) / sine;
        Vector2 P(float distance, float across) => node + away * (distance / sine) + along * across;
        var mesh = Mesh(Cell(P(main.Half + 1, 0)), MeshKind.Detail);
        var height = z + MathF.Max(Layer(main), Layer(side)) + 0.02f;
        void Band(float from, float to, float y0, float y1, uint color) =>
            Geometry.Quad(mesh, Geometry.At(P(from, -half), y0), Geometry.At(P(from, half), y0), Geometry.At(P(to, half), y1), Geometry.At(P(to, -half), y1),
                Vector3.UnitY, color, new(0, 0), new(2 * half, 0), new(2 * half, to - from), new(0, to - from));
        // the sloped entrance blocks (inritbanden) on both sides of the continuing pavement
        Band(main.Half - 0.05f, main.Half + 0.45f, z + Layer(main) + 0.004f, height, Kerbstone);
        Band(main.Half + 0.45f, main.Half + SidewalkWidth, height, height, YellowBrick(main) ? YellowPaving : Sidewalk);
        Band(main.Half + SidewalkWidth, main.Half + SidewalkWidth + 0.5f, height, z + Layer(side) + 0.004f, Kerbstone);
    }

    private bool ParkingBeyond(Vector2 p)
    {
        foreach (var ring in StreetParking)
            if (Vector2.DistanceSquared(ring[0], p) < 80 * 80 && Within(ring, p))
                return true;
        return false;
    }

    private static bool Within(Vector2[] ring, Vector2 p)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if (ring[i].Y > p.Y != ring[j].Y > p.Y && p.X < (ring[j].X - ring[i].X) * (p.Y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                inside = !inside;
        return inside;
    }

    // a pram, a wheelchair and a bike get onto the pavement here
    private bool Lowered(Road road, Vector2 middle, Vector2 outward, Vector2 along, float height)
    {
        if (_zebras.Exists(z => Vector2.DistanceSquared(z, middle) < 2.4f * 2.4f)) return true;
        var spot = middle + outward * 0.3f;
        if (ParkingBeyond(middle + outward * 1.2f) || OnDrive(middle + outward * 0.5f)) return true;
        return NearestRoad(spot, 0.4f, (r, i) => r != road && r.Category is "foot" or "cycle" && MathF.Abs(r.Z[i] - height) < 1
            && r.Points[i + 1] != r.Points[i] && MathF.Abs(Vector2.Dot(Vector2.Normalize(r.Points[i + 1] - r.Points[i]), along)) < 0.5f) is not null;
    }

    // a flat or rising strip from the inner to the outer line, wound so that it faces up (or the road) on either side
    private static void Strip3(BakedMesh mesh, float side, Vector2 p, Vector2 q, Vector2 p1, Vector2 q1, float yp, float yq, float yp1, float yq1,
        uint color, float u0, float u1, float v0, float v1, Vector3 normal)
    {
        if (side > 0) Geometry.Quad(mesh, Geometry.At(p, yp), Geometry.At(q, yq), Geometry.At(q1, yq1), Geometry.At(p1, yp1), normal, color, new(u0, v0), new(u1, v0), new(u1, v1), new(u0, v1));
        else Geometry.Quad(mesh, Geometry.At(p1, yp1), Geometry.At(q1, yq1), Geometry.At(q, yq), Geometry.At(p, yp), normal, color, new(u0, v1), new(u1, v1), new(u1, v0), new(u0, v0));
    }

    private void Edges()
    {
        foreach (var road in _roads)
        {
            if (!road.Draw || road.Tunnel) continue;
            var kerbed = Sidewalked(road);
            var soft = !road.BuiltUp && !road.Bridge && Cars(road) && !Motorway(road) && road.Surface is Pavement.Asphalt or Pavement.Concrete;
            if (!kerbed && !soft) continue;
            var sides = Sides(road.Points);
            var layer = Layer(road);
            var along = 0f;
            for (var i = 0; i < road.Points.Length - 1; i++)
            {
                Vector2 a = road.Points[i], b = road.Points[i + 1], sa = sides[i], sb = sides[i + 1];
                var length = Vector2.Distance(a, b);
                if (length < 0.05f) continue;
                var start = along;
                along += length;
                if (road.Structure[i] is Profile.Tunnel or Profile.Cutting || soft && road.Structure[i] != 0) continue;
                float za = road.Z[i], zb = road.Z[i + 1];
                var mesh = Mesh(Cell((a + b) / 2), MeshKind.Detail);
                var pieces = Math.Max(1, (int)MathF.Ceiling(length / 3));
                foreach (var side in (ReadOnlySpan<float>)[1, -1])
                    for (var k = 0; k < pieces; k++)
                    {
                        float t = (float)k / pieces, u = (float)(k + 1) / pieces;
                        Vector2 pa = Vector2.Lerp(a, b, t), pb = Vector2.Lerp(a, b, u), na = Vector2.Lerp(sa, sb, t) * side, nb = Vector2.Lerp(sa, sb, u) * side;
                        float ya = za + (zb - za) * t, yb = za + (zb - za) * u, u0 = start + length * t, u1 = start + length * u;
                        Vector2 middle = (pa + pb) / 2, outward = Vector2.Normalize(na + nb);
                        var edge = middle + outward * road.Half;
                        if (Crossed(road, middle + (na + nb) / 2 * (road.Half + 0.3f), (ya + yb) / 2)) continue;
                        Vector2 At(Vector2 centre, Vector2 n, float offset) => centre + n * offset;
                        if (soft)
                        {
                            // the shoulder reaches further than the test above: not onto the lanes beside or below
                            if (OnLanes(0) || OnLanes(0.5f) || OnLanes(1)) continue;
                            bool OnLanes(float s) => Covers(road, Vector2.Lerp(pa, pb, s) + Vector2.Lerp(na, nb, s) * (road.Half + 0.55f), (ya + yb) / 2);
                            // asphalt crumbling into sand and grass, never past the edge line
                            Strip3(mesh, side, At(pa, na, road.Half - 0.14f), At(pb, nb, road.Half - 0.14f), At(pa, na, road.Half + 0.6f), At(pb, nb, road.Half + 0.6f),
                                ya + layer + 0.003f, yb + layer + 0.003f, ya + 0.012f, yb + 0.012f, Shoulder, u0, u1, 0, 1, Vector3.UnitY);
                            continue;
                        }
                        var rise = Lowered(road, edge, outward, Vector2.Normalize(b - a), (ya + yb) / 2) ? DroppedKerb + layer : MathF.Max(KerbHeight, layer + 0.07f);
                        Strip3(mesh, side, At(pa, na, road.Half - GutterWidth), At(pb, nb, road.Half - GutterWidth), At(pa, na, road.Half), At(pb, nb, road.Half),
                            ya + layer + 0.004f, yb + layer + 0.004f, ya + layer + 0.004f, yb + layer + 0.004f, Gutter, u0, u1, 0, GutterWidth, Vector3.UnitY);
                        Vector2 p = At(pa, na, road.Half), q = At(pb, nb, road.Half), p1 = At(pa, na, road.Half + KerbWidth), q1 = At(pb, nb, road.Half + KerbWidth),
                            p2 = At(pa, na, road.Half + 0.45f), q2 = At(pb, nb, road.Half + 0.45f);
                        Strip3(mesh, side, p, q, p, q, ya + layer, yb + layer, ya + rise, yb + rise, Kerbstone, u0, u1, 0, 0.1f, Geometry.At(-outward, 0));
                        Strip3(mesh, side, p, q, p1, q1, ya + rise, yb + rise, ya + rise, yb + rise, Kerbstone, u0, u1, 0.1f, 0.23f, Vector3.UnitY);
                        Strip3(mesh, side, p1, q1, p2, q2, ya + rise, yb + rise, ya + 0.015f, yb + 0.015f, Kerbstone, u0, u1, 0.23f, 0.55f, Vector3.UnitY);
                    }
            }
        }
        Drains();
    }

    // Markings lays the gully gratings of the main streets; the other kerbed streets drain too
    private void Drains()
    {
        foreach (var road in _roads)
        {
            if (!road.Draw || road.Tunnel || road.Category != "minor" || !Sidewalked(road) || road.Points.Length < 2) continue;
            var path = new Path(road, Sides(road.Points), Layer(road));
            var first = Style.Unit(originX + road.Points[0].X, originY + road.Points[0].Y, 41);
            foreach (var side in (ReadOnlySpan<int>)[1, -1])
                for (var s = 4 + first * 12; s < path.Length - 2; s += 22)
                {
                    var (at, height, _) = path.Point(s, side * (road.Half - 0.17f));
                    if (!Crossed(road, at, height - Layer(road))) Grate(path, s, side * (road.Half - 0.17f));
                }
        }
    }
}
