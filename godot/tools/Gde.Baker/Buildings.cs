using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Buildings after game/js/models3d_buildings.js. Walls, roofs and what changes the silhouette are geometry of the near mesh;
/// the windows are drawn by building.gdshader from the bay and storey numbers in the UVs and the facade trim; the small parts
/// go into the BuildingDetail mesh, which only exists close by.
/// </summary>
internal sealed partial class TileBaker
{
    private const float FarArea = 25, HorizonArea = 70, PlinthDepth = 2.5f, Storey = 3.1f;
    private const int CopingStone = 0xcdc8bd, Hardstone = 0x55575a, TrimDark = 0x2e2c2a, FrameWhite = 0xece8de, MetalGrey = 0x7b7e82;

    private sealed class Edge
    {
        public Vector2 A, B, T, N;
        public float Length, PartyTop = float.MaxValue;
        public bool Party;
        public List<(float From, float To)>? Gaps;
        public Vector2 At(float s, float d = 0) => A + T * s + N * d;
    }

    private sealed record Neighbour(int Row, List<Vector2> Ring, Vector2 Min, Vector2 Max, float Top);

    /// <summary>One building while it is drawn: where it stands, its colours, the meshes and its own dice.</summary>
    private sealed class House
    {
        public ulong Id;
        /// <summary>A model stands here: what the facades draw is only seen far away, so its door is the one on the model.</summary>
        public bool Hidden;
        public required BakedCell Cell;
        public required BakedMesh Near, Detail;
        public required BakedMesh? Far;
        public required List<Vector2> Ring;
        public required List<Edge> Edges, Open;
        public required BuildingProfile Profile;
        public required Archetype Archetype;
        public required Vector2 Centre;
        public double X, Y;
        public float Ground, Depth, Ridge, Area, Lift;
        public int Floors = 1;
        public bool Wet;
        /// <summary>The home tower: one walks on its roof, so the game decides its height and what stands on it.</summary>
        public bool Tower;
        /// <summary>Where the front door was hung, for the small parts around it.</summary>
        public Edge? DoorWall;
        public float DoorAt;
        public MonumentFacade? Monument;
        public float FloorHeight => Depth / Floors;

        /// <summary>The k-th number of this building (0..1).</summary>
        public float R(int k) => Style.Unit(X, Y, 20 + k);

        public Vector3 P(Edge e, float s, float y, float d = 0) => Geometry.At(e.At(s, d), Ground + y);
        public Vector3 P(Vector2 p, float y) => Geometry.At(p, Ground + y);
    }

    private static uint Paint3(int hex) => Style.Rgb(hex);
    private static uint Masonry(int hex) => Style.Rgb(hex, Surface.Brickwork);
    private static uint Tiles(int hex) => Style.Rgb(hex, Surface.RoofTiles);

    private static int Shade(int hex, float f)
    {
        static int Scale(int v, float f) => Math.Min(255, (int)MathF.Round(v * f));
        return (Scale(hex >> 16 & 255, f) << 16) | (Scale(hex >> 8 & 255, f) << 8) | Scale(hex & 255, f);
    }

    private static bool IsBrick(int hex) => (hex >> 16 & 255) * 5 > (hex & 255) * 7;

    // every footprint of the tile, for what has to keep out of the buildings or hang on them
    private readonly List<List<Vector2>> _footprints = [];

    private void Buildings(Table t)
    {
        var neighbours = new Dictionary<(int, int), List<Neighbour>>();
        var rows = new List<(int Row, List<Vector2> Ring, Point First)>();
        for (var row = 0; row < t.Rows; row++)
        {
            if (t.Points("pts", row) is not [var first, ..] points) continue;
            var ring = Clean(Ring(points));
            if (ring.Count < 3) continue;
            // the flat of the story is its tower alone: the plinth is the garage the halls draw, and a row over both
            // would stand right through it at a distance and wall it off (homefootprint.js reshapeHomeTowerRow, #1556)
            if (t.Number("h", row, 0) >= 12 && Contains(ring, new Vector2((float)(Halls.Home.Probe.X - originX), (float)(Halls.Home.Probe.Y - originY))))
                ring = Clean([.. Halls.Home.Tower.Select(p => new Vector2((float)(p.X - originX), (float)(p.Y - originY)))]);
            _footprints.Add(ring);
            var (min, max) = Bounds(ring);
            var top = t.Text("landmark", row) != "" ? float.MaxValue : MathF.Max(2.4f, (float)t.Number("h", row, 2) * Storey) + (float)t.Number("lift", row, 0);
            var neighbour = new Neighbour(row, ring, min, max, top);
            for (var x = (int)MathF.Floor(min.X / 40); x <= (int)MathF.Floor(max.X / 40); x++)
            for (var y = (int)MathF.Floor(min.Y / 40); y <= (int)MathF.Floor(max.Y / 40); y++)
            {
                if (!neighbours.TryGetValue((x, y), out var list)) neighbours[(x, y)] = list = [];
                list.Add(neighbour);
            }
            // a shape is written into every tile it touches; only the tile of its first point draws it
            if (Inside(first)) rows.Add((row, ring, points[0]));
        }
        foreach (var (row, ring, first) in rows) Building(t, row, ring, heroes.At(first), heroes.ListedAt(first), neighbours, DoorFile.IdOf(first));
    }

    // near-duplicate points and points on a straight wall go (sanitizeFootprint)
    private static List<Vector2> Clean(List<Vector2> ring)
    {
        for (var i = 0; ring.Count > 3 && i < ring.Count; i++)
        {
            Vector2 a = ring[(i + ring.Count - 1) % ring.Count], b = ring[i], c = ring[(i + 1) % ring.Count];
            if (MathF.Abs(Polygons.Cross(b - a, c - b)) <= 0.02f * Vector2.Distance(a, c) && Vector2.Dot(b - a, c - b) > 0) ring.RemoveAt(i--);
        }
        if (Polygons.Area(ring) < 0) ring.Reverse();
        return ring;
    }

    private static List<Edge> EdgesOf(List<Vector2> ring)
    {
        var edges = new List<Edge>(ring.Count);
        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            var length = Vector2.Distance(a, b);
            if (length < 0.05f) continue;
            var along = (b - a) / length;
            edges.Add(new Edge { A = a, B = b, Length = length, T = along, N = new Vector2(along.Y, -along.X) });
        }
        return edges;
    }

    private static bool Contains(List<Vector2> ring, Vector2 p)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            Vector2 a = ring[i], b = ring[j];
            if (a.Y > p.Y != b.Y > p.Y && p.X < (b.X - a.X) * (p.Y - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    private static Neighbour? BuildingAt(Dictionary<(int, int), List<Neighbour>> grid, Vector2 p, int except)
    {
        if (!grid.TryGetValue(((int)MathF.Floor(p.X / 40), (int)MathF.Floor(p.Y / 40)), out var list)) return null;
        foreach (var n in list)
            if (n.Row != except && p.X >= n.Min.X && p.X <= n.Max.X && p.Y >= n.Min.Y && p.Y <= n.Max.Y && Contains(n.Ring, p)) return n;
        return null;
    }

    // walls that touch a neighbour get no windows; above the lowest neighbour they show (markPartyWalls)
    private static void MarkPartyWalls(List<Edge> edges, Dictionary<(int, int), List<Neighbour>> grid, int row)
    {
        foreach (var e in edges)
        {
            ReadOnlySpan<float> samples = e.Length > 3 ? [0.2f, 0.5f, 0.8f] : [0.5f];
            var hits = 0;
            var top = float.MaxValue;
            foreach (var f in samples)
                if (BuildingAt(grid, e.At(e.Length * f, 0.6f), row) is { } o)
                {
                    hits++;
                    top = MathF.Min(top, o.Top);
                }
            e.Party = hits * 2 > samples.Length;
            if (e.Party) e.PartyTop = top;
        }
    }

    private void Building(Table t, int row, List<Vector2> ring, Replaced replaced, Listed? listed, Dictionary<(int, int), List<Neighbour>> neighbours, ulong id)
    {
        var area = Polygons.Area(ring);
        var centre = Centre(ring);
        var (min, max) = Bounds(ring);
        // the colours are seeded and looked up with the middle of the bounding box, as in the JavaScript game
        var middle = (min + max) / 2;
        var (wx, wy) = (originX + middle.X, originY + middle.Y);
        var type = t.Text("type", row) is { Length: > 0 } s ? s : "yes";
        var levels = (float)t.Number("h", row, 2);
        // the home tower: a lobby and twenty two storeys, whatever the survey says (owner, 31-12)
        var tower = levels >= 12 && Contains(ring, new Vector2((float)(Halls.Home.Probe.X - originX), (float)(Halls.Home.Probe.Y - originY)));
        if (tower) levels = Gde.World.HomeFootprint.Storeys;
        var limits = BuildingRules.HeightLimits(type, t.Text("hsrc", row), t.Text("name", row).Length > 0, (float)t.Number("hm", row, levels * Storey), area);
        var ridge = MathF.Min((float)t.Number("hm", row, levels * Storey), limits.Ridge);
        var wall = MathF.Min((float)t.Number("eave", row, levels * Storey), limits.Wall);
        if (tower) wall = ridge = (float)Gde.World.HomeFootprint.RoofAbove;
        levels = tower ? levels : MathF.Min(levels, limits.Wall / Storey);
        if (tower) replaced = Replaced.None;
        var lift = (float)t.Number("lift", row, 0);
        var archetype = listed?.Archetype ?? BuildingRules.ArchetypeOf(type, levels);
        var landmark = t.Text("landmark", row) != "";
        var site = type == "construction" && area > 1500;
        var houseboat = archetype == Archetype.Houseboat;

        var depth = landmark && t.Text("landmarkKind", row) == "tower" ? 57
            : houseboat ? Math.Clamp(levels * Storey, 2.6f, 4.2f)
            : site ? 0.35f
            : MathF.Max(2.4f, wall);
        // the list of buildings knows the tower as it stands in reality; the roof the player walks on is RoofAbove
        if (listed is { Depth: > 0 } && !landmark && !site && !tower) depth = listed.Depth;
        depth += lift;
        var profile = rules.Of(t, row, wx, wy, levels, archetype);
        if (listed is not null)
            profile = profile with
            {
                Wall = listed.Wall >= 0 && !profile.Measured ? listed.Wall : profile.Wall,
                Frame = listed.Frame >= 0 ? listed.Frame : profile.Frame,
                RoofShape = listed.RoofShape ?? profile.RoofShape,
                Rhythm = listed.Rhythm,
            };

        var home = HomeAt(centre, wx, wy, type, t.Text("name", row));
        if (home is { } own_) profile = HomeColours(profile, own_);

        var ground = Terrain(centre);
        var wet = _water.Contains(centre) || ring.Exists(p => _water.Contains(p));
        if (houseboat) (ground, wet) = (WaterLevelAt(centre, ground - 2.3f) - 0.45f, false);

        var cell = Cell(centre);
        // a landmark model takes over what is seen; the walls to bump into stay those of the footprint
        var own = replaced == Replaced.None;
        var edges = EdgesOf(ring);
        var h = new House
        {
            Id = id,
            Hidden = !own,
            Cell = cell,
            Near = own ? Mesh(cell, MeshKind.BuildingNear) : new BakedMesh { Kind = MeshKind.BuildingNear },
            Detail = own ? Mesh(cell, MeshKind.BuildingDetail) : new BakedMesh { Kind = MeshKind.BuildingDetail },
            Far = area >= FarArea && replaced != Replaced.Everything ? Mesh(cell, MeshKind.BuildingFar) : null,
            Ring = ring, Edges = edges, Open = [], Profile = profile, Archetype = archetype, Centre = centre, X = wx, Y = wy,
            Ground = ground, Depth = depth, Ridge = ridge, Area = area, Lift = lift, Wet = wet,
            Monument = BuildingRules.FacadeAt(wx, wy, t.Get("mon", row) is not null),
            Tower = tower,
        };
        // an open roof on posts (building=roof): one walks and drives under it
        if (type == "roof" && own && !landmark)
        {
            Canopy(h);
            return;
        }
        Collision(h);
        // a house standing in the water keeps the water out: a floor just under ground level (game/js/water3d.js)
        if (own && wet && !houseboat) Geometry.Polygon(h.Near, ring, ground - 0.03f, Stone);
        if (own) OpenPassages(h);
        var horizon = area >= HorizonArea && replaced != Replaced.Everything ? _far : null;
        if (horizon is not null) Coarse(h, horizon, wall: depth);
        if (!own && !site) _modelDoors.Add((h, t, row, id));
        if (!own && h.Far is null) return;

        if (own && !site && !houseboat && (archetype == Archetype.Church || landmark || profile.Kind == "molen"))
        {
            var front = PlannedDoor(h, t, row, neighbours);
            if (archetype == Archetype.Church) Church(h, t, row, front);
            else if (landmark) LandmarkMassing(h, t.Text("landmarkKind", row));
            else Mill(h);
            if (front is not null) Hang(h, front, 0x4a3322);
            Record(h, front, h.Depth, 1, 0x4a3322, 0x3a2a1c, [], null);
        }
        else if (houseboat)
        {
            // nobody goes into a houseboat
            Houseboat(h);
            Record(h, null, 0, 0, 0, 0, [], null);
        }
        else if (archetype == Archetype.Church) Church(h, t, row, null);
        else if (landmark) LandmarkMassing(h, t.Text("landmarkKind", row));
        else if (profile.Kind == "molen") Mill(h);
        else if (site) BuildingSite(h);
        else Facades(h, t, row, neighbours, listed);
        if (h.DoorWall is { } doorWall) _doorsteps.Add(doorWall.At(h.DoorAt, 0.5f));
        if (own && home is { } look) HomeTrim(h, look);
        if (own && !site && !houseboat) HangingKitchens(h);
    }

    private const float CanopyHeight = 4.6f, CanopySlab = 0.3f, PostGap = 7, PostInset = 0.5f;

    // the slab and its posts, in the near and the far mesh (game/js/canopies3d.js)
    private void Canopy(House h)
    {
        var top = h.Ground + Math.Clamp(h.Depth, 3, CanopyHeight);
        uint slab = Paint3(0x5c6166), post = Paint3(0x3a3d40);
        foreach (var mesh in (ReadOnlySpan<BakedMesh?>)[h.Near, h.Far])
        {
            if (mesh is null) continue;
            Geometry.Polygon(mesh, h.Ring, top + CanopySlab, slab);
            Geometry.Polygon(mesh, h.Ring, top, slab);
            foreach (var e in h.Edges) Geometry.Wall(mesh, e.A, e.B, top, top, top + CanopySlab, top + CanopySlab, e.N, slab);
            foreach (var e in h.Edges)
                for (var along = PostInset; along < e.Length - PostInset; along += PostGap)
                    Geometry.Box(mesh, e.At(along, -PostInset), h.Ground, top, 0.09f, 0.09f, 0, post);
        }
    }

    private void Collision(House h)
    {
        var solid = Mesh(h.Cell, MeshKind.Collision);
        var bottom = h.Ground - (h.Wet ? PlinthDepth : 0.1f);
        foreach (var e in h.Edges) Geometry.Wall(solid, e.A, e.B, bottom, bottom, h.Ground + h.Depth, h.Ground + h.Depth, e.N, 0);
    }

    // the whole building as one block for the horizon of the province
    private void Coarse(House h, BakedMesh mesh, float wall)
    {
        var top = h.Ground + wall + MathF.Max(0, h.Ridge - wall) / 2;
        var colour = Masonry(h.Profile.Wall);
        foreach (var e in h.Edges) Geometry.Wall(mesh, e.A, e.B, h.Ground, h.Ground, top, top, e.N, colour);
        Geometry.Polygon(mesh, h.Ring, top, Paint3(h.Profile.Roof));
    }

    /// <summary>A part of a wall with its own bays and storeys; no bays is a blank wall.</summary>
    private static void Panel(BakedMesh mesh, House h, Edge e, float s0, float s1, float y0, float y1, uint colour, float u0, float u1)
    {
        if (s1 - s0 < 0.01f || y1 - y0 < 0.01f) return;
        // a passage goes through the ground storey
        if (e.Gaps is not null && mesh.Kind != MeshKind.BuildingFar && y0 < PassageHeight)
        {
            var above = MathF.Min(y1, PassageHeight);
            foreach (var (from, to, open) in Spans(e, s0, s1))
                if (!open) Quad(from, to, y0, above);
            if (y1 > PassageHeight) Quad(s0, s1, PassageHeight, y1);
            return;
        }
        Quad(s0, s1, y0, y1);
        void Quad(float from, float to, float low, float high)
        {
            float U(float s) => u0 + (u1 - u0) * (s - s0) / (s1 - s0);
            Geometry.Wall(mesh, e.At(from), e.At(to), h.Ground + low, h.Ground + low, h.Ground + high, h.Ground + high, e.N, colour,
                U(from), U(to), low / h.FloorHeight, high / h.FloorHeight);
        }
    }

    // the foundation down to the ground (or below the water) under a wall
    private static void Foundation(House h, Edge e)
    {
        var bottom = h.Wet ? -PlinthDepth : -0.1f;
        Geometry.Wall(h.Near, e.A, e.B, h.Ground + bottom, h.Ground + bottom, h.Ground, h.Ground, e.N, Masonry(h.Profile.Wall));
        if (h.Far is not null && h.Wet) Geometry.Wall(h.Far, e.A, e.B, h.Ground + bottom, h.Ground + bottom, h.Ground, h.Ground, e.N, Masonry(h.Profile.Wall));
    }

    /// <summary>All walls without windows, in one colour.</summary>
    private static void BlankWalls(House h, uint colour)
    {
        foreach (var e in h.Edges)
        {
            Foundation(h, e);
            Panel(h.Near, h, e, 0, e.Length, 0, h.Depth, colour, 0, 0);
            if (h.Far is not null) Panel(h.Far, h, e, 0, e.Length, 0, h.Depth, colour, 0, 0);
        }
    }

    private static void FlatCap(House h, uint colour, bool near = true)
    {
        if (near) Geometry.Polygon(h.Near, h.Ring, h.Ground + h.Depth, colour);
        if (h.Far is not null) Geometry.Polygon(h.Far, h.Ring, h.Ground + h.Depth, colour);
    }
}
