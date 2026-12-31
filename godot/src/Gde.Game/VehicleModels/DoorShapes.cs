using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>
/// One door as it is drawn, in the frame of the mesh (+Z nose, +X left). The outline is convex, in the (z, y) plane:
/// the sill, the front edge that carries the hinge, the sloped pillar beside the windscreen, the roof rail, the rear
/// edge and, for a door just ahead of a wheel, the corner cut off along the arch.
/// </summary>
/// <param name="Side">+1 the left side of the mesh, -1 the right.</param>
/// <param name="Skin">The outermost x of the body at the hinge, as a distance from the middle.</param>
internal sealed record DoorPlan(int Seat, int Side, Vector2[] Outline, float Back, float Front, float Sill, float Belt, float Top, float Skin);

/// <summary>
/// The doors of a model (#1533, "logische deuren"): where each one is follows from the model itself (its wheels, its
/// windows and its pillars), so no shut line crosses a wheel arch or a window. From the plan come the shut lines and
/// handle of the closed car, the body with the opening (with a frame, a floor and a seat) and the leaf with its window
/// and inner panel. Engine-free.
/// </summary>
internal static class DoorShapes
{
    private static readonly Color Seam = Hex(0x101113), Frame = Hex(0x25272b), Lining = Hex(0x474c55), Rest = Hex(0x24272c),
        Metal = Hex(0xc3c6c9), Cloth = Hex(0x3a3f4a), Floor = Hex(0x1b1d20);

    private const float SeamWidth = 0.012f;

    /// <summary>How far behind the arch of a wheel a door starts.</summary>
    private const float ArchGap = 0.1f;

    /// <summary>Whether the model gets cut doors: what has a hinged door to get in by.</summary>
    public static bool Hinged(VehicleSpec spec) => !spec.Heavy && Boarding.KindOf(spec) is BoardKind.Door or BoardKind.Climb;

    /// <summary>The doors of a model, one per seat that has a door of its own.</summary>
    public static DoorPlan[] Plan(VehicleSpec spec, MeshData data)
    {
        if (!Hinged(spec)) return [];
        var plans = new List<DoorPlan>(4);
        var seats = Math.Min(spec.Seats, 4);
        for (var seat = 0; seat < seats; seat++)
        {
            var door = Boarding.Door(spec, seat);
            var side = -door.Side;
            // a second seat on the same side by the same door needs no door of its own
            if (plans.Exists(p => p.Side == side && MathF.Abs((p.Back + p.Front) / 2 - (float)door.Along) < 0.45f)) continue;
            if (Plan(spec, data, seat, door, side, plans) is { } plan) plans.Add(plan);
        }
        return [.. plans];
    }

    /// <summary>The door somebody of this seat uses: their own, else the nearest on their side.</summary>
    public static int Of(DoorPlan[] plans, VehicleSpec spec, int seat)
    {
        var door = Boarding.Door(spec, seat);
        var best = -1;
        var near = float.MaxValue;
        for (var i = 0; i < plans.Length; i++)
        {
            var far = MathF.Abs((plans[i].Back + plans[i].Front) / 2 - (float)door.Along);
            if (plans[i].Side == -door.Side && far < near) (best, near) = (i, far);
        }
        return best;
    }

    // only the skin of one side, so that a ray through it is cheap
    private static BodyShape SideOf(MeshData data, int side)
    {
        var picked = new MeshData();
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            if (Moving(data, i)) continue;
            float a = data.Vertices[i].X * side, b = data.Vertices[i + 1].X * side, c = data.Vertices[i + 2].X * side;
            if (MathF.Max(a, MathF.Max(b, c)) < 0.3f) continue;
            for (var k = 0; k < 3; k++)
            {
                picked.Vertices.Add(data.Vertices[i + k]);
                picked.Colors.Add(data.Colors[i + k]);
            }
        }
        return new BodyShape(picked);
    }

    private static bool Moving(MeshData data, int i) => (int)data.Uv[i].X / 32 % 16 != (int)Motion.Static;

    /// <summary>The axles (z) and the height of the hubs, read from the wheels of the mesh.</summary>
    private static List<(float Z, float Y, float Radius)> Axles(MeshData data)
    {
        var axles = new List<(float Z, float Y, float Radius)>();
        for (var i = 0; i < data.Vertices.Count; i += 3)
        {
            if ((int)data.Uv[i].X / 32 % 16 is not ((int)Motion.Wheel or (int)Motion.SteeredWheel)) continue;
            var pivot = data.Uv2[i];
            // a tractor has wheels of two sizes, so each axle its own
            var v = data.Vertices[i];
            var radius = MathF.Sqrt((v.Z - pivot.Y) * (v.Z - pivot.Y) + (v.Y - pivot.X) * (v.Y - pivot.X));
            var index = axles.FindIndex(a => MathF.Abs(a.Z - pivot.Y) < 0.2f);
            if (index < 0) axles.Add((pivot.Y, pivot.X, radius));
            else axles[index] = axles[index] with { Radius = MathF.Max(axles[index].Radius, radius) };
        }
        return axles;
    }

    private static DoorPlan? Plan(VehicleSpec spec, MeshData data, int seat, in DoorSpec door, int side, List<DoorPlan> others)
    {
        var shape = SideOf(data, side);
        float middle = (float)door.Along, sill = (float)door.Sill, half = spec.Seats > 2 && spec.Family == VehicleFamily.Car ? 0.5f : (float)door.Width / 2;
        float from = middle - half, to = middle + half;
        var roof = 0f;
        for (var z = from; z <= to; z += 0.08f)
            for (var y = 3.4f; y > roof; y -= 0.04f)
                if (shape.Hit(0, y, z, side) is { } hit && hit.At * side > 0.45f) roof = y;
        if (roof < sill + 0.6f) return null;

        // the windows of this side: the belt line under them and the rail above them
        float belt = float.MaxValue, rail = 0;
        var glazed = new List<(float Y, float Z)>();
        for (var y = sill + 0.3f; y < roof; y += 0.04f)
            for (var z = from - 0.5f; z <= to + 0.6f; z += 0.04f)
                if (shape.Hit(0, y, z, side) is { Glass: true } pane && pane.At * side > 0.4f)
                {
                    glazed.Add((y, z));
                    if (z < from || z > to) continue;
                    belt = MathF.Min(belt, y);
                    rail = MathF.Max(rail, y);
                }
        if (rail <= 0) (belt, rail) = (sill + (roof - sill) * 0.55f, roof - 0.08f);
        var top = MathF.Min(roof - 0.02f, rail + 0.07f);

        // the pillar beside the windscreen: the door ends where the side window does, low and high
        float Ahead(float y) => glazed.Where(g => MathF.Abs(g.Y - y) < 0.05f && g.Z > middle - 0.1f).Select(g => g.Z).DefaultIfEmpty(to).Max();
        var front = MathF.Min(to + 0.25f, MathF.Max(middle + 0.2f, Ahead(belt + 0.04f) + 0.07f));
        var topFront = MathF.Min(front, MathF.Max(middle, Ahead(rail - 0.02f) + 0.07f));

        // two doors behind each other meet at the pillar between the windows
        var back = from;
        if (spec.Seats > 2 && spec.Family == VehicleFamily.Car)
        {
            var mid = belt + (rail - belt) * 0.4f;
            float? Pillar(float a, float b)
            {
                float start = float.NaN, best = float.NaN, width = 0;
                for (var z = a; z <= b; z += 0.02f)
                {
                    var solid = shape.Hit(0, mid, z, side) is { Glass: false } h && h.At * side > 0.4f;
                    if (solid && float.IsNaN(start)) start = z;
                    if (!solid && !float.IsNaN(start))
                    {
                        if (z - start > width) (best, width) = ((start + z) / 2, z - start);
                        start = float.NaN;
                    }
                }
                return float.IsNaN(best) ? null : best;
            }
            var ahead = others.Find(p => p.Side == side);
            if (ahead is not null) (front, topFront) = (ahead.Back - 0.015f, ahead.Back - 0.015f);
            else back = Pillar(middle - 0.62f, middle - 0.18f) ?? from;
            if (ahead is not null) back = front - 0.95f;
        }

        // never through a wheel arch: the front edge stops before the arch ahead, the rear one follows the arch behind
        var cut = 0f;
        var cutY = sill;
        // the cab of a tractor or harvester stands between and inside its wheels, which pass beside the door
        foreach (var (z, y, wheel) in spec.Family == VehicleFamily.Tractor ? [] : Axles(data))
        {
            var radius = wheel + ArchGap;
            var reach = MathF.Sqrt(MathF.Max(0, radius * radius - MathF.Pow(MathF.Max(0, sill - y), 2)));
            if (reach <= 0) continue;
            if (z > middle) front = MathF.Min(front, z - reach);
            else if (back < z + reach)
            {
                // above the hub the arch leans away: the door may reach over the top of it
                cutY = MathF.Min(belt - 0.05f, y + radius * 0.75f);
                var deep = MathF.Max(back, z + radius * 0.55f);
                cut = MathF.Max(0, z + reach - deep);
                back = deep;
            }
        }
        topFront = MathF.Min(topFront, front);
        if (front - back < 0.45f) return null;

        var skin = MathF.Abs(shape.Hit(0, sill + 0.2f, front - 0.06f, side)?.At ?? side * (float)spec.Width / 2);
        // a roof that slopes away takes the top corner down with it
        float Under(float z, float inward)
        {
            for (var y = top; y > belt; y -= 0.02f)
                if (shape.Hit(0, y - 0.015f, z + inward, side) is { } h && h.At * side > skin * 0.6f) return y;
            return belt + 0.02f;
        }
        var outline = new List<Vector2> { new(back + cut, sill), new(front, sill), new(front, belt), new(topFront, Under(topFront, -0.015f)), new(back, Under(back, 0.015f)) };
        if (cut > 0.02f) outline.Add(new(back, cutY));
        else outline[0] = new(back, sill);
        return new DoorPlan(seat, side, [.. outline], back, front, sill, belt, top, skin);
    }

    // --- the meshes ------------------------------------------------------------

    private static void Copy(MeshData into, MeshData from, int i, ReadOnlySpan<Vector3> points)
    {
        for (var k = 1; k + 1 < points.Length; k++)
        {
            Span<Vector3> corners = [points[0], points[k], points[k + 1]];
            if ((corners[1] - corners[0]).Cross(corners[2] - corners[0]).LengthSquared() < 1e-12f) continue;
            foreach (var p in corners)
            {
                into.Vertices.Add(p);
                into.Normals.Add(from.Normals[i]);
                into.Colors.Add(from.Colors[i]);
                into.Uv.Add(from.Uv[i]);
                into.Uv2.Add(from.Uv2[i]);
            }
        }
    }

    // the part of a polygon on one side of the line a-b of the outline (in z, y)
    private static List<Vector3> Half(List<Vector3> polygon, Vector2 a, Vector2 b, bool inside)
    {
        var result = new List<Vector3>(polygon.Count + 2);
        float Distance(Vector3 p) => ((b.X - a.X) * (p.Y - a.Y) - (b.Y - a.Y) * (p.Z - a.X)) * (inside ? 1 : -1);
        for (var i = 0; i < polygon.Count; i++)
        {
            Vector3 p = polygon[i], q = polygon[(i + 1) % polygon.Count];
            float dp = Distance(p), dq = Distance(q);
            if (dp >= 0) result.Add(p);
            if (dp >= 0 != dq >= 0) result.Add(p.Lerp(q, dp / (dp - dq)));
        }
        return result;
    }

    // a triangle belongs to the side of a door: the skin and what lies just inside it, not the roof or the far side
    private static bool OfSide(MeshData data, int i, DoorPlan plan)
    {
        if (Moving(data, i)) return false;
        Vector3 a = data.Vertices[i], b = data.Vertices[i + 1], c = data.Vertices[i + 2];
        var x = (a.X + b.X + c.X) / 3 * plan.Side;
        return x > plan.Skin - 0.3f && x > 0.3f;
    }

    /// <summary>The model without the doors of <paramref name="open"/> (a bit per plan), with what shows in the openings.</summary>
    public static MeshData Opened(MeshData data, DoorPlan[] plans, int open)
    {
        var result = new MeshData { WheelRadius = data.WheelRadius };
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            var pieces = new List<List<Vector3>> { new() { data.Vertices[i], data.Vertices[i + 1], data.Vertices[i + 2] } };
            for (var d = 0; d < plans.Length; d++)
            {
                if ((open >> d & 1) == 0 || !OfSide(data, i, plans[d])) continue;
                var next = new List<List<Vector3>>(pieces.Count);
                foreach (var piece in pieces)
                {
                    var rest = piece;
                    var outline = plans[d].Outline;
                    for (var e = 0; e < outline.Length && rest.Count >= 3; e++)
                    {
                        var (a, b) = (outline[e], outline[(e + 1) % outline.Length]);
                        var outside = Half(rest, a, b, false);
                        if (outside.Count >= 3) next.Add(outside);
                        rest = Half(rest, a, b, true);
                    }
                }
                pieces = next;
            }
            foreach (var piece in pieces) Copy(result, data, i, System.Runtime.InteropServices.CollectionsMarshal.AsSpan(piece));
        }
        for (var d = 0; d < plans.Length; d++)
            if ((open >> d & 1) != 0) Opening(result, data, plans[d]);
        return result;
    }

    /// <summary>The leaf of one door: its piece of the body with its window, an inner panel, a rim and the handles.</summary>
    public static MeshData Leaf(MeshData data, DoorPlan[] plans, int index)
    {
        var plan = plans[index];
        var result = new MeshData { WheelRadius = data.WheelRadius };
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            if (!OfSide(data, i, plan)) continue;
            var piece = new List<Vector3> { data.Vertices[i], data.Vertices[i + 1], data.Vertices[i + 2] };
            var outline = plan.Outline;
            for (var e = 0; e < outline.Length && piece.Count >= 3; e++) piece = Half(piece, outline[e], outline[(e + 1) % outline.Length], true);
            if (piece.Count >= 3) Copy(result, data, i, System.Runtime.InteropServices.CollectionsMarshal.AsSpan(piece));
        }
        var shape = SideOf(data, plan.Side);
        var b = new MeshBuilder(false);
        var inward = new Vector3(-plan.Side, 0, 0);
        float x = plan.Side * (plan.Skin - 0.075f), low = plan.Sill + 0.02f, high = plan.Belt - 0.015f;
        // the inner panel below the window, with an armrest, a pocket and the handle one pulls it shut by
        var backLow = plan.Outline[0].X;
        b.Quad(new Vector3(x, low, backLow + 0.02f), new Vector3(x, low, plan.Front - 0.02f), new Vector3(x, high, plan.Front - 0.02f),
            new Vector3(x, high, plan.Back + 0.02f), inward, Lining);
        var length = plan.Front - plan.Back;
        var arm = low + (high - low) * 0.62f;
        b.Box(new Vector3(0.07f, 0.05f, length * 0.55f), new Vector3(x - plan.Side * 0.035f, arm, plan.Back + length * 0.45f), Rest);
        b.Box(new Vector3(0.045f, 0.12f, length * 0.5f), new Vector3(x - plan.Side * 0.022f, low + 0.14f, plan.Back + length * 0.55f), Rest);
        b.Box(new Vector3(0.03f, 0.03f, 0.13f), new Vector3(x - plan.Side * 0.02f, arm + 0.09f, plan.Back + length * 0.55f), Metal, Surface.Chrome);
        Edge(b, shape, plan, -0.075f, 0.004f, Frame);
        // the window frame from inside
        Edge(b, shape, plan, -0.04f, -0.002f, Frame, above: plan.Belt - 0.02f, width: 0.035f);
        result.Add(b.Data);
        return result;
    }

    // what shows where a door stands open: the jamb all round, the floor, the seat and the dark far side
    private static void Opening(MeshData into, MeshData data, DoorPlan plan)
    {
        var shape = SideOf(data, plan.Side);
        var b = new MeshBuilder(false);
        Edge(b, shape, plan, -0.12f, -0.012f, Frame);
        float inner = plan.Side * (plan.Skin - 0.12f), z0 = plan.Outline[0].X, z1 = plan.Front, floor = plan.Sill + 0.04f;
        // the sill one steps over and the floor behind it
        b.Box(new Vector3(0.12f, 0.035f, z1 - z0), new Vector3(plan.Side * (plan.Skin - 0.07f), plan.Sill + 0.015f, (z0 + z1) / 2), Metal, Surface.Chrome);
        b.Quad(new Vector3(inner, floor, z0), new Vector3(inner, floor, z1), new Vector3(0, floor, z1), new Vector3(0, floor, z0), Vector3.Up, Floor);
        // the seat: cushion and back, up to about the belt line
        var seatX = plan.Side * MathF.Max(0.22f, plan.Skin - 0.45f);
        float cushion = floor + (plan.Belt - floor) * 0.42f, back = plan.Back + (plan.Front - plan.Back) * 0.28f;
        b.Box(new Vector3(0.44f, 0.1f, 0.46f), new Vector3(seatX, cushion, back + 0.2f), Cloth);
        b.Box(new Vector3(0.36f, cushion - floor, 0.34f), new Vector3(seatX, (cushion + floor) / 2, back + 0.2f), Frame);
        var chair = MathF.Min(plan.Top - cushion - 0.2f, 0.62f);
        b.Oriented(new Vector3(seatX, cushion + chair / 2, back - 0.08f), new Vector3(0.44f, chair, 0.1f), new Basis(Vector3.Right, -0.15f), Cloth);
        // the dashboard or the back of the seat ahead
        b.Box(new Vector3(plan.Skin * 1.7f, 0.16f, 0.14f), new Vector3(0, plan.Belt - 0.12f, plan.Front - 0.04f), Rest);
        into.Add(b.Data);
    }

    // a band along the outline of a door, from depth to depth behind (negative) or before the skin
    private static void Edge(MeshBuilder b, BodyShape shape, DoorPlan plan, float deep, float near, Color color, float above = float.MinValue, float width = 0)
    {
        var outline = plan.Outline;
        var centre = new Vector2((plan.Back + plan.Front) / 2, (plan.Sill + plan.Top) / 2);
        for (var e = 0; e < outline.Length; e++)
        {
            Vector2 from = outline[e], to = outline[(e + 1) % outline.Length];
            if (MathF.Max(from.Y, to.Y) <= above) continue;
            var steps = Math.Max(1, (int)MathF.Ceiling(from.DistanceTo(to) / 0.12f));
            for (var i = 0; i < steps; i++)
            {
                Vector2 p = from.Lerp(to, i / (float)steps), q = from.Lerp(to, (i + 1) / (float)steps);
                if (MathF.Max(p.Y, q.Y) <= above) continue;
                if (OnBody(shape, plan, p, centre) is not { } onP || OnBody(shape, plan, q, centre) is not { } onQ) continue;
                float xp, xq;
                (p, xp, q, xq) = (onP.At, onP.X, onQ.At, onQ.X);
                var away = ((p + q) / 2 - centre).Normalized();
                var normal = new Vector3(0, -away.Y, -away.X);
                Vector3 pn = new(xp + plan.Side * near, p.Y, p.X), qn = new(xq + plan.Side * near, q.Y, q.X);
                Vector3 pd = new(xp + plan.Side * deep, p.Y, p.X), qd = new(xq + plan.Side * deep, q.Y, q.X);
                b.Quad(pn, qn, qd, pd, normal, color);
                if (width <= 0) continue;
                Vector2 pi = p.MoveToward(centre, width), qi = q.MoveToward(centre, width);
                b.Quad(new Vector3(xp + plan.Side * deep, p.Y, p.X), new Vector3(xq + plan.Side * deep, q.Y, q.X),
                    new Vector3(xq + plan.Side * deep, qi.Y, qi.X), new Vector3(xp + plan.Side * deep, pi.Y, pi.X), new Vector3(-plan.Side, 0, 0), color);
            }
        }
    }

    // the point of the outline brought onto the body: a roof that slopes away takes its line down with it. Null where
    // there is no body at all, so that nothing is ever drawn in the air
    private static (Vector2 At, float X)? OnBody(BodyShape shape, DoorPlan plan, Vector2 at, Vector2 centre)
    {
        for (var down = 0f; at.Y - down >= plan.Sill - 0.01f; down += 0.02f)
        {
            var p = new Vector2(at.X, at.Y - down);
            var probe = p.MoveToward(centre, 0.015f);
            if (shape.Hit(0, probe.Y, probe.X, plan.Side) is { } hit && hit.At * plan.Side > plan.Skin * 0.6f) return (p, hit.At);
            // low along the sill the model may stop short of the outline
            if (at.Y < plan.Belt && down > 0.04f) break;
        }
        return null;
    }

    /// <summary>The shut lines and outer handles of the closed car, laid on the skin of the model.</summary>
    public static void Lines(MeshData data, DoorPlan[] plans)
    {
        var b = new MeshBuilder(false);
        // only the model itself, not the lines and handles added here
        var model = data.Vertices.Count;
        foreach (var plan in plans)
        {
            var shape = SideOf(data, plan.Side);
            var outline = plan.Outline;
            // cut out of the skin itself: thin, on the surface, never across a window and never past the body
            for (var i = 0; i + 2 < model; i += 3)
            {
                if (Moving(data, i) || data.Colors[i].A < 0.99f) continue;
                Vector3 v0 = data.Vertices[i], v1 = data.Vertices[i + 1], v2 = data.Vertices[i + 2];
                if (MathF.Min(v0.X * plan.Side, MathF.Min(v1.X * plan.Side, v2.X * plan.Side)) < plan.Skin * 0.6f) continue;
                var normal = data.Normals[i];
                if (normal.X * plan.Side < 0.25f) continue;
                for (var e = 0; e < outline.Length; e++)
                {
                    Vector2 from = outline[e], to = outline[(e + 1) % outline.Length];
                    if (from.DistanceTo(to) < 0.01f) continue;
                    // the outline runs anticlockwise, so its inside is on the left
                    var inward = (to - from).Rotated(MathF.PI / 2).Normalized();
                    List<Vector3> piece = [v0, v1, v2];
                    piece = Half(piece, from, to, true);
                    piece = Half(piece, from + inward * SeamWidth, to + inward * SeamWidth, false);
                    piece = Half(piece, from + inward, from, true);
                    piece = Half(piece, to, to + inward, true);
                    if (piece.Count < 3) continue;
                    var middle = piece.Aggregate(Vector3.Zero, (sum, p) => sum + p) / piece.Count;
                    // not on something inside the car
                    if (shape.Hit(0, middle.Y, middle.Z, plan.Side) is { } hit && (hit.At - middle.X) * plan.Side > 0.03f) continue;
                    var lift = normal * 0.004f;
                    for (var k = 1; k + 1 < piece.Count; k++) b.Tri(piece[0] + lift, piece[k] + lift, piece[k + 1] + lift, normal, Seam);
                }
            }
            var handle = Handle(plan);
            var x = shape.Hit(0, handle.Y, handle.Z, plan.Side)?.At ?? plan.Side * plan.Skin;
            b.Box(new Vector3(0.035f, 0.035f, 0.14f), new Vector3(x + plan.Side * 0.012f, handle.Y, handle.Z), Metal, Surface.Chrome);
        }
        data.Add(b.Data);
    }

    /// <summary>The outer handle: at the rear of the door, under the window. x is the skin at the hinge.</summary>
    public static Vector3 Handle(DoorPlan plan) => new(plan.Side * plan.Skin, plan.Belt - 0.09f, plan.Back + 0.15f);

    /// <summary>The leaf swung open by 0 to 1 about its front edge.</summary>
    public static Transform3D Swung(DoorPlan plan, float swing)
    {
        var hinge = new Vector3(plan.Side * plan.Skin, 0, plan.Front);
        var turn = new Basis(Vector3.Up, -plan.Side * Ajar * swing);
        return new Transform3D(turn, hinge - turn * hinge);
    }

    /// <summary>A car door opens a little over sixty degrees.</summary>
    public const float Ajar = (float)BoardRig.Ajar;
}
