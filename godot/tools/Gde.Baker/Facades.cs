using System.Numerics;
using Gde.Baker.Interiors;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    private const float FrontReach = 32, FrontCosine = 0.55f, DoorHeight = 2.05f;

    // --- wall-local boxes and quads: s along the edge, y up, d outward --------------------------------------------------

    [Flags]
    private enum Faces { Front = 1, Top = 2, Bottom = 4, Sides = 8, All = 15, Back = 16 }

    private static void WallBox(BakedMesh mesh, House h, Edge e, float s0, float s1, float y0, float y1, float d0, float d1, uint colour, Faces faces = Faces.All)
    {
        // nothing hangs across the mouth of a passage
        if (e.Gaps is not null && y0 < PassageHeight && e.Gaps.Exists(g => g.From < s1 && g.To > s0))
        {
            foreach (var (from, to, open) in Spans(e, s0, s1).ToList())
                if (!open) WallBox(mesh, h, e, from, to, y0, y1, d0, d1, colour, faces);
            return;
        }
        var n = new Vector3(e.N.X, 0, e.N.Y);
        var t = new Vector3(e.T.X, 0, e.T.Y);
        if ((faces & Faces.Front) != 0) Geometry.Quad(mesh, h.P(e, s0, y0, d1), h.P(e, s1, y0, d1), h.P(e, s1, y1, d1), h.P(e, s0, y1, d1), n, colour);
        if ((faces & Faces.Top) != 0) Geometry.Quad(mesh, h.P(e, s0, y1, d0), h.P(e, s1, y1, d0), h.P(e, s1, y1, d1), h.P(e, s0, y1, d1), Vector3.UnitY, colour);
        if ((faces & Faces.Bottom) != 0) Geometry.Quad(mesh, h.P(e, s0, y0, d0), h.P(e, s1, y0, d0), h.P(e, s1, y0, d1), h.P(e, s0, y0, d1), -Vector3.UnitY, colour);
        if ((faces & Faces.Back) != 0) Geometry.Quad(mesh, h.P(e, s1, y0, d0), h.P(e, s0, y0, d0), h.P(e, s0, y1, d0), h.P(e, s1, y1, d0), -n, colour);
        if ((faces & Faces.Sides) != 0)
        {
            Geometry.Quad(mesh, h.P(e, s0, y0, d0), h.P(e, s0, y0, d1), h.P(e, s0, y1, d1), h.P(e, s0, y1, d0), -t, colour);
            Geometry.Quad(mesh, h.P(e, s1, y0, d0), h.P(e, s1, y0, d1), h.P(e, s1, y1, d1), h.P(e, s1, y1, d0), t, colour);
        }
    }

    private static void WallQuad(BakedMesh mesh, House h, Edge e, float s0, float s1, float y0, float y1, float d, uint colour)
    {
        if (e.Gaps is not null && y0 < PassageHeight && e.Gaps.Exists(g => g.From < s1 && g.To > s0)) return;
        // the coordinates of a pane are its own, in metres, so the shader can put a room behind it
        float w = s1 - s0, tall = y1 - y0;
        Geometry.Quad(mesh, h.P(e, s0, y0, d), h.P(e, s1, y0, d), h.P(e, s1, y1, d), h.P(e, s0, y1, d), new Vector3(e.N.X, 0, e.N.Y), colour,
            new(0, 0), new(w, 0), new(w, tall), new(0, tall));
    }

    // --- the street side of a building (facadefront.js) -----------------------------------------------------------------

    private static bool IsStreet(Road r) => !r.Tunnel && (r.Category is "major" or "normal" or "minor" && r.Type is not ("track" or "service") || r.Type == "pedestrian");

    private (Vector2 Point, float Distance, Road Road)? NearestStreet(Vector2 p)
    {
        (Vector2, float, Road)? best = null;
        var bestDistance = FrontReach;
        for (var x = (int)MathF.Floor((p.X - FrontReach) / 40); x <= (int)MathF.Floor((p.X + FrontReach) / 40); x++)
        for (var y = (int)MathF.Floor((p.Y - FrontReach) / 40); y <= (int)MathF.Floor((p.Y + FrontReach) / 40); y++)
        {
            if (!_roadGrid.TryGetValue((x, y), out var list)) continue;
            foreach (var (r, i) in list)
            {
                var road = _roads[r];
                if (!IsStreet(road)) continue;
                Vector2 a = road.Points[i], d = road.Points[i + 1] - a;
                var t = d.LengthSquared() > 1e-9f ? Math.Clamp(Vector2.Dot(p - a, d) / d.LengthSquared(), 0, 1) : 0;
                var at = a + d * t;
                var distance = Vector2.Distance(p, at);
                if (distance < bestDistance) (best, bestDistance) = ((at, distance, road), distance);
            }
        }
        return best;
    }

    private static bool Blocked(Dictionary<(int, int), List<Neighbour>> grid, int row, Vector2 from, Vector2 to)
    {
        var steps = Math.Max(1, (int)(Vector2.Distance(from, to) / 1.5f));
        for (var i = 1; i < steps; i++)
            if (BuildingAt(grid, Vector2.Lerp(from, to, i / (float)steps), row) is not null) return true;
        return false;
    }

    // how an edge looks onto the street in front of it, or null when none lies there unblocked
    private (float Distance, Road Road)? StreetBefore(Edge e, Dictionary<(int, int), List<Neighbour>> grid, int row)
    {
        (float, Road)? best = null;
        var bestDistance = float.MaxValue;
        ReadOnlySpan<float> samples = e.Length > 6 ? [0.25f, 0.5f, 0.75f] : [0.5f];
        foreach (var f in samples)
        {
            var at = e.At(e.Length * f, 0.4f);
            // looking from a few metres out, so the street along this facade wins over one round the corner
            if (NearestStreet(at + e.N * 4) is not var (point, _, road)) continue;
            var to = point - at;
            var distance = to.Length();
            if (distance > FrontReach || distance > 1e-6f && Vector2.Dot(to, e.N) / distance < FrontCosine || Blocked(grid, row, at, point)) continue;
            if (distance < bestDistance) (best, bestDistance) = ((distance, road), distance);
        }
        return best;
    }

    /// <summary>The wall the front door and the shop front go on.</summary>
    private Edge? FrontWall(House h, List<Edge> doors, Dictionary<(int, int), List<Neighbour>> grid, int row)
    {
        Edge? best = null;
        var score = float.MaxValue;
        foreach (var e in doors)
        {
            if (e.Length < 1.6f || StreetBefore(e, grid, row) is not var (distance, road)) continue;
            var s = distance - (road.Name.Length > 0 ? 3 : 0) - MathF.Min(e.Length, 20) * 0.15f;
            if (s < score) (best, score) = (e, s);
        }
        if (best is not null) return best;
        // towards the nearest street, even when something stands in between
        if (NearestStreet(h.Centre) is var (point, _, _))
        {
            var cosine = 0.3f;
            foreach (var e in doors)
            {
                var to = point - e.At(e.Length / 2);
                var c = to.LengthSquared() > 1e-9f ? Vector2.Dot(Vector2.Normalize(to), e.N) : 0;
                if (e.Length >= 1.6f && c > cosine) (best, cosine) = (e, c);
            }
        }
        if (best is not null) return best;
        var longest = (h.Open.Count > 0 ? h.Open : h.Edges).OrderByDescending(e => e.Length).ToList();
        return longest.Count == 0 ? null : longest[h.R(8) < 0.75f || longest.Count < 2 ? 0 : 1];
    }

    private static float DistanceTo(Edge e, Vector2 p) => Vector2.Distance(p, e.At(Math.Clamp(Vector2.Dot(p - e.A, e.T), 0, e.Length)));

    // a shop or cafe in the building: the door goes on the wall nearest the place (edgeNearSpot)
    private Edge NearSpot(Edge current, List<Edge> doors, Dictionary<(int, int), List<Neighbour>> grid, int row, Vector2 spot)
    {
        if (DistanceTo(current, spot) <= 5) return current;
        var onStreet = StreetBefore(current, grid, row) is not null;
        Edge? nearest = null, street = null;
        float nearestDistance = float.MaxValue, streetDistance = float.MaxValue;
        foreach (var e in doors)
        {
            if (e.Length < 1.6f) continue;
            var d = DistanceTo(e, spot);
            if (d < nearestDistance) (nearest, nearestDistance) = (e, d);
            if (d < streetDistance && StreetBefore(e, grid, row) is not null) (street, streetDistance) = (e, d);
        }
        if (onStreet) return street is not null && streetDistance < DistanceTo(current, spot) ? street : current;
        return street is not null && streetDistance <= nearestDistance + 6 ? street : nearest ?? current;
    }

    // --- doors and shop fronts ------------------------------------------------------------------------------------------

    private static void Door(House h, Edge e, float c, float w, float height, bool transom, bool canopy, int door, float sill = 0)
    {
        const float f = 0.08f;
        (h.DoorWall, h.DoorAt) = (e, c);
        // below the floor of the building the wall goes down with the door
        if (sill < -0.05f) WallBox(h.Near, h, e, c - w / 2 - 0.2f, c + w / 2 + 0.2f, sill - 0.1f, 0.12f, 0, 0.02f, Masonry(h.Profile.Wall), Faces.Front | Faces.Sides);
        var top = height + sill;
        WallBox(h.Near, h, e, c - w / 2 - f, c + w / 2 + f, sill + 0.12f, top + (transom ? 0.5f : 0) + f, 0, 0.05f, Paint3(h.Profile.Frame), Faces.Front | Faces.Sides | Faces.Top);
        WallQuad(h.Near, h, e, c - w / 2, c + w / 2, sill + 0.15f, top, 0.065f, Paint3(door));
        if (w > 1.3f) WallQuad(h.Detail, h, e, c - 0.025f, c + 0.025f, sill + 0.15f, top, 0.08f, Paint3(Shade(door, 0.7f)));
        if (transom) WallQuad(h.Near, h, e, c - w / 2, c + w / 2, top + 0.08f, top + 0.5f, 0.065f, Style.Rgb(0x2c3a44, Surface.Pane));
        WallBox(h.Detail, h, e, c - w / 2 - 0.2f, c + w / 2 + 0.2f, sill - 0.05f, sill + 0.15f, 0, 0.4f, Paint3(CopingStone), Faces.Front | Faces.Top | Faces.Sides);
        if (canopy) WallBox(h.Detail, h, e, c - w / 2 - 0.35f, c + w / 2 + 0.35f, top + 0.6f, top + 0.7f, 0, 0.9f, Paint3(TrimDark));
    }

    private static readonly int[] GlassTones = [0x26323a, 0x2c3a44, 0x34434d, 0x4b5b64, 0x5a4a3a, 0x2c3a44];
    private static readonly int[] SignColours = [0x2f4a3a, 0x5a1f22, 0x1f2a3a, 0x232323, 0xd6cab0, 0x7a5a2a];

    // the bay of a shop front its door is in, and the height of that door
    private (int Count, float Bay, int Door, float High) ShopDoor(House h, float s0, float s1, float top, float? wanted)
    {
        var span = s1 - s0;
        var n = Math.Max(1, (int)MathF.Round(span / 1.9f));
        var bay = span / n;
        var doorBay = wanted is { } c ? Math.Clamp((int)MathF.Floor((c - s0) / bay), 0, n - 1) : (int)(h.R(2) * n);
        return (n, bay, doorBay, MathF.Min(2.3f, MathF.Max(top - 0.55f, MathF.Min(DoorHeight, top - 0.3f))));
    }

    private void ShopFront(House h, Edge e, float s0, float s1, float top, ShopLook look, bool noAwning, float? wanted, string? name, Front? front, List<FacadeWindow> panes)
    {
        var span = s1 - s0;
        var frame = h.R(5) < 0.5f ? 0x2a2b2d : FrameWhite;
        var (n, bay, doorBay, doorHigh) = ShopDoor(h, s0, s1, top, wanted);
        var sill = 0f;
        // the door may have moved off a passage or a neighbour: take the bay it is in now
        if (front is not null)
        {
            doorBay = Math.Clamp((int)MathF.Floor((front.C - s0) / bay), 0, n - 1);
            sill = front.Base;
        }
        var dc = front?.C ?? s0 + (doorBay + 0.5f) * bay;
        var half = front is null ? 0 : front.W / 2 + 0.02f;
        foreach (var (a, b) in (ReadOnlySpan<(float, float)>)[(s0, front is null ? s1 : dc - half), (front is null ? s1 : dc + half, s1)])
            if (b - a > 0.02f) WallBox(h.Near, h, e, a, b, MathF.Min(0, sill), 0.4f, 0, 0.075f, Paint3(Hardstone), Faces.Front | Faces.Top | Faces.Sides);
        WallBox(h.Near, h, e, s0, s1, 0.4f, top, 0, 0.04f, Paint3(frame), Faces.Front | Faces.Sides);
        if (front is not null)
        {
            (h.DoorWall, h.DoorAt) = (e, dc);
            WallBox(h.Near, h, e, dc - half, dc + half, MathF.Min(0, sill) - 0.05f, 0.4f, 0, 0.03f, Paint3(frame), Faces.Front);
            WallBox(h.Detail, h, e, dc - half - 0.1f, dc + half + 0.1f, sill - 0.1f, sill + 0.05f, 0, 0.35f, Paint3(CopingStone), Faces.Front | Faces.Top | Faces.Sides);
        }
        void Pane(float a, float b, float y0, float y1, int tone)
        {
            if (b - a <= 0.05f || y1 - y0 <= 0.05f) return;
            WallQuad(h.Near, h, e, a, b, y0, y1, 0.055f, Style.Rgb(GlassTones[tone % 4 + 1], Surface.ShopPane));
            panes.Add(new FacadeWindow((a + b) / 2, b - a, y0 - sill, y1 - sill));
        }
        for (var i = 0; i < n; i++)
        {
            float a = s0 + i * bay + 0.07f, b = s0 + (i + 1) * bay - 0.07f;
            if (i == doorBay && front is not null)
            {
                var head = MathF.Min(doorHigh + sill, top - 0.1f);
                Pane(dc - 0.5f, dc + 0.5f, 0.05f + sill, head, i);
                Pane(dc - 0.5f, dc + 0.5f, head + 0.07f, top - 0.07f, i);
                Pane(a, dc - 0.57f, 0.47f, top - 0.07f, i + 3);
                Pane(dc + 0.57f, b, 0.47f, top - 0.07f, i + 5);
            }
            else Pane(a, b, 0.47f, top - 0.07f, i);
        }
        // the sign band, with the invented name of the shop on it
        WallBox(h.Near, h, e, s0, s1, top, top + 0.5f, 0, 0.12f, Paint3(look.Sign));
        if (name is { Length: > 0 }) ShopSign(h, e, (s0 + s1) / 2, top + 0.25f, span, look.Sign, name);

        if (look.Kind == "kermiskraam")
        {
            Stall(h, e, MathF.Max(s0, dc - 3), MathF.Min(s1, dc + 3), top, front is null ? null : dc);
            return;
        }
        ShopProps(h, e, s0, s1, bay, doorBay, look.Outside);
        if (look.Awning is not { } awning || noAwning) return;
        float from = s0 + 0.15f, to = s1 - 0.15f, high = top - 0.05f, low = MathF.Max(top - 0.6f, MathF.Min(top - 0.2f, 2.1f + 0.22f));
        const float da = 0.12f, db = 1.25f;
        var strips = Math.Max(1, (int)MathF.Round((to - from) / 0.45f));
        var width = (to - from) / strips;
        var up = Vector3.Normalize(new Vector3(e.N.X * 0.45f, 1, e.N.Y * 0.45f));
        for (var i = 0; i < strips; i++)
        {
            var colour = i % 2 == 1 ? 0xe3ddd0 : awning;
            float p0 = from + i * width, p1 = p0 + width;
            Geometry.Quad(h.Near, h.P(e, p0, high, da), h.P(e, p1, high, da), h.P(e, p1, low, db), h.P(e, p0, low, db), up, Paint3(colour));
            Geometry.Quad(h.Near, h.P(e, p0, high - 0.03f, da), h.P(e, p1, high - 0.03f, da), h.P(e, p1, low - 0.03f, db), h.P(e, p0, low - 0.03f, db), -up, Paint3(Shade(colour, 0.6f)));
            WallQuad(h.Near, h, e, p0, p1, low - 0.22f, low, db, Paint3(colour));
        }
    }

    // the fairground stall against the facade: a counter with a checked apron, a striped canvas, posts and lamps
    private void Stall(House h, Edge e, float s0, float s1, float top, float? door)
    {
        const int red = 0xd04a3a, cream = 0xf2ead2, wood = 0x7a5436;
        float a0 = s0 + 0.1f, a1 = s1 - 0.1f;
        if (a1 - a0 < 1.2f) return;
        const float depth = 1.7f;
        float high = top - 0.12f, low = MathF.Min(2.45f, top - 0.6f);
        const Faces faces = Faces.Front | Faces.Top | Faces.Sides;
        // the counter leaves the way to the door open
        foreach (var (c0, c1) in (ReadOnlySpan<(float, float)>)[(a0, door is { } d0 ? d0 - 0.7f : a1), (door is { } d1 ? d1 + 0.7f : a1, a1)])
        {
            if (c1 - c0 < 0.3f) continue;
            WallBox(h.Near, h, e, c0, c1, 0, 1, 0.1f, 0.75f, Paint3(wood), faces);
            WallBox(h.Near, h, e, c0 - 0.05f, c1 + 0.05f, 1, 1.06f, 0.05f, 0.85f, Paint3(0xb08a5c), faces);
            var boards = Math.Max(1, (int)MathF.Round((c1 - c0) / 0.3f));
            var board = (c1 - c0) / boards;
            for (var i = 0; i < boards; i++) WallQuad(h.Near, h, e, c0 + i * board, c0 + (i + 1) * board, 0.05f, 0.9f, 0.78f, Paint3(i % 2 == 1 ? cream : red));
        }
        var strips = Math.Max(2, (int)MathF.Round((a1 - a0) / 0.4f));
        var width = (a1 - a0) / strips;
        var up = Vector3.Normalize(new Vector3(e.N.X * 0.5f, 1, e.N.Y * 0.5f));
        var n = new Vector3(e.N.X, 0, e.N.Y);
        for (var i = 0; i < strips; i++)
        {
            var colour = i % 2 == 1 ? cream : red;
            float p0 = a0 + i * width, p1 = p0 + width;
            Geometry.Quad(h.Near, h.P(e, p0, high, 0.1f), h.P(e, p1, high, 0.1f), h.P(e, p1, low, depth), h.P(e, p0, low, depth), up, Paint3(colour));
            Geometry.Quad(h.Near, h.P(e, p0, high - 0.03f, 0.1f), h.P(e, p1, high - 0.03f, 0.1f), h.P(e, p1, low - 0.03f, depth), h.P(e, p0, low - 0.03f, depth), -up, Paint3(Shade(colour, 0.6f)));
            WallQuad(h.Near, h, e, p0, p1, low - 0.16f, low, depth, Paint3(colour));
            Geometry.Triangle(h.Near, h.P(e, p0, low - 0.16f, depth), h.P(e, p1, low - 0.16f, depth), h.P(e, (p0 + p1) / 2, low - 0.34f, depth), n, Paint3(colour));
        }
        foreach (var s in (ReadOnlySpan<float>)[a0 + 0.04f, a1 - 0.04f]) WallBox(h.Near, h, e, s - 0.04f, s + 0.04f, 0, low - 0.1f, depth - 0.1f, depth - 0.02f, Paint3(wood), Faces.Front | Faces.Sides);
        var lamps = Math.Max(3, (int)MathF.Round((a1 - a0) / 0.38f));
        for (var i = 0; i < lamps; i++)
        {
            var s = a0 + (i + 0.5f) * (a1 - a0) / lamps;
            WallBox(h.Detail, h, e, s - 0.045f, s + 0.045f, low - 0.46f, low - 0.37f, depth + 0.01f, depth + 0.1f, Paint3(0xf2d24a));
        }
    }

    // what stands outside the door of each shop type, beside the door (PROP_LAYOUT)
    private void ShopProps(House h, Edge e, float s0, float s1, float bay, int doorBay, string kind)
    {
        if (s1 - s0 < 2.6f) return;
        var door = s0 + (doorBay + 0.5f) * bay;
        var x = door - s0 > s1 - door ? s0 + 0.8f : s1 - 0.8f;
        if (MathF.Abs(x - door) < 1.1f) return;
        var dice = h.R(9);
        void Put(float a, float b, float y0, float y1, float d0, float d1, int colour) => WallBox(h.Detail, h, e, x + a, x + b, y0, y1, d0, d1, Paint3(colour), Faces.Front | Faces.Top | Faces.Sides);
        switch (kind)
        {
            case "emmers":
                Put(-0.22f, 0.22f, 0, 0.45f, 0.35f, 0.8f, 0x6f7a80);
                Put(-0.18f, 0.18f, 0.45f, 0.7f, 0.4f, 0.75f, ((int[])[0xd8508a, 0xcfb46c, 0xf2f2f2, 0x8f4634])[(int)(dice * 4)]);
                break;
            case "karretjes": Put(-0.3f, 0.3f, 0.1f, 0.9f, 0.3f, 1.1f, 0x9aa1a5); Put(-0.3f, 0.3f, 0.9f, 0.95f, 0.3f, 1.1f, 0xd8423a); break;
            case "bord": Put(-0.25f, 0.25f, 0, 0.8f, 0.35f, 0.5f, 0x2a2b2d); Put(-0.2f, 0.2f, 0.25f, 0.7f, 0.5f, 0.52f, 0xf2ead2); break;
            case "menubord": Put(-0.3f, 0.3f, 0, 0.95f, 0.35f, 0.5f, 0x1d1a1a); Put(-0.24f, 0.24f, 0.35f, 0.85f, 0.5f, 0.52f, 0xf2c24a); break;
            case "poppen": Put(-0.12f, 0.12f, 0, 1.55f, 0.4f, 0.6f, 0xe8e2da); Put(-0.2f, 0.2f, 0.7f, 1.3f, 0.38f, 0.62f, ((int[])[0x7a4fb0, 0xd8423a, 0x2f6fb8])[(int)(dice * 3)]); break;
            case "fietsrek": Put(-0.7f, 0.7f, 0, 0.4f, 0.3f, 0.38f, 0x4a4d50); Put(-0.65f, -0.55f, 0.4f, 0.95f, 0.3f, 0.9f, 0x2f6fb8); Put(0.55f, 0.65f, 0.4f, 0.95f, 0.3f, 0.9f, 0x2f6fb8); break;
            case "kapperspaal":
                for (var i = 0; i < 6; i++) Put(-0.1f, 0.1f, 0.9f + i * 0.12f, 1.02f + i * 0.12f, 0.3f, 0.5f, i % 2 == 1 ? 0xf2f2f2 : (i >> 1) % 2 == 0 ? 0x8f4634 : 0x2f4fa8);
                Put(-0.12f, 0.12f, 0.84f, 0.9f, 0.28f, 0.52f, 0x2a2b2d);
                break;
            case "vlag": Put(-0.03f, 0.03f, 0, 2.6f, 0.4f, 0.46f, 0x3a3c3e); Put(0.03f, 0.55f, 1.5f, 2.6f, 0.4f, 0.43f, 0x2f4fa8); break;
            case "meubels": Put(-0.3f, 0.3f, 0, 0.45f, 0.35f, 0.85f, 0x7a5a3c); Put(-0.3f, 0.3f, 0.45f, 0.95f, 0.35f, 0.4f, 0x7a5a3c); Put(-0.7f, -0.35f, 0, 0.3f, 0.4f, 0.8f, 0x9a8a6a); break;
            case "draaistandaard": Put(-0.2f, 0.2f, 0, 1.5f, 0.4f, 0.8f, 0xc2423a); Put(-0.17f, 0.17f, 0.5f, 1.35f, 0.42f, 0.82f, ((int[])[0xf2d24a, 0x4a8ad8, 0xf2f2f2])[(int)(dice * 3)]); break;
            case "krantenrek": Put(-0.3f, 0.3f, 0, 1.3f, 0.35f, 0.55f, 0x4a4d50); Put(-0.27f, 0.27f, 0.5f, 1.2f, 0.55f, 0.58f, 0xe8e2da); Put(-0.3f, 0.3f, 1.3f, 1.5f, 0.35f, 0.55f, 0xc23f78); break;
        }
    }

    // a bay window standing out of the front of an old house
    private void Erker(House h, Edge e, float c, float half, float y0, float y1, int wallColour)
    {
        const float out_ = 0.55f;
        float low = MathF.Max(0.45f, y0 - 0.3f), high = y1 + 0.3f;
        WallBox(h.Near, h, e, c - half, c + half, low, high, 0, out_, Masonry(Shade(wallColour, 0.97f)), Faces.Front | Faces.Top | Faces.Sides);
        WallQuad(h.Near, h, e, c - half + 0.12f, c + half - 0.12f, low + 0.15f, high - 0.15f, out_ + 0.02f, Paint3(h.Profile.Frame));
        WallQuad(h.Near, h, e, c - half + 0.2f, c + half - 0.2f, low + 0.22f, high - 0.22f, out_ + 0.05f, Style.Rgb(0x2c3a44, Surface.Pane));
        foreach (var k in (ReadOnlySpan<float>)[-1f / 3, 1f / 3])
        {
            var at = c + k * (half - 0.2f) * 2;
            WallQuad(h.Detail, h, e, at - 0.025f, at + 0.025f, low + 0.22f, high - 0.22f, out_ + 0.08f, Paint3(h.Profile.Frame));
        }
        WallBox(h.Near, h, e, c - half - 0.05f, c + half + 0.05f, low - 0.07f, low, 0, out_ + 0.08f, Paint3(CopingStone), Faces.Front | Faces.Top | Faces.Sides | Faces.Bottom);
        WallBox(h.Near, h, e, c - half - 0.06f, c + half + 0.06f, high, high + 0.07f, 0, out_ + 0.1f, Paint3(h.R(3) < 0.7f ? FrameWhite : TrimDark), Faces.Front | Faces.Top | Faces.Sides);
    }

    // --- the facades of an ordinary building (buildDetailGeometry) ------------------------------------------------------

    private sealed record Plan(float Width, float Bay, float Height);

    private void Facades(House h, Table t, int row, Dictionary<(int, int), List<Neighbour>> neighbours, Listed? listed)
    {
        var profile = h.Profile;
        var (archetype, depth) = (h.Archetype, h.Depth);
        var industrial = archetype == Archetype.Industrial;
        var historic = h.Monument is not null;
        MarkPartyWalls(h.Edges, neighbours, row);
        h.Open.AddRange(h.Edges.Where(e => !e.Party && e.Length >= 1.6f));
        var inCentre = Math.Sqrt((h.X - 100.63) * (h.X - 100.63) + (h.Y - 76.18) * (h.Y - 76.18)) < 650;

        // never a storey lower than 2.6 m
        var floors = Math.Clamp((int)MathF.Round(depth / 3), 1, 14);
        if (floors > 1 && depth / floors < 2.6f) floors = Math.Max(1, (int)(depth / 2.6f));
        if (listed is { Hall: true } && depth <= 16) floors = 1;
        else if (listed is { Levels: > 0 } && depth / listed.Levels is >= 2.6f and <= 5) floors = Math.Min(30, listed.Levels);
        h.Floors = floors;
        var floorHeight = h.FloorHeight;

        // a door never goes on a wall with another building against it 1 m out
        var doors = h.Open.Where(e =>
        {
            ReadOnlySpan<float> samples = e.Length > 3 ? [0.2f, 0.5f, 0.8f] : [0.5f];
            foreach (var f in samples)
                if (BuildingAt(neighbours, e.At(e.Length * f, 1), row) is not null) return false;
            return true;
        }).ToList();
        if (doors.Count == 0) doors = h.Open;
        var main = FrontWall(h, doors, neighbours, row);

        var shop = industrial ? null : scenery.ShopAt(h.Ring, originX, originY);
        float? wantedAt = null;
        if (shop is not null && main is not null)
        {
            var spot = new Vector2((float)(shop.X - originX), (float)(shop.Y - originY));
            if (doors.Count > 1) main = NearSpot(main, doors, neighbours, row, spot);
            wantedAt = Math.Clamp(Vector2.Dot(spot - main.A, main.T), 0, main.Length);
        }

        var tall = inCentre && h.R(9) < 0.5f;
        var plan = industrial ? new Plan(1.6f, 4.5f, 0.35f)
            : archetype == Archetype.Apartments ? new Plan(1.3f + h.R(10) * 0.3f, 2.7f + h.R(11) * 0.5f, 0.52f)
            : new Plan(tall ? 1.05f : 1 + h.R(10) * 0.3f, 2.1f + h.R(11) * 0.5f, tall ? 0.6f : 0.5f);
        if (profile.Rhythm is var (rw, rb, rh) && !industrial) plan = new Plan(rw + h.R(10) * 0.2f, rb + h.R(11) * 0.4f, rh);
        if (historic) plan = new Plan(BuildingRules.HistoricRhythm.Width, BuildingRules.HistoricRhythm.Bay, BuildingRules.HistoricRhythm.Height);
        if (listed is not null)
        {
            // the rhythm of the typology, but never denser than the profile would draw
            var (lw, lb, lh) = listed.Rhythm;
            var bayWidth = MathF.Min(plan.Bay * 2.5f, MathF.Max(lb, plan.Bay * floors / Math.Clamp((int)MathF.Round(depth / 3), 1, 14)));
            plan = new Plan(MathF.Min(lw * MathF.Sqrt(bayWidth / lb), bayWidth * 0.6f), bayWidth, lh);
        }

        // the story building has its own glass front and name (storyfacades.js)
        var story = t.Number("gid", row, 0) == 20095387;
        Edge? shopEdge = null;
        if (!industrial && main is { Party: false, Length: >= 3.5f } && floorHeight >= 2.6f)
        {
            var wants = profile.Shopfront is { } known ? known || archetype == Archetype.Retail : archetype == Archetype.Retail || inCentre && h.R(12) < 0.55f;
            if (shop is not null || wants) shopEdge = main;
            if (h.Monument is { NoShopSigns: true }) shopEdge = null;
            if (story) shopEdge = main;
        }
        var shopTop = MathF.Min(3.2f, MathF.Max(floorHeight - 0.35f, MathF.Min(2.6f, floorHeight - 0.05f)));

        var glassHall = !historic && listed is null && !industrial && archetype is Archetype.Generic or Archetype.Retail && h.Area > 2500;
        var doorWide = archetype is Archetype.Apartments or Archetype.Retail;
        // post-war flats: blind end walls, stair columns, balcony fronts and a dark roof edge
        var longest = h.Open.Count > 0 ? h.Open.Max(e => e.Length) : 0;
        var postWar = profile.Era == Era.Reconstruction && archetype == Archetype.Apartments && !historic && floors >= 3 && longest >= 10;
        var columns = new Dictionary<Edge, List<float>>();

        var bricks = IsBrick(profile.Wall);
        var surface = profile.Kind == "kas" || t.Text("mat", row) == "glass" ? Surface.Glass : industrial && !bricks ? Surface.Industrial : Surface.Facade;
        var wall = Style.WithSurface(Style.Rgb(profile.Wall), surface | ((int)profile.Style << 4));
        var plain = Style.WithSurface(Style.Rgb(profile.Wall), bricks ? Surface.Brickwork : Surface.Plain);
        var frameIndex = Math.Max(0, Array.IndexOf(FacadeTrim.Frames, profile.Frame));
        var seed = (int)(h.R(1) * 16);

        // the windows of a wall: how many bays, how wide a bay and a window, how high a window
        (int Count, float Bay, float Width, float Height) BaysOf(Edge e)
        {
            var endWall = postWar && e != main && e.Length < longest * 0.6f;
            var glassWall = glassHall && e.Length >= 20;
            var bayWidth = glassWall ? 3.6f : plan.Bay;
            var count = e.Party || e.Length < 1.6f || endWall ? 0 : Math.Max(1, (int)((e.Length - 0.4f) / bayWidth));
            var bay = count > 0 ? e.Length / count : 0;
            var width = MathF.Min(glassWall ? 1.7f : plan.Width, bay - 0.55f);
            if (width < 0.45f) count = 0;
            return (count, bay, width, MathF.Min(glassWall ? 2.3f : 1.9f, MathF.Max(0.8f, floorHeight * (glassWall ? 0.66f : plan.Height))));
        }

        // the front door: in the shop front, in a bay of the street wall, the gate of a shed, or wherever else a door fits
        var front = DecideDoor();
        Front? DecideDoor()
        {
            Front? at = null;
            if (shopEdge is not null)
            {
                float from = 0.15f, to = shopEdge.Length - 0.15f;
                var (count, bay, door, high) = ShopDoor(h, from, to, shopTop, wantedAt);
                // the wanted bay first, then the nearest one that is free
                foreach (var i in Enumerable.Range(0, count).OrderBy(i => Math.Abs(i - door)))
                {
                    var c = from + (i + 0.5f) * bay;
                    var w = MathF.Min(1.1f, bay - 0.15f);
                    if (w >= 0.7f && Free(shopEdge, c, w, neighbours, row)) return new Front(shopEdge, c, w, high, Sill(h, shopEdge, c, high), true);
                }
            }
            else if (main is { Party: false, Length: >= 1.6f } && industrial)
            {
                if (main.Length > 4)
                {
                    var w = MathF.Min(3.5f, main.Length * 0.4f);
                    var c = main.Length * (0.3f + 0.4f * h.R(14));
                    var high = MathF.Min(3.2f, h.Depth - 0.5f);
                    if (high >= 1.8f && Free(main, c, w, neighbours, row)) at = new Front(main, c, w, high, Sill(h, main, c, high));
                }
                else
                {
                    var w = MathF.Min(1, main.Length - 0.6f);
                    var high = MathF.Max(MathF.Min(DoorHeight, h.Depth - 0.2f), MathF.Min(2.1f, h.Depth - 0.3f));
                    if (w > 0.5f && Free(main, main.Length / 2, w, neighbours, row)) at = new Front(main, main.Length / 2, w, high, Sill(h, main, main.Length / 2, high));
                }
            }
            else if (main is { Party: false, Length: >= 1.6f })
            {
                var (count, bay, _, _) = BaysOf(main);
                if (count > 0)
                {
                    var door = wantedAt is { } wanted ? Math.Clamp((int)(wanted / bay), 0, count - 1) : doorWide ? count / 2 : h.R(13) < 0.5f ? 0 : count - 1;
                    var w = MathF.Min(doorWide ? 1.7f : 1, bay - 0.4f);
                    var high = MathF.Min(2.25f, MathF.Max(DoorHeight, floorHeight - 0.65f));
                    if (w > 0.7f)
                        foreach (var i in Enumerable.Range(0, count).OrderBy(i => Math.Abs(i - door)))
                        {
                            var c = (i + 0.5f) * bay;
                            if (Free(main, c, w, neighbours, row)) return new Front(main, c, w, MathF.Min(high, h.Depth - 0.15f), Sill(h, main, c, high));
                        }
                }
            }
            IEnumerable<Edge> order = doors.OrderByDescending(e => e.Length).Concat(h.Edges.OrderByDescending(e => e.Length));
            if (main is not null) order = order.Prepend(main);
            return at ?? Fallback(h, order, neighbours, row);
        }

        void DrawDoor(Edge e)
        {
            if (industrial && front!.W > 1.2f)
            {
                Gate(h, front);
                return;
            }
            var (c, w, high, sill) = (front!.C, front.W, front.H, front.Base);
            var transom = !industrial && high + sill + 0.6f <= floorHeight;
            Door(h, e, c, w, high, transom, archetype == Archetype.Apartments && high + sill + 0.74f < floorHeight, profile.Door, sill);
        }

        List<FacadeWindow> glass = [];
        foreach (var e in h.Edges)
        {
            Foundation(h, e);
            var (n, bay, width, winHeight) = BaysOf(e);
            h.Near.Trim = n == 0 ? (ushort)0 : industrial ? FacadeTrim.Pack(MathF.Min(0.9f, 2 * width / bay), 0.7f / floorHeight, frameIndex, seed)
                : FacadeTrim.Pack(width / bay, winHeight / floorHeight, frameIndex, seed);
            if (h.Far is not null) h.Far.Trim = h.Near.Trim;

            var doorHere = front is not null && !front.Shop && front.E == e;
            // the bays the door takes; there is no window behind a door
            int first = 0, last = -1;
            if (doorHere && n > 0)
                (first, last) = (Math.Clamp((int)((front!.C - front.W / 2 - 0.15f) / bay), 0, n - 1), Math.Clamp((int)((front.C + front.W / 2 + 0.15f) / bay), 0, n - 1));

            // what the ground storey leaves out: the shop front, or the bays of the front door
            float blankFrom = 0, blankTo = 0;
            if (e == shopEdge) (blankFrom, blankTo) = (0, e.Length);
            else if (last >= first) (blankFrom, blankTo) = (first * bay, (last + 1) * bay);

            var (u, lowest) = (bay > 0 ? e.Length / bay : 0, 0f);
            // halls only have their strip of windows on the top storey
            if (industrial && floors > 1)
            {
                lowest = (floors - 1) * floorHeight;
                Panel(h.Near, h, e, 0, e.Length, 0, lowest, wall, 0, 0);
            }
            if (blankTo > blankFrom && lowest == 0)
            {
                lowest = floorHeight;
                var cut0 = bay > 0 ? blankFrom / bay : 0;
                var cut1 = bay > 0 ? blankTo / bay : 0;
                Panel(h.Near, h, e, 0, blankFrom, 0, lowest, wall, 0, cut0);
                Panel(h.Near, h, e, blankFrom, blankTo, 0, lowest, wall, 0, 0);
                Panel(h.Near, h, e, blankTo, e.Length, 0, lowest, wall, cut1, u);
            }
            // the glass of the street wall, as building.gdshader draws it from the trim, for the rooms behind it
            if (front is not null && !front.Shop && front.E == e && !industrial && n > 0 && h.Near.Trim != 0)
            {
                float wide = (h.Near.Trim & 15) / 16f, high = ((h.Near.Trim >> 4) & 15) / 16f;
                var from = MathF.Max(0.18f, (1 - high) * 0.55f);
                for (var i = 0; i < n; i++)
                    if (i < first || i > last)
                        glass.Add(new FacadeWindow((i + 0.5f) * bay, wide * bay, from * floorHeight - front.Base, MathF.Min(from + high, 0.9f) * floorHeight - front.Base));
            }
            Panel(h.Near, h, e, 0, e.Length, lowest, depth, wall, 0, u);
            if (h.Far is not null) Panel(h.Far, h, e, 0, e.Length, 0, depth, wall, 0, u);
            h.Near.Trim = 0;
            if (h.Far is not null) h.Far.Trim = 0;
            if (doorHere) DrawDoor(e);
            if (e.Party || e.Length < 1.6f) continue;

            // the plinth along the foot of the wall
            if (!industrial) WallBox(h.Detail, h, e, 0, e.Length, 0, 0.4f, 0, 0.035f, Paint3(Hardstone), Faces.Front | Faces.Top);

            if (postWar)
            {
                var places = columns[e] = [];
                if (e != shopEdge && e.Length >= 14 * 0.8f)
                {
                    var count = Math.Max(1, (int)MathF.Round(e.Length / 14));
                    for (var i = 0; i < count; i++)
                    {
                        var at = e.Length * (i + 0.5f) / count;
                        if (!(doorHere && MathF.Abs(at - front!.C) < front.W / 2 + 0.6f)) places.Add(at);
                    }
                }
            }

            // a bay window in the street front of a house from before 1945
            if (e == main && shopEdge is null && n >= 3 && floorHeight >= 2.6f && floors <= 3 && archetype is Archetype.House or Archetype.Apartments
                && (historic || profile.Era is Era.Historic or Era.Prewar) && h.R(45) <= (historic ? 0.5f : 0.35f))
            {
                var at = Enumerable.Range(0, n).Where(i => i < first || i > last).DefaultIfEmpty(-1).MinBy(i => MathF.Abs(i - (n - 1) / 2f));
                var half = MathF.Min(1.3f, bay / 2 - 0.12f);
                if (at >= 0 && half >= width / 2 + 0.2f)
                {
                    var y0 = MathF.Max(0.55f, (floorHeight - winHeight) * 0.55f);
                    Erker(h, e, (at + 0.5f) * bay, half, y0, MathF.Min(y0 + winHeight, floorHeight - 0.3f), profile.Wall);
                }
            }
        }

        string? drawnShop = null;
        if (shopEdge is not null)
        {
            var look = story ? scenery.Look("elektronica") with { Sign = 0x1e9e56 } : shop is not null ? scenery.Look(shop.Kind) : scenery.RandomLook(h.R(14));
            var panes = new List<FacadeWindow>();
            var shopDoor = front is { Shop: true } ? front : null;
            ShopFront(h, shopEdge, 0.15f, shopEdge.Length - 0.15f, shopTop, look, historic && h.Monument!.NoAwnings || listed is { NoAwning: true },
                wantedAt, story ? "Wiebelwerk" : shop?.Name, shopDoor, panes);
            if (shopDoor is not null) glass = panes;
            drawnShop = look.Kind;
        }
        // a shop front without room for its door has one elsewhere, drawn here
        if (shopEdge is not null && front is { Shop: false } && front.E == shopEdge) DrawDoor(shopEdge);
        Record(h, front, floorHeight, floors, profile.Door, profile.Frame, glass, drawnShop);

        var block = t.Text("bk", row);
        if (!industrial && archetype != Archetype.House && floors >= 3 && (block is "gallery" or "tower" || h.R(15) < (profile.Bands ?? 0.45f)))
            for (var f = 1; f < floors; f++)
                foreach (var e in h.Open)
                {
                    if (f == 1 && e == shopEdge && shopTop > floorHeight - 0.12f) continue;
                    WallBox(h.Near, h, e, 0, e.Length, f * floorHeight - 0.08f, f * floorHeight + 0.06f, 0, 0.04f, Paint3(Shade(profile.Wall, bricks ? 1.35f : 0.88f)), Faces.Front | Faces.Top | Faces.Bottom);
                }

        if (postWar)
            foreach (var e in h.Open)
            {
                if (e == shopEdge) continue;
                var endWall = e != main && e.Length < longest * 0.6f;
                if (!endWall)
                    for (var f = 1; f < floors; f++)
                        WallBox(h.Near, h, e, 0.6f, e.Length - 0.6f, f * floorHeight + 0.05f, f * floorHeight + 1, 0, 0.28f, Paint3(0xf2f1ec), Faces.Front | Faces.Top | Faces.Sides);
                foreach (var c in columns.GetValueOrDefault(e) ?? [])
                    WallBox(h.Near, h, e, c - 0.25f, c + 0.25f, 0, depth, 0, 0.1f, Masonry(Shade(profile.Wall, 0.8f)), Faces.Front | Faces.Sides);
                WallBox(h.Near, h, e, 0, e.Length, depth - 0.4f, depth, 0, 0.12f, Paint3(0x2f3235), Faces.Front | Faces.Top | Faces.Bottom);
            }

        var roof = Roof(h, t, row, listed);
        Extras(h, main, shopEdge, plan, roof);
    }

    // the shed gets a gate with slats, everything else a door with a frame and a step
    private void Gate(House h, Front f)
    {
        var (e, c, width, height, sill) = (f.E, f.C, f.W, f.H, f.Base);
        (h.DoorWall, h.DoorAt) = (e, c);
        WallBox(h.Near, h, e, c - width / 2 - 0.1f, c + width / 2 + 0.1f, sill, sill + height + 0.1f, 0, 0.09f, Paint3(0x3a3c3e), Faces.Front | Faces.Sides | Faces.Top);
        WallQuad(h.Near, h, e, c - width / 2, c + width / 2, sill, sill + height, 0.11f, Paint3(0x8a8c8e));
        for (var k = 1; k < 6; k++)
            WallQuad(h.Detail, h, e, c - width / 2, c + width / 2, sill + height * k / 6 - 0.02f, sill + height * k / 6 + 0.02f, 0.13f, Paint3(0x6a6c6e));
    }
}
