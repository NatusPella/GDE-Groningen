using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>
/// One lamp: the part of the mesh that lights up. At is the middle of its bounds; a front lamp looks to +Z, a rear one
/// to -Z. Added says that the model had no lamp part there and one was made in its body.
/// </summary>
internal readonly record struct LampUnit(Surface Surface, Vector3 At, Vector2 Size, bool Added = false);

/// <summary>Where the light of a model comes from: the middle of its lamp parts, in the model's own frame (+X left, +Z ahead).</summary>
internal sealed record LampLayout(Vector3[] Heads, Vector3[] Tails, Vector3? BeaconA, Vector3? BeaconB)
{
    public static LampLayout Of(MeshData data, List<LampUnit> units)
    {
        Vector3[] Where(Surface s) => units.Where(u => u.Surface == s).Select(u => u.At).ToArray();
        Vector3? Middle(Surface s)
        {
            Vector3 sum = Vector3.Zero;
            var n = 0;
            for (var i = 0; i < data.Vertices.Count; i++)
                if ((int)(data.Uv[i].X + 0.5f) % 32 == (int)s) (sum, n) = (sum + data.Vertices[i], n + 1);
            return n == 0 ? null : sum / n;
        }
        return new LampLayout(Where(Surface.HeadLamp), Where(Surface.TailLamp), Middle(Surface.BeaconA), Middle(Surface.BeaconB));
    }

    /// <summary>The middle of the lamps of a row that are still whole; null when none is.</summary>
    public static Vector3? Whole(Vector3[] lamps, LampParts broken, LampParts left, LampParts right)
    {
        Vector3 sum = Vector3.Zero;
        var n = 0;
        foreach (var at in lamps)
        {
            // one in the middle of a narrow vehicle counts for both sides, like in the shader
            var mine = at.X > 0.1f ? left : at.X < -0.1f ? right : left | right;
            if ((broken & mine) == mine) continue;
            (sum, n) = (sum + at, n + 1);
        }
        return n == 0 ? null : sum / n;
    }
}

/// <summary>
/// The lamps of a vehicle. The baked models mark whatever has the colour of a lamp (white panels, wheel reflectors,
/// lettering) as one; this takes those out of the lights and makes head, tail, brake, indicator and reversing lamps
/// out of the surface of the mesh itself: the lamp part the model has, or else the body where one belongs. Nothing is
/// laid on top, so nothing can float or fight.
/// </summary>
internal static class LampRig
{
    // a marked part larger than this is paint, not a lamp
    private const float WidestLamp = 0.5f, TallestLamp = 0.36f, DeepestLamp = 0.45f;
    // how far behind the outermost surface a face still counts as on it
    private const float Flush = 0.012f;
    private static readonly Color Bezel = Hex(0x17181a), Lens = Hex(0xf2efe4), Red = Hex(0x9c1712),
        Stop = Hex(0xd92015), Orange = Hex(0xd9822b), Clear = Hex(0xd7d9d6),
        TapeYellow = Hex(0xd9b21c), TapeBlack = Hex(0x26261c);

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
    public static float? Reach(MeshData data, float x, float y, int side)
    {
        float? best = null;
        for (var t = 0; t < data.Triangles; t++)
        {
            if (MotionOf(data, t) is not ((int)Motion.Static or (int)Motion.Bumper)) continue;
            // the tape over the hero car's cracked headlamp hides nothing: the lamp is the one under it
            if (MotionOf(data, t) == (int)Motion.Bumper && IsTape(data.Colors[t * 3])) continue;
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

    // the piece of triangle `from` inside this polygon, as triangles of the given surface
    private static void Move(MeshData data, List<Vector3> polygon, int from, Surface surface, Color colour)
    {
        var motion = MotionOf(data, from);
        var (normal, uv, uv2) = (data.Normals[from * 3], data.Uv[from * 3], data.Uv2[from * 3]);
        var mark = new Vector2((int)surface + 32 * motion + 512 * ((int)(uv.X + 0.5f) / 512), uv.Y);
        for (var i = 2; i < polygon.Count; i++)
            foreach (var p in (ReadOnlySpan<Vector3>)[polygon[0], polygon[i - 1], polygon[i]]) Vertex(data, p, normal, colour, mark, uv2);
    }

    private static void Vertex(MeshData data, Vector3 p, Vector3 normal, Color colour, Vector2 uv, Vector2 uv2)
    {
        data.Vertices.Add(p);
        data.Normals.Add(normal);
        data.Colors.Add(colour);
        data.Uv.Add(uv);
        data.Uv2.Add(uv2);
    }

    // Sutherland-Hodgman on x (axis 0) or y (1): what lies at or beyond the limit (sign 1) or before it (-1)
    private static (List<Vector3> In, List<Vector3> Out) Cut(List<Vector3> polygon, int axis, float limit, int sign)
    {
        var inside = new List<Vector3>();
        var outside = new List<Vector3>();
        for (var i = 0; i < polygon.Count; i++)
        {
            Vector3 a = polygon[i], b = polygon[(i + 1) % polygon.Count];
            float da = (a[axis] - limit) * sign, db = (b[axis] - limit) * sign;
            (da >= 0 ? inside : outside).Add(a);
            if (da > 0 && db < 0 || da < 0 && db > 0)
            {
                var p = a.Lerp(b, da / (da - db));
                inside.Add(p);
                outside.Add(p);
            }
        }
        return (inside, outside);
    }

    private static float Area(List<Vector3> polygon)
    {
        var sum = 0f;
        for (var i = 0; i < polygon.Count; i++)
        {
            Vector3 a = polygon[i], b = polygon[(i + 1) % polygon.Count];
            sum += a.X * b.Y - b.X * a.Y;
        }
        return MathF.Abs(sum) / 2;
    }

    private static bool IsTape(Color colour) => colour.IsEqualApprox(TapeYellow) || colour.IsEqualApprox(TapeBlack);

    // whether a triangle is part of the end of the vehicle that looks this way
    private static bool Faces(MeshData data, int t, int side, Rect2 rect)
    {
        if (data.Normals[t * 3].Z * side < 0.3f) return false;
        if (MotionOf(data, t) is (int)Motion.Wheel or (int)Motion.SteeredWheel) return false;
        if (SurfaceOf(data, t) is Surface.Glass or Surface.LitWindow) return false;
        // the black and yellow tape over the hero car's cracked headlamp stays on top
        if (IsTape(data.Colors[t * 3])) return false;
        Vector3 a = data.Vertices[t * 3], b = data.Vertices[t * 3 + 1], c = data.Vertices[t * 3 + 2];
        return MathF.Max(a.X, MathF.Max(b.X, c.X)) > rect.Position.X && MathF.Min(a.X, MathF.Min(b.X, c.X)) < rect.End.X
            && MathF.Max(a.Y, MathF.Max(b.Y, c.Y)) > rect.Position.Y && MathF.Min(a.Y, MathF.Min(b.Y, c.Y)) < rect.End.Y;
    }

    // a surface further in than this from the outermost one under a lamp belongs to something else, like a cab behind a chassis
    private const float Deepest = 0.3f, Grain = 0.06f;

    // the part of every outermost face that lies inside the rectangle, seen along Z; fine looks at it in small pieces,
    // so that what is half covered gets the lamp only where it shows
    private static List<(int Triangle, List<Vector3> In, List<List<Vector3>> Out)> Under(MeshData data, Rect2 rect, int side, bool fine = false)
    {
        var found = new List<(int, List<Vector3>, List<List<Vector3>>)>();
        for (var t = 0; t < data.Triangles; t++)
        {
            if (!Faces(data, t, side, rect)) continue;
            List<Vector3> polygon = [data.Vertices[t * 3], data.Vertices[t * 3 + 1], data.Vertices[t * 3 + 2]];
            var rest = new List<List<Vector3>>();
            foreach (var (axis, limit, sign) in (ReadOnlySpan<(int, float, int)>)[(0, rect.Position.X, 1), (0, rect.End.X, -1),
                (1, rect.Position.Y, 1), (1, rect.End.Y, -1)])
            {
                (polygon, var off) = Cut(polygon, axis, limit, sign);
                if (off.Count > 2) rest.Add(off);
                if (polygon.Count < 3) break;
            }
            if (polygon.Count < 3) continue;
            foreach (var piece in fine ? Grid(polygon, rect) : [polygon])
            {
                if (Area(piece) < 2e-6f) continue;
                var middle = Vector3.Zero;
                foreach (var p in piece) middle += p / piece.Count;
                if (Reach(data, middle.X, middle.Y, side) is { } z && middle.Z * side < z * side - Flush) rest.Add(piece);
                else found.Add((t, piece, rest));
            }
            // a face with no piece showing is left alone
        }
        if (found.Count == 0) return found;
        var outermost = found.Max(f => f.Item2.Max(p => p.Z * side));
        found.RemoveAll(f => f.Item2.Max(p => p.Z * side) < outermost - Deepest);
        return found;
    }

    private static List<List<Vector3>> Grid(List<Vector3> polygon, Rect2 rect)
    {
        var pieces = new List<List<Vector3>> { polygon };
        for (var axis = 0; axis < 2; axis++)
            for (var at = rect.Position[axis] + Grain; at < rect.End[axis] - 0.01f; at += Grain)
                foreach (var piece in pieces.ToList())
                {
                    var (beyond, before) = Cut(piece, axis, at, 1);
                    if (beyond.Count < 3 || before.Count < 3) continue;
                    pieces.Remove(piece);
                    pieces.Add(beyond);
                    pieces.Add(before);
                }
        return pieces;
    }

    private static float Covered(MeshData data, Rect2 rect, int side) =>
        Under(data, rect, side).Sum(f => Area(f.In)) / MathF.Max(1e-6f, rect.Area);

    /// <summary>Makes the surface inside the rectangle the given one; returns the bounds of what became it.</summary>
    private static Aabb? Carve(MeshData data, Rect2 rect, int side, Surface surface, Color colour)
    {
        var found = Under(data, rect, side, true);
        if (found.Count == 0) return null;
        var drop = new HashSet<int>();
        Aabb? bounds = null;
        foreach (var face in found.GroupBy(f => f.Triangle))
        {
            var t = face.Key;
            drop.Add(t);
            // what falls outside the rectangle or is covered stays as it was
            foreach (var piece in face.First().Out) Move(data, piece, t, SurfaceOf(data, t), data.Colors[t * 3]);
            foreach (var (_, inside, _) in face)
            {
                Move(data, inside, t, surface, colour);
                foreach (var p in inside) bounds = bounds?.Expand(p) ?? new Aabb(p, Vector3.Zero);
            }
        }
        Remove(data, drop);
        return bounds;
    }

    private static (Rect2 Rect, float Covered) Own(MeshData data, Vector2 centre, Vector2 size, int side)
    {
        var rect = new Rect2(centre - size / 2, size);
        return (rect, Covered(data, rect, side));
    }

    /// <summary>
    /// The rectangle as asked when the model has surface there, or else moved inwards and up or down to where it has.
    /// Never below the lowest height.
    /// </summary>
    private static (Rect2 Rect, float Covered) Place(MeshData data, Vector2 centre, Vector2 size, int side, float lowest, float nearZ)
    {
        var best = (Rect: new Rect2(centre - size / 2, size), Covered: 0f);
        var score = 0f;
        var out_ = MathF.Sign(centre.X);
        for (var inward = 0; inward < 8; inward++)
            foreach (var lift in (ReadOnlySpan<float>)[0, 0.08f, -0.08f, 0.18f, -0.18f, 0.3f, 0.45f, 0.65f])
            {
                var at = new Vector2(centre.X - out_ * inward * 0.06f, MathF.Max(centre.Y + lift, lowest + size.Y / 2));
                if (out_ != 0 && at.X * out_ < 0.05f) continue;
                var rect = new Rect2(at - size / 2, size);
                var found = Under(data, rect, side);
                if (found.Count == 0) continue;
                var covered = found.Sum(f => Area(f.In)) / rect.Area;
                // a face far from the end of the vehicle is not where a lamp belongs
                var z = found.Max(f => f.In.Max(p => p.Z * side));
                if (z < nearZ * side) continue;
                var value = MathF.Min(1, covered) - inward * 0.02f - MathF.Abs(lift) * 0.3f;
                if (value > score) (best, score) = ((rect, covered), value);
                if (covered > 0.9f) return best;
            }
        return best;
    }

    // whether the rest of the model touches this lamp part; one that hangs in the air is no lamp
    private static bool Touches(MeshData data, Cluster c)
    {
        var mine = new HashSet<int>(c.Triangles);
        var near = new Aabb(c.Min, c.Size).Grow(0.04f);
        for (var t = 0; t < data.Triangles; t++)
        {
            if (mine.Contains(t)) continue;
            var box = new Aabb(data.Vertices[t * 3], Vector3.Zero).Expand(data.Vertices[t * 3 + 1]).Expand(data.Vertices[t * 3 + 2]);
            if (near.Intersects(box.Grow(0.002f))) return true;
        }
        return false;
    }

    private static Surface Kind(Surface kind, float side) => kind == Surface.IndicatorLeft && side < 0 ? Surface.IndicatorRight : kind;

    private static Color ColourOf(Surface surface) => surface switch
    {
        Surface.TailLamp => Red,
        Surface.BrakeLamp => Stop,
        Surface.ReverseLamp => Clear,
        _ => Orange,
    };

    private static Aabb BoundsOf(List<Cluster> parts)
    {
        var box = new Aabb(parts[0].Min, parts[0].Size);
        foreach (var c in parts) box = box.Expand(c.Min).Expand(c.Max);
        return box;
    }

    // how much of the faces of a lamp part that look outwards is not behind something else
    private static float Shown(MeshData data, List<Cluster> parts, int side)
    {
        float all = 0, shown = 0;
        foreach (var t in parts.SelectMany(c => c.Triangles))
        {
            if (data.Normals[t * 3].Z * side < 0.05f) continue;
            Vector3 a = data.Vertices[t * 3], b = data.Vertices[t * 3 + 1], c = data.Vertices[t * 3 + 2], p = (a + b + c) / 3;
            var area = (b - a).Cross(c - a).Length();
            all += area;
            if (!(Reach(data, p.X, p.Y, side) is { } z && p.Z * side < z * side - Flush)) shown += area;
        }
        return all > 0 ? shown / all : 0;
    }

    /// <summary>
    /// Divides the faces of a lamp part of the model: each region takes what lies beyond its limit, what is left gets
    /// the last kind. The shape stays that of the model. Returns the bounds of each.
    /// </summary>
    private static List<(Aabb? Bounds, Surface Surface)> Split(MeshData data, Aabb box, Surface from,
        List<(int Axis, float Limit, int Sign, Surface Surface, Color Colour)> regions, (Surface Surface, Color Colour) rest)
    {
        var near = box.Grow(0.004f);
        var mine = Enumerable.Range(0, data.Triangles).Where(t => SurfaceOf(data, t) == from
            && near.HasPoint((data.Vertices[t * 3] + data.Vertices[t * 3 + 1] + data.Vertices[t * 3 + 2]) / 3)).ToList();
        var bounds = new Aabb?[regions.Count + 1];
        void Take(int region, List<Vector3> polygon, int t)
        {
            if (polygon.Count < 3) return;
            var (surface, colour) = region < regions.Count ? (regions[region].Surface, regions[region].Colour) : rest;
            Move(data, polygon, t, surface, colour);
            foreach (var p in polygon) bounds[region] = bounds[region]?.Expand(p) ?? new Aabb(p, Vector3.Zero);
        }
        foreach (var t in mine)
        {
            List<Vector3> left = [data.Vertices[t * 3], data.Vertices[t * 3 + 1], data.Vertices[t * 3 + 2]];
            for (var i = 0; i < regions.Count && left.Count > 2; i++)
            {
                (var taken, left) = Cut(left, regions[i].Axis, regions[i].Limit, regions[i].Sign);
                Take(i, taken, t);
            }
            Take(regions.Count, left, t);
        }
        Remove(data, [.. mine]);
        return bounds.Select((b, i) => (b, i < regions.Count ? regions[i].Surface : rest.Surface)).ToList();
    }

    // a dark edge round a lens, in the body beside it
    private static void Rim(MeshData data, Aabb box, int side)
    {
        const float wide = 0.02f;
        float x = box.Position.X, y = box.Position.Y, w = box.Size.X, h = box.Size.Y;
        foreach (var strip in (ReadOnlySpan<Rect2>)[new(x - wide, y - wide, w + 2 * wide, wide), new(x - wide, y + h, w + 2 * wide, wide),
            new(x - wide, y, wide, h), new(x + w, y, wide, h)])
            Carve(data, strip, side, Surface.Matte, Bezel);
    }

    private static void MarkRedSquares(MeshData data, float behind)
    {
        Aabb?[] found = [null, null];
        for (var t = 0; t < data.Triangles; t++)
        {
            var colour = data.Colors[t * 3];
            if (SurfaceOf(data, t) != Surface.Matte || MotionOf(data, t) != (int)Motion.Static) continue;
            if (colour.R < 0.6f || colour.G > 0.25f || colour.B > 0.25f) continue;
            Vector3 p = (data.Vertices[t * 3] + data.Vertices[t * 3 + 1] + data.Vertices[t * 3 + 2]) / 3;
            if (p.Z > behind || p.Y < 0.6f || p.Y > 2 || MathF.Abs(p.X) < 0.3f) continue;
            for (var v = t * 3; v < t * 3 + 3; v++)
            {
                data.Uv[v] += new Vector2((int)Surface.TailLamp - (int)Surface.Matte, 0);
                var side = p.X > 0 ? 1 : 0;
                found[side] = found[side]?.Expand(data.Vertices[v]) ?? new Aabb(data.Vertices[v], Vector3.Zero);
            }
        }
        // they hang free behind the chassis: an arm holds each of them
        var arms = new MeshBuilder(true);
        foreach (var box in found)
            if (box is { } b) arms.Box(new Vector3(0.05f, 0.05f, 0.26f), new Vector3(b.GetCenter().X, b.GetCenter().Y, b.End.Z + 0.12f), Bezel);
        Append(data, arms.Data);
    }

    /// <summary>Makes the lamps of a road vehicle out of its own surface; returns them.</summary>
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
        var length = zMax - zMin;
        var narrow = spec.Family is VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle;
        var step = spec.Family == VehicleFamily.Scooter && spec.Length < 1.4;
        if (spec.Family == VehicleFamily.Truck) MarkRedSquares(data, zMin + length * 0.3f);
        var clusters = Clusters(data);
        var small = clusters.Where(c => Small(c) && Touches(data, c)).ToList();

        // the headlamps and rear lamps the model has, the largest near each end
        Cluster? Largest(Surface surface, Func<Vector3, bool> where) => small
            .Where(c => c.Surface == surface && where(c.Mid) && (narrow ? MathF.Abs(c.Mid.X) < 0.12f : MathF.Abs(c.Mid.X) > 0.15f))
            .OrderByDescending(c => c.Size.X * c.Size.Y).ThenBy(c => c.Mid.Y).FirstOrDefault();
        var head = Largest(Surface.HeadLamp, m => m.Z > zMax - MathF.Min(1.6f, length * 0.4f) && m.Y < 2);
        var tail = Largest(Surface.TailLamp, m => m.Z < zMin + MathF.Min(1.2f, length * 0.3f) && m.Y < 2 && m.Y > (narrow ? 0.45f : 0.3f));

        // the lamp part of one side: the chosen cluster, its twin and whatever of the same kind sits against them
        List<Cluster> Part(Cluster? of, int side) => of is null ? [] : small.Where(c => c.Surface == of.Surface
            && (side == 0 || c.Mid.X * side > 0) && MathF.Abs(MathF.Abs(c.Mid.X) - MathF.Abs(of.Mid.X)) < 0.15f
            && MathF.Abs(c.Mid.Y - of.Mid.Y) < 0.12f && MathF.Abs(c.Mid.Z - of.Mid.Z) < 0.3f).ToList();
        var twin = narrow && head is not null && MathF.Abs(head.Mid.X) > 0.04f && small.Any(c => c != head && Twin(c, head));
        var heads = new Dictionary<int, List<Cluster>>();
        var tails = new Dictionary<int, List<Cluster>>();
        foreach (var side in (ReadOnlySpan<int>)[-1, 0, 1])
        {
            var h = Part(head, side);
            var t = Part(tail, side);
            // one that is buried in the body is no use: then a lamp is made on the body itself
            if (h.Count > 0 && Shown(data, h, 1) > 0.65f) heads[side] = h;
            // nor is a rear lamp of the model that sits below the lowest height
            if (t.Count > 0 && Shown(data, t, -1) > 0.65f && BoundsOf(t).Position.Y >= LowestRear(spec) - 0.01f) tails[side] = t;
        }
        var kept = heads.Values.Concat(tails.Values).SelectMany(c => c).ToHashSet();

        var front = false;
        var rear = false;
        foreach (var c in clusters)
        {
            var indicator = c.Surface is Surface.IndicatorLeft or Surface.IndicatorRight;
            var end = c.Mid.Z > zMax - 0.4f || c.Mid.Z < zMin + 0.4f;
            // indicators the model has are its indicators
            if (indicator && Small(c) && Touches(data, c))
            {
                if (end && c.Mid.Z > 0) front = true;
                if (end && c.Mid.Z < 0) rear = true;
                continue;
            }
            if (!kept.Contains(c)) Paint(data, c);
        }

        void Add(Aabb? bounds, Surface surface, bool added)
        {
            if (bounds is not { } b) return;
            var mid = b.GetCenter();
            units.Add(new LampUnit(surface, mid, new Vector2(b.Size.X, b.Size.Y), added));
        }

        // a narrow one has a lamp in the middle, unless its model has a lens on either side of it
        var one = narrow;
        ReadOnlySpan<float> sides = one ? [0f] : [-1f, 1f];
        if (spec.Family != VehicleFamily.Trailer)
        {
            var size = head is null ? new Vector2(step ? 0.05f : narrow ? 0.1f : 0.26f, narrow ? 0.09f : 0.13f)
                : new Vector2(Math.Clamp(head.Size.X, narrow ? 0.07f : 0.16f, 0.4f), Math.Clamp(head.Size.Y, narrow ? 0.06f : 0.09f, 0.24f));
            var x = head is null ? half * 0.6f : MathF.Abs(head.Mid.X);
            var y = head?.Mid.Y ?? 0.75f;
            foreach (var side in twin ? (ReadOnlySpan<float>)[-1, 1] : sides)
            {
                if (heads.TryGetValue((int)side, out var own))
                {
                    var box = BoundsOf(own);
                    var regions = new List<(int Axis, float Limit, int Sign, Surface Surface, Color Colour)>();
                    if (!front && !step && spec.Family != VehicleFamily.Bicycle)
                        foreach (var flank in one && !twin ? (ReadOnlySpan<float>)[-1, 1] : [side])
                            regions.Add((0, flank > 0 ? box.End.X - box.Size.X * 0.26f : box.Position.X + box.Size.X * 0.26f, flank > 0 ? 1 : -1,
                                flank > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight, Orange));
                    foreach (var (bounds, surface) in Split(data, box, Surface.HeadLamp, regions, (Surface.HeadLamp, Lens))) Add(bounds, surface, false);
                    // a small lens on a pale fairing needs a rim to be seen
                    if (spec.Family == VehicleFamily.Motorcycle) Rim(data, box, 1);
                    continue;
                }
                // the model's own lamp part is the lamp, where it is; only without one is a place looked for
                var (rect, covered) = head is null ? default : Own(data, new Vector2(side * x, y), size, 1);
                if (covered < 0.15f) (rect, covered) = Place(data, new Vector2(side * x, y), size, 1, step ? 0.3f : 0.4f, zMax - length * 0.4f);
                if (covered < (narrow ? 0.1f : 0.3f))
                {
                    rect = Mount(data, new Vector2(side * x, MathF.Max(y, 0.6f)), size, 1, zMin, zMax);
                }
                if (head is null) Carve(data, rect.Grow(0.018f), 1, Surface.Matte, Bezel);
                // the amber corner of the same lamp, where the model has no indicator of its own
                var amber = !front && !step && spec.Family != VehicleFamily.Bicycle ? rect.Size.X * 0.26f : 0;
                var lens = rect;
                if (amber > 0)
                {
                    foreach (var flank in one && !twin ? (ReadOnlySpan<float>)[-1, 1] : [side])
                    {
                        var strip = new Rect2(flank > 0 ? lens.End.X - amber : lens.Position.X, lens.Position.Y, amber, lens.Size.Y);
                        if (flank < 0) lens.Position += new Vector2(amber, 0);
                        lens.Size -= new Vector2(amber, 0);
                        var surface = flank > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight;
                        Add(Carve(data, strip, 1, surface, Orange), surface, head is null);
                    }
                }
                Add(Carve(data, lens, 1, Surface.HeadLamp, Lens), Surface.HeadLamp, head is null);
            }
        }

        var lamps = spec.Family != VehicleFamily.Bicycle && !step;
        var width = narrow ? 0.1f : tail is null ? 0.2f : Math.Clamp(tail.Size.X, 0.11f, 0.34f);
        // tail, brake, indicator and reverse, each a part of its own; a narrow one has no more than tail and brake
        ReadOnlySpan<Surface> kinds = !lamps ? [Surface.TailLamp]
            : narrow ? [Surface.TailLamp, Surface.BrakeLamp]
            : rear ? [Surface.TailLamp, Surface.BrakeLamp, Surface.ReverseLamp]
            : [Surface.TailLamp, Surface.BrakeLamp, Surface.IndicatorLeft, Surface.ReverseLamp];
        var row = narrow ? 0.045f : 0.065f;
        // a lamp the model has keeps its size, but its bands need something to be seen
        var height = !lamps ? 0.06f : tail is null ? row * kinds.Length : Math.Clamp(tail.Size.Y, 0.03f * kinds.Length, 0.34f);
        var rx = tail is null ? half * 0.68f : MathF.Abs(tail.Mid.X);
        // a kick scooter carries it low, on the mudguard
        var ry = tail?.Mid.Y ?? (spec.Family == VehicleFamily.Tractor ? 1.3f : step ? 0.33f : 0.85f);
        ry = MathF.Max(ry, LowestRear(spec) + height / 2);
        // the front half of a bus with a turntable has its rear lamps on the other half
        foreach (var side in spec.Rear is null ? sides : [])
        {
            if (tails.TryGetValue((int)side, out var own))
            {
                var box = BoundsOf(own);
                var band_ = box.Size.Y / kinds.Length;
                var regions = new List<(int Axis, float Limit, int Sign, Surface Surface, Color Colour)>();
                for (var i = 0; i < kinds.Length - 1; i++)
                    regions.Add((1, box.End.Y - band_ * (i + 1), 1, Kind(kinds[i], side), ColourOf(Kind(kinds[i], side))));
                var last = Kind(kinds[^1], side);
                foreach (var (bounds, surface) in Split(data, box, Surface.TailLamp, regions, (last, ColourOf(last)))) Add(bounds, surface, false);
                continue;
            }
            var size = new Vector2(width, height);
            var (rect, covered) = tail is null ? default : Own(data, new Vector2(side * rx, ry), size, -1);
            if (covered < 0.15f) (rect, covered) = Place(data, new Vector2(side * rx, ry), size, -1, LowestRear(spec), zMin + length * 0.35f);
            var added = tail is null;
            if (covered < 0.3f)
            {
                rect = Mount(data, new Vector2(side * rx, ry), size, -1, zMin, zMax);
                added = true;
            }
            if (tail is null) Carve(data, rect.Grow(0.018f), -1, Surface.Matte, Bezel);
            var each = rect.Size.Y / kinds.Length;
            for (var i = 0; i < kinds.Length; i++)
            {
                var surface = Kind(kinds[i], side);
                var colour = ColourOf(surface);
                var band = new Rect2(rect.Position.X, rect.End.Y - each * (i + 1), rect.Size.X, each);
                Add(Carve(data, band, -1, surface, colour), surface, added);
            }
        }
        return units;
    }

    /// <summary>
    /// For an end with no surface at lamp height (a kick scooter, an open chassis): a bracket that is part of the
    /// model, standing on what is under it, with its face where the lamp goes.
    /// </summary>
    private static Rect2 Mount(MeshData data, Vector2 at, Vector2 size, int side, float zMin, float zMax)
    {
        var end = side > 0 ? zMax : zMin;
        float z = end - side * 0.1f, foot = -1;
        for (var back = 0.05f; back < 0.9f && foot < 0; back += 0.05f)
            foreach (var v in data.Vertices)
                if (MathF.Abs(v.Z - (end - side * back)) < 0.03f && MathF.Abs(v.X - at.X) < 0.12f && v.Y < at.Y && v.Y > foot)
                    (foot, z) = (v.Y, end - side * back);
        foot = foot < 0 ? at.Y - 0.3f : foot - 0.02f;
        var built = new MeshBuilder(true);
        var top = at.Y + size.Y / 2 + 0.015f;
        built.Box(new Vector3(size.X + 0.03f, size.Y + 0.03f, 0.05f), new Vector3(at.X, at.Y, z), Bezel);
        if (top - size.Y - 0.03f > foot)
            built.Box(new Vector3(0.035f, top - size.Y - 0.03f - foot, 0.035f), new Vector3(at.X, (top - size.Y - 0.03f + foot) / 2, z), Bezel);
        Append(data, built.Data);
        return new Rect2(at - size / 2, size);
    }

    // the other side of a pair: the same size at the mirrored place
    private static bool Twin(Cluster c, Cluster? of) => of is not null && c.Surface == of.Surface
        && MathF.Abs(c.Mid.X + of.Mid.X) < 0.04f && MathF.Abs(c.Mid.Y - of.Mid.Y) < 0.04f && MathF.Abs(c.Mid.Z - of.Mid.Z) < 0.06f;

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
