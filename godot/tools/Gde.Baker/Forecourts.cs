using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The forecourt under the canopy of a fuel station: a slab a car and a van fit under with its fascia on the edges, pump
/// islands with the columns on them, paving all round and a price mast. All of it is solid where it stands on the ground.
/// </summary>
internal sealed partial class TileBaker
{
    /// <summary>The fuel stations near this tile, in metres of the tile.</summary>
    public IReadOnlyList<Vector2> Fuel { get; init; } = [];

    // the roof of a fuel canopy is this far from its station at most
    private const float FuelReach = 30, Clearance = 4.6f, Fascia = 0.65f, PriceX = -1335, PriceY = -1060;
    // the height the built world gives a roof it has no height of: three storeys, far too high for any canopy
    private const double UnknownRoof = 9.3;
    private readonly List<(Vector2 Centre, Vector2 Along, float HalfAlong, float HalfAcross)> _forecourts = [];

    /// <summary>The height of an open roof: the measured one, and for an unknown one by the size of the roof.</summary>
    internal static float CanopyTop(double hm, float area) =>
        Math.Abs(hm - UnknownRoof) > 0.05 || area > 1500 ? (float)hm : area < 60 ? 2.9f : area < 400 ? 4.2f : 5.5f;

    private bool IsForecourt(Vector2 centre, float area) => area < 1500 && Fuel.Any(f => Vector2.Distance(f, centre) < FuelReach);

    private void Forecourt(List<Vector2> ring, Vector2 centre, float ground)
    {
        var longest = Enumerable.Range(0, ring.Count).Select(i => ring[(i + 1) % ring.Count] - ring[i]).MaxBy(e => e.LengthSquared());
        var u = Vector2.Normalize(longest);
        var v = new Vector2(-u.Y, u.X);
        float halfU = ring.Max(p => MathF.Abs(Vector2.Dot(p - centre, u))), halfV = ring.Max(p => MathF.Abs(Vector2.Dot(p - centre, v)));
        var price = Math.Abs(originX + centre.X - PriceX) < 30 && Math.Abs(originY + centre.Y - PriceY) < 30;
        var brand = price ? "BAKKIE PRUT" : "TANKEN";
        float low = ground + Clearance, high = low + Fascia;
        var mesh = Mesh(Cell(centre), MeshKind.BuildingNear);
        var solid = Mesh(Cell(centre), MeshKind.Collision);
        uint deck = Style.Rgb(0x6c6e70, Surface.FlatRoof), white = Style.Rgb(0xeae8e2), teal = Style.Rgb(0x1d5f73), yellow = Style.Rgb(0xe0a526),
            steel = Style.Rgb(0xc9cccd), dark = Style.Rgb(0x2a2e31), kerb = Style.Rgb(0xb4b1a8), green = Style.Rgb(0x0f7a3a), lamp = Style.Rgb(0xfef2d3);

        Geometry.Polygon(mesh, ring, high, deck);
        foreach (var (a, b, c) in Polygons.Triangulate(ring))
            Geometry.Triangle(mesh, Geometry.At(a, low), Geometry.At(b, low), Geometry.At(c, low), -Vector3.UnitY, white);
        for (var i = 0; i < ring.Count; i++)
        {
            Vector2 a = ring[i], b = ring[(i + 1) % ring.Count];
            var length = Vector2.Distance(a, b);
            if (length < 0.05f) continue;
            var normal = Vector2.Normalize(new Vector2((b - a).Y, -(b - a).X));
            Geometry.Wall(mesh, a, b, low, low, low + 0.12f, low + 0.12f, normal, yellow);
            Geometry.Wall(mesh, a, b, low + 0.12f, low + 0.12f, high, high, normal, teal);
            if (length > 6)
                Text(Cell(centre), (a + b) / 2 + normal * 0.03f, low + 0.14f, normal, 0.42f, length - 1, SignWhite, brand);
        }

        // one island in the middle of a narrow roof, two under a wide one: a lane of at least three metres on each side
        ReadOnlySpan<float> islands = halfV < 5.5f ? [0] : [-halfV / 2, halfV / 2];
        var halfIsland = Math.Clamp(halfU - 1.5f, 2.2f, 5);
        var yaw = MathF.Atan2(u.Y, u.X);
        void Block(Vector2 at, float bottom, float top, float alongHalf, float acrossHalf, uint colour) =>
            Geometry.Box(mesh, at, ground + bottom, ground + top, alongHalf, acrossHalf, yaw, colour);
        foreach (var side in islands)
        {
            var middle = centre + v * side;
            Block(middle, -0.05f, 0.16f, halfIsland, 0.55f, kerb);
            foreach (var end in (ReadOnlySpan<float>)[-1, 1])
            {
                var column = middle + u * (end * (halfIsland - 0.3f));
                Block(column, 0, Clearance, 0.2f, 0.2f, steel);
                var pump = middle + u * (end * halfIsland * 0.42f);
                Block(pump, 0.16f, 1.75f, 0.45f, 0.28f, Style.Rgb(0xf1f2ee));
                Block(pump, 1.75f, 2.0f, 0.5f, 0.32f, green);
                // the display on both faces
                Block(pump, 1.15f, 1.5f, 0.26f, 0.3f, dark);
                // the nozzle holsters on the ends
                Block(pump + u * 0.5f, 0.75f, 1.15f, 0.06f, 0.12f, dark);
                Block(pump - u * 0.5f, 0.75f, 1.15f, 0.06f, 0.12f, dark);
                // a strip light in the ceiling above each pump
                Geometry.Box(mesh, pump, low - 0.04f, low, 0.7f, 0.15f, yaw, lamp);
            }
            Solid(solid, middle, ground - 0.1f, ground + 1.8f, halfIsland, 0.55f, u, v);
        }

        _forecourts.Add((centre, u, halfU + 3, halfV + 4));
        var corners = new[] { centre - u * (halfU + 3) - v * (halfV + 4), centre + u * (halfU + 3) - v * (halfV + 4),
            centre + u * (halfU + 3) + v * (halfV + 4), centre - u * (halfU + 3) + v * (halfV + 4) };
        var paving = Style.Rgb(0x8b8a86);
        Draped(corners[0], corners[1], corners[2], -0.003f, paving);
        Draped(corners[0], corners[2], corners[3], -0.003f, paving);
        PriceMast(mesh, solid, centre, u, v, halfU, halfV, ground, brand);
    }

    private static void Solid(BakedMesh mesh, Vector2 at, float bottom, float top, float halfU, float halfV, Vector2 u, Vector2 v)
    {
        Span<Vector2> ring = [at - u * halfU - v * halfV, at + u * halfU - v * halfV, at + u * halfU + v * halfV, at - u * halfU + v * halfV];
        for (var i = 0; i < 4; i++)
        {
            Vector2 a = ring[i], b = ring[(i + 1) % 4];
            Geometry.Wall(mesh, a, b, bottom, bottom, top, top, Vector2.Normalize((a + b) / 2 - at), 0);
        }
    }

    // at the corner of the forecourt that is furthest from the carriageway while still beside one: seen from the street
    private void PriceMast(BakedMesh mesh, BakedMesh solid, Vector2 centre, Vector2 u, Vector2 v, float halfU, float halfV, float ground, string brand)
    {
        float Road(Vector2 p) => Carriageways.Count == 0 ? float.MaxValue : Carriageways.Min(l => SegmentDistance(p, l.A, l.B) - l.Half);
        var corners = from a in new[] { -1f, 1f }
                      from c in new[] { -1f, 1f }
                      select centre + u * (a * (halfU + 2)) + v * (c * (halfV + 2.5f));
        var free = corners.Where(p => Road(p) > 1).ToList();
        if (free.Count == 0) return;
        var at = free.MinBy(Road);
        // the board is read from along the longer side of the forecourt
        var normal = u * MathF.Sign(Vector2.Dot(at - centre, u));
        var across = new Vector2(-normal.Y, normal.X);
        var yaw = MathF.Atan2(across.Y, across.X);
        foreach (var side in (ReadOnlySpan<float>)[-0.6f, 0.6f])
            Geometry.Box(mesh, at + across * side, ground, ground + 2.6f, 0.11f, 0.11f, yaw, Style.Rgb(0x0f7a3a));
        Geometry.Box(mesh, at, ground + 2.6f, ground + 5.2f, 1.05f, 0.14f, yaw, Style.Rgb(0x16191c));
        Geometry.Box(mesh, at, ground + 5.2f, ground + 5.75f, 1.1f, 0.17f, yaw, Style.Rgb(0x0f7a3a));
        string[] lines = ["Euro 95   2,09", "Diesel    1,84", "Bakkie    0,95", "Eierbal   2,50"];
        foreach (var face in (ReadOnlySpan<float>)[-1, 1])
        {
            var front = normal * face;
            Text(Cell(centre), at + front * 0.19f, ground + 5.3f, front, 0.34f, 2, SignWhite, brand);
            for (var i = 0; i < lines.Length; i++)
                Text(Cell(centre), at + front * 0.16f, ground + 4.6f - i * 0.55f, front, 0.3f, 1.9f, SignWhite, lines[i]);
        }
        Solid(solid, at, ground - 0.1f, ground + 2.6f, 0.15f, 0.72f, normal, across);
    }

    private static float SegmentDistance(Vector2 p, Vector2 a, Vector2 b)
    {
        var along = b - a;
        var t = Math.Clamp(Vector2.Dot(p - a, along) / MathF.Max(0.001f, along.LengthSquared()), 0, 1);
        return Vector2.Distance(p, a + along * t);
    }

    // no grass, tree or street furniture grows through the forecourt
    private void ClearForecourts()
    {
        foreach (var (centre, u, halfU, halfV) in _forecourts)
        {
            var v = new Vector2(-u.Y, u.X);
            foreach (var cell in _cells.Values)
                foreach (var list in cell.Instances.Values)
                    list.RemoveAll(i =>
                    {
                        var d = new Vector2(i.X, i.Z) - centre;
                        return MathF.Abs(Vector2.Dot(d, u)) < halfU && MathF.Abs(Vector2.Dot(d, v)) < halfV;
                    });
        }
    }
}
