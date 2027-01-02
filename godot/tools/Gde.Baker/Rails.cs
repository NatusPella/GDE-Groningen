using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    private static readonly uint Gravel = Style.Rgb(0x7a7066, Surface.Ballast), Steel = Style.Rgb(0x8a8d92), Wire = Style.Rgb(0x2c2e30),
        Girder = Style.Rgb(0x4e5a57);

    private void Rails(Table t)
    {
        for (var row = 0; row < t.Rows; row++)
        {
            var source = t.Points("pts", row);
            if (source.Length < 2 || !Owns(source)) continue;
            // a filled dip (the continuous viaduct) replaces the profile of the row
            var profile = Decks?.Of(source) is { } deck && deck.Length == source.Length ? deck
                : t.Get("z", row) is double[] known && known.Length == source.Length ? known : null;
            // every way that runs under the track gets a bridge over it, also one that crosses only a corner of a segment
            var (line, overStreet) = RailSpans.Of(RoadHeights.Drape(source, profile, null, t.Get("bridge", row) is true || t.Get("tunnel", row) is true, 1.7, ground),
                (p, under) => NearestRoad(Local(p), 0, (r, k) => r.Z[k] < under) is not null);
            var points = Array.ConvertAll(line.Points, Local);
            var z = line.Height;
            // overhead wire only over running tracks, not in yards and sidings
            var wired = t.Get("el", row) is not null && t.Text("service", row).Length == 0;
            var sides = Sides(points);
            float along = 0, pole = 10;
            bool Spans(int i) => WaterUnder(points[i], points[i + 1]) || overStreet[i];
            for (var i = 0; i < points.Length - 1; i++)
            {
                Vector2 a = points[i], b = points[i + 1], sa = sides[i], sb = sides[i + 1];
                var length = Vector2.Distance(a, b);
                if (length < 0.05f) continue;
                float ya = z[i] + 0.08f, yb = z[i + 1] + 0.08f;
                var cell = Cell((a + b) / 2);
                var mesh = Mesh(cell, MeshKind.Ground);
                Ribbon(mesh, a, b, sa, sb, ya, yb, 1.7f, Gravel, along, along + length);
                foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
                {
                    var detail = Mesh(cell, MeshKind.Detail);
                    Vector2 p = a + sa * 0.75f * sign, q = b + sb * 0.75f * sign;
                    Ribbon(detail, p, q, sa, sb, ya + 0.14f, yb + 0.14f, 0.045f, Steel);
                    Geometry.Wall(detail, p + sa * 0.045f, q + sb * 0.045f, ya, yb, ya + 0.14f, yb + 0.14f, Vector2.Normalize(sa + sb), Rail);
                    Geometry.Wall(detail, p - sa * 0.045f, q - sb * 0.045f, ya, yb, ya + 0.14f, yb + 0.14f, -Vector2.Normalize(sa + sb), Rail);
                }
                along += length;
                if (wired) Wires(Mesh(cell, MeshKind.Detail), a, b, ya, yb);
                Ribbon(_far, a, b, sa, sb, z[i] - 0.1f, z[i + 1] - 0.1f, 1.7f, Gravel);
                // over water the track always lies on a bridge, in pieces so that each bank gets its block
                if (WaterUnder(a, b))
                {
                    var pieces = Math.Max(1, (int)MathF.Ceiling(length / 4));
                    for (var k = 0; k < pieces; k++)
                    {
                        float t0 = (float)k / pieces, t1 = (float)(k + 1) / pieces;
                        Vector2 p0 = Vector2.Lerp(a, b, t0), p1 = Vector2.Lerp(a, b, t1);
                        if (!WaterUnder(p0, p1)) continue;
                        RailBridge(mesh, p0, p1, Vector2.Lerp(sa, sb, t0), Vector2.Lerp(sa, sb, t1), ya + (yb - ya) * t0, ya + (yb - ya) * t1,
                            !WaterUnder(p0 - (p1 - p0), p0), !WaterUnder(p1, p1 + (p1 - p0)));
                    }
                }
                else if (MathF.Max(line.Above[i], line.Above[i + 1]) > RailSpans.Raised)
                {
                    if (overStreet[i])
                    {
                        var stone = Style.WithSurface(Concrete, Surface.Brickwork);
                        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
                            Geometry.Wall(mesh, a + sa * 2 * sign, b + sb * 2 * sign, ya - 1, yb - 1, ya, yb, Vector2.Normalize(sa + sb) * sign, stone);
                        // and closed underneath: the track is a single sheet seen from above
                        Geometry.Quad(mesh, Geometry.At(a - sa * 2, ya - 1), Geometry.At(b - sb * 2, yb - 1), Geometry.At(b + sb * 2, yb - 1), Geometry.At(a + sa * 2, ya - 1), -Vector3.UnitY, stone);
                    }
                    else
                    {
                        Embankment(mesh, a, b, sa, sb, ya - 0.02f, yb - 0.02f, 2, line.Above[i], line.Above[i + 1]);
                        if (i > 0 && Spans(i - 1)) Abutment(mesh, null, a, sa, Vector2.Normalize(a - b), 2, ya - 0.02f, line.Above[i]);
                        if (i < points.Length - 2 && Spans(i + 1)) Abutment(mesh, null, b, sb, Vector2.Normalize(b - a), 2, yb - 0.02f, line.Above[i + 1]);
                    }
                }
                for (; wired && pole < length; pole += 55)
                {
                    var at = Vector2.Lerp(a, b, pole / length) + sa * 2.6f;
                    Instance(InstanceKind.CatenaryPole, at, ya + (yb - ya) * pole / length, 1, MathF.Atan2(sa.X, sa.Y) + MathF.PI);
                }
                pole -= length;
            }
        }
    }

    private bool WaterUnder(Vector2 a, Vector2 b)
    {
        var pieces = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(a, b) / 3));
        for (var k = 0; k <= pieces; k++)
            if (_water.Contains(Vector2.Lerp(a, b, (float)k / pieces))) return true;
        return false;
    }

    // a level track over water lies on a bridge: a plate girder on both sides, closed underneath, on a block at each bank
    private void RailBridge(BakedMesh mesh, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float ya, float yb, bool first, bool last)
    {
        var side = Vector2.Normalize(sa + sb);
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector2 p = a + sa * 2.1f * sign, q = b + sb * 2.1f * sign;
            foreach (var facing in (ReadOnlySpan<float>)[-1, 1])
                Geometry.Wall(mesh, p, q, ya - 0.9f, yb - 0.9f, ya + 0.45f, yb + 0.45f, side * facing, Girder);
            Ribbon(mesh, p, q, sa, sb, ya + 0.45f, yb + 0.45f, 0.12f, Girder);
        }
        Geometry.Quad(mesh, Geometry.At(a - sa * 2.1f, ya - 0.5f), Geometry.At(b - sb * 2.1f, yb - 0.5f), Geometry.At(b + sb * 2.1f, yb - 0.5f),
            Geometry.At(a + sa * 2.1f, ya - 0.5f), -Vector3.UnitY, Girder);
        var block = Style.WithSurface(Concrete, Surface.Brickwork);
        var angle = MathF.Atan2((b - a).Y, (b - a).X);
        if (first) Geometry.Box(mesh, a, ya - 3, ya - 0.5f, 0.6f, 2.4f, angle, block);
        if (last) Geometry.Box(mesh, b, yb - 3, yb - 0.5f, 0.6f, 2.4f, angle, block);
    }

    // the contact wire over the middle of the track, its carrying wire and the droppers between them
    private static void Wires(BakedMesh mesh, Vector2 a, Vector2 b, float ya, float yb)
    {
        var length = Vector2.Distance(a, b);
        var normal = new Vector2(-(b - a).Y, (b - a).X) / length;
        const float contact = 5.5f, carrier = 6.4f;
        foreach (var facing in (ReadOnlySpan<Vector2>)[normal, -normal])
        {
            Geometry.Wall(mesh, a, b, ya + contact, yb + contact, ya + contact + 0.025f, yb + contact + 0.025f, facing, Wire);
            Geometry.Wall(mesh, a, b, ya + carrier, yb + carrier, ya + carrier + 0.025f, yb + carrier + 0.025f, facing, Wire);
        }
        var along = (b - a) / length;
        for (var s = 4f; s < length; s += 9)
        {
            var at = a + along * s;
            var y = ya + (yb - ya) * s / length;
            Geometry.Wall(mesh, at, at + along * 0.02f, y + contact, y + contact, y + carrier, y + carrier, normal, Wire);
        }
    }

    private void Canopies(Table t)
    {
        for (var row = 0; row < t.Rows; row++)
        {
            if (t.Points("pts", row) is not [var first, ..] source || !Inside(first)) continue;
            var ring = Ring(source);
            if (ring.Count < 3) continue;
            if (Polygons.Area(ring) < 0) ring.Reverse();
            var centre = Centre(ring);
            var ground = Terrain(centre);
            var area = Polygons.Area(ring);
            if (IsForecourt(centre, area))
            {
                Forecourt(ring, centre, ground);
                continue;
            }
            var top = ground + CanopyTop(t.Number("hm", row, 4), area);
            var mesh = Mesh(Cell(centre), MeshKind.BuildingNear);
            var glass = t.Text("mat", row) == "glass";
            var color = Style.Rgb(glass ? 0x8fa9b4 : 0x6c6e70, Surface.FlatRoof);
            Geometry.Polygon(mesh, ring, top, color);
            foreach (var (a, b, c) in Polygons.Triangulate(ring))
                Geometry.Triangle(mesh, Geometry.At(a, top - 0.3f), Geometry.At(b, top - 0.3f), Geometry.At(c, top - 0.3f), -Vector3.UnitY, color);
            var walked = 0f;
            for (var i = 0; i < ring.Count; i++)
            {
                var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
                var length = Vector2.Distance(a, b);
                if (length < 0.05f) continue;
                Geometry.Wall(mesh, a, b, top - 0.3f, top - 0.3f, top, top, Vector2.Normalize(new Vector2((b - a).Y, -(b - a).X)), Style.Rgb(0xd0ccc2));
                for (; walked < length; walked += 8)
                {
                    var at = Vector2.Lerp(a, b, walked / length);
                    at += Vector2.Normalize(centre - at) * 0.6f;
                    Instance(InstanceKind.Column, at, ground, (top - ground - 0.3f) / 4, 0);
                }
                walked -= length;
            }
        }
    }
}
