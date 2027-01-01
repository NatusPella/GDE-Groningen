using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>
/// One door, in the frame of the mesh (+Z nose, +X left). The outline is convex, anticlockwise in the (z, y) plane: the
/// sill, the front edge that carries the hinge, the pillar beside the windscreen, the roof rail and the rear edge.
/// </summary>
/// <param name="Side">+1 the left side of the mesh, -1 the right.</param>
/// <param name="Skin">The outermost x of the body at the hinge, as a distance from the middle.</param>
/// <param name="Arch">A convex piece of the outline that stays on the body, where a wheel arch reaches into it.</param>
/// <param name="Edge">The real edge of the door: the outline with the arch taken out.</param>
internal sealed record DoorPlan(int Seat, int Side, Vector2[] Outline, float Back, float Front, float Sill, float Belt, float Top, float Skin, Vector2[] Arch, Vector2[] Edge, DoorShapes.Trim Trim);

/// <summary>
/// The doors of a model (#1533), authored per model: the outline of each door follows the windows, pillars and arches of
/// that body. The body is split along it into a shell with a real opening (jambs, B pillar, sill, floor) and solid doors
/// (outer skin, inner trim, edges, glass). Closed, the two fit flush and the gap between them is the only shut line;
/// nothing is laid over the paint. Engine-free.
/// </summary>
internal static class DoorShapes
{
    private static readonly Color Jamb = Hex(0x14161a), Sill = Hex(0x55585e), Floor = Hex(0x1b1d20);
    // the trim colour of the door cards of the baked models, tinted with the paint
    private static readonly Color Card = Color.Color8(117, 115, 112), CardTrim = Color.Color8(34, 46, 50);

    /// <summary>Half the gap of a shut line, the thickness of a door and the depth of the jamb.</summary>
    private const float Gap = 0.004f, Thick = 0.055f, Deep = 0.1f;

    /// <summary>The outlines of one side, mirrored for the other; (z, y) in metres of the model.</summary>
    internal sealed record Body(Vector2[] Front, Vector2[] Rear, Vector2[] Arch, Vector2[] RearEdge, float Belt);

    /// <summary>The B pillar that stays on the body, how far out something counts as the side, and the mirror.</summary>
    internal sealed record Trim(float PillarBack, float PillarFront, float PillarFoot, float Side, float Glass, float Mirror, float MirrorLow, float MirrorHigh, bool Divider);

    private static readonly Trim Authored = new(-0.232f, -0.088f, 0.92f, 0.55f, 0.4f, 0.64f, 0.84f, 0.96f, true);

    private static readonly Dictionary<string, Body> Bodies = new()
    {
        ["escapade"] = new(
            // the front edge above the belt runs along the rear edge of the windscreen pillar, which stays on the body
            [new(-0.178f, 0.32f), new(0.82f, 0.32f), new(0.82f, 0.9165f), new(0.245f, 1.27f), new(-0.19f, 1.335f)],
            // the rear door reaches back over the front part of the quarter window; its lower rear corner follows the arch
            [new(-1.02f, 0.32f), new(-0.178f, 0.32f), new(-0.19f, 1.335f), new(-0.69f, 1.31f), new(-0.9f, 1.25f), new(-1.02f, 1.17f)],
            [new(-1.2f, 0.2f), new(-0.783f, 0.2f), new(-0.783f, 0.32f), new(-0.834f, 0.491f), new(-0.896f, 0.572f), new(-0.977f, 0.634f), new(-1.02f, 0.655f), new(-1.2f, 0.7f)],
            [new(-0.783f, 0.32f), new(-0.178f, 0.32f), new(-0.19f, 1.335f), new(-0.69f, 1.31f), new(-0.9f, 1.25f), new(-1.02f, 1.17f),
                new(-1.02f, 0.655f), new(-0.977f, 0.634f), new(-0.896f, 0.572f), new(-0.834f, 0.491f)],
            0.94f),
    };

    // the tape across a headlamp of the baked model hangs in front of it and reads as a loose rod
    private static readonly Color[] Tape = [Color.Color8(217, 178, 28), Color.Color8(38, 38, 28), Color.Color8(207, 201, 180), Color.Color8(42, 42, 38)];

    /// <summary>Takes the loose bits off the nose of a model with doors built in.</summary>
    public static void Tidy(VehicleSpec spec, MeshData data)
    {
        if (!Hinged(spec)) return;
        Unseam(data);
        Weld(data);
        for (var i = data.Vertices.Count - 3; i >= 0; i -= 3)
        {
            var v = data.Vertices[i];
            if ((int)data.Uv[i].X / 32 % 16 != (int)Motion.Bumper || v.Z < 1.86f || v.X < 0.35f || v.X > 0.65f || v.Y < 0.34f
                || !Tape.Any(c => c.IsEqualApprox(data.Colors[i]))) continue;
            data.Vertices.RemoveRange(i, 3);
            data.Normals.RemoveRange(i, 3);
            data.Colors.RemoveRange(i, 3);
            data.Uv.RemoveRange(i, 3);
            data.Uv2.RemoveRange(i, 3);
        }
    }

    // the bake drew door seams on the shut side as dark strips 12 mm wide, a third to half as bright as the paint; the cut of a
    // door is its shut line now, so beside it those would be a second one
    private static void Unseam(MeshData data)
    {
        var paints = new Dictionary<Color, int>();
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
            if ((int)data.Uv[i].X % 32 == (int)Surface.Paint && data.Colors[i].A > 0.99f)
                paints[data.Colors[i]] = paints.GetValueOrDefault(data.Colors[i]) + 1;
        if (paints.Count == 0) return;
        var paint = paints.MaxBy(p => p.Value).Key;
        for (var i = data.Vertices.Count - 3; i >= 0; i -= 3)
        {
            Vector3 a = data.Vertices[i], b = data.Vertices[i + 1], c = data.Vertices[i + 2];
            var color = data.Colors[i];
            var share = color.Luminance / Math.Max(0.01f, paint.Luminance);
            if (Moving(data, i) || (int)data.Uv[i].X % 32 != (int)Surface.Paint || color.A < 0.99f || share is < 0.29f or > 0.52f
                || Math.Min(MathF.Abs(a.X), Math.Min(MathF.Abs(b.X), MathF.Abs(c.X))) < 0.5f) continue;
            var high = Math.Max(a.Y, Math.Max(b.Y, c.Y)) - Math.Min(a.Y, Math.Min(b.Y, c.Y));
            var along = Math.Max(a.Z, Math.Max(b.Z, c.Z)) - Math.Min(a.Z, Math.Min(b.Z, c.Z));
            if (Math.Min(high, along) > 0.016f) continue;
            data.Vertices.RemoveRange(i, 3);
            data.Normals.RemoveRange(i, 3);
            data.Colors.RemoveRange(i, 3);
            data.Uv.RemoveRange(i, 3);
            data.Uv2.RemoveRange(i, 3);
        }
    }

    // the bake hung its own front door in the body, a few millimetres apart all round: right through both sides of the
    // car that slit shows the sky, as a second line next to the shut line of the cut
    private static void Weld(MeshData data)
    {
        const float near = 0.01f;
        var cells = new Dictionary<(int, int, int), List<Vector3>>();
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var v = data.Vertices[i];
            if (MathF.Abs(v.X) < 0.5f || (int)data.Uv[i].X % 32 != (int)Surface.Paint || data.Colors[i].A < 0.99f || Moving(data, i - i % 3)) continue;
            var (x, y, z) = ((int)MathF.Floor(v.X / near), (int)MathF.Floor(v.Y / near), (int)MathF.Floor(v.Z / near));
            Vector3? same = null;
            for (var n = 0; n < 27 && same is null; n++)
                if (cells.TryGetValue((x + n % 3 - 1, y + n / 3 % 3 - 1, z + n / 9 - 1), out var there))
                    foreach (var other in there)
                        if (other.DistanceSquaredTo(v) <= near * near) { same = other; break; }
            if (same is { } at) data.Vertices[i] = at;
            else if (cells.TryGetValue((x, y, z), out var list)) list.Add(v);
            else cells[(x, y, z)] = [v];
        }
        // along the sill the slit is wider: the bottom of that door comes down onto the body under it
        var below = data.Vertices.Where((v, i) => v.Y is > 0.2f and < 0.3f && MathF.Abs(v.X) > 0.7f && (int)data.Uv[i].X % 32 == (int)Surface.Paint).ToList();
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var v = data.Vertices[i];
            if (v.Y is < 0.3f or > 0.33f || MathF.Abs(v.X) < 0.7f || (int)data.Uv[i].X % 32 != (int)Surface.Paint || Moving(data, i - i % 3)) continue;
            foreach (var under in below)
                if (MathF.Abs(under.Z - v.Z) < 0.01f && MathF.Abs(under.X - v.X) < 0.01f) { data.Vertices[i] = new Vector3(v.X, under.Y, v.Z); break; }
        }
    }

    /// <summary>The panel code as boarding reads it: with one door a side, those in the back get in by the front one.</summary>
    public static int Boarded(DoorPlan[] plans, int code) => plans.Length == 2
        ? code & ~(0xf << 8) | (code >> 4 & 3) << 10 | (code >> 6 & 3) << 8 : code;

    /// <summary>Whether the model has doors built in.</summary>
    public static bool Hinged(VehicleSpec spec) => Bodies.ContainsKey(spec.Id) || BodyMeasure.Car(spec.Id);

    /// <summary>The doors of a model, in the order of the seats that use them.</summary>
    public static DoorPlan[] Plan(VehicleSpec spec, MeshData data)
    {
        if (!Hinged(spec)) return [];
        var trim = Authored;
        if (!Bodies.TryGetValue(spec.Id, out var body))
        {
            var measure = BodyMeasure.Of(data);
            body = measure.Doors(data, spec.Seats, BodyMeasure.Coupe(spec.Id));
            trim = measure.Trim(body.Front[0].X);
        }
        var shape = new BodyShape(data);
        DoorPlan One(int seat, int side, Vector2[] outline, Vector2[] arch, Vector2[] edge)
        {
            float back = outline.Min(p => p.X), front = outline.Max(p => p.X), sill = outline.Min(p => p.Y), top = outline.Max(p => p.Y);
            var skin = MathF.Abs(shape.Hit(0, sill + 0.35f, front - 0.08f, side)?.At ?? side * (float)spec.Width / 2);
            return new DoorPlan(seat, side, outline, back, front, sill, body.Belt, top, skin, arch, edge, trim);
        }
        // seats: the driver (left), beside the driver (right), behind the passenger, behind the driver
        DoorPlan[] front = [One(0, 1, body.Front, [], body.Front), One(1, -1, body.Front, [], body.Front)];
        // a car with one door a side ends here
        return body.Rear.Length == 0 ? front : [.. front, One(2, -1, body.Rear, body.Arch, body.RearEdge), One(3, 1, body.Rear, body.Arch, body.RearEdge)];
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

    private static bool Moving(MeshData data, int i) => (int)data.Uv[i].X / 32 % 16 != (int)Motion.Static;

    // the pillar between the doors stays on the body as a whole, a cut through it leaves pointed shards on the doors
    private static bool Pillar(MeshData data, int i, Trim trim)
    {
        if (Glass(data, i)) return false;
        for (var k = i; k < i + 3; k++)
        {
            var v = data.Vertices[k];
            if (v.Y < trim.PillarFoot || v.Z < trim.PillarBack || v.Z > trim.PillarFront) return false;
        }
        return true;
    }

    // the post between the rear door window and the quarter window: it goes with the rear door
    private static bool Divider(MeshData data, int i, int side)
    {
        if (Glass(data, i)) return false;
        for (var k = i; k < i + 3; k++)
        {
            var v = data.Vertices[k];
            if (v.X * side < 0.45f || v.Y < 0.92f || v.Z < -0.701f || v.Z > -0.645f) return false;
        }
        return true;
    }

    // the outer shell of one side and what hangs on it: mirror, handle, stickers, rust, side windows
    private static bool OnSide(MeshData data, int i, int side, Trim trim) =>
        // the glass leans further in than the paint: its upper part goes with the door as well
        !Moving(data, i) && !Pillar(data, i, trim)
        && (trim.Divider && Divider(data, i, side) || (data.Vertices[i].X + data.Vertices[i + 1].X + data.Vertices[i + 2].X) / 3 * side > (Glass(data, i) ? trim.Glass : trim.Side));

    // the mirror stands out of the door and up past its front edge; it goes along as a whole
    private static bool Mirror(MeshData data, int i, DoorPlan plan)
    {
        if (plan.Seat >= 2 || Moving(data, i)) return false;
        for (var k = i; k < i + 3; k++)
        {
            var v = data.Vertices[k];
            if (v.X * plan.Side < plan.Trim.Mirror || v.Y < plan.Trim.MirrorLow || v.Y > plan.Trim.MirrorHigh || v.Z < plan.Front - 0.2f || v.Z > plan.Front + 0.001f) return false;
        }
        return true;
    }

    private static Vector3 Middle(MeshData data, int i) => (data.Vertices[i] + data.Vertices[i + 1] + data.Vertices[i + 2]) / 3;

    // the door cards the bake draws inside the front doors, with their armrest and grip; the door has its own inner side here
    private static bool OldCard(MeshData data, int i, DoorPlan[] plans)
    {
        var middle = Middle(data, i);
        if (plans.Length == 0 || middle.Y > plans[0].Belt + 0.01f || Glass(data, i)) return false;
        var card = data.Colors[i].IsEqualApprox(Card) || data.Colors[i].IsEqualApprox(CardTrim);
        var deepest = Math.Max(Math.Abs(data.Vertices[i].X), Math.Max(Math.Abs(data.Vertices[i + 1].X), Math.Abs(data.Vertices[i + 2].X)));
        return plans.Any(p => middle.X * p.Side > (card ? p.Skin - 0.2f : p.Trim.Side) && (card || deepest < p.Skin - 0.12f)
            && middle.Z > p.Back - 0.1f && middle.Z < p.Front + 0.03f && middle.Y > p.Sill - 0.1f && middle.Y < p.Top + 0.03f);
    }

    private static bool Glass(MeshData data, int i) => data.Colors[i].A < 0.99f;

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

    // the part of a polygon left (inside) or right of the line a-b, in (z, y)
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

    // splits a polygon along a convex outline moved inwards by an offset: the parts outside go to a list, the rest is inside
    private static List<Vector3> Cut(List<Vector3> polygon, Vector2[] outline, float offset, List<List<Vector3>> outside)
    {
        var rest = polygon;
        for (var e = 0; e < outline.Length && rest.Count >= 3; e++)
        {
            Vector2 a = outline[e], b = outline[(e + 1) % outline.Length];
            var step = (b - a).Rotated(MathF.PI / 2).Normalized() * offset;
            var part = Half(rest, a + step, b + step, false);
            if (part.Count >= 3) outside.Add(part);
            rest = Half(rest, a + step, b + step, true);
        }
        return rest;
    }

    /// <summary>The body without any door: openings with their jambs, B pillar, sill and floor.</summary>
    public static MeshData Shell(MeshData data, DoorPlan[] plans)
    {
        var result = new MeshData { WheelRadius = data.WheelRadius };
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            if (OldCard(data, i, plans) || plans.Any(p => Mirror(data, i, p))) continue;
            var pieces = new List<List<Vector3>> { new() { data.Vertices[i], data.Vertices[i + 1], data.Vertices[i + 2] } };
            foreach (var plan in plans)
            {
                if (!OnSide(data, i, plan.Side, plan.Trim)) continue;
                var next = new List<List<Vector3>>();
                foreach (var piece in pieces)
                {
                    var rest = Cut(piece, plan.Outline, 0, next);
                    // inside the door, but under the arch: that stays as well
                    if (plan.Arch.Length > 0 && rest.Count >= 3)
                    {
                        var under = Cut(rest, plan.Arch, 0, []);
                        if (under.Count >= 3) next.Add(under);
                    }
                }
                pieces = next;
            }
            foreach (var piece in pieces) Copy(result, data, i, System.Runtime.InteropServices.CollectionsMarshal.AsSpan(piece));
        }
        // the jambs follow the paint, not the mirror that stands out of it
        var paint = new MeshData { WheelRadius = data.WheelRadius };
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
            if (!plans.Any(p => Mirror(data, i, p)))
                Copy(paint, data, i, [data.Vertices[i], data.Vertices[i + 1], data.Vertices[i + 2]]);
        var shape = new BodyShape(paint);
        var added = new MeshBuilder(false);
        foreach (var plan in plans) Opening(added, shape, plan);
        result.Add(added.Data);
        return result;
    }

    /// <summary>The body with the doors that are not in <paramref name="open"/> (a bit per plan) shut in it.</summary>
    public static MeshData Opened(MeshData data, DoorPlan[] plans, int open)
    {
        var result = Shell(data, plans);
        for (var d = 0; d < plans.Length; d++)
            if ((open >> d & 1) == 0) result.Add(Leaf(data, plans, d));
        return result;
    }

    /// <summary>One door: the piece of the body inside its outline, with an inner side and edges around it.</summary>
    public static MeshData Leaf(MeshData data, DoorPlan[] plans, int index)
    {
        var plan = plans[index];
        var result = new MeshData { WheelRadius = data.WheelRadius };
        // edges of the painted skin, to close between outside and inside
        var edges = new Dictionary<((int, int, int), (int, int, int)), (Vector3 A, Vector3 B, int Source, int Count)>();
        var skin = new List<(int Source, List<Vector3> Points)>();
        var inward = new Vector3(-plan.Side * Thick, 0, 0);
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            if (Mirror(data, i, plan))
            {
                Copy(result, data, i, [data.Vertices[i], data.Vertices[i + 1], data.Vertices[i + 2]]);
                continue;
            }
            if (!OnSide(data, i, plan.Side, plan.Trim) || OldCard(data, i, plans)) continue;
            var piece = new List<Vector3> { data.Vertices[i], data.Vertices[i + 1], data.Vertices[i + 2] };
            piece = Cut(piece, plan.Outline, Gap, []);
            if (piece.Count < 3) continue;
            var pieces = new List<List<Vector3>>();
            if (plan.Arch.Length == 0) pieces.Add(piece);
            else Cut(piece, plan.Arch, -Gap, pieces);
            var paint = (int)data.Uv[i].X % 32 == (int)Surface.Paint && data.Colors[i].A > 0.99f;
            foreach (var part in pieces)
            {
                Copy(result, data, i, System.Runtime.InteropServices.CollectionsMarshal.AsSpan(part));
                if (paint && MathF.Abs(data.Normals[i].X) > 0.2f) skin.Add((i, part));
            }
        }
        static (int, int, int) Key(Vector3 p) => ((int)MathF.Round(p.X * 500), (int)MathF.Round(p.Y * 500), (int)MathF.Round(p.Z * 500));
        foreach (var (source, points) in skin)
            for (var k = 0; k < points.Count; k++)
            {
                Vector3 a = points[k], b = points[(k + 1) % points.Count];
                (int, int, int) ka = Key(a), kb = Key(b);
                if (ka == kb) continue;
                var key = ka.CompareTo(kb) < 0 ? (ka, kb) : (kb, ka);
                edges[key] = edges.TryGetValue(key, out var seen) ? seen with { Count = seen.Count + 1 } : (a, b, source, 1);
            }
        // the inner side: the same facets, set inwards and turned round, in the trim colour
        foreach (var (source, points) in skin)
            for (var k = 1; k + 1 < points.Count; k++)
                foreach (var p in (ReadOnlySpan<Vector3>)[points[0], points[k + 1], points[k]])
                {
                    result.Vertices.Add(p + inward);
                    result.Normals.Add(-data.Normals[source]);
                    result.Colors.Add(Card);
                    result.Uv.Add(data.Uv[source]);
                    result.Uv2.Add(data.Uv2[source]);
                }
        var centre = new Vector2((plan.Back + plan.Front) / 2, (plan.Sill + plan.Belt) / 2);
        foreach (var (a, b, source, count) in edges.Values)
        {
            if (count != 1) continue;
            // the edge faces away from the middle of the door, or of the window for the edges around the glass
            var mid = (a + b) / 2;
            var away = new Vector3(0, mid.Y - centre.Y, mid.Z - centre.X);
            var onOutline = false;
            for (var e = 0; e < plan.Edge.Length; e++)
                onOutline |= Geometry(new Vector2(mid.Z, mid.Y), plan.Edge[e], plan.Edge[(e + 1) % plan.Edge.Length]) < 0.02f;
            if (!onOutline) away = -away;
            var n = (b - a).Cross(inward);
            if (n.LengthSquared() < 1e-14f) continue;
            n = n.Normalized();
            var flip = n.Dot(away) < 0;
            if (flip) n = -n;
            Span<Vector3> quad = [a, b, b + inward, a + inward];
            foreach (var (x, y, z) in (ReadOnlySpan<(int, int, int)>)[(0, 1, 2), (0, 2, 3)])
            {
                // clockwise seen from the side the normal points to
                var front = (quad[z] - quad[x]).Cross(quad[y] - quad[x]).Dot(n) >= 0;
                foreach (var at in (ReadOnlySpan<int>)[x, front ? y : z, front ? z : y])
                {
                    result.Vertices.Add(quad[at]);
                    result.Normals.Add(n);
                    result.Colors.Add(data.Colors[source]);
                    result.Uv.Add(data.Uv[source]);
                    result.Uv2.Add(data.Uv2[source]);
                }
            }
        }
        Frame(result, data, plan);
        var fittings = new MeshBuilder(false);
        // an armrest and the grip one pulls the door shut by, on the inner side
        var x0 = plan.Side * (plan.Skin - Thick - 0.02f);
        var length = plan.Front - plan.Back;
        fittings.Box(new Vector3(0.05f, 0.05f, length * 0.55f), new Vector3(x0, plan.Sill + 0.36f, plan.Back + length * 0.45f), CardTrim);
        fittings.Box(new Vector3(0.03f, 0.03f, 0.12f), new Vector3(x0, plan.Sill + 0.47f, plan.Back + length * 0.4f), Sill);
        result.Add(fittings.Data);
        // the rear doors get the handle of the front door, at the same place behind their front edge
        if (plan.Seat >= 2) Handle(result, data, plan, plans[plan.Side > 0 ? 0 : 1]);
        return result;
    }

    // the window goes with the door in a frame of its own, as the rail and the pillars stay on the body
    private static void Frame(MeshData leaf, MeshData data, DoorPlan plan)
    {
        var paint = -1;
        for (var i = 0; paint < 0 && i + 2 < data.Vertices.Count; i += 3)
            if ((int)data.Uv[i].X == (int)Surface.Paint && !Glass(data, i)) paint = i;
        var points = new List<Vector3>();
        for (var i = 0; i < leaf.Vertices.Count; i++)
            if (Glass(leaf, i - i % 3) && leaf.Normals[i].X * plan.Side > 0) points.Add(leaf.Vertices[i]);
        if (paint < 0 || points.Count < 3) return;
        var hull = Hull(points);
        var middle = hull.Aggregate(Vector3.Zero, (sum, p) => sum + p) / hull.Count;
        var lift = new Vector3(plan.Side * 0.006f, 0, 0);
        for (var e = 0; e < hull.Count; e++)
        {
            Vector3 a = hull[e], b = hull[(e + 1) % hull.Count];
            var along = new Vector2(b.Z - a.Z, b.Y - a.Y).Normalized();
            var into = new Vector2(-along.Y, along.X);
            if (into.Dot(new Vector2(middle.Z - a.Z, middle.Y - a.Y)) < 0) into = -into;
            var wide = new Vector3(0, into.Y, into.X) * 0.028f;
            Vector3 p = a + lift, q = b + lift, r = q + wide, t = p + wide;
            var normal = (r - p).Cross(q - p);
            if (normal.X * plan.Side < 0) (q, t, normal) = (t, q, -normal);
            normal = normal.Normalized();
            // clockwise seen from outside, as everywhere in the meshes
            foreach (var v in (ReadOnlySpan<Vector3>)[p, q, r, p, r, t])
            {
                leaf.Vertices.Add(v);
                leaf.Normals.Add(normal);
                leaf.Colors.Add(data.Colors[paint]);
                leaf.Uv.Add(data.Uv[paint]);
                leaf.Uv2.Add(data.Uv2[paint]);
            }
        }
    }

    // the outline of a pane in (z, y): the glass is cut in many pieces, its own edges would cross the window
    private static List<Vector3> Hull(List<Vector3> points)
    {
        var sorted = points.OrderBy(p => p.Z).ThenBy(p => p.Y).ToList();
        static float Turn(Vector3 o, Vector3 a, Vector3 b) => (a.Z - o.Z) * (b.Y - o.Y) - (a.Y - o.Y) * (b.Z - o.Z);
        var hull = new List<Vector3>();
        foreach (var pass in (bool[])[false, true])
        {
            var start = hull.Count;
            foreach (var p in pass ? Enumerable.Reverse(sorted) : sorted)
            {
                while (hull.Count >= start + 2 && Turn(hull[^2], hull[^1], p) <= 1e-6f) hull.RemoveAt(hull.Count - 1);
                hull.Add(p);
            }
            hull.RemoveAt(hull.Count - 1);
        }
        return hull;
    }

    // distance in (z, y) from a point to a segment
    private static float Geometry(Vector2 p, Vector2 a, Vector2 b) =>
        p.DistanceTo(a.Lerp(b, Math.Clamp((p - a).Dot(b - a) / Math.Max(1e-6f, (b - a).LengthSquared()), 0, 1)));

    private static void Handle(MeshData into, MeshData data, DoorPlan rear, DoorPlan front)
    {
        var shift = new Vector3(0, 0, rear.Back - front.Back);
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            if ((int)data.Uv[i].X % 32 != (int)Surface.Chrome || !OnSide(data, i, front.Side, front.Trim)) continue;
            var m = (data.Vertices[i] + data.Vertices[i + 1] + data.Vertices[i + 2]) / 3;
            if (m.Y < 0.7f || m.Y > 0.92f || m.Z < front.Back || m.Z > front.Back + 0.3f) continue;
            Copy(into, data, i, [data.Vertices[i] + shift, data.Vertices[i + 1] + shift, data.Vertices[i + 2] + shift]);
        }
    }

    // what shows where a door stands open: the jambs, the B pillar, the sill and the floor
    private static void Opening(MeshBuilder b, BodyShape shape, DoorPlan plan)
    {
        var outline = plan.Edge;
        var centre = new Vector2((plan.Back + plan.Front) / 2, (plan.Sill + plan.Top) / 2);
        for (var e = 0; e < outline.Length; e++)
        {
            Vector2 from = outline[e], to = outline[(e + 1) % outline.Length];
            var steps = Math.Max(1, (int)MathF.Ceiling(from.DistanceTo(to) / 0.1f));
            for (var i = 0; i < steps; i++)
            {
                Vector2 p = from.Lerp(to, i / (float)steps), q = from.Lerp(to, (i + 1) / (float)steps);
                float xp = SkinAt(shape, plan, p, centre), xq = SkinAt(shape, plan, q, centre);
                var away = ((p + q) / 2 - centre).Normalized();
                // just under the paint, so that the gap of the shut door shows it dark and nothing sticks out
                b.Quad(new Vector3(xp - plan.Side * 0.006f, p.Y, p.X), new Vector3(xq - plan.Side * 0.006f, q.Y, q.X),
                    new Vector3(xq - plan.Side * Deep, q.Y, q.X), new Vector3(xp - plan.Side * Deep, p.Y, p.X), new Vector3(0, -away.Y, -away.X), Jamb);
                // and a narrow land behind the gap
                Vector2 pi = p.MoveToward(centre, 0.03f), qi = q.MoveToward(centre, 0.03f);
                b.Quad(new Vector3(xp - plan.Side * Deep, p.Y, p.X), new Vector3(xq - plan.Side * Deep, q.Y, q.X),
                    new Vector3(xq - plan.Side * Deep, qi.Y, qi.X), new Vector3(xp - plan.Side * Deep, pi.Y, pi.X), new Vector3(plan.Side, 0, 0), Jamb);
            }
        }
        float outer = plan.Side * (plan.Skin - Deep), floor = plan.Sill + 0.015f, z1 = plan.Front;
        var z0 = outline.Where(p => p.Y <= plan.Sill + 0.001f).Min(p => p.X);
        // the step over the sill and the floor behind it
        b.Box(new Vector3(0.1f, 0.02f, z1 - z0), new Vector3(plan.Side * (plan.Skin - 0.075f), plan.Sill + 0.005f, (z0 + z1) / 2), Sill);
        b.Quad(new Vector3(outer, floor, z0), new Vector3(outer, floor, z1), new Vector3(plan.Side * 0.4f, floor, z1), new Vector3(plan.Side * 0.4f, floor, z0), Vector3.Up, Floor);
    }

    private static float SkinAt(BodyShape shape, DoorPlan plan, Vector2 at, Vector2 centre)
    {
        foreach (var inset in (ReadOnlySpan<float>)[0.012f, 0.04f, 0.08f])
        {
            var p = at.MoveToward(centre, inset);
            if (shape.Hit(0, p.Y, p.X, plan.Side) is { } hit && hit.At * plan.Side > plan.Skin * 0.6f) return hit.At;
        }
        return plan.Side * (plan.Skin - 0.06f);
    }

    /// <summary>The leaf swung open by 0 to 1 about its front edge.</summary>
    public static Transform3D Hung(DoorPlan plan, float swing)
    {
        // a door sprung by a crash: off its catch and sagging on the lower hinge
        var hinge = new Vector3(plan.Side * plan.Skin, plan.Sill, plan.Front);
        var sag = new Basis(Vector3.Right, -0.07f);
        return new Transform3D(sag, hinge - sag * hinge) * Swung(plan, Math.Max(swing, 0.45f));
    }

    public static Transform3D Swung(DoorPlan plan, float swing)
    {
        var hinge = new Vector3(plan.Side * plan.Skin, 0, plan.Front);
        var turn = new Basis(Vector3.Up, -plan.Side * Ajar * swing);
        return new Transform3D(turn, hinge - turn * hinge);
    }

    /// <summary>A car door opens a little over sixty degrees.</summary>
    public const float Ajar = (float)BoardRig.Ajar;
}
