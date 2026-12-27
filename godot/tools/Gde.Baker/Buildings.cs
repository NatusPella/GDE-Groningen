using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    private const float FarArea = 25, ProvinceFarArea = 70, PlinthDepth = 2.5f;

    private void Buildings(Table t)
    {
        for (var row = 0; row < t.Rows; row++)
        {
            // a shape is written into every tile it touches; only the tile of its first point draws it
            if (t.Points("pts", row) is not [var first, ..] points || !Inside(first)) continue;
            Building(t, row, Ring(points), heroes.At(first));
        }
    }

    private void Building(Table t, int row, List<Vector2> ring, Replaced replaced)
    {
        if (ring.Count < 3) return;
        var area = Polygons.Area(ring);
        if (area < 0)
        {
            ring.Reverse();
            area = -area;
        }
        var centre = Centre(ring);
        var (wx, wy) = (originX + centre.X, originY + centre.Y);
        var measured = Heights.Of(t.Get("h", row) as double?, t.Get("hm", row) as double?, t.Get("eave", row) as double?, t.Text("rk", row),
            t.Text("type", row), t.Text("hsrc", row), t.Text("name", row).Length > 0, area, t.Number("lift", row, 0));
        var (eave, ridge, shape) = (measured.Walls, measured.Ridge, measured.Roof);
        var pitched = ridge - eave > 0.3f;
        var look = style.For(t, row, wx, wy, eave, area, pitched);
        var ground = Terrain(centre);
        var wet = _water.Contains(centre) || ring.Exists(p => _water.Contains(p));
        if (look.Kind == "houseboat") (ground, wet) = (WaterLevelAt(centre, ground - 2.3f), false);

        var cell = Cell(centre);
        // a landmark model takes over what is seen; the walls to bump into stay those of the footprint
        var near = replaced == Replaced.None ? Mesh(cell, MeshKind.BuildingNear) : new BakedMesh { Kind = MeshKind.BuildingNear };
        var solid = Mesh(cell, MeshKind.Collision);
        var far = area >= FarArea && replaced != Replaced.Everything ? Mesh(cell, MeshKind.BuildingFar) : null;
        var province = area >= ProvinceFarArea && replaced != Replaced.Everything ? _far : null;

        var front = scenery.ShopAt(ring, originX, originY) is { } shop && look.WallSurface == Surface.Facade && replaced == Replaced.None
            ? (shop, Edge: FrontEdge(ring))
            : default;
        if (front.shop is not null && front.Edge >= 0) look = look with { Shop = true };
        var wallColor = Style.WithSurface(look.Wall, look.WallSurface | (look.Style << 4) | (look.Shop ? Surface.Shop : 0));
        var plain = Style.WithSurface(look.Wall, Surface.Brickwork);
        var bay = look.Style switch { 1 => 2.2f, 2 => 2.4f, 3 => 3.0f, 4 => 2.4f, 5 => 2.8f, _ => 2.4f };
        var storeys = Math.Max(1, MathF.Round(eave / 2.9f));
        var top = ground + eave;
        var bottom = ground - (wet ? PlinthDepth : 0.1f);

        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            var d = b - a;
            var length = d.Length();
            if (length < 0.05f) continue;
            var normal = new Vector2(d.Y, -d.X) / length;
            var bays = length < 1.4f ? 0 : MathF.Max(1, MathF.Round(length / bay));
            Geometry.Wall(near, a, b, ground, ground, top, top, normal, wallColor, 0, bays, 0, storeys);
            if (bottom < ground) Geometry.Wall(near, a, b, bottom, bottom, ground, ground, normal, plain);
            Geometry.Wall(solid, a, b, bottom, bottom, top, top, normal, 0);
            var farTop = pitched ? ground + (eave + ridge) / 2 : top;
            if (far is not null) Geometry.Wall(far, a, b, bottom, bottom, farTop, farTop, normal, wallColor, 0, bays, 0, storeys);
            if (province is not null) Geometry.Wall(province, a, b, ground, ground, farTop, farTop, normal, plain);
        }

        if (front.shop is not null && front.Edge >= 0)
            ShopSign(near, cell, ring[front.Edge], ring[(front.Edge + 1) % ring.Count], ground, eave / storeys, front.shop);

        var flatRoof = Style.WithSurface(look.Roof, Surface.FlatRoof);
        var tiles = Style.WithSurface(look.Roof, Surface.RoofTiles);
        if (far is not null) Geometry.Polygon(far, ring, pitched ? ground + (eave + ridge) / 2 : top, pitched ? tiles : flatRoof);
        if (province is not null) Geometry.Polygon(province, ring, pitched ? ground + (eave + ridge) / 2 : top, look.Roof);

        if (!pitched)
        {
            Geometry.Polygon(near, ring, top, flatRoof);
            // a parapet edge, so flat roofs read as roofs and not as lids
            if (area > 60 && eave > 4)
                for (var i = 0; i < ring.Count; i++)
                {
                    var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
                    if (Vector2.DistanceSquared(a, b) < 1) continue;
                    var normal = Vector2.Normalize(new Vector2((b - a).Y, -(b - a).X));
                    var inner = -normal * 0.25f;
                    Geometry.Wall(near, a, b, top, top, top + 0.35f, top + 0.35f, normal, plain);
                    Geometry.Wall(near, a + inner, b + inner, top, top, top + 0.35f, top + 0.35f, -normal, plain);
                    Geometry.Quad(near, Geometry.At(a, top + 0.35f), Geometry.At(b, top + 0.35f), Geometry.At(b + inner, top + 0.35f), Geometry.At(a + inner, top + 0.35f), Vector3.UnitY, plain);
                }
            return;
        }

        var degrees = t.Get("rd", row) as double?;
        PitchedRoof(near, ring, centre, top, ground + ridge, shape, degrees, tiles, plain);
        if (look.Kind == "mill") Sails(near, centre, ground + ridge);
        else if (look.Kind == "house" && look.Style is >= 1 and <= 3 && area is > 30 and < 220 && Style.Unit(wx, wy, 8) < 0.75f)
        {
            var (axis, _) = RidgeAxis(ring, degrees);
            var at = centre + axis * (Style.Unit(wx, wy, 9) - 0.5f) * MathF.Sqrt(area) * 0.6f;
            Geometry.Box(near, at, ground + ridge - 0.8f, ground + ridge + 0.7f, 0.28f, 0.28f, MathF.Atan2(axis.Y, axis.X), Style.Rgb(0x6e3a2c, Surface.Brickwork));
        }
    }

    private static (Vector2 Axis, float Length) RidgeAxis(List<Vector2> ring, double? degrees)
    {
        var axis = Vector2.UnitX;
        var longest = 0f;
        for (var i = 0; i < ring.Count; i++)
        {
            var d = ring[(i + 1) % ring.Count] - ring[i];
            if (d.LengthSquared() <= longest) continue;
            longest = d.LengthSquared();
            axis = Vector2.Normalize(d);
        }
        if (degrees is { } deg) axis = new Vector2((float)Math.Cos(deg * Math.PI / 180), (float)Math.Sin(deg * Math.PI / 180));
        return (axis, MathF.Sqrt(longest));
    }

    // every footprint edge rises to the nearest part of the ridge line; end walls become gables by themselves
    private static void PitchedRoof(BakedMesh mesh, List<Vector2> ring, Vector2 centre, float eave, float ridge, string shape, double? degrees, uint tiles, uint gable)
    {
        var (axis, _) = RidgeAxis(ring, degrees);
        var side = new Vector2(-axis.Y, axis.X);
        float alongMin = float.MaxValue, alongMax = float.MinValue, acrossMin = float.MaxValue, acrossMax = float.MinValue;
        foreach (var p in ring)
        {
            float u = Vector2.Dot(p - centre, axis), v = Vector2.Dot(p - centre, side);
            (alongMin, alongMax, acrossMin, acrossMax) = (MathF.Min(alongMin, u), MathF.Max(alongMax, u), MathF.Min(acrossMin, v), MathF.Max(acrossMax, v));
        }

        if (shape == "shed")
        {
            float Height(Vector2 p) => eave + (ridge - eave) * (Vector2.Dot(p - centre, side) - acrossMin) / MathF.Max(0.1f, acrossMax - acrossMin);
            foreach (var (a, b, c) in Polygons.Triangulate(ring)) Geometry.Slope(mesh, Geometry.At(a, Height(a)), Geometry.At(b, Height(b)), Geometry.At(c, Height(c)), tiles);
            for (var i = 0; i < ring.Count; i++)
            {
                var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
                if (Vector2.DistanceSquared(a, b) < 0.01f) continue;
                Geometry.Wall(mesh, a, b, eave, eave, Height(a), Height(b), Vector2.Normalize(new Vector2((b - a).Y, -(b - a).X)), gable);
            }
            return;
        }

        var middle = (acrossMin + acrossMax) / 2;
        var inset = shape is "hip" or "mansard" ? MathF.Min((acrossMax - acrossMin) / 2, (alongMax - alongMin) / 2) : 0;
        float from = alongMin + inset, to = MathF.Max(from, alongMax - inset);
        Vector2 Ridge(Vector2 p) => centre + axis * Math.Clamp(Vector2.Dot(p - centre, axis), from, to) + side * middle;

        void Face(Vector3 a, Vector3 b, Vector3 c)
        {
            var n = Vector3.Cross(b - a, c - a);
            if (n.LengthSquared() < 1e-6f) return;
            n = Vector3.Normalize(n);
            // a vertical face is a gable wall: brick, facing away from the middle of the house
            if (MathF.Abs(n.Y) < 0.15f)
            {
                var outward = (a + b + c) / 3 - Geometry.At(centre, a.Y);
                Geometry.Triangle(mesh, a, b, c, Vector3.Dot(n, outward) < 0 ? -n : n, gable);
                return;
            }
            Geometry.Slope(mesh, a, b, c, tiles);
        }

        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            Vector3 a0 = Geometry.At(a, eave), b0 = Geometry.At(b, eave), a1 = Geometry.At(Ridge(a), ridge), b1 = Geometry.At(Ridge(b), ridge);
            if (shape == "mansard")
            {
                Vector3 am = Geometry.At(Vector2.Lerp(a, Ridge(a), 0.25f), eave + (ridge - eave) * 0.65f), bm = Geometry.At(Vector2.Lerp(b, Ridge(b), 0.25f), eave + (ridge - eave) * 0.65f);
                Face(a0, b0, bm);
                Face(a0, bm, am);
                (a0, b0) = (am, bm);
            }
            Face(a0, b0, b1);
            Face(a0, b1, a1);
        }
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
}
