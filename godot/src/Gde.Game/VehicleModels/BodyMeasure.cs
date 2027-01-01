using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Where the windows, wheels and skin of a car model are, and the doors that follow from them, for the saloons, hatches
/// and estates: their bodies are drawn the same way, so their shut lines can be derived instead of authored. Engine-free.
/// </summary>
/// <param name="Half">Half the width of the body at the doors.</param>
/// <param name="Glass">The side windows: from their rear end to their front end, and from the belt to their top.</param>
/// <param name="Screen">The windscreen in (z, y): its foot and its head.</param>
/// <param name="Window">The rear window in (z, y): its foot and its head.</param>
internal sealed record BodyMeasure(float Half, float Nose, float Tail, float FrontWheel, float RearWheel, float Wheel, float Sill,
    (float Back, float Front, float Belt, float Top, float TopBack, float TopFront) Glass,
    (float FootZ, float FootY, float HeadZ, float HeadY) Screen, (float FootZ, float FootY, float HeadZ, float HeadY) Window,
    (float Back, float Front)[] Panes)
{
    private static readonly string[] Cars =
    [
        "mug", "knakker", "pienter", "elektrisch", "tokkie", "mussie", "pinkje", "knuffel", "kuier", "wandelaar", "spurt", "dagdromer", "zuinigaard", "dorpsgek",
        "stroompje", "wattage", "wervelwind", "raket", "politie", "achtervolger", "surveillant", "statig", "kanselier", "regent", "taxi", "nachtbraker", "koopman",
        "stationair", "landjonker", "borgheer", "dijkwacht", "weekendje", "voorzitter", "raadsheer", "terpje", "dijkgraaf", "warfheer", "stadsritje", "roestbak",
    ];

    /// <summary>Whether the doors of this model are derived; an older year of a model shares its shape.</summary>
    public static bool Car(string id) => Cars.Contains(id.EndsWith("-oud", StringComparison.Ordinal) ? id[..^4] : id);

    private static int Motion(MeshData data, int i) => (int)data.Uv[i].X / 32 % 16;

    public static BodyMeasure Of(MeshData data)
    {
        float nose = -99, tail = 99, wheelFront = -99, wheelRear = 99;
        var side = new List<Vector3>();
        var screen = new List<Vector3>();
        var rear = new List<Vector3>();
        var panes = new List<(float Back, float Front)>();
        var skins = new List<float>();
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            Vector3 a = data.Vertices[i], b = data.Vertices[i + 1], c = data.Vertices[i + 2], normal = data.Normals[i];
            if (Motion(data, i) is 1 or 2)
            {
                wheelFront = Math.Max(wheelFront, data.Uv2[i].Y);
                wheelRear = Math.Min(wheelRear, data.Uv2[i].Y);
                continue;
            }
            nose = Math.Max(nose, Math.Max(a.Z, Math.Max(b.Z, c.Z)));
            tail = Math.Min(tail, Math.Min(a.Z, Math.Min(b.Z, c.Z)));
            if (data.Colors[i].A >= 0.99f)
            {
                if (a.Y is > 0.6f and < 0.85f && MathF.Abs(normal.X) > 0.7f) skins.Add(MathF.Abs(a.X));
                continue;
            }
            if (MathF.Abs(normal.X) > 0.6f && a.X > 0)
            {
                side.AddRange([a, b, c]);
                panes.Add((Math.Min(a.Z, Math.Min(b.Z, c.Z)), Math.Max(a.Z, Math.Max(b.Z, c.Z))));
            }
            // a glass partition inside a saloon stands about the middle: the windows of the ends lie well away from it
            else if (MathF.Abs(normal.X) < 0.5f && MathF.Abs(normal.Z) > 0.25f && a.Y > 0.8f && MathF.Abs(a.Z + b.Z + c.Z) > 2.1f)
                (a.Z + b.Z + c.Z > 0 ? screen : rear).AddRange([a, b, c]);
        }
        panes.Sort((p, q) => q.Front.CompareTo(p.Front));
        for (var i = 0; i + 1 < panes.Count;)
        {
            if (panes[i + 1].Front >= panes[i].Back - 0.005f)
            {
                panes[i] = (Math.Min(panes[i].Back, panes[i + 1].Back), panes[i].Front);
                panes.RemoveAt(i + 1);
            }
            else i++;
        }
        skins.Sort();
        var half = skins.Count > 0 ? skins[skins.Count * 9 / 10] : 0.85f;
        var belt = side.Min(v => v.Y);
        var top = side.Max(v => v.Y);
        var high = side.Where(v => v.Y > top - 0.06f).ToList();
        var radius = data.WheelRadius;
        // the bottom edge of the body between the wheels
        var sill = 99f;
        for (var i = 0; i < data.Vertices.Count; i++)
        {
            var v = data.Vertices[i];
            if (Motion(data, i) == 0 && MathF.Abs(v.X) > half - 0.1f && v.Z > wheelRear + radius + 0.15f && v.Z < wheelFront - radius - 0.15f) sill = Math.Min(sill, v.Y);
        }
        (float, float, float, float) Pane(List<Vector3> glass)
        {
            var low = glass.Min(v => v.Y);
            var up = glass.Max(v => v.Y);
            var foot = glass.Where(v => v.Y < low + 0.05f).ToList();
            var head = glass.Where(v => v.Y > up - 0.05f).ToList();
            var outward = glass[0].Z > 0;
            return (outward ? foot.Max(v => v.Z) : foot.Min(v => v.Z), low, outward ? head.Max(v => v.Z) : head.Min(v => v.Z), up);
        }
        return new BodyMeasure(half, nose, tail, wheelFront, wheelRear, radius, sill,
            (side.Min(v => v.Z), side.Max(v => v.Z), belt, top, high.Min(v => v.Z), high.Max(v => v.Z)),
            screen.Count > 0 ? Pane(screen) : (side.Max(v => v.Z) + 0.15f, belt, side.Max(v => v.Z) - 0.4f, top),
            rear.Count > 0 ? Pane(rear) : (side.Min(v => v.Z) - 0.2f, belt, side.Min(v => v.Z) + 0.2f, top),
            panes.ToArray());
    }

    // the fastback sports car of the register is a coupé by shape, with one long door a side
    private static readonly string[] Coupes = ["raket"];

    public static bool Coupe(string id) => Coupes.Contains(id);

    // what shows on the left side at (z, y): 0 nothing, 1 body, 2 glass
    private int Cover(MeshData data, float z, float y)
    {
        var out_ = Half - 0.3f;
        var (near, what) = (out_, 0);
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            Vector3 a = data.Vertices[i], b = data.Vertices[i + 1], c = data.Vertices[i + 2];
            if (Math.Max(a.X, Math.Max(b.X, c.X)) <= near || Motion(data, i) != 0) continue;
            var d = (b.Y - c.Y) * (a.Z - c.Z) + (c.Z - b.Z) * (a.Y - c.Y);
            if (MathF.Abs(d) < 1e-7f) continue;
            var u = ((b.Y - c.Y) * (z - c.Z) + (c.Z - b.Z) * (y - c.Y)) / d;
            var v = ((c.Y - a.Y) * (z - c.Z) + (a.Z - c.Z) * (y - c.Y)) / d;
            if (u < -0.001f || v < -0.001f || u + v > 1.001f) continue;
            var x = u * a.X + v * b.X + (1 - u - v) * c.X;
            if (x > near) (near, what) = (x, data.Colors[i].A < 0.99f ? 2 : 1);
        }
        return what;
    }

    // the posts between the side windows at one height, as (rear end, front end), from the nose backwards
    private List<(float Back, float Front)> Posts(MeshData data, float y)
    {
        var posts = new List<(float, float)>();
        var glass = false;
        float? open = null;
        var last = 0f;
        for (var z = Glass.Front + 0.02f; z > Glass.Back - 0.03f; z -= 0.01f)
        {
            if (Cover(data, z, y) == 2)
            {
                if (open is { } front && front - last is > 0.015f and < 0.3f) posts.Add((last, front));
                (glass, open) = (true, null);
                continue;
            }
            if (glass) open ??= z;
            last = z;
        }
        return posts;
    }

    // where the glass ends upwards at z, else the top of the windows
    private float TopAt(MeshData data, float z)
    {
        for (var y = Glass.Top + 0.01f; y > Glass.Belt + 0.1f; y -= 0.01f)
            if (Cover(data, z, y) == 2) return y;
        return Glass.Top;
    }

    // the front edge of the side glass at one height
    private float FrontAt(MeshData data, float y)
    {
        for (var z = Glass.Front + 0.05f; z > Glass.Back; z -= 0.01f)
            if (Cover(data, z, y) == 2) return z;
        return Glass.Front;
    }

    // a post near z as a line: where its middle is at the belt and at the top of the windows
    private (float Low, float High)? Post(MeshData data, float z, float reach)
    {
        float low = Glass.Belt + 0.16f, high = Glass.Top - 0.09f;
        float? At(float y) => Posts(data, y).Select(p => (p.Back + p.Front) / 2).Where(m => MathF.Abs(m - z) < reach)
            .OrderBy(m => MathF.Abs(m - z)).Select(m => (float?)m).FirstOrDefault();
        if (At(low) is not { } a || At(high) is not { } b) return null;
        var slope = (b - a) / (high - low);
        return (a - slope * (low - Glass.Belt), b + slope * (Glass.Top - high));
    }

    /// <summary>
    /// The door outlines as <see cref="DoorShapes"/> cuts them: one line down each post between the windows, shared by the
    /// doors on both sides of it, and the top just above the glass.
    /// </summary>
    public DoorShapes.Body Doors(MeshData data, int seats, bool coupe)
    {
        var sill = Math.Max(0.2f, Sill + 0.04f);
        var belt = Glass.Belt;
        var arch = Wheel + 0.09f;
        // the front edge runs beside the pillar of the windscreen: a straight line along the front of the side glass
        float y1 = belt + 0.05f, y2 = Glass.Top - 0.1f, z1 = FrontAt(data, y1), slope = (FrontAt(data, y2) - z1) / (y2 - y1);
        var front = z1 + slope * (belt - y1) + 0.045f;
        var rearmost = RearWheel + arch;
        // four seats or more have a door for the back seat as well
        var two = seats < 4 || coupe;
        var guess = front - (front - Glass.Back) * 0.52f;
        if (two) guess = Math.Max(front - 1.2f, Math.Min(guess, Math.Max(rearmost + 0.06f, front - 1.15f)));
        var found = Post(data, guess, 0.25f);
        var (low, high) = found ?? (guess, guess);
        var foot = Math.Min(front, FrontWheel - arch - 0.02f);
        var head = Math.Clamp(z1 + slope * (Glass.Top - y1) + 0.045f, high + 0.15f, front - 0.05f);
        // one straight shut line down the post, from the roof to the sill
        var seam = (Sill: low, Top: high);
        var roofAt = TopAt(data, seam.Top + 0.05f) + 0.035f;
        Vector2[] outline = [new(seam.Sill, sill), new(foot, sill), new(front, Math.Min(belt - 0.03f, sill + 0.35f)), new(front, belt - 0.02f),
            new(head, TopAt(data, head - 0.09f) + 0.035f), new(seam.Top, roofAt)];
        if (two) return new(outline, [], [], [], belt);

        // the rear edge: down the post before the quarter window, else round the end of the last window
        var wish = Math.Max(RearWheel + 0.14f, Math.Max(Glass.Back - 0.04f, seam.Sill - 1.05f));
        var end_ = Post(data, seam.Sill - 0.9f, 0.4f);
        var (back, backTop) = end_ is { } q && q.Low < seam.Sill - 0.4f ? (q.Low, q.High) : (wish, Math.Max(wish, Glass.TopBack - 0.02f));
        back = Math.Min(back, seam.Sill - 0.55f);
        backTop = Math.Clamp(backTop, back, seam.Top - 0.3f);
        var upper = TopAt(data, backTop + 0.05f) + 0.03f;
        var bend = Math.Max(belt, sill + 0.5f);
        var mid = (backTop + seam.Top) / 2;
        Vector2[] high_ = [new(seam.Top, roofAt), new(mid, Math.Max(TopAt(data, mid) + 0.035f, (roofAt + upper) / 2)), new(backTop, upper), new(back, bend)];
        // where the rear wheel arch reaches into the door, its edge follows it
        var round = new List<Vector2>();
        var rise = sill - Wheel;
        var reach = RearWheel + MathF.Sqrt(Math.Max(0, arch * arch - rise * rise));
        if (back < reach)
        {
            var from = MathF.Asin(Math.Clamp(rise / arch, -1, 1));
            var to = MathF.Acos(Math.Clamp((back - RearWheel) / arch, -1, 1));
            for (var i = 0; i <= 4; i++)
            {
                var angle = Mathf.Lerp(from, to, i / 4f);
                round.Add(new Vector2(RearWheel + arch * MathF.Cos(angle), Wheel + arch * MathF.Sin(angle)));
            }
        }
        Vector2[] rearOutline = [new(back, sill), new(seam.Sill, sill), .. high_];
        if (round.Count == 0) return new(outline, rearOutline, [], rearOutline, belt);
        var end = round[^1];
        Vector2[] cut = [new(back - 0.18f, sill - 0.12f), new(round[0].X, sill - 0.12f), .. round, new(back - 0.18f, end.Y + 0.05f)];
        Vector2[] edge = [round[0], new(seam.Sill, sill), .. high_, end, .. Enumerable.Reverse(round).Skip(1).SkipLast(1)];
        return new(outline, rearOutline, cut, edge, belt);
    }

    /// <summary>Which parts of the side of the body go with a door: everything, the posts are cut along the shut line.</summary>
    public DoorShapes.Trim Trim(float pillar) => new(pillar - 0.055f, pillar + 0.09f, 99, Half - 0.27f, Half - 0.42f, Half - 0.18f, Glass.Belt - 0.1f, Glass.Belt + 0.02f, false);
}
