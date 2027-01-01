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
    // what stops a car (the simulation reads the furniture of the tile, not its collision mesh); put in once the rest is cleared
    private readonly List<(InstanceKind Kind, Vector2 At, float Height, float Scale, float Yaw)> _forecourtSolids = [];

    // an unseen solid line: the picture of it is in the mesh
    private void SolidLine(Vector2 middle, Vector2 along, float length, float ground) =>
        _forecourtSolids.Add((InstanceKind.NoiseWall, middle, ground, length, -MathF.Atan2(along.Y, along.X)));

    /// <summary>The height of an open roof: the measured one, and for an unknown one by the size of the roof.</summary>
    internal static float CanopyTop(double hm, float area) =>
        Math.Abs(hm - UnknownRoof) > 0.05 || area > 1500 ? (float)hm : area < 60 ? 2.9f : area < 400 ? 4.2f : 5.5f;

    /// <summary>The forecourts made up for stations without a canopy that reach into this tile, in world metres (ForecourtPlan.cs).</summary>
    public IReadOnlyList<ForecourtSite> Sites { get; init; } = [];

    /// <summary>The ways in from the road near this tile, in world metres: paving with a dropped kerb.</summary>
    public IReadOnlyList<Driveway> Drives { get; init; } = [];

    /// <summary>Every paved forecourt near this tile, in world metres.</summary>
    public IReadOnlyList<ForecourtSite> Paved { get; init; } = [];

    private bool OnWayIn(Vector2 p)
    {
        double x = originX + p.X, y = originY + p.Y;
        return Drives.Any(d => Within(d.Strip(), x, y, 0.6, 0.3));
    }

    private static bool Within(ForecourtSite s, double x, double y, double padAlong, double padAcross)
    {
        double dx = x - s.X, dy = y - s.Y;
        return Math.Abs(dx * s.Ux + dy * s.Uy) < s.HalfAlong + s.MarginAlong + padAlong && Math.Abs(-dx * s.Uy + dy * s.Ux) < s.HalfAcross + s.MarginAcross + padAcross;
    }

    // is this spot on a way in or on a forecourt? The kerb stays down there and no pavement runs over it
    private bool OnDrive(Vector2 p)
    {
        double x = originX + p.X, y = originY + p.Y;
        return OnWayIn(p) || Paved.Any(s => Within(s, x, y, 0, 0));
    }

    // from the forecourt up to the road, with sloped entrance blocks at the carriageway
    private void DrawDrives()
    {
        foreach (var drive in Drives)
        {
            var strip = drive.Strip();
            var u = new Vector2((float)strip.Ux, (float)strip.Uy);
            var v = new Vector2(-u.Y, u.X);
            var middle = Local(new Point(strip.X, strip.Y));
            _forecourts.Add((middle, u, strip.HalfAlong, drive.Half + 0.6f));
            if (!Inside(new Point(strip.X, strip.Y))) continue;
            var start = Local(new Point(drive.X0, drive.Y0));
            var end = Local(new Point(drive.X1, drive.Y1));
            var length = Vector2.Distance(start, end);
            if (length < 0.2f) continue;
            // over the pavement and the cycle path beside the road (their surfaces lie just above the street's height)
            var near = NearestRoad(end, 1.5f);
            var atRoad = near is { } road ? road.Height + Layer(road.Road) + DroppedKerb + 0.008f : Terrain(end) + 0.09f;
            var from = near is { } beside ? MathF.Max(Terrain(start) + 0.012f, beside.Height + 0.045f) : Terrain(start) + 0.012f;
            var mesh = Mesh(Cell(middle), MeshKind.Ground);
            var pieces = Math.Max(1, (int)MathF.Ceiling(length / 1.5f));
            Vector3 At(float t, float across)
            {
                var p = start + (end - start) * t + v * across;
                return Geometry.At(p, MathF.Max(from + (atRoad - from) * t, Terrain(p) + 0.012f));
            }
            void Band(float t0, float t1, float w0, float w1, uint colour)
            {
                Geometry.Triangle(mesh, At(t0, -w0), At(t0, w0), At(t1, w1), Vector3.UnitY, colour);
                Geometry.Triangle(mesh, At(t0, -w0), At(t1, w1), At(t1, -w1), Vector3.UnitY, colour);
            }
            // the last half metre is the dropped kerb, a little wider as a car turns in
            var blocks = MathF.Max(0, 1 - 0.6f / length);
            for (var i = 0; i < pieces; i++)
            {
                float t0 = blocks * i / pieces, t1 = blocks * (i + 1) / pieces;
                Band(t0, t1, drive.Half, i == pieces - 1 ? drive.Half + 0.6f : drive.Half, Style.Rgb(0x8b8a86));
            }
            Band(blocks, 1, drive.Half + 0.6f, drive.Half + 0.9f, Kerbstone);
        }
    }

    // the ones whose middle lies in this tile are built here, the paving of all of them is kept clear
    private void MadeUpForecourts()
    {
        DrawDrives();
        foreach (var site in Sites)
        {
            var centre = Local(new Point(site.X, site.Y));
            var u = new Vector2((float)site.Ux, (float)site.Uy);
            var v = new Vector2(-u.Y, u.X);
            if (!Inside(new Point(site.X, site.Y)))
            {
                _forecourts.Add((centre, u, site.HalfAlong + site.MarginAlong, site.HalfAcross + site.MarginAcross));
                continue;
            }
            Vector2 along = u * site.HalfAlong, across = v * site.HalfAcross;
            Forecourt([centre - along - across, centre + along - across, centre + along + across, centre - along + across],
                centre, Terrain(centre), site.MarginAlong, site.MarginAcross);
        }
    }

    /// <summary>The paved rectangles under the mapped canopies of the station at (x, y), in world metres.</summary>
    internal static List<ForecourtSite> CanopySites(IReadOnlyDictionary<int, Table> tables, double x, double y)
    {
        var sites = new List<ForecourtSite>();
        // section 7: the canopies
        if (!tables.TryGetValue(7, out var t)) return sites;
        for (var row = 0; row < t.Rows; row++)
        {
            var points = t.Points("pts", row);
            if (points.Length < 3) continue;
            var ring = Ring(Array.ConvertAll(points, p => new Vector2((float)(p.X - x), (float)(p.Y - y))));
            if (ring.Count < 3) continue;
            var centre = Centre(ring);
            if (centre.Length() >= FuelReach || MathF.Abs(Polygons.Area(ring)) >= 1500) continue;
            var longest = Enumerable.Range(0, ring.Count).Select(i => ring[(i + 1) % ring.Count] - ring[i]).MaxBy(e => e.LengthSquared());
            var u = Vector2.Normalize(longest);
            var v = new Vector2(-u.Y, u.X);
            sites.Add(new(x + centre.X, y + centre.Y, u.X, u.Y, ring.Max(p => MathF.Abs(Vector2.Dot(p - centre, u))), ring.Max(p => MathF.Abs(Vector2.Dot(p - centre, v))), 3, 4));
        }
        return sites;
    }

    private bool IsForecourt(Vector2 centre, float area) => area < 1500 && Fuel.Any(f => Vector2.Distance(f, centre) < FuelReach);

    private void Forecourt(List<Vector2> ring, Vector2 centre, float ground, float marginU = 3, float marginV = 4)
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
                _forecourtSolids.Add((InstanceKind.Column, column, ground, Clearance / 4, 0));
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
            SolidLine(middle - v * 0.35f, u, halfIsland * 2 - 0.3f, ground);
            SolidLine(middle + v * 0.35f, u, halfIsland * 2 - 0.3f, ground);
        }

        _forecourts.Add((centre, u, halfU + marginU, halfV + marginV));
        float pavedU = halfU + marginU, pavedV = halfV + marginV;
        var corners = new[] { centre - u * pavedU - v * pavedV, centre + u * pavedU - v * pavedV, centre + u * pavedU + v * pavedV, centre - u * pavedU + v * pavedV };
        var paving = Style.Rgb(0x8b8a86);
        Draped(corners[0], corners[1], corners[2], -0.003f, paving);
        Draped(corners[0], corners[2], corners[3], -0.003f, paving);
        PriceMast(mesh, solid, centre, u, v, pavedU - 1, pavedV - 1.5f, ground, brand);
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
    private void PriceMast(BakedMesh mesh, BakedMesh solid, Vector2 centre, Vector2 u, Vector2 v, float outU, float outV, float ground, string brand)
    {
        float Road(Vector2 p) => Carriageways.Count == 0 ? float.MaxValue : Carriageways.Min(l => SegmentDistance(p, l.A, l.B) - l.Half);
        var corners = from a in new[] { -1f, 1f }
                      from c in new[] { -1f, 1f }
                      select centre + u * (a * outU) + v * (c * outV);
        var free = corners.Where(p => Road(p) > 1 && !OnWayIn(p)).ToList();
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
        SolidLine(at, across, 1.2f, ground);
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
        foreach (var (kind, at, height, scale, yaw) in _forecourtSolids) Instance(kind, at, height, scale, yaw);
    }
}
