using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The exit boards and gantries of the motorways, the traffic islands, the boards of the loading windows and the portals of
/// road tunnels (#1712, #1714). The data is <see cref="RoadFeatures"/>; tunnel portals come from the road table alone.
/// </summary>
internal sealed partial class TileBaker
{
    private static readonly uint RouteRed = Style.Rgb(0xc8161d), RouteYellow = Style.Rgb(0xf2c200), IslandTop = Style.Rgb(0x8d8a84),
        KerbWhite = Style.Rgb(0xd9d7cf);

    public RoadFeatures? Features { get; init; }

    private bool Here(double x, double y) => Heroes.Tile(x, y) == Heroes.Tile(originX + 500, originY + 500);

    private void RoadFeatureWorks()
    {
        TunnelPortals();
        if (Features is not { } features) return;
        foreach (var exit in features.Exits)
        {
            if (exit.At1000 is { } far && Here(far.X, far.Y)) AdvanceBoard(exit, far, "1000 m");
            if (exit.At500 is { } near && Here(near.X, near.Y)) AdvanceBoard(exit, near, "500 m");
            if (exit.Gantry is { } over && Here(over.X, over.Y)) ExitGantry(exit, over);
            if (Here(exit.Gore.X, exit.Gore.Y)) GoreBoard(exit);
        }
        foreach (var island in features.Islands)
            if (Here(island.Ring[0].X, island.Ring[0].Y)) Island(Ring(island.Ring));
        foreach (var spot in features.Refuges)
            if (Here(spot.X, spot.Y)) Refuge(Local(spot));
        foreach (var window in features.Windows) WindowBoards(features, window);
    }

    /// <summary>A board of a JavaScript gantry that a real exit replaces (Street.cs).</summary>
    private bool RealGantryNear(double x, double y) =>
        Features?.Exits.Any(e => e.Gantry is { } g && (g.X - x) * (g.X - x) + (g.Y - y) * (g.Y - y) < 250 * 250) == true;

    // the road surface at a spot on a carriageway; the ground where there is none
    private float Deck(Vector2 p) => NearestRoad(p, 3, (r, _) => r.Category is "major" or "normal" or "minor") is { } near ? near.Height : Terrain(p);

    // the first clear spot right of the carriageway
    private Vector2 Verge_(Vector2 p, Vector2 right, float clear)
    {
        var at = p + right * 3;
        for (var i = 0; i < 20 && NearestRoad(at, clear, (r, _) => r.Category is "major" or "normal" or "minor") is not null; i++) at += right * 0.8f;
        return at;
    }

    // a route number on its plate: A roads white on red, N roads black on yellow
    private void RoutePlate(BakedCell cell, BakedMesh mesh, Vector2 at, float height, Vector2 normal, float u, float v, string road)
    {
        if (road.Length == 0) return;
        var red = road.StartsWith('A');
        var across = new Vector2(normal.Y, -normal.X);
        Rectangle(mesh, at, height, normal, 0.05f, u, v, 0.55f, 0.24f, red ? RouteRed : RouteYellow);
        Text(cell, at + normal * 0.065f + across * u, height + v, normal, 0.34f, 1, red ? SignWhite : SignBlack, road);
    }

    private void NumberPlate(BakedCell cell, BakedMesh mesh, Vector2 at, float height, Vector2 normal, float u, float v, string number)
    {
        var across = new Vector2(normal.Y, -normal.X);
        Rectangle(mesh, at, height, normal, 0.05f, u, v, 0.5f, 0.3f, SignBlack);
        Rectangle(mesh, at, height, normal, 0.06f, u, v, 0.47f, 0.27f, SignWhite);
        Text(cell, at + normal * 0.075f + across * u, height + v, normal, 0.42f, 0.85f, SignBlack, number);
    }

    // an arrow in the plane of a board, pointing at the angle (0 up, clockwise)
    private static void ArrowMark(BakedMesh mesh, Vector2 at, float height, Vector2 normal, float u, float v, float length, float degrees)
    {
        var (sin, cos) = MathF.SinCos(degrees * MathF.PI / 180);
        Vector2 P(float x, float y) => new(u + x * cos + y * sin, v - x * sin + y * cos);
        var w = length * 0.11f;
        Face(mesh, at, height, normal, 0.055f, SignWhite, P(-w, -length / 2), P(w, -length / 2), P(w, length * 0.1f), P(-w, length * 0.1f));
        Face(mesh, at, height, normal, 0.055f, SignWhite, P(-w * 2.8f, length * 0.05f), P(w * 2.8f, length * 0.05f), P(0, length / 2));
    }

    private void Board(BakedMesh mesh, Vector2 at, float height, Vector2 normal, float halfW, float halfH)
    {
        Rectangle(mesh, at, height, normal, 0.01f, 0, 0, halfW, halfH, SignWhite);
        Rectangle(mesh, at, height, normal, 0.022f, 0, 0, halfW - 0.07f, halfH - 0.07f, SignBlue);
        Rectangle(mesh, at, height, -normal, -0.006f, 0, 0, halfW, halfH, SignBack);
    }

    // "uitrit" board in the verge: number, destinations, route and the distance
    private void AdvanceBoard(MotorwayExit exit, RoadSpot spot, string distance)
    {
        var travel = new Vector2((float)spot.Ux, (float)spot.Uy);
        var right = new Vector2(-travel.Y, travel.X);
        var at = Verge_(Local(new Point(spot.X, spot.Y)), right, 2.6f);
        var normal = -travel;
        var cell = Cell(at);
        var mesh = Mesh(cell, MeshKind.Detail);
        var ground = Standing(at);
        var lines = exit.Destinations.Length;
        var halfH = 0.75f + lines * 0.3f;
        var middle = ground + 1.8f + halfH;
        foreach (var u in (ReadOnlySpan<float>)[-1.4f, 1.4f])
            Geometry.Box(mesh, at + right * u - normal * 0.08f, ground, middle, 0.07f, 0.07f, 0, PostGrey);
        Board(mesh, at, middle, normal, 2.1f, halfH);
        for (var i = 0; i < lines; i++)
            Text(cell, at + normal * 0.05f, middle + halfH - 0.4f - i * 0.6f, normal, 0.4f, 3.7f, SignWhite, exit.Destinations[i]);
        RoutePlate(cell, mesh, at, middle, normal, -1.25f, -halfH + 0.4f, exit.ExitRoad);
        Text(cell, at + normal * 0.05f + right * 0.9f, middle - halfH + 0.4f, normal, 0.34f, 1.6f, SignWhite, distance);
        NumberPlate(cell, mesh, at, middle, normal, -1.55f, halfH + 0.3f, exit.Number);
    }

    // the board in the nose of the split: the number and an arrow off to the right
    private void GoreBoard(MotorwayExit exit)
    {
        var travel = new Vector2((float)exit.Gore.Ux, (float)exit.Gore.Uy);
        var at = Local(new Point(exit.Gore.X, exit.Gore.Y));
        if (NearestRoad(at, 0.5f, (r, _) => r.Category is "major" or "normal") is not null) return;
        var normal = -travel;
        var cell = Cell(at);
        var mesh = Mesh(cell, MeshKind.Detail);
        var ground = Standing(at);
        var middle = ground + 2.1f;
        Geometry.Box(mesh, at - normal * 0.08f, ground, middle, 0.07f, 0.07f, 0, PostGrey);
        Board(mesh, at, middle, normal, 0.85f, 0.6f);
        NumberPlate(cell, mesh, at, middle, normal, -0.2f, 0.12f, exit.Number);
        ArrowMark(mesh, at, middle, normal, 0.52f, 0, 0.75f, 45);
    }

    // over the carriageway before the split: the way on over its lanes, the exit over the right one
    private void ExitGantry(MotorwayExit exit, RoadSpot spot)
    {
        var travel = new Vector2((float)spot.Ux, (float)spot.Uy);
        var right = new Vector2(-travel.Y, travel.X);
        var centre = Local(new Point(spot.X, spot.Y));
        if (NearestRoad(centre, 4, (r, _) => r.Category is "major" or "normal") is not { } near) return;
        centre = near.Closest;
        var half = near.Road.Half;
        var normal = -travel;
        var cell = Cell(centre);
        var mesh = Mesh(cell, MeshKind.Detail);
        var road = near.Height;
        var angle = MathF.Atan2(travel.Y, travel.X);
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            var post = centre + right * (side * (half + 1.3f));
            Geometry.Box(mesh, post, MathF.Min(Standing(post), road), road + 7.6f, 0.16f, 0.16f, angle, Steel);
        }
        Geometry.Box(mesh, centre - travel * 0.1f, road + 7.45f, road + 7.6f, 0.1f, half + 1.3f, angle, Steel);
        var lanes = exit.ThroughLanes + exit.ExitLanes;
        var lane = 2 * half / lanes;
        void Panel(int first, int count, bool leaves)
        {
            var width = MathF.Max(3.4f, count * lane - 0.25f);
            var middle = -half + lane * (first + count / 2f);
            if (leaves) middle = MathF.Max(middle, -half + lane * first + 0.15f + width / 2);
            else middle = MathF.Min(middle, -half + lane * (first + count) - 0.15f - width / 2);
            var at = centre + right * middle;
            var height = road + 6.55f;
            Board(mesh, at, height, normal, width / 2, 1.05f);
            var names = leaves ? exit.Destinations : exit.Through;
            for (var i = 0; i < Math.Min(2, names.Length); i++)
                Text(cell, at + normal * 0.05f, height + 0.68f - i * 0.45f, normal, 0.36f, width - 0.35f, SignWhite, names[i]);
            if (leaves)
            {
                NumberPlate(cell, mesh, at, height, normal, -width / 2 + 0.62f, -0.55f, exit.Number);
                ArrowMark(mesh, at, height, normal, width / 2 - 0.6f, -0.52f, 0.85f, 45);
            }
            else
            {
                RoutePlate(cell, mesh, at, height, normal, -width / 2 + 0.7f, -0.3f, exit.Road);
                for (var k = 0; k < count; k++)
                    ArrowMark(mesh, at, height, normal, -half + lane * (first + k + 0.5f) - middle, -0.65f, 0.65f, 180);
            }
        }
        Panel(0, exit.ThroughLanes, false);
        Panel(exit.ThroughLanes, exit.ExitLanes, true);
    }

    // a mapped island: a kerb all round and paving on top
    private void Island(List<Vector2> ring)
    {
        if (ring.Count < 3 || MathF.Abs(Polygons.Area(ring)) > 1500) return;
        if (Polygons.Area(ring) < 0) ring.Reverse();
        var centre = Centre(ring);
        var cell = Cell(centre);
        var mesh = Mesh(cell, MeshKind.Ground);
        var top = Deck(centre) + 0.16f;
        foreach (var (a, b, c) in Polygons.Triangulate(ring))
            Geometry.Triangle(mesh, Geometry.At(a, top), Geometry.At(b, top), Geometry.At(c, top), Vector3.UnitY, IslandTop);
        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            if (Vector2.DistanceSquared(a, b) < 0.001f) continue;
            var outward = Vector2.Normalize(new Vector2((b - a).Y, -(b - a).X));
            Geometry.Wall(mesh, a, b, top - 0.2f, top - 0.2f, top, top, outward, KerbWhite);
        }
    }

    // the island in the middle of a road at a crossing: two halves with the walk between them, a keep right board on each
    private void Refuge(Vector2 p)
    {
        if (NearestRoad(p, 0, (r, _) => r.Category is "major" or "normal" or "minor" && !r.OneWay && !r.Roundabout && r.Half >= 2.75f) is not { } near) return;
        if (Features!.Islands.Any(i => Vector2.DistanceSquared(Local(i.Ring[0]), p) < 144)) return;
        var along = near.Direction;
        var side = new Vector2(-along.Y, along.X);
        var at = near.Closest;
        foreach (var way in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector2 inner = at + along * (way * 1.7f), shoulder = at + along * (way * 3.0f), nose = at + along * (way * 4.4f);
            var ring = new List<Vector2> { inner + side * 0.55f, shoulder + side * 0.55f, nose, shoulder - side * 0.55f, inner - side * 0.55f };
            Island(ring);
            var cell = Cell(shoulder);
            var mesh = Mesh(cell, MeshKind.Detail);
            var ground = near.Height + 0.16f;
            var facing = along * way;
            var post = at + along * (way * 3.2f);
            Geometry.Box(mesh, post - facing * 0.04f, ground, ground + 0.75f, 0.04f, 0.04f, 0, PostGrey);
            Face(mesh, post, ground + 0.95f, facing, 0.01f, SignBlue, Regular(12, 0.3f, 0));
            // keep right: the arrow points down to the right of who reads it
            ArrowMark(mesh, post, ground + 0.95f, facing, 0, 0, 0.42f, 135);
        }
    }

    // at both ends of a car free street with a loading window: closed, except for loading at these times
    private void WindowBoards(RoadFeatures features, LoadingWindow window)
    {
        foreach (var (end, next) in new[] { (window.Points[0], window.Points[1]), (window.Points[^1], window.Points[^2]) })
        {
            if (!Here(end.X, end.Y)) continue;
            // the street goes on with the same window: no board in the middle of it
            if (features.Windows.Any(o => o != window && o.When == window.When && (o.Points[0] == end || o.Points[^1] == end))) continue;
            Vector2 from = Local(end), to = Local(next);
            if (Vector2.DistanceSquared(from, to) < 0.01f) continue;
            var travel = Vector2.Normalize(to - from);
            var right = new Vector2(-travel.Y, travel.X);
            var half = NearestRoad(from + travel, 1) is { } near ? near.Road.Half : 2.5f;
            var at = from + travel * 1.2f + right * MathF.Max(1.2f, half - 0.4f);
            var normal = -travel;
            var cell = Cell(at);
            var mesh = Mesh(cell, MeshKind.Detail);
            var ground = Standing(at);
            var middle = ground + 2.45f;
            Geometry.Box(mesh, at - normal * 0.05f, ground, middle, 0.038f, 0.038f, 0, PostGrey);
            Face(mesh, at, middle, normal, 0.012f, RouteRed, Regular(14, 0.34f, 0));
            Face(mesh, at, middle, normal, 0.024f, SignWhite, Regular(14, 0.26f, 0));
            Face(mesh, at, middle, -normal, -0.006f, SignBack, Regular(14, 0.34f, 0));
            var plate = middle - 0.68f;
            Rectangle(mesh, at, plate, normal, 0.012f, 0, 0, 0.5f, 0.28f, SignWhite);
            Rectangle(mesh, at, plate, -normal, -0.006f, 0, 0, 0.5f, 0.28f, SignBack);
            Text(cell, at + normal * 0.03f, plate + 0.14f, normal, 0.11f, 0.92f, SignBlack, "uitgezonderd");
            Text(cell, at + normal * 0.03f, plate, normal, 0.11f, 0.92f, SignBlack, "laden en lossen");
            Text(cell, at + normal * 0.03f, plate - 0.14f, normal, 0.11f, 0.92f, SignBlack, window.Times());
        }
    }

    // a frame with the name where a road goes into its tunnel
    private void TunnelPortals()
    {
        var concrete = Style.WithSurface(Concrete, Surface.Brickwork);
        foreach (var road in _roads)
        {
            if (!road.Draw || road.Category is not ("major" or "normal" or "minor")) continue;
            for (var i = 0; i < road.Points.Length - 1; i++)
            {
                if (road.Structure[i] != Profile.Tunnel) continue;
                foreach (var (vertex, neighbour, inward) in new[] { (i, i - 1, 1), (i + 1, i + 1, -1) })
                {
                    if (neighbour >= 0 && neighbour < road.Points.Length - 1 && road.Structure[neighbour] == Profile.Tunnel) continue;
                    var at = road.Points[vertex];
                    // the tunnel goes on in the next piece of road
                    if (_roads.Any(o => o != road && o.Category is "major" or "normal" or "minor"
                        && ((Vector2.DistanceSquared(o.Points[0], at) < 1 && o.Structure[0] == Profile.Tunnel)
                            || (Vector2.DistanceSquared(o.Points[^1], at) < 1 && o.Structure[^2] == Profile.Tunnel)))) continue;
                    var other = road.Points[vertex == i ? i + 1 : i];
                    if (Vector2.DistanceSquared(at, other) < 0.01f) continue;
                    Portal(road, at, Vector2.Normalize(other - at), road.Z[vertex], concrete, inward == 1 || !road.OneWay);
                }
            }
        }
    }

    private void Portal(Road road, Vector2 at, Vector2 into, float floor, uint concrete, bool entered)
    {
        var side = new Vector2(-into.Y, into.X);
        var cell = Cell(at);
        var mesh = Mesh(cell, MeshKind.Detail);
        var angle = MathF.Atan2(into.Y, into.X);
        var half = road.Half + 0.6f;
        float under = floor + 4.6f, over = floor + 5.7f;
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
            Geometry.Box(mesh, at + side * (s * (half + 0.45f)), floor - 0.2f, over, 0.45f, 0.45f, angle, concrete);
        Geometry.Box(mesh, at, under, over, 0.45f, half + 0.9f, angle, concrete);
        var normal = -into;
        // red and white along the underside
        for (var u = -half; u < half - 0.1f; u += 0.8f)
        {
            var w = MathF.Min(0.4f, half - u);
            Rectangle(mesh, at, under + 0.14f, normal, 0.47f, u + w / 2, 0, w / 2, 0.13f, RouteRed);
            Rectangle(mesh, at, under + 0.14f, normal, 0.47f, u + w * 1.5f, 0, w / 2, 0.13f, SignWhite);
        }
        if (!entered || road.Name.Length == 0) return;
        var width = MathF.Min(half * 1.6f, 0.8f + road.Name.Length * 0.22f);
        Rectangle(mesh, at, under + 0.7f, normal, 0.47f, 0, 0, width / 2, 0.3f, SignWhite);
        Rectangle(mesh, at, under + 0.7f, normal, 0.48f, 0, 0, width / 2 - 0.05f, 0.25f, SignBlue);
        Text(cell, at + normal * 0.5f, under + 0.7f, normal, 0.32f, width - 0.2f, SignWhite, road.Name);
        Console.WriteLine($"tunnel portal {road.Name} at {originX + at.X:0},{originY + at.Y:0}");
    }
}
