using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>The buildings that are not a house with facades: houseboats, churches, landmarks, mills and building sites.</summary>
internal sealed partial class TileBaker
{
    private void Houseboat(House h)
    {
        var profile = h.Profile;
        var wall = Style.Rgb(profile.Wall);
        var frame = Math.Max(0, Array.IndexOf(FacadeTrim.Frames, profile.Frame));
        h.Floors = 1;
        h.Open.AddRange(h.Edges.Where(e => e.Length >= 1.6f));
        foreach (var e in h.Edges)
        {
            var n = e.Length < 1.6f ? 0 : Math.Max(1, (int)((e.Length - 0.4f) / 1.7f));
            h.Near.Trim = n == 0 ? (ushort)0 : FacadeTrim.Pack(MathF.Min(1, e.Length / n - 0.55f) * n / e.Length, 0.42f, frame, (int)(h.R(1) * 16));
            if (h.Far is not null) h.Far.Trim = h.Near.Trim;
            var colour = Style.WithSurface(wall, Surface.Facade);
            Panel(h.Near, h, e, 0, e.Length, 0, h.Depth, colour, 0, n);
            if (h.Far is not null) Panel(h.Far, h, e, 0, e.Length, 0, h.Depth, colour, 0, n);
            h.Near.Trim = 0;
            if (h.Far is not null) h.Far.Trim = 0;
            // the dark hull, the wooden deck edge and the red water line
            WallBox(h.Near, h, e, 0, e.Length, 0, 0.85f, 0, 0.035f, Paint3(0x2a2f38), Faces.Front | Faces.Top);
            WallBox(h.Near, h, e, -0.08f, e.Length + 0.08f, 0.765f, 0.865f, 0, 0.1f, Paint3(0x8a6440), Faces.Front | Faces.Top | Faces.Bottom);
            WallBox(h.Near, h, e, 0, e.Length, 0.48f, 0.6f, 0, 0.045f, Paint3(0x6e2e26), Faces.Front);
            WallBox(h.Near, h, e, 0, e.Length, h.Depth - 0.1f, h.Depth + 0.08f, -0.05f, 0.12f, Paint3(0x3a3c3e), Faces.Front | Faces.Top | Faces.Bottom);
        }
        FlatCap(h, Style.Rgb(profile.Roof, Surface.FlatRoof));
    }

    // a ridge roof over the whole footprint, for churches
    private void RidgeRoof(House h, BakedMesh mesh, Frame f, float height, uint roof, uint gable)
    {
        var r = f.A1 - f.A0 >= f.C1 - f.C0 ? f : new Frame { A = f.C, C = f.A, A0 = f.C0, A1 = f.C1, C0 = f.A0, C1 = f.A1 };
        var top = h.Depth + height;
        Vector3 a = P(h, r, r.A0, r.C0, h.Depth), b = P(h, r, r.A0, r.C1, h.Depth), r0 = P(h, r, r.A0, r.Middle, top);
        Vector3 c = P(h, r, r.A1, r.C0, h.Depth), d = P(h, r, r.A1, r.C1, h.Depth), r1 = P(h, r, r.A1, r.Middle, top);
        Geometry.Triangle(mesh, a, b, r0, Flat3(-r.A), gable);
        Geometry.Triangle(mesh, d, c, r1, Flat3(r.A), gable);
        var side0 = Vector3.Normalize(Flat3(-r.C, r.Half / MathF.Max(0.2f, height)));
        var side1 = Vector3.Normalize(Flat3(r.C, r.Half / MathF.Max(0.2f, height)));
        Geometry.Quad(mesh, a, c, r1, r0, side0, roof);
        Geometry.Quad(mesh, b, d, r1, r0, side1, roof);
    }

    private static void Cone(BakedMesh mesh, Vector2 at, float bottom, float top, float radius, int sides, uint colour)
    {
        var peak = Geometry.At(at, top);
        for (var i = 0; i < sides; i++)
        {
            var (s0, c0) = MathF.SinCos(i * MathF.Tau / sides);
            var (s1, c1) = MathF.SinCos((i + 1) * MathF.Tau / sides);
            var a = Geometry.At(at + new Vector2(c0, s0) * radius, bottom);
            var b = Geometry.At(at + new Vector2(c1, s1) * radius, bottom);
            var n = Vector3.Normalize(Vector3.Cross(b - a, peak - a));
            if (Vector3.Dot(n, a - Geometry.At(at, bottom)) < 0) n = -n;
            Geometry.Triangle(mesh, a, b, peak, n, colour);
        }
    }

    private void Church(House h, Table t, int row, Front? door)
    {
        var profile = h.Profile;
        var wall = Style.WithSurface(Style.Rgb(profile.Wall), Surface.TallWindows | ((int)profile.Style << 4));
        var masonry = Masonry(profile.Wall);
        var roof = Tiles(profile.Roof);
        h.Floors = 1;
        foreach (var e in h.Edges)
        {
            Foundation(h, e);
            // the church windows are placed by the height in metres and every other bay
            var bays = e.Length < 1.4f ? 0 : MathF.Max(1, MathF.Round(e.Length / 3));
            foreach (var mesh in (ReadOnlySpan<BakedMesh?>)[h.Near, h.Far])
            {
                if (mesh is null) continue;
                if (door?.E != e) Geometry.Wall(mesh, e.A, e.B, h.Ground, h.Ground, h.Ground + h.Depth, h.Ground + h.Depth, e.N, wall, 0, bays, 0, h.Depth);
                else
                {
                    // no tall window behind the door
                    float s0 = MathF.Max(0, door.C - door.W / 2 - 0.5f), s1 = MathF.Min(e.Length, door.C + door.W / 2 + 0.5f);
                    foreach (var (from, to, paint) in (ReadOnlySpan<(float, float, uint)>)[(0, s0, wall), (s0, s1, masonry), (s1, e.Length, wall)])
                        if (to - from > 0.01f)
                            Geometry.Wall(mesh, e.At(from), e.At(to), h.Ground, h.Ground, h.Ground + h.Depth, h.Ground + h.Depth, e.N, paint, bays * from / e.Length, bays * to / e.Length, 0, h.Depth);
                }
            }
        }
        FlatCap(h, Style.Rgb(profile.FlatRoof ?? 0x747478, Surface.FlatRoof));

        var (min, max) = Bounds(h.Ring);
        var size = max - min;
        var longX = size.X >= size.Y;
        var wide = MathF.Min(MathF.Min(size.X, size.Y) * 0.55f, 6);
        var steeple = h.Depth * 1.8f + 3;
        var centre = (min + max) / 2;
        var at = longX ? new Vector2(min.X + wide * 0.7f, centre.Y) : new Vector2(centre.X, min.Y + wide * 0.7f);
        if (!Contains(h.Ring, at)) at = h.Centre;
        var cap = wide * 1.6f;
        foreach (var mesh in (ReadOnlySpan<BakedMesh?>)[h.Near, h.Far])
        {
            if (mesh is null) continue;
            Geometry.Box(mesh, at, h.Ground, h.Ground + steeple, wide / 2, wide / 2, 0, masonry);
            Geometry.Box(mesh, at, h.Ground + steeple - 0.4f, h.Ground + steeple, (wide + 0.3f) / 2, (wide + 0.3f) / 2, 0, Paint3(0x3a3531));
            Cone(mesh, at, h.Ground + steeple, h.Ground + steeple + cap, wide * 0.72f, 8, roof);
            if (Rectangular(h) is { } frame) RidgeRoof(h, mesh, frame, MathF.Min(MathF.Min(frame.A1 - frame.A0, frame.C1 - frame.C0) * 0.55f, 9), roof, masonry);
        }
        // the gilded cross
        var foot = h.Ground + steeple + cap;
        var high = wide * 0.6f;
        var bar = MathF.Max(0.12f, wide * 0.08f) / 2;
        var gold = Paint3(0xc9a04a);
        Geometry.Box(h.Near, at, foot, foot + high, bar, bar, 0, gold);
        Geometry.Box(h.Near, at, foot + high * 0.62f - bar, foot + high * 0.62f + bar, wide * 0.175f, bar, 0, gold);
    }

    // a landmark of the map without its own model: a massing by its kind (addLandmarkDetail)
    private void LandmarkMassing(House h, string kind)
    {
        var main = kind switch
        {
            "tower" => 0x8f4634, "church" => 0x9a958a, "modern" => 0x8a9ea8, "museum" => 0xa9623f, "station" => 0x7b7e82,
            "university" => 0x5a3d26, "historic" => 0x8a6440, "mall" => 0xcfb46c, "stadium" => 0x5f7d45, _ => 0x8f4634,
        };
        var walls = kind == "university" ? 0x9a958a : kind == "historic" ? 0xd6cab0 : main;
        var colour = Masonry(walls);
        BlankWalls(h, colour);
        FlatCap(h, Style.Rgb(walls, Surface.FlatRoof));
        var (min, max) = Bounds(h.Ring);
        var size = max - min;
        var centre = (min + max) / 2;
        var y = h.Ground;
        void Block(Vector2 at, float bottom, float top, float wx, float wz, uint paint)
        {
            foreach (var mesh in (ReadOnlySpan<BakedMesh?>)[h.Near, h.Far])
                if (mesh is not null) Geometry.Box(mesh, at, y + bottom, y + top, wx / 2, wz / 2, 0, paint);
        }
        switch (kind)
        {
            case "tower":
                const float total = 95;
                float w2 = MathF.Max(1.6f, size.X * 0.7f), d2 = MathF.Max(1.6f, size.Y * 0.7f), w3 = MathF.Max(1.1f, size.X * 0.45f), d3 = MathF.Max(1.1f, size.Y * 0.45f);
                var at = h.Depth;
                Block(centre, at, at + total * 0.17f, w2, d2, colour);
                at += total * 0.17f;
                Block(centre, at, at + total * 0.1f, w3, d3, colour);
                at += total * 0.1f;
                var radius = MathF.Max(1.3f, (w3 + d3) / 4.2f);
                Cone(h.Near, centre, y + at, y + at + total * 0.1f, radius, 8, Paint3(0x7b7e82));
                if (h.Far is not null) Cone(h.Far, centre, y + at, y + at + total * 0.1f, radius, 8, Paint3(0x7b7e82));
                at += total * 0.1f;
                Cone(h.Near, centre, y + at, y + at + total * 0.035f, radius * 0.22f, 8, Paint3(0xc9a04a));
                break;
            case "station":
                var canopy = h.Depth + 1.2f;
                var grey = Paint3(MetalGrey);
                Block(centre, canopy - 0.2f, canopy + 0.2f, size.X + 4, size.Y + 4, grey);
                var longX = size.X >= size.Y;
                var span = (longX ? size.X : size.Y) + 4;
                var pillars = Math.Clamp((int)MathF.Round(span / 8), 3, 8);
                var off = (longX ? size.Y : size.X) / 2 + 1.6f;
                for (var i = 0; i < pillars; i++)
                {
                    var along = ((float)i / (pillars - 1) - 0.5f) * (span - 0.64f);
                    foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                        Block(centre + (longX ? new Vector2(along, side * off) : new Vector2(side * off, along)), 0, canopy, 0.32f, 0.32f, grey);
                }
                break;
            case "museum" or "modern":
                var band = MathF.Min(2.2f, h.Depth * 0.18f);
                Block(centre, h.Depth * 0.6f - band / 2, h.Depth * 0.6f + band / 2, size.X + 0.3f, size.Y + 0.3f, Paint3(kind == "museum" ? 0xcfb46c : 0xe6e1d6));
                break;
            case "mall":
                if (h.Area < size.X * size.Y * 0.85f) break;
                var tall = MathF.Min(3, h.Depth * 0.22f);
                Block(centre, h.Depth - tall * 1.2f, h.Depth - tall * 0.2f, size.X + 0.4f, size.Y + 0.4f, Paint3(0xa9623f));
                break;
            case "university" or "historic":
                Block(centre, h.Depth - 0.675f, h.Depth - 0.325f, size.X + 0.5f, size.Y + 0.5f, Paint3(0xd6cab0));
                break;
        }
    }

    // a windmill: a round tapering body, a cap and four sails
    private void Mill(House h)
    {
        var colour = Masonry(h.Profile.Wall);
        BlankWalls(h, colour);
        FlatCap(h, Style.Rgb(h.Profile.Roof, Surface.FlatRoof));
        var top = MathF.Max(h.Ridge, h.Depth + 2);
        var radius = MathF.Min(MathF.Sqrt(h.Area / MathF.PI), 4);
        foreach (var mesh in (ReadOnlySpan<BakedMesh?>)[h.Near, h.Far])
            if (mesh is not null) Cone(mesh, h.Centre, h.Ground + h.Depth, h.Ground + top + radius, radius, 8, Tiles(h.Profile.Roof));
        Sails(h.Near, h.Centre, h.Ground + top);
    }

    private static void Sails(BakedMesh mesh, Vector2 centre, float height)
    {
        var white = Style.Rgb(0xe3ddd0);
        var hub = Geometry.At(centre + new Vector2(0, 4), height - 2);
        for (var k = 0; k < 4; k++)
        {
            var angle = MathF.PI / 4 + k * MathF.PI / 2;
            var out_ = new Vector3(MathF.Cos(angle), MathF.Sin(angle), 0);
            var wide = new Vector3(-out_.Y, out_.X, 0) * 0.9f;
            Geometry.Quad(mesh, hub + out_, hub + out_ * 11, hub + out_ * 11 + wide, hub + out_ + wide, Vector3.UnitZ, white);
            Geometry.Quad(mesh, hub + out_, hub + out_ * 11, hub + out_ * 11 + wide, hub + out_ + wide, -Vector3.UnitZ, white);
        }
        Geometry.Box(mesh, centre + new Vector2(0, 2.5f), height - 2.3f, height - 1.7f, 0.3f, 1.6f, 0, Style.Rgb(0x4a3a2c));
    }

    // a low sand pad with containers, heaps and lamps
    private void BuildingSite(House h)
    {
        BlankWalls(h, Paint3(h.Profile.Wall));
        FlatCap(h, Style.Rgb(0x9a8f78, Surface.FlatRoof));
        var (min, max) = Bounds(h.Ring);
        var size = max - min;
        var k = 120;
        var taken = new List<(Vector2 At, float Radius)>();
        Vector2? Spot(float radius)
        {
            for (var i = 0; i < 12; i++)
            {
                var p = min + new Vector2(h.R(k++) * size.X, h.R(k++) * size.Y);
                if (!Contains(h.Ring, p) || taken.Exists(q => Vector2.Distance(q.At, p) < q.Radius + radius)) continue;
                taken.Add((p, radius));
                return p;
            }
            return null;
        }
        int[] colours = [0x2f5d8a, 0xa9623f, 0xd9d3c3, 0x3f7a4f, 0xcfb46c, 0x6b6e72];
        var y = h.Ground + h.Depth;
        for (var i = 0; i < Math.Min(90, (int)(h.Area / 350)); i++)
        {
            if (Spot(3.4f) is not { } at) continue;
            Geometry.Box(h.Near, at, y, y + 2.6f, 3, 1.2f, 0, Paint3(colours[(int)(h.R(k++) * colours.Length)]));
            if (h.R(k++) < 0.3f) Geometry.Box(h.Near, at, y + 2.6f, y + 5.2f, 3, 1.2f, 0, Paint3(colours[(int)(h.R(k++) * colours.Length)]));
        }
        for (var i = 0; i < Math.Min(40, (int)(h.Area / 1200)); i++)
        {
            float radius = 3 + h.R(k++) * 5, high = 1.5f + h.R(k++) * 2;
            if (Spot(radius) is { } at) Cone(h.Near, at, y, y + high, radius, 7, Paint3(h.R(k++) < 0.5f ? 0xb7a77f : 0x7d7f82));
        }
        for (var i = 0; i < Math.Min(30, 2 + (int)(h.Area / 3000)); i++)
        {
            if (Spot(0.6f) is not { } at) continue;
            Geometry.Box(h.Detail, at, y, y + 9, 0.125f, 0.125f, 0, Paint3(0x4a4d50));
            Geometry.Box(h.Near, at, y + 9, y + 9.3f, 0.6f, 0.25f, 0, Paint3(0xd8d6c8));
        }
    }
}
