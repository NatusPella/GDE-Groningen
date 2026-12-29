using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>One lamp as built. At is the middle of its lens; a front lamp looks to +Z, a rear one to -Z.</summary>
internal readonly record struct LampUnit(Surface Surface, Vector3 At, Vector2 Size);

/// <summary>
/// The lamps of a vehicle. The baked models mark whatever has the colour of a lamp (white panels, wheel reflectors,
/// lettering) as one; this takes those out of the lights and builds head, tail, brake, indicator and reversing lamps
/// of their own where the model has them, just proud of the body so that nothing fights with it.
/// </summary>
internal static class LampRig
{
    // a marked part larger than this is paint, not a lamp
    private const float WidestLamp = 0.5f, TallestLamp = 0.36f, DeepestLamp = 0.45f;
    private const float Proud = 0.02f;
    private static readonly Color Bezel = Hex(0x17181a), Lens = Hex(0xf2efe4), Projector = Hex(0xfffdf4), Red = Hex(0x9c1712),
        Stop = Hex(0xd92015), Orange = Hex(0xd9822b), Clear = Hex(0xd7d9d6);

    private sealed class Cluster(Surface surface)
    {
        public readonly Surface Surface = surface;
        public Vector3 Min = new(1e9f, 1e9f, 1e9f), Max = new(-1e9f, -1e9f, -1e9f);
        public readonly List<int> Triangles = [];
        public Vector3 Size => Max - Min;
        public Vector3 Mid => (Min + Max) / 2;
    }

    private static Surface SurfaceOf(MeshData data, int triangle) => (Surface)((int)(data.Uv[triangle * 3].X + 0.5f) % 32);
    private static int MotionOf(MeshData data, int triangle) => (int)(data.Uv[triangle * 3].X + 0.5f) / 32 % 16;

    private static bool Marked(Surface s) => s is Surface.HeadLamp or Surface.TailLamp or Surface.IndicatorLeft or Surface.IndicatorRight
        or Surface.BrakeLamp or Surface.ReverseLamp;

    private static bool Road(VehicleFamily f) => f is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor
        or VehicleFamily.Trailer or VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle;

    /// <summary>Rear lamps of a road vehicle sit at least this high; a kick scooter carries its own on the mudguard.</summary>
    public static float LowestRear(VehicleSpec spec) => spec.Family switch
    {
        VehicleFamily.Scooter => spec.Length < 1.4 ? 0.3f : 0.5f,
        _ => 0.6f,
    };

    /// <summary>For boats, aircraft and trains: only take the light off what is no lamp.</summary>
    public static void Demote(MeshData data)
    {
        foreach (var c in Clusters(data))
            if (!Small(c)) Paint(data, c);
    }

    private static bool Small(Cluster c) => c.Size.X <= WidestLamp && c.Size.Y <= TallestLamp && c.Size.Z <= DeepestLamp;

    // matte, so it takes no light of its own; keeps its colour and motion
    private static void Paint(MeshData data, Cluster c)
    {
        foreach (var t in c.Triangles)
            for (var v = t * 3; v < t * 3 + 3; v++)
                data.Uv[v] = new Vector2(data.Uv[v].X - (int)SurfaceOf(data, t) + (int)Surface.Matte, data.Uv[v].Y);
    }

    // triangles of one surface that share corners
    private static List<Cluster> Clusters(MeshData data)
    {
        var parent = new List<int>();
        var corner = new Dictionary<(Surface, int, int, int), int>();
        var mine = new List<(int Triangle, int Node)>();
        int Find(int i)
        {
            while (parent[i] != i) i = parent[i] = parent[parent[i]];
            return i;
        }
        for (var t = 0; t < data.Triangles; t++)
        {
            var surface = SurfaceOf(data, t);
            if (!Marked(surface)) continue;
            var node = parent.Count;
            parent.Add(node);
            mine.Add((t, node));
            for (var v = t * 3; v < t * 3 + 3; v++)
            {
                var p = data.Vertices[v];
                var key = (surface, (int)MathF.Round(p.X * 500), (int)MathF.Round(p.Y * 500), (int)MathF.Round(p.Z * 500));
                if (corner.TryGetValue(key, out var other)) parent[Find(node)] = Find(other);
                else corner[key] = node;
            }
        }
        var clusters = new Dictionary<int, Cluster>();
        foreach (var (t, node) in mine)
        {
            var root = Find(node);
            if (!clusters.TryGetValue(root, out var c)) clusters[root] = c = new Cluster(SurfaceOf(data, t));
            c.Triangles.Add(t);
            for (var v = t * 3; v < t * 3 + 3; v++)
            {
                c.Min = c.Min.Min(data.Vertices[v]);
                c.Max = c.Max.Max(data.Vertices[v]);
            }
        }
        return [.. clusters.Values];
    }

    // the outermost static body at (x, y) seen from the front (side 1) or the back (-1)
    private static float? Reach(MeshData data, float x, float y, int side)
    {
        float? best = null;
        for (var t = 0; t < data.Triangles; t++)
        {
            if (MotionOf(data, t) is not ((int)Motion.Static or (int)Motion.Bumper)) continue;
            Vector3 a = data.Vertices[t * 3], b = data.Vertices[t * 3 + 1], c = data.Vertices[t * 3 + 2];
            var d = (b.Y - c.Y) * (a.X - c.X) + (c.X - b.X) * (a.Y - c.Y);
            if (MathF.Abs(d) < 1e-9f) continue;
            var u = ((b.Y - c.Y) * (x - c.X) + (c.X - b.X) * (y - c.Y)) / d;
            var v = ((c.Y - a.Y) * (x - c.X) + (a.X - c.X) * (y - c.Y)) / d;
            if (u < 0 || v < 0 || u + v > 1) continue;
            var z = u * a.Z + v * b.Z + (1 - u - v) * c.Z;
            if (best is null || z * side > best * side) best = z;
        }
        return best;
    }

    /// <summary>
    /// Where the face of a lamp of this size goes: proud of the body under it, pulled inwards when the body is
    /// narrower than asked. Null when there is no body at that height at all.
    /// </summary>
    private static Vector3? Seat(MeshData data, float x, float y, Vector2 size, int side)
    {
        for (var tries = 0; tries < 12; tries++, x -= MathF.Sign(x) * 0.05f)
        {
            float? face = null;
            var on = true;
            foreach (var (dx, dy) in (ReadOnlySpan<(float, float)>)[(0, 0), (-0.4f, -0.4f), (0.4f, -0.4f), (-0.4f, 0.4f), (0.4f, 0.4f)])
            {
                if (Reach(data, x + dx * size.X, y + dy * size.Y, side) is not { } z) { if (dx == 0 && dy == 0) on = false; continue; }
                if (face is null || z * side > face * side) face = z;
            }
            if (on && face is { } found) return new Vector3(x, y, found + side * Proud);
            if (MathF.Abs(x) < 0.05f) break;
        }
        return null;
    }

    /// <summary>Takes out the baked lamps of a road vehicle and builds its own; returns what was built.</summary>
    public static List<LampUnit> Apply(MeshData data, VehicleSpec spec, bool far)
    {
        var units = new List<LampUnit>();
        if (!Road(spec.Family))
        {
            Demote(data);
            return units;
        }
        float zMin = 1e9f, zMax = -1e9f, half = 0;
        foreach (var v in data.Vertices)
        {
            (zMin, zMax) = (MathF.Min(zMin, v.Z), MathF.Max(zMax, v.Z));
            half = MathF.Max(half, MathF.Abs(v.X));
        }
        var narrow = spec.Family is VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle;
        var clusters = Clusters(data);
        var small = clusters.Where(Small).ToList();

        // the headlamps and rear lamps the model has, the largest near each end
        Cluster? Largest(Surface surface, Func<Vector3, bool> where) => small
            .Where(c => c.Surface == surface && where(c.Mid) && (narrow ? MathF.Abs(c.Mid.X) < 0.12f : MathF.Abs(c.Mid.X) > 0.15f))
            .OrderByDescending(c => c.Size.X * c.Size.Y).ThenBy(c => c.Mid.Y).FirstOrDefault();
        var head = Largest(Surface.HeadLamp, m => m.Z > zMax - MathF.Min(1.6f, (zMax - zMin) * 0.4f) && m.Y < 2);
        var tail = Largest(Surface.TailLamp, m => m.Z < zMin + MathF.Min(1.2f, (zMax - zMin) * 0.3f) && m.Y < 2 && (!narrow || m.Y > 0.45f));

        var drop = new HashSet<int>();
        foreach (var c in clusters)
        {
            // indicators along the flanks stay; everything else that was a lamp here is rebuilt or just paint
            var indicator = c.Surface is Surface.IndicatorLeft or Surface.IndicatorRight;
            var end = c.Mid.Z > zMax - 0.4f || c.Mid.Z < zMin + 0.4f;
            if (indicator && Small(c) && !end) continue;
            if (Small(c) && (indicator && end || c == head || c == tail || Twin(c, head) || Twin(c, tail))) drop.UnionWith(c.Triangles);
            else Paint(data, c);
        }
        Remove(data, drop);

        var built = new MeshBuilder(far);
        var one = narrow;
        var step = spec.Family == VehicleFamily.Scooter && spec.Length < 1.4;
        ReadOnlySpan<float> sides = one ? [0f] : [-1f, 1f];
        if (spec.Family != VehicleFamily.Trailer)
        {
            var size = head is null ? new Vector2(0.24f, 0.15f)
                : new Vector2(Math.Clamp(head.Size.X, narrow ? 0.08f : 0.16f, 0.34f), Math.Clamp(head.Size.Y, narrow ? 0.07f : 0.12f, 0.22f));
            var x = head is null ? half * 0.62f : MathF.Abs(head.Mid.X);
            var y = MathF.Max(head?.Mid.Y ?? 0.7f, step ? 0.4f : narrow ? 0.6f : 0.45f);
            foreach (var side in sides)
            {
                if (Seat(data, side * x, y, size, 1) is not { } at) at = new Vector3(side * x, y, zMax);
                Head(built, at, size, units);
                if (step || spec.Family == VehicleFamily.Bicycle) continue;
                foreach (var flank in one ? (ReadOnlySpan<float>)[-1, 1] : [side])
                {
                    var amber = new Vector2(0.07f, MathF.Max(0.08f, size.Y * 0.8f));
                    var out_ = MathF.Min(half - 0.04f, MathF.Abs(at.X) + size.X / 2 + 0.07f);
                    if (one) out_ = MathF.Max(0.13f, size.X / 2 + 0.07f);
                    var turn = Seat(data, flank * out_, at.Y, amber, 1) ?? new Vector3(flank * out_, at.Y, at.Z - 0.05f);
                    // a narrow one carries them on stalks beside the lamp
                    if (one) turn.Z = at.Z - 0.04f;
                    Unit(built, flank > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight, turn, amber, Orange, 1, units);
                }
            }
        }

        var lamps = spec.Family != VehicleFamily.Bicycle && !step;
        var width = tail is null ? 0.22f : Math.Clamp(tail.Size.X, narrow ? 0.09f : 0.2f, 0.32f);
        if (narrow) width = 0.12f;
        // tail, brake, indicator and reverse, each a lens of its own
        var rows = narrow ? (lamps ? new[] { 0.05f, 0.045f } : [0.05f]) : [0.085f, 0.07f, 0.06f, 0.045f];
        var height = rows.Sum() + 0.008f * (rows.Length - 1);
        var rx = tail is null ? half * 0.7f : MathF.Abs(tail.Mid.X);
        var ry = tail?.Mid.Y ?? (spec.Family == VehicleFamily.Tractor ? 1.3f : 0.85f);
        ry = MathF.Max(ry, LowestRear(spec) + height / 2);
        foreach (var side in sides)
        {
            var size = new Vector2(width, height);
            if (Seat(data, side * rx, ry, size, -1) is not { } at) at = new Vector3(side * rx, ry, zMin);
            // nothing at that height behind a kick scooter or a slim bike: a stalk on the rear mudguard carries the lamp
            if (narrow && at.Z > zMin + (zMax - zMin) * 0.3f)
            {
                at = new Vector3(side * rx, ry, zMin + 0.08f);
                if (!far) built.Box(new Vector3(0.025f, ry - 0.2f, 0.025f), new Vector3(at.X, (ry + 0.2f) / 2, at.Z + 0.04f), Bezel);
            }
            if (!far) built.Box(new Vector3(width + 0.035f, height + 0.035f, 0.05f), at + new Vector3(0, 0, 0.025f), Bezel);
            var top = at.Y + height / 2;
            for (var i = 0; i < rows.Length; i++)
            {
                var lens = new Vector3(at.X, top - rows[i] / 2, at.Z - 0.012f);
                top -= rows[i] + 0.008f;
                if (far && i > 0) break;
                var (surface, colour) = i switch
                {
                    0 => (Surface.TailLamp, Red),
                    1 => (Surface.BrakeLamp, Stop),
                    2 => (at.X > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight, Orange),
                    _ => (Surface.ReverseLamp, Clear),
                };
                Unit(built, surface, lens, new Vector2(width, far ? height : rows[i]), colour, -1, units);
            }
            if (narrow && lamps && !far)
                foreach (var flank in (ReadOnlySpan<float>)[-1, 1])
                    Unit(built, flank > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight,
                        new Vector3(flank * 0.13f, at.Y, at.Z + 0.02f), new Vector2(0.06f, 0.05f), Orange, -1, units);
        }
        Append(data, built.Data);
        return units;
    }

    // the other side of a pair: the same size at the mirrored place
    private static bool Twin(Cluster c, Cluster? of) => of is not null && c.Surface == of.Surface
        && MathF.Abs(c.Mid.X + of.Mid.X) < 0.04f && MathF.Abs(c.Mid.Y - of.Mid.Y) < 0.04f && MathF.Abs(c.Mid.Z - of.Mid.Z) < 0.06f;

    private static void Head(MeshBuilder b, Vector3 at, Vector2 size, List<LampUnit> units)
    {
        if (!b.Far) b.Box(new Vector3(size.X + 0.05f, size.Y + 0.045f, 0.06f), at + new Vector3(0, 0, -0.022f), Bezel);
        Unit(b, Surface.HeadLamp, at, size, Lens, 1, units);
        // the round unit inside the glass
        if (!b.Far) b.Cylinder(at + new Vector3(size.X * 0.12f * MathF.Sign(at.X), 0, 0.016f), 2, size.Y * 0.36f, 0.016f, 10, Projector, Surface.HeadLamp);
    }

    private static void Unit(MeshBuilder b, Surface surface, Vector3 at, Vector2 size, Color colour, int side, List<LampUnit> units)
    {
        b.Box(new Vector3(size.X, size.Y, 0.024f), at, colour, surface);
        units.Add(new LampUnit(surface, at, size));
    }

    private static void Remove(MeshData data, HashSet<int> triangles)
    {
        if (triangles.Count == 0) return;
        var to = 0;
        for (var t = 0; t < data.Triangles; t++)
        {
            if (triangles.Contains(t)) continue;
            for (var v = 0; v < 3; v++)
            {
                var (a, b) = (to * 3 + v, t * 3 + v);
                (data.Vertices[a], data.Normals[a], data.Colors[a], data.Uv[a], data.Uv2[a]) = (data.Vertices[b], data.Normals[b], data.Colors[b], data.Uv[b], data.Uv2[b]);
            }
            to++;
        }
        var (keep, extra) = (to * 3, data.Vertices.Count - to * 3);
        data.Vertices.RemoveRange(keep, extra);
        data.Normals.RemoveRange(keep, extra);
        data.Colors.RemoveRange(keep, extra);
        data.Uv.RemoveRange(keep, extra);
        data.Uv2.RemoveRange(keep, extra);
    }

    private static void Append(MeshData data, MeshData more)
    {
        data.Vertices.AddRange(more.Vertices);
        data.Normals.AddRange(more.Normals);
        data.Colors.AddRange(more.Colors);
        data.Uv.AddRange(more.Uv);
        data.Uv2.AddRange(more.Uv2);
    }
}
