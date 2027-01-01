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

    /// <summary>The door outlines as <see cref="DoorShapes"/> cuts them.</summary>
    public DoorShapes.Body Doors(int seats, bool coupe)
    {
        var sill = Math.Max(0.2f, Sill + 0.04f);
        var (belt, top) = (Glass.Belt, Glass.Top);
        var arch = Wheel + 0.09f;
        var front = Glass.Front + 0.04f;
        // the B pillar: between the first two panes. A first pane of more than a metre spans both rows of seats: the gap
        // behind it is the pillar by the quarter window, and the B pillar stands about half way along the side glass
        var pillar = Panes.Length > 1 && front - Panes[0].Back < 1.05f ? (Panes[0].Back + Panes[1].Front) / 2 : front - (front - Glass.Back) * 0.52f;
        var rearmost = RearWheel + arch;
        // four seats or more have a door for the back seat as well
        var two = seats < 4 || coupe;
        // one door a side ends at the B pillar, a little further back than the front door of four
        if (two) pillar = Math.Max(front - 1.25f, Math.Min(pillar, Math.Max(rearmost + 0.06f, front - 1.15f)));
        var low = Math.Min(front, FrontWheel - arch - 0.02f);
        var head = Math.Clamp(Glass.TopFront + 0.04f, pillar + 0.15f, front - 0.05f);
        Vector2[] outline = [new(pillar, sill), new(low, sill), new(front, Math.Min(belt - 0.03f, sill + 0.35f)), new(front, belt - 0.02f), new(head, top + 0.03f), new(pillar - 0.01f, top + 0.05f)];
        if (two) return new(outline, [], [], [], belt);

        var back = Math.Max(Math.Max(RearWheel + 0.14f, Glass.Back + 0.1f), pillar - 1.05f);
        var roof = Math.Clamp(Glass.TopBack + 0.02f, back + 0.05f, pillar - 0.3f);
        var upper = top - 0.1f;
        Vector2[] high = [new(pillar - 0.01f, top + 0.05f), new(roof, top + 0.02f), new(back, upper)];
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
        if (round.Count == 0)
        {
            Vector2[] plain = [new(back, sill), new(pillar, sill), .. high];
            return new(outline, plain, [], [new(back, sill), new(pillar, sill), .. high], belt);
        }
        var end = round[^1];
        Vector2[] rearOutline = [new(back, sill), new(pillar, sill), .. high];
        Vector2[] cut = [new(back - 0.18f, sill - 0.12f), new(round[0].X, sill - 0.12f), .. round, new(back - 0.18f, end.Y + 0.05f)];
        Vector2[] edge = [round[0], new(pillar, sill), .. high, end, .. Enumerable.Reverse(round).Skip(1).SkipLast(1)];
        return new(outline, rearOutline, cut, edge, belt);
    }

    /// <summary>Which parts of the side of the body go with a door.</summary>
    public DoorShapes.Trim Trim(float pillar) => new(pillar - 0.055f, pillar + 0.09f, Glass.Belt - 0.02f, Half - 0.27f, Half - 0.42f, Half - 0.18f, Glass.Belt - 0.1f, Glass.Belt + 0.02f, false);
}
