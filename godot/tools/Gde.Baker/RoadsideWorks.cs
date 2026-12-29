using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// What stands along the big roads (<see cref="Roadside"/>): noise screens from the registry and from reference pictures,
/// the real lamp posts, rows of young poplars and concrete barriers. Pylons and power lines are in the details.
/// </summary>
internal sealed partial class TileBaker
{
    private static readonly Roadside Side = Roadside.Shipped;
    private static readonly uint ScreenPost = Style.Rgb(0x3b3f42), PanelDark = Style.Rgb(0x55504a), PanelRib = Style.Rgb(0x6a645c),
        ScreenBase = Style.Rgb(0xb4b1a8), BrickWall = Style.Rgb(0x8b4c3a, Gde.World.Surface.Brickwork), ScreenCap = Style.Rgb(0xc4c0b6),
        GlassRail = Style.Rgb(0x9fc0c8), Barrier = Style.Rgb(0xc3c0b6);
    private static readonly uint[] Leaves = [Style.Rgb(0x466a30), Style.Rgb(0x4f7536), Style.Rgb(0x416330), Style.Rgb(0x567a34), Style.Rgb(0x4a6e32)];

    private const float LampReach = 10;

    private void RoadsideWorks()
    {
        MappedScreens();
        ObservedScreens();
        RealLamps();
        PoplarRows();
    }

    private void MappedScreens()
    {
        foreach (var line in Side.Screens)
            for (var i = 1; i < line.Length; i++)
            {
                Point from = line[i - 1], to = line[i];
                var length = Math.Sqrt((to.X - from.X) * (to.X - from.X) + (to.Y - from.Y) * (to.Y - from.Y));
                var count = (int)Math.Ceiling(length / 3);
                for (var k = 0; k < count; k++)
                {
                    var p = Lerp(from, to, (double)k / count);
                    var q = Lerp(from, to, (double)(k + 1) / count);
                    var mid = Lerp(p, q, 0.5);
                    if (!Inside(mid)) continue;
                    Vector2 a = Local(p), b = Local(q), m = (a + b) / 2;
                    // a screen mapped across a road leaves the road open
                    if (NearestRoad(m, 1) is { } road && road.Distance < -0.5f && MathF.Abs(road.Height - Standing(m)) < 2.5f) continue;
                    var onDeck = NearestRoad(m, 2.5f, (r, s) => Motorway(r) && (r.Bridge || r.Structure[s] == Profile.Deck)) is not null;
                    var type = onDeck ? ScreenType.Glass : Side.TypeAt(mid.X, mid.Y);
                    ScreenPiece(a, b, type, type == ScreenType.Glass ? 3 : 4);
                }
            }
    }

    private static Point Lerp(Point a, Point b, double t) => new(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t);

    private static Vector2 Direction(RoadSide side) => side switch
    {
        RoadSide.South => Vector2.UnitY,
        RoadSide.North => -Vector2.UnitY,
        RoadSide.East => Vector2.UnitX,
        _ => -Vector2.UnitX,
    };

    /// <summary>
    /// The outer edge of the big roads within the reach of a stretch, piece by piece: <paramref name="offset"/> metres beside
    /// the carriageway, only where no other road lies there or further that side.
    /// </summary>
    private void OuterEdge(Stretch stretch, float offset, float step, Action<Vector2, Vector2> piece)
    {
        Vector2 from = Local(stretch.From), to = Local(stretch.To);
        var axis = Vector2.Normalize(to - from);
        var reachX = MathF.Abs(to.X - from.X) / 2 + 100;
        var reachY = MathF.Abs(to.Y - from.Y) / 2 + 100;
        var middle = (from + to) / 2;
        var sides = stretch.Side == RoadSide.Both ? new[] { RoadSide.North, RoadSide.South } : [stretch.Side];
        foreach (var road in _roads)
        {
            if (!road.Draw || road.Tunnel || !Motorway(road)) continue;
            var along = 0f;
            for (var i = 0; i < road.Points.Length - 1; i++)
            {
                if (road.Structure[i] is Profile.Cutting or Profile.Tunnel) continue;
                Vector2 a = road.Points[i], d = road.Points[i + 1] - a;
                var length = d.Length();
                if (length < 0.05f) continue;
                var dir = d / length;
                if (MathF.Abs(Vector2.Dot(dir, axis)) < 0.75f) continue;
                var count = (int)MathF.Ceiling(length / step);
                for (var k = 0; k < count; k++)
                {
                    Vector2 p = a + d * ((float)k / count), q = a + d * ((float)(k + 1) / count), mid = (p + q) / 2;
                    var along2 = Vector2.Dot(mid - from, to - from) / Vector2.DistanceSquared(from, to);
                    if (along2 < 0 || along2 > 1 || Vector2.Distance(mid, from + (to - from) * along2) > 80) continue;
                    if (MathF.Abs(mid.X - middle.X) > reachX || MathF.Abs(mid.Y - middle.Y) > reachY) continue;
                    foreach (var side in sides)
                    {
                        var normal = new Vector2(-dir.Y, dir.X);
                        if (Vector2.Dot(normal, Direction(side)) < 0) normal = -normal;
                        var spot = mid + normal * (road.Half + offset);
                        if (!Outermost(road, spot, normal, dir, road.Z[i])) continue;
                        piece(p + normal * (road.Half + offset), q + normal * (road.Half + offset));
                    }
                }
                along += length;
            }
        }
    }

    private bool Outermost(Road own, Vector2 spot, Vector2 outward, Vector2 dir, float height)
    {
        if (_water.Contains(spot)) return false;
        if (NearestRoad(spot, 0.6f, (r, s) => r != own && Cars(r) && MathF.Abs(r.Z[s] - height) < 2.5f) is not null) return false;
        foreach (var further in (ReadOnlySpan<float>)[4, 9, 15, 22])
            if (NearestRoad(spot + outward * further, 0, (r, s) => r != own && Motorway(r)
                && MathF.Abs(Vector2.Dot(Vector2.Normalize(r.Points[s + 1] - r.Points[s]), dir)) > 0.8f) is not null) return false;
        return true;
    }

    private void ObservedScreens()
    {
        foreach (var stretch in Side.Stretches)
            OuterEdge(stretch, 1.4f, 3, (a, b) =>
            {
                var m = (a + b) / 2;
                var world = new Point(originX + m.X, originY + m.Y);
                // the registry knows the screen already
                if (MappedScreenNear(world, 6)) return;
                ScreenPiece(a, b, stretch.Type, (float)stretch.Height);
            });
    }

    private static bool MappedScreenNear(Point p, double reach)
    {
        foreach (var line in Side.Screens)
            for (var i = 1; i < line.Length; i++)
            {
                Point a = line[i - 1], b = line[i];
                double dx = b.X - a.X, dy = b.Y - a.Y, length = dx * dx + dy * dy;
                var t = length > 0 ? Math.Clamp(((p.X - a.X) * dx + (p.Y - a.Y) * dy) / length, 0, 1) : 0;
                if (Math.Abs(a.X + dx * t - p.X) < reach && Math.Abs(a.Y + dy * t - p.Y) < reach) return true;
            }
        return false;
    }

    /// <summary>A metre or three of screen from a to b, with a post at its start and something solid to drive into.</summary>
    private void ScreenPiece(Vector2 a, Vector2 b, ScreenType type, float height)
    {
        var length = Vector2.Distance(a, b);
        if (length < 0.1f) return;
        var mid = (a + b) / 2;
        var along = (b - a) / length;
        var across = new Vector2(-along.Y, along.X);
        var yaw = MathF.Atan2(along.Y, along.X);
        float ga = Standing(a), gb = Standing(b);
        var mesh = Mesh(Cell(mid), MeshKind.Detail);
        void Both(Vector2 p, Vector2 q, float pa, float qa, float bottom, float top, float half, uint colour)
        {
            foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
                Geometry.Wall(mesh, p + across * (half * sign), q + across * (half * sign), pa + bottom, qa + bottom, pa + top, qa + top, across * sign, colour);
        }
        void Cap(float bottom, float top, float half, uint colour)
        {
            Both(a, b, ga, gb, bottom, top, half, colour);
            Geometry.Quad(mesh, Geometry.At(a - across * half, ga + top), Geometry.At(b - across * half, gb + top),
                Geometry.At(b + across * half, gb + top), Geometry.At(a + across * half, ga + top), Vector3.UnitY, colour);
        }
        var post = type == ScreenType.Glass ? height + 0.35f : height + 0.1f;
        Geometry.Box(mesh, a, ga, ga + post, 0.09f, 0.16f, yaw, ScreenPost);
        switch (type)
        {
            case ScreenType.Panel:
                Both(a, b, ga, gb, 0, height, 0.09f, PanelDark);
                for (var s = 0.35f; s < length; s += 0.6f)
                {
                    var p = a + along * s;
                    var q = a + along * MathF.Min(length, s + 0.22f);
                    var g = float.Lerp(ga, gb, s / length);
                    Both(p, q, g, g, 0.25f, height - 0.15f, 0.12f, PanelRib);
                }
                Cap(height, height + 0.12f, 0.14f, ScreenCap);
                break;
            case ScreenType.Brick:
                Both(a, b, ga, gb, 0, height, 0.14f, BrickWall);
                Cap(height, height + 0.18f, 0.2f, ScreenCap);
                break;
            case ScreenType.Green:
                // a low concrete foot and ivy over the rest, in tufts of different greens
                Cap(0, 0.7f, 0.22f, ScreenBase);
                // closed from foot to top, the tufts stand proud of it
                Both(a, b, ga, gb, 0.7f, height, 0.13f, Leaves[0]);
                const float tile = 0.75f;
                for (var s = 0f; s < length - 0.01f; s += tile)
                {
                    Vector2 p = a + along * s, q = a + along * MathF.Min(length, s + tile);
                    var g = float.Lerp(ga, gb, s / length);
                    for (var up = 0.7f; up < height - 0.01f; up += tile)
                    {
                        var h = Style.Unit(originX + p.X + up * 7.3, originY + p.Y, 21);
                        Both(p, q, g, g, up, MathF.Min(height, up + tile), 0.15f + h * 0.12f, Leaves[(int)(h * 997) % Leaves.Length]);
                    }
                }
                Cap(height, height + 0.1f, 0.3f, Leaves[2]);
                break;
            case ScreenType.Glass:
                // the world mesh has no see-through surface: posts, rails and narrow strips of tinted glass
                Cap(0, 0.55f, 0.2f, ScreenBase);
                foreach (var y in (ReadOnlySpan<float>)[0.95f, height / 2, height - 0.04f]) Both(a, b, ga, gb, y, y + 0.07f, 0.03f, GlassRail);
                for (var s = 0.5f; s < length; s += 1.0f)
                {
                    var p = a + along * s;
                    var g = float.Lerp(ga, gb, s / length);
                    Both(p, p + along * 0.06f, g, g, 0.55f, height, 0.02f, GlassRail);
                }
                break;
        }
        Instance(InstanceKind.NoiseWall, mid, (ga + gb) / 2, length, -MathF.Atan2(along.Y, along.X));
    }

    /// <summary>A concrete safety barrier along a to b.</summary>
    private void ConcreteBarrier(Vector2 a, Vector2 b)
    {
        var count = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(a, b) / PieceLength));
        for (var i = 0; i < count; i++)
        {
            Vector2 p = Vector2.Lerp(a, b, (float)i / count), q = Vector2.Lerp(a, b, (float)(i + 1) / count);
            // a line mapped across a road leaves the road open
            if (NearestRoad((p + q) / 2, 1) is { } road && road.Distance < -0.5f) continue;
            // nor does a barrier stand square to the road beside it
            if (NearestRoad((p + q) / 2, 3) is { } beside && p != q && MathF.Abs(Vector2.Dot(Vector2.Normalize(q - p), Vector2.Normalize(beside.Direction))) < 0.5f) continue;
            BarrierPiece(p, q);
        }
    }

    private void BarrierPiece(Vector2 a, Vector2 b)
    {
        var length = Vector2.Distance(a, b);
        if (length < 0.1f) return;
        var across = new Vector2(a.Y - b.Y, b.X - a.X) / length;
        var mid = (a + b) / 2;
        float ga = Standing(a), gb = Standing(b);
        var mesh = Mesh(Cell(mid), MeshKind.Detail);
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector3 foot = Geometry.At(a + across * (0.3f * sign), ga), far = Geometry.At(b + across * (0.3f * sign), gb),
                top = Geometry.At(a + across * (0.12f * sign), ga + 0.85f), top2 = Geometry.At(b + across * (0.12f * sign), gb + 0.85f);
            var normal = new Vector3(across.X * sign, 0.2f, across.Y * sign);
            Geometry.Quad(mesh, foot, far, top2, top, Vector3.Normalize(normal), Barrier);
        }
        Geometry.Quad(mesh, Geometry.At(a - across * 0.12f, ga + 0.85f), Geometry.At(b - across * 0.12f, gb + 0.85f),
            Geometry.At(b + across * 0.12f, gb + 0.85f), Geometry.At(a + across * 0.12f, ga + 0.85f), Vector3.UnitY, Barrier);
        Instance(InstanceKind.NoiseWall, mid, (ga + gb) / 2, length, -MathF.Atan2(b.Y - a.Y, b.X - a.X));
    }

    private bool RealLampNear(Vector2 p, float reach)
    {
        double x = originX + p.X, y = originY + p.Y;
        return Side.Lamps.Exists(l => Math.Abs(l.X - x) < reach && Math.Abs(l.Y - y) < reach);
    }

    // the registry's lamp posts along the big roads: a double mast between the carriageways, a single one at the side
    private void RealLamps()
    {
        foreach (var lamp in Side.Lamps)
        {
            if (!Inside(lamp)) continue;
            var at = Local(lamp);
            if (NearestRoad(at, LampReach, (r, _) => Motorway(r)) is not { } near || near.Distance < -0.3f) continue;
            if (_lamps.Exists(o => Vector2.DistanceSquared(o, at) < 36)) continue;
            var outward = at - near.Closest;
            if (outward.LengthSquared() < 0.04f) continue;
            outward = Vector2.Normalize(outward);
            var between = false;
            foreach (var further in (ReadOnlySpan<float>)[3, 7, 11])
                between |= NearestRoad(at + outward * further, 1, (r, _) => r != near.Road && Motorway(r)) is not null;
            var ground = Standing(at);
            var yaw = MathF.Atan2(-outward.X, -outward.Y);
            if (between) Instance(InstanceKind.Mast, at, ground, 1, yaw);
            else Instance(InstanceKind.Lamp, at, ground, 1.5f, yaw);
            _lamps.Add(at);
        }
    }

    private void PoplarRows()
    {
        foreach (var stretch in Side.Trees)
            OuterEdge(stretch, 5.5f, 11, (a, b) =>
            {
                var p = (a + b) / 2;
                if (MappedScreenNear(new Point(originX + p.X, originY + p.Y), 2)) return;
                if (NearestRoad(p, 2, (r, _) => Cars(r)) is not null || InBuilding(p)) return;
                var h = Style.Unit(originX + p.X, originY + p.Y, 23);
                Instance(InstanceKind.Poplar, p, Terrain(p), 0.55f + h * 0.2f, h * MathF.Tau);
            });
    }
}
