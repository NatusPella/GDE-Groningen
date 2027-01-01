using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The parts of the baked buses that are built anew after unpacking: the roof (the baked one flared out over the rear
/// wall and was a heap of odd facets), the tail lamps, the frame of the engine hatch and the seats. Engine-free.
/// </summary>
internal static class BusBody
{
    private static readonly Color Body = Color.Color8(235, 233, 224), Ceiling = Color.Color8(150, 152, 150),
        Frame = Color.Color8(34, 34, 34), Bezel = Color.Color8(23, 24, 26), Trim = Color.Color8(50, 64, 73),
        Glass = Color.Color8(88, 131, 154), DarkGlass = Color.Color8(66, 99, 117), Red = Color.Color8(160, 34, 34), Orange = Color.Color8(217, 130, 42),
        Reverse = Color.Color8(234, 232, 222), Reflector = Color.Color8(215, 64, 66), Flap = Color.Color8(203, 201, 191);

    internal static readonly Color Seat = Color.Color8(38, 64, 110), SeatLeg = Color.Color8(90, 92, 96);

    /// <summary>From here up the baked bodywork is roof.</summary>
    private const float Eaves = 2.55f;

    public static void Rebuild(MeshData data, string model, bool far)
    {
        // the articulated bus has a flat joint between its halves
        bool nose = model != "stadsbus-achter", tail = model != "stadsbus";
        float front = 0, rear = 0;
        foreach (var v in data.Vertices)
        {
            front = MathF.Max(front, v.Z);
            rear = MathF.Min(rear, v.Z);
        }
        var ahead = Wall(data, front * 0.4f, 1);
        var behind = Wall(data, -rear * 0.4f, -1);
        if (ahead.Count > 0 && behind.Count > 0)
        {
            Remove(data, t => Is(data, t, Body) && Low(data, t) >= Eaves - 0.005f);
            Roof(data, ahead, behind, nose, tail);
        }
        if (nose) Windscreen(data, front);
        // a fuel flap that read as a loose box on the wheel arch
        Remove(data, t => Is(data, t, Flap));
        if (tail)
        {
            // the lamps and the hatch frame as baked: half sunk in the wall, or hanging under it
            Remove(data, t => High(data, t) < 1.7f && Front(data, t) < rear * 0.6f
                && (Is(data, t, Red) || Is(data, t, Orange) || Is(data, t, Reverse) || Is(data, t, Reflector) || Is(data, t, Frame)));
            Tail(data);
        }
        // from where the corners of the back wall have come forward
        SlidingDoor(data, model);
        // the width of this body, not of what hangs on it: the mirrors and leaves of the midibus reach further out
        if (!far && behind.Count > 0) Seats(data, behind.Values[^1], front, behind.Keys[^1]);
    }

    // the baked windscreen has the faint cover of a side window: with nothing dark behind it the nose read as open
    private static void Windscreen(MeshData data, float front)
    {
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            if (data.Colors[i].A > 0.5f || (int)data.Uv[i].X % 32 != (int)Surface.Glass) continue;
            Vector3 a = data.Vertices[i], b = data.Vertices[i + 1], c = data.Vertices[i + 2];
            if (MathF.Min(a.Z, MathF.Min(b.Z, c.Z)) < front - 0.9f || MathF.Max(MathF.Abs(a.X), MathF.Max(MathF.Abs(b.X), MathF.Abs(c.X))) > 1.35f) continue;
            for (var v = i; v < i + 3; v++) data.Colors[v] = new Color(Glass.R, Glass.G, Glass.B, 0.52f);
        }
    }

    // per distance from the middle, where the wall ends at the top of the windows
    private static SortedList<float, float> Wall(MeshData data, float beyond, int side)
    {
        var wall = new SortedList<float, float>();
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var v = data.Vertices[i];
            if (MathF.Abs(v.Y - Eaves) > 0.004f || v.Z * side < beyond || !Same(data.Colors[i], Body)) continue;
            var x = MathF.Round(MathF.Abs(v.X), 2);
            if (!wall.TryGetValue(x, out var z) || v.Z * side > z * side) wall[x] = v.Z;
        }
        return wall;
    }

    private static float At(SortedList<float, float> wall, float x)
    {
        x = MathF.Abs(x);
        var keys = wall.Keys;
        if (x <= keys[0]) return wall.Values[0];
        for (var i = 1; i < keys.Count; i++)
            if (x <= keys[i]) return Mathf.Lerp(wall.Values[i - 1], wall.Values[i], (x - keys[i - 1]) / (keys[i] - keys[i - 1]));
        return wall.Values[^1];
    }

    // one smooth shell: cross sections that draw in towards the top, rounded at the nose and the tail alike
    private static void Roof(MeshData data, SortedList<float, float> ahead, SortedList<float, float> behind, bool nose, bool tail)
    {
        ReadOnlySpan<float> heights = [Eaves, 2.68f, 2.82f, 2.93f, 3.0f];
        ReadOnlySpan<float> widths = [1, 0.985f, 0.91f, 0.77f, 0.57f];
        ReadOnlySpan<float> insets = [0, 0.02f, 0.1f, 0.25f, 0.45f];
        ReadOnlySpan<float> across = [-1, -0.9f, -0.76f, -0.45f, 0, 0.45f, 0.76f, 0.9f, 1];
        var half = MathF.Max(ahead.Keys[^1], behind.Keys[^1]);
        int rows = heights.Length, columns = across.Length;
        var front = new Vector3[rows, columns];
        var back = new Vector3[rows, columns];
        for (var k = 0; k < rows; k++)
            for (var u = 0; u < columns; u++)
            {
                var x = across[u] * half * widths[k];
                var at = across[u] * half;
                front[k, u] = new Vector3(x, heights[k], At(ahead, at) - (nose ? insets[k] : 0));
                back[k, u] = new Vector3(x, heights[k], At(behind, at) + (tail ? insets[k] : 0));
            }
        var into = new MeshBuilder(false);
        for (var k = 0; k + 1 < rows; k++)
        {
            foreach (var (u, side) in (ReadOnlySpan<(int, int)>)[(0, -1), (columns - 1, 1)])
                into.Quad(back[k, u], front[k, u], front[k + 1, u], back[k + 1, u], new Vector3(side, 0.4f, 0), Body);
            for (var u = 0; u + 1 < columns; u++)
            {
                into.Quad(front[k, u], front[k, u + 1], front[k + 1, u + 1], front[k + 1, u], new Vector3(0, 0.4f, 1), Body);
                into.Quad(back[k, u], back[k, u + 1], back[k + 1, u + 1], back[k + 1, u], new Vector3(0, 0.4f, -1), Body);
            }
        }
        for (var u = 0; u + 1 < columns; u++)
            into.Quad(back[rows - 1, u], back[rows - 1, u + 1], front[rows - 1, u + 1], front[rows - 1, u], Vector3.Up, Body);
        Smooth(into.Data);
        data.Add(into.Data);
        // seen from the inside the shell is not there
        var ceiling = new MeshBuilder(false);
        for (var u = 0; u + 1 < columns; u++)
            ceiling.Quad(back[0, u], back[0, u + 1], front[0, u + 1], front[0, u], Vector3.Down, Ceiling);
        data.Add(ceiling.Data);
    }

    private static void Smooth(MeshData data)
    {
        static (int, int, int) Key(Vector3 p) => ((int)MathF.Round(p.X * 500), (int)MathF.Round(p.Y * 500), (int)MathF.Round(p.Z * 500));
        var sums = new Dictionary<(int, int, int), Vector3>();
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var key = Key(data.Vertices[i]);
            sums[key] = sums.GetValueOrDefault(key) + data.Normals[i];
        }
        for (var i = 0; i < data.Vertices.Count; i++) data.Normals[i] = sums[Key(data.Vertices[i])].Normalized();
    }

    // one column of lamps on each side of the hatch, flat on the wall, and the frame of the hatch all round
    private static void Tail(MeshData data)
    {
        var body = new BodyShape(data);
        var into = new MeshBuilder(false);
        void OnWall(float x0, float x1, float y0, float y1, float proud, Color colour, Surface surface)
        {
            if (body.Rear(x0, y0) is not { } a || body.Rear(x1, y0) is not { } b || body.Rear(x1, y1) is not { } c || body.Rear(x0, y1) is not { } d) return;
            into.Quad(new Vector3(x0, y0, a - proud), new Vector3(x1, y0, b - proud), new Vector3(x1, y1, c - proud), new Vector3(x0, y1, d - proud),
                Vector3.Forward, colour, surface);
        }
        foreach (var side in (ReadOnlySpan<int>)[1, -1])
        {
            float x0 = side * 0.82f, x1 = side * 0.96f;
            void Lamp(float y0, Color colour, Surface surface)
            {
                // each on its own rim: one long rim would stand out over the lamps where the wall curves
                OnWall(x0 - side * 0.02f, x1 + side * 0.02f, y0 - 0.01f, y0 + 0.15f, 0.005f, Bezel, Surface.Matte);
                OnWall(x0, x1, y0, y0 + 0.14f, 0.014f, colour, surface);
            }
            Lamp(1.18f, Orange, side > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight);
            Lamp(1.02f, Red, Surface.BrakeLamp);
            Lamp(0.86f, Red, Surface.TailLamp);
            Lamp(0.70f, Reverse, Surface.ReverseLamp);
        }
        const float half = 0.72f, low = 1.0f, high = 1.62f, line = 0.018f;
        const int parts = 8;
        for (var i = 0; i < parts; i++)
        {
            float a = -half + 2 * half * i / parts, b = -half + 2 * half * (i + 1) / parts;
            OnWall(a, b, low, low + line, 0.006f, Frame, Surface.Matte);
            OnWall(a, b, high - line, high, 0.006f, Frame, Surface.Matte);
            float c = low + (high - low) * i / parts, d = low + (high - low) * (i + 1) / parts;
            OnWall(-half, -half + line, c, d, 0.006f, Frame, Surface.Matte);
            OnWall(half - line, half, c, d, 0.006f, Frame, Surface.Matte);
        }
        data.Add(into.Data);
    }

    // one doorway of the midibus and that of the trailer are baked as part of the wall: give their two leaves the same
    // motion as the other bus doors have, apart to the front and to the back
    private static void SlidingDoor(MeshData data, string model)
    {
        var (from, to) = model switch { "midibus" => (-0.4f, 0.8f), "stadsbus-achter" => (1.2f, 2.4f), _ => (0f, 0f) };
        if (to <= from) return;
        var half = model == "midibus" ? 1.15f : 1.275f;
        var middle = (from + to) / 2;
        for (var t = 0; t + 2 < data.Vertices.Count; t += 3)
        {
            var leaf = Is(data, t, Frame) || Is(data, t, Trim) || Is(data, t, Glass) || Is(data, t, DarkGlass)
                || Is(data, t, Body) && High(data, t) < 1.11f;
            for (var i = t; i < t + 3 && leaf; i++)
            {
                var v = data.Vertices[i];
                // the door side is the right of the bus
                leaf = v.X < -half + 0.09f && v.X > -half - 0.02f && v.Y is > 0.41f and < 2.58f && v.Z > from - 0.02f && v.Z < to + 0.02f;
            }
            if (!leaf) continue;
            var way = (data.Vertices[t].Z + data.Vertices[t + 1].Z + data.Vertices[t + 2].Z) / 3 < middle ? -1f : 1f;
            for (var i = t; i < t + 3; i++)
            {
                data.Uv[i] = new Vector2(data.Uv[i].X % 32 + 32 * DoorMotion, 0);
                data.Uv2[i] = new Vector2(0, way);
            }
        }
    }

    /// <summary>The motion of the baked bus doors: the shader slides these along the bus.</summary>
    internal const int DoorMotion = 80;

    // two and two with the aisle between, none before a door
    private static void Seats(MeshData data, float rear, float front, float half)
    {
        var doors = new List<(float X, float Z)>();
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var v = data.Vertices[i];
            if ((int)data.Uv[i].X / 32 >= 16) doors.Add((v.X, v.Z));
        }
        var into = new MeshBuilder(false);
        for (var z = rear + 0.6f; z < front - 2.6f; z += 0.95f)
            foreach (var side in (ReadOnlySpan<int>)[1, -1])
            {
                if (doors.Any(d => d.X * side > 0 && MathF.Abs(d.Z - z) < 0.45f)) continue;
                var x = side * (half - 0.52f);
                into.Box(new Vector3(0.1f, 0.4f, 0.3f), new Vector3(x, 0.72f, z), SeatLeg);
                into.Box(new Vector3(0.84f, 0.1f, 0.44f), new Vector3(x, 0.97f, z), Seat);
                foreach (var one in (ReadOnlySpan<float>)[-0.22f, 0.22f])
                    into.Box(new Vector3(0.38f, 0.62f, 0.09f), new Vector3(x + one, 1.33f, z - 0.22f), Seat);
            }
        data.Add(into.Data);
    }

    private static bool Same(Color a, Color b) => MathF.Abs(a.R - b.R) + MathF.Abs(a.G - b.G) + MathF.Abs(a.B - b.B) < 0.01f;
    private static bool Is(MeshData data, int t, Color colour) => Same(data.Colors[t], colour);
    private static float Low(MeshData data, int t) => MathF.Min(data.Vertices[t].Y, MathF.Min(data.Vertices[t + 1].Y, data.Vertices[t + 2].Y));
    private static float High(MeshData data, int t) => MathF.Max(data.Vertices[t].Y, MathF.Max(data.Vertices[t + 1].Y, data.Vertices[t + 2].Y));
    private static float Front(MeshData data, int t) => MathF.Max(data.Vertices[t].Z, MathF.Max(data.Vertices[t + 1].Z, data.Vertices[t + 2].Z));

    /// <summary>Takes out the triangles (by their first vertex) that <paramref name="gone"/> says.</summary>
    public static void Remove(MeshData data, Func<int, bool> gone)
    {
        var kept = 0;
        for (var t = 0; t + 2 < data.Vertices.Count; t += 3)
        {
            if (gone(t)) continue;
            for (var i = 0; i < 3; i++, kept++)
            {
                data.Vertices[kept] = data.Vertices[t + i];
                data.Normals[kept] = data.Normals[t + i];
                data.Colors[kept] = data.Colors[t + i];
                data.Uv[kept] = data.Uv[t + i];
                data.Uv2[kept] = data.Uv2[t + i];
            }
        }
        var cut = data.Vertices.Count - kept;
        data.Vertices.RemoveRange(kept, cut);
        data.Normals.RemoveRange(kept, cut);
        data.Colors.RemoveRange(kept, cut);
        data.Uv.RemoveRange(kept, cut);
        data.Uv2.RemoveRange(kept, cut);
    }
}
