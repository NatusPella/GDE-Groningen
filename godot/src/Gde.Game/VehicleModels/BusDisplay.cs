using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// What the baked bus models get put right after unpacking: the roof at the back curves down into the rear wall
/// instead of sticking out over it, and the line number sits in flush displays on the bodywork (front with the
/// destination, a small one on both sides and at the back).
/// </summary>
internal static class BusDisplay
{
    public enum Face { Front, Left, Right, Rear }

    /// <summary>Where the text of one display goes, in the mesh frame (+Z the nose, +X left): the middle of its glass,
    /// the way it faces, its top, and the room there is for text.</summary>
    public readonly record struct Spot(Face Face, Vector3 Centre, Vector3 Out, Vector3 Up, float Width, float Height);

    /// <summary>The paint of the baked buses.</summary>
    private static readonly Color Body = Color.Color8(235, 233, 224);
    private static readonly Color Case = Color.Color8(14, 15, 16);
    private const float Proud = 0.012f, TextProud = 0.006f;

    public static bool Is(string model) => model is "streekbus" or "midibus" or "stadsbus" or "stadsbus-achter";

    /// <summary>Puts the model right and returns where its texts go.</summary>
    /// <remarks>The articulated bus has its front display on the front half and its rear one on the trailer.</remarks>
    public static Spot[] Finish(MeshData data, string model)
    {
        bool front = model != "stadsbus-achter", rear = model != "stadsbus";
        if (rear) FlushRear(data);
        RemoveDots(data);
        var body = new BodyShape(data);
        var spots = new List<Spot>(4);
        float nose = 0, tail = 0, half = 0;
        foreach (var v in data.Vertices)
        {
            nose = MathF.Max(nose, v.Z);
            tail = MathF.Min(tail, v.Z);
        }
        for (var y = 2.3f; y <= 2.5f; y += 0.1f)
            if (body.Side(y, 0) is { } x) half = MathF.Max(half, x);
        if (front && body.Front(0, 2.38f) is { } low && body.Front(0, 2.62f) is { } high)
        {
            var w = half * 0.62f;
            // one flat case over the upper edge of the windscreen, leaning as the front does, clear of its curve
            var bulge = 0f;
            for (var y = 2.4f; y < 2.61f; y += 0.02f)
                if (body.Front(0, y) is { } z) bulge = MathF.Max(bulge, z - Mathf.Lerp(low, high, (y - 2.38f) / 0.24f));
            spots.Add(Box(data, body, Face.Front, new Vector3(-w, 2.38f, low + bulge + Proud), new Vector3(w, 2.62f, high + bulge + Proud)));
        }
        if (front)
            foreach (var (face, sign) in (ReadOnlySpan<(Face, int)>)[(Face.Left, 1), (Face.Right, -1)])
            {
                // in the top of the first window behind the door
                var z = nose - 1.75f;
                if (body.Side(2.4f, z) is not { } x) continue;
                var at = sign * (x + Proud);
                spots.Add(Box(data, body, face, new Vector3(at, 2.28f, z + sign * 0.22f), new Vector3(at, 2.5f, z - sign * 0.22f)));
            }
        if (rear && body.Rear(0, 2.46f) is { } back)
            spots.Add(Box(data, body, Face.Rear, new Vector3(0.3f, 2.36f, back - Proud), new Vector3(-0.3f, 2.58f, back - Proud)));
        return [.. spots];
    }

    /// <summary>
    /// The baked rear end has its roof corner turned inside out: from the top of the rear windows it flares 0.7 m
    /// backwards, a spoiler no bus has. Mirrored in the rear wall it rounds off like the front does.
    /// </summary>
    private static void FlushRear(MeshData data)
    {
        const float sill = 2.55f;
        var end = 0f;
        foreach (var v in data.Vertices) end = MathF.Min(end, v.Z);
        // the wall itself at the top of the windows: per distance from the middle, the hindmost point
        var wall = new SortedList<float, float>();
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var v = data.Vertices[i];
            if (MathF.Abs(v.Y - sill) > 0.004f || v.Z > end * 0.4f || !Painted(data.Colors[i])) continue;
            var x = MathF.Round(MathF.Abs(v.X), 2);
            if (!wall.TryGetValue(x, out var z) || v.Z < z) wall[x] = v.Z;
        }
        if (wall.Count == 0) return;
        float Wall(float x)
        {
            x = MathF.Abs(x);
            var keys = wall.Keys;
            if (x <= keys[0]) return wall.Values[0];
            for (var i = 1; i < keys.Count; i++)
                if (x <= keys[i]) return Mathf.Lerp(wall.Values[i - 1], wall.Values[i], (x - keys[i - 1]) / (keys[i] - keys[i - 1]));
            return wall.Values[^1];
        }
        // per height how far back the middle of the roof comes: no corner may poke out behind that
        var middle = new Dictionary<int, (float X, float Z)>();
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var v = data.Vertices[i];
            if (v.Y <= sill + 0.004f || v.Z >= Wall(v.X) - 0.001f || !Painted(data.Colors[i])) continue;
            var y = (int)MathF.Round(v.Y * 100);
            if (!middle.TryGetValue(y, out var m) || MathF.Abs(v.X) < m.X) middle[y] = (MathF.Abs(v.X), 2 * Wall(v.X) - v.Z);
        }
        for (var t = 0; t + 2 < data.Vertices.Count; t += 3)
        {
            if (!Painted(data.Colors[t])) continue;
            var moved = false;
            for (var i = t; i < t + 3; i++)
            {
                var v = data.Vertices[i];
                if (v.Y <= sill + 0.004f || v.Z > end * 0.4f) continue;
                var at = Wall(v.X);
                if (v.Z >= at - 0.001f) continue;
                var back = 2 * at - v.Z;
                if (middle.TryGetValue((int)MathF.Round(v.Y * 100), out var m)) back = MathF.Max(back, m.Z);
                data.Vertices[i] = new Vector3(v.X, v.Y, back);
                moved = true;
            }
            if (!moved) continue;
            var n = (data.Vertices[t + 2] - data.Vertices[t]).Cross(data.Vertices[t + 1] - data.Vertices[t]).Normalized();
            data.Normals[t] = data.Normals[t + 1] = data.Normals[t + 2] = n;
        }
    }

    private static bool Painted(Color c) => Same(c, Body);
    private static bool Same(Color a, Color b) => MathF.Abs(a.R - b.R) + MathF.Abs(a.G - b.G) + MathF.Abs(a.B - b.B) < 0.01f;

    // the baked models spell a fixed number with little blocks, behind the windscreen and on the back
    private static void RemoveDots(MeshData data)
    {
        ReadOnlySpan<Color> dots = [Color.Color8(238, 180, 50), Color.Color8(247, 243, 229), Color.Color8(251, 183, 38), Color.Color8(28, 28, 28)];
        var kept = 0;
        for (var t = 0; t + 2 < data.Vertices.Count; t += 3)
        {
            var colour = data.Colors[t];
            var dot = false;
            float low = float.MaxValue, high = float.MinValue, wide = 0;
            for (var i = t; i < t + 3; i++)
            {
                low = MathF.Min(low, data.Vertices[i].Y);
                high = MathF.Max(high, data.Vertices[i].Y);
                wide = MathF.Max(wide, MathF.Abs(data.Vertices[i].X));
            }
            if (low > 2.3f && high < 2.6f && wide < 1f)
                foreach (var c in dots) dot |= Same(colour, c);
            if (dot) continue;
            for (var i = 0; i < 3; i++)
            {
                data.Vertices[kept] = data.Vertices[t + i];
                data.Normals[kept] = data.Normals[t + i];
                data.Colors[kept] = data.Colors[t + i];
                data.Uv[kept] = data.Uv[t + i];
                data.Uv2[kept] = data.Uv2[t + i];
                kept++;
            }
        }
        var cut = data.Vertices.Count - kept;
        data.Vertices.RemoveRange(kept, cut);
        data.Normals.RemoveRange(kept, cut);
        data.Colors.RemoveRange(kept, cut);
        data.Uv.RemoveRange(kept, cut);
        data.Uv2.RemoveRange(kept, cut);
    }

    /// <summary>A flat display from its lower corner on one side to its upper corner on the other, closed all round
    /// against the bodywork so that nothing of it floats.</summary>
    private static Spot Box(MeshData data, BodyShape body, Face face, Vector3 low, Vector3 high)
    {
        var outward = face switch { Face.Front => Vector3.Back, Face.Rear => Vector3.Forward, Face.Left => Vector3.Right, _ => Vector3.Left };
        var side = face is Face.Left or Face.Right;
        Vector3 a = low, b = side ? new(low.X, low.Y, high.Z) : new(high.X, low.Y, low.Z), c = high, d = side ? new(low.X, high.Y, low.Z) : new(low.X, high.Y, high.Z);
        var into = new MeshBuilder(false);
        into.Quad(a, b, c, d, outward, Case);
        // the rim, down to just under the skin
        Vector3 Sunk(Vector3 p)
        {
            var at = face switch
            {
                Face.Front => body.Front(p.X, p.Y) is { } z ? new Vector3(p.X, p.Y, MathF.Min(z, p.Z) - 0.03f) : p - outward * 0.06f,
                Face.Rear => body.Rear(p.X, p.Y) is { } z ? new Vector3(p.X, p.Y, MathF.Max(z, p.Z) + 0.03f) : p - outward * 0.06f,
                _ => p - outward * 0.05f,
            };
            return at;
        }
        var centre = (a + c) / 2;
        const int steps = 8;
        foreach (var (from, to) in (ReadOnlySpan<(Vector3, Vector3)>)[(a, b), (b, c), (c, d), (d, a)])
            for (var i = 0; i < steps; i++)
            {
                Vector3 p = from.Lerp(to, i / (float)steps), q = from.Lerp(to, (i + 1) / (float)steps);
                into.Quad(p, q, Sunk(q), Sunk(p), (p + q) / 2 - centre, Case);
            }
        data.Add(into.Data);

        var up = (d - a).Normalized();
        var normal = (b - a).Cross(d - a).Normalized();
        if (normal.Dot(outward) < 0) normal = -normal;
        return new Spot(face, centre + normal * TextProud, normal, up, a.DistanceTo(b) * 0.92f, a.DistanceTo(d) * 0.82f);
    }
}
