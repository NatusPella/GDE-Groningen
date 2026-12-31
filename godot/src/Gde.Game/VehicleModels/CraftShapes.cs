using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>Boats (y = 0 is the waterline, hull lines of HULL_SHAPES in models3d_vehicles.js), the plane and the helicopter.</summary>
internal static class CraftShapes
{
    private static readonly Color Trim = Hex(0x1f2022), Chrome = Hex(0xb9bcbf), Glass = Hex(0x4a6675), Wood = Hex(0x9a7048),
        Deck = Hex(0xb08658), Keel = Hex(0x5a2a22), Head = Hex(0xf2efe4), NavRed = Hex(0xff2a1a), NavGreen = Hex(0x26ff5a), White = Colors.White;

    private enum Plan { Sloop, Pointed, Blunt, Long }

    /// <summary>Hull from stern (t = 0) to bow (t = 1); an open hull gets a floor and inner walls.</summary>
    private static void Hull(MeshBuilder b, float length, float width, Plan plan, float freeboard, float keel, bool open, bool tubes = false)
    {
        ReadOnlySpan<float> stations = b.Far ? [0, 0.3f, 0.7f, 1] : [0, 0.05f, 0.14f, 0.32f, 0.52f, 0.7f, 0.85f, 0.95f, 1];
        var outer = new Ring[stations.Length];
        var inner = new Ring[stations.Length];
        for (var i = 0; i < stations.Length; i++)
        {
            var t = stations[i];
            var f = plan switch
            {
                Plan.Sloop => t < 0.55f ? 0.86f + 0.14f * MathF.Sin(t / 0.55f * MathF.PI / 2) : MathF.Cos((t - 0.55f) / 0.45f * MathF.PI / 2),
                Plan.Pointed => MathF.Sqrt(MathF.Max(0, MathF.Sin(MathF.PI * t))),
                Plan.Blunt => t < 0.45f ? 0.8f + 0.2f * MathF.Sin(t / 0.45f * MathF.PI / 2) : MathF.Pow(MathF.Max(0, MathF.Cos((t - 0.45f) / 0.55f * MathF.PI / 2)), 0.7f),
                _ => t < 0.72f ? 1 : MathF.Pow(MathF.Max(0, MathF.Cos((t - 0.72f) / 0.28f * MathF.PI / 2)), 0.75f),
            };
            var half = MathF.Max(0.03f, width / 2 * f);
            var top = freeboard * (1 + 0.4f * t * t);
            var z = (t - 0.5f) * length;
            var rise = MathF.Max(0, (t - 0.7f) / 0.3f) * -keel * 0.8f;
            outer[i] = new Ring(z, [new(half * 0.6f, keel + rise), new(half * 0.93f, rise * 0.5f), new(half, top), new(-half, top), new(-half * 0.93f, rise * 0.5f), new(-half * 0.6f, keel + rise)]);
            var thick = MathF.Min(half * 0.3f, 0.09f);
            inner[i] = new Ring(z * 0.97f, [new(half * 0.55f, 0.06f + rise), new(half * 0.86f - thick, 0.1f + rise), new(half - thick, top), new(-half + thick, top), new(-half * 0.86f + thick, 0.1f + rise), new(-half * 0.55f, 0.06f + rise)]);
        }
        // edge 2 is the top, 5 the bottom
        b.Loft(outer, (_, e) => e == 5 || e == 0 || e == 4 ? (Keel, Surface.Matte) : e == 2 ? (Deck, Surface.Matte) : (White, Surface.Paint), skipEdge: open ? 2 : -1, capEnd: !open, capStart: !open);
        if (!open) return;
        b.Loft(inner, (_, e) => e == 5 ? (Deck, Surface.Matte) : (Wood, Surface.Matte), inward: true, skipEdge: 2);
        var (rail, surface) = tubes ? (White, Surface.Paint) : (Wood, Surface.Matte);
        for (var i = 0; i + 1 < outer.Length; i++)
            foreach (var k in (ReadOnlySpan<int>)[2, 3])
            {
                Vector3 At(Ring ring, int k) => new(ring.Points[k].X, ring.Points[k].Y, ring.Z);
                b.Quad(At(outer[i], k), At(outer[i + 1], k), At(inner[i + 1], k), At(inner[i], k), Vector3.Up, rail, surface);
                if (tubes) b.Beam(At(outer[i], k), At(outer[i + 1], k), 0.3f, rail, surface);
            }
        // close the two ends of the shell
        foreach (var (i, way) in (ReadOnlySpan<(int, float)>)[(0, -1), (outer.Length - 1, 1)])
        {
            var p = outer[i].Points;
            for (var k = 1; k + 1 < p.Length; k++)
                b.Tri(new(p[0].X, p[0].Y, outer[i].Z), new(p[k].X, p[k].Y, outer[i].Z), new(p[k + 1].X, p[k + 1].Y, outer[i].Z), Vector3.Back * way, White, Surface.Paint);
        }
    }

    private static void NavLights(MeshBuilder b, float length, float width, float y)
    {
        b.Box(new Vector3(0.07f, 0.07f, 0.1f), new Vector3(width * 0.28f, y, length * 0.3f), NavRed, Surface.NavLamp);
        b.Box(new Vector3(0.07f, 0.07f, 0.1f), new Vector3(-width * 0.28f, y, length * 0.3f), NavGreen, Surface.NavLamp);
        b.Box(new Vector3(0.08f, 0.08f, 0.06f), new Vector3(0, y + 0.1f, -length * 0.48f), Head, Surface.NavLamp);
    }

    private static void Outboard(MeshBuilder b, float z, float y)
    {
        b.Box(new Vector3(0.28f, 0.32f, 0.3f), new Vector3(0, y + 0.2f, z - 0.1f), Trim);
        b.Box(new Vector3(0.08f, 0.6f, 0.1f), new Vector3(0, y - 0.25f, z - 0.1f), Chrome, Surface.Chrome);
    }

    private static void Thwarts(MeshBuilder b, float length, float width, float y, ReadOnlySpan<float> at)
    {
        foreach (var t in at) b.Box(new Vector3(width * 0.75f, 0.05f, 0.22f), new Vector3(0, y, t * length), Wood);
    }

    private static void Oars(MeshBuilder b, float width, float y, float z)
    {
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Beam(new Vector3(s * width * 0.3f, y + 0.05f, z), new Vector3(s * (width / 2 + 1.0f), y - 0.2f, z - 0.5f), 0.05f, Wood);
            b.Box(new Vector3(0.4f, 0.04f, 0.16f), new Vector3(s * (width / 2 + 1.1f), y - 0.23f, z - 0.55f), White, Surface.Paint);
        }
    }

    private static void Cabin(MeshBuilder b, float width, float back, float front, float floor, float height)
    {
        var mid = (back + front) / 2;
        b.Box(new Vector3(width, height * 0.4f, front - back), new Vector3(0, floor + height * 0.2f, mid), White, Surface.Paint);
        b.Box(new Vector3(width - 0.08f, height * 0.45f, front - back - 0.08f), new Vector3(0, floor + height * 0.6f, mid), Glass, Surface.LitWindow);
        b.Box(new Vector3(width + 0.1f, height * 0.16f, front - back + 0.1f), new Vector3(0, floor + height * 0.9f, mid), Head);
    }

    // a planing hull with a crowned foredeck, a sunken cockpit and a wrapped windscreen
    private static void Speedboat(MeshBuilder b, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        ReadOnlySpan<float> stations = b.Far ? [0, 0.4f, 0.75f, 1]
            : [0, 0.04f, 0.14f, 0.16f, 0.25f, 0.34f, 0.43f, 0.5f, 0.52f, 0.6f, 0.68f, 0.75f, 0.82f, 0.88f, 0.93f, 0.97f, 1];
        var rings = new Ring[stations.Length];
        var sunk = new bool[stations.Length];
        for (var i = 0; i < stations.Length; i++)
        {
            var t = stations[i];
            var f = t < 0.45f ? 0.9f + 0.1f * MathF.Sin(t / 0.45f * MathF.PI / 2) : MathF.Pow(MathF.Max(0, MathF.Cos((t - 0.45f) / 0.55f * MathF.PI / 2)), 0.75f);
            var half = MathF.Max(0.03f, hw * f);
            var top = 0.52f + 0.2f * t * t;
            var rise = MathF.Pow(MathF.Max(0, (t - 0.6f) / 0.4f), 2) * 0.5f;
            sunk[i] = !b.Far && t is > 0.15f and < 0.51f;
            var deck = sunk[i] ? top - 0.22f : top + 0.13f * f;
            var shoulder = sunk[i] ? top + 0.02f : top + 0.09f * f;
            var inside = sunk[i] ? half * 0.8f : half * 0.55f;
            rings[i] = new Ring((t - 0.5f) * length, [new(half * 0.5f, -0.2f + rise), new(half * 0.9f, -0.02f + rise * 0.7f), new(half, top), new(inside, shoulder),
                new(0, deck), new(-inside, shoulder), new(-half, top), new(-half * 0.9f, -0.02f + rise * 0.7f), new(-half * 0.5f, -0.2f + rise)]);
        }
        var cockpit = sunk;
        b.Loft(rings, (r, e) => e is 0 or 7 or 8 ? (Keel, Surface.Matte)
            : e is 3 or 4 && cockpit[r] ? (Wood, Surface.Matte) : e is 3 or 4 ? (Deck, Surface.Matte) : (White, Surface.Paint));
        if (b.Far)
        {
            b.Box(new Vector3(width * 0.6f, 0.3f, 0.05f), new Vector3(0, 0.82f, 0.05f), Glass, Surface.Glass);
            Outboard(b, -hl, 0.45f);
            return;
        }
        // windscreen in three panes on a chrome frame
        var screen = 0.04f;
        b.Oriented(new Vector3(0, 0.86f, screen + 0.12f), new Vector3(width * 0.42f, 0.34f, 0.025f), new Basis(Vector3.Right, -0.6f), Glass, Surface.Glass);
        b.Beam(new Vector3(-width * 0.21f, 1.0f, screen + 0.02f), new Vector3(width * 0.21f, 1.0f, screen + 0.02f), 0.035f, Chrome, Surface.Chrome);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Oriented(new Vector3(s * width * 0.29f, 0.84f, screen + 0.04f), new Vector3(width * 0.2f, 0.28f, 0.025f),
                new Basis(Vector3.Up, s * 0.7f) * new Basis(Vector3.Right, -0.55f), Glass, Surface.Glass);
            b.Beam(new Vector3(s * width * 0.21f, 1.0f, screen + 0.02f), new Vector3(s * width * 0.37f, 0.93f, screen - 0.14f), 0.035f, Chrome, Surface.Chrome);
            // bucket seats
            b.Loft(new[] { Ring.Chamfer(-length * 0.24f, 0.36f, 0.3f, 0.34f, 0.92f, 0.12f), Ring.Chamfer(-length * 0.2f, 0.4f, 0.34f, 0.34f, 0.9f, 0.12f) }
                .Select(r => new Ring(r.Z, r.Points.Select(p => p + new Vector2(s * 0.33f, 0)).ToArray())).ToArray(), (_, _) => (Head, Surface.Matte));
            b.Box(new Vector3(0.38f, 0.12f, 0.34f), new Vector3(s * 0.33f, 0.44f, -length * 0.155f), Head);
            // a stripe along the topsides and a rail on the foredeck
            b.Beam(new Vector3(s * hw * 0.99f, 0.36f, -hl + 0.1f), new Vector3(s * hw * 0.99f, 0.4f, -0.3f), 0.05f, NavRed);
            b.Beam(new Vector3(s * hw * 0.62f, 0.76f, hl * 0.34f), new Vector3(s * hw * 0.18f, 0.84f, hl * 0.82f), 0.03f, Chrome, Surface.Chrome);
            foreach (var z in (ReadOnlySpan<float>)[0.34f, 0.82f])
                b.Box(new Vector3(0.025f, 0.14f, 0.025f), new Vector3(s * hw * (z < 0.5f ? 0.62f : 0.18f), z < 0.5f ? 0.69f : 0.77f, hl * z), Chrome, Surface.Chrome);
        }
        b.Cylinder(new Vector3(-0.33f, 0.72f, screen - 0.3f), 2, 0.13f, 0.03f, 10, Trim);
        // the outboard motor with a rounded cowl
        b.Loft([Ring.Chamfer(-hl - 0.32f, 0.2f, 0.16f, 0.58f, 0.86f, 0.1f), Ring.Chamfer(-hl - 0.18f, 0.3f, 0.26f, 0.52f, 0.96f, 0.12f),
            Ring.Chamfer(-hl + 0.02f, 0.26f, 0.2f, 0.54f, 0.9f, 0.1f)], (_, _) => (Trim, Surface.Matte));
        b.Box(new Vector3(0.09f, 0.62f, 0.12f), new Vector3(0, 0.22f, -hl - 0.16f), Chrome, Surface.Chrome);
        NavLights(b, length, width, 0.76f);
    }

    /// <summary>
    /// What the one at the helm holds: a wheel, a paddle or the handles of the oars, just where the hands of the
    /// seated or standing figure end up (RideSeats Wheel and Paddle).
    /// </summary>
    public static MeshData Gear(Gde.Vehicles.VehicleSpec spec)
    {
        var b = new MeshBuilder(false);
        var places = Gde.Traffic.Occupants.Places(spec);
        if (places.Length == 0) return b.Data;
        var seat = places[0];
        var (ahead, up, aside) = seat.Standing ? (0.34f, 0.09f, 0.12f) : (0.365f, 0.31f, 0.148f);
        var at = new Vector3(-(float)seat.Right, (float)seat.Hip + up, (float)seat.Along + ahead);
        Vector3 Hand(float s) => at + new Vector3(s * aside, 0, 0);
        if (seat.Standing)
        {
            b.Beam(Hand(-1.3f), Hand(1.3f), 0.035f, Trim);
            b.Beam(at, new Vector3(at.X, 0.2f, at.Z + 0.22f), 0.035f, Trim);
            b.Box(new Vector3(0.17f, 0.3f, 0.03f), new Vector3(at.X, 0.08f, at.Z + 0.25f), Hex(0xd9822b));
        }
        else if (spec.Id is "kano" or "kajak")
        {
            b.Beam(at + new Vector3(-0.85f, -0.08f, 0), Hand(-1), 0.035f, Trim);
            b.Beam(Hand(-1), Hand(1), 0.035f, Trim);
            b.Beam(Hand(1), at + new Vector3(0.85f, 0.08f, 0), 0.035f, Trim);
            foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Box(new Vector3(0.34f, 0.18f, 0.03f), at + new Vector3(s * 1.0f, s * 0.1f, 0), Hex(0xd9822b));
        }
        else if (spec.Id is "roeiboot" or "boot-skiff" or "boot-acht")
            foreach (var s in (ReadOnlySpan<float>)[-1, 1])
            {
                var lock_ = new Vector3(s * MathF.Max(0.6f, (float)spec.Width * 0.55f), 0.45f, at.Z + 0.05f);
                b.Beam(Hand(s), lock_, 0.045f, Wood);
                var blade = lock_ + new Vector3(s * 1.1f, -0.36f, -0.2f);
                b.Beam(lock_, blade, 0.045f, Wood);
                b.Box(new Vector3(0.4f, 0.05f, 0.16f), blade, White, Surface.Paint);
            }
        else
        {
            const float Ring = 0.165f;
            for (var i = 0; i < 8; i++)
            {
                Vector3 Point(int k) => at + new Vector3(MathF.Cos(k * MathF.Tau / 8) * Ring, MathF.Sin(k * MathF.Tau / 8) * Ring, 0);
                b.Beam(Point(i), Point(i + 1), 0.035f, Trim);
            }
            b.Beam(Hand(-1.1f), Hand(1.1f), 0.025f, Chrome, Surface.Chrome);
            b.Beam(at, new Vector3(at.X, 0.2f, at.Z + 0.18f), 0.07f, Trim);
        }
        return b.Data;
    }

    public static void Boat(MeshBuilder b, string id, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        switch (id)
        {
            case "kano":
                Hull(b, length, width, Plan.Pointed, 0.3f, -0.12f, true);
                Thwarts(b, length, width, 0.22f, [-0.22f, 0.05f, 0.26f]);
                break;
            case "kajak":
                Hull(b, length, width, Plan.Pointed, 0.2f, -0.1f, false);
                b.Box(new Vector3(width * 0.65f, 0.08f, 0.8f), new Vector3(0, 0.25f, -0.1f), Trim);
                b.Beam(new Vector3(-1.0f, 0.34f, 0.2f), new Vector3(1.0f, 0.42f, 0.2f), 0.035f, Trim);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Box(new Vector3(0.34f, 0.18f, 0.03f), new Vector3(s * 1.1f, 0.38f + s * 0.045f, 0.2f), Hex(0xd9822b));
                break;
            case "waterfiets":
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                    b.Loft(new[] { Ring.Chamfer(-hl, 0.2f, 0.2f, -0.12f, 0.25f), Ring.Chamfer(hl - 0.5f, 0.2f, 0.2f, -0.12f, 0.25f), Ring.Chamfer(hl, 0.05f, 0.05f, 0.05f, 0.22f) }
                        .Select(r => new Ring(r.Z, r.Points.Select(p => p + new Vector2(s * (hw - 0.22f), 0)).ToArray())).ToArray(), (_, _) => (White, Surface.Paint));
                b.Box(new Vector3(width - 0.3f, 0.08f, length * 0.6f), new Vector3(0, 0.28f, -0.1f), Head);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                {
                    b.Box(new Vector3(0.45f, 0.1f, 0.45f), new Vector3(s * 0.33f, 0.52f, -0.3f), White, Surface.Paint);
                    b.Box(new Vector3(0.45f, 0.55f, 0.1f), new Vector3(s * 0.33f, 0.8f, -0.55f), White, Surface.Paint);
                }
                b.Cylinder(new Vector3(0, 0.2f, -hl * 0.7f), 0, 0.3f, width * 0.4f, 8, Trim);
                break;
            case "bijboot" or "roeiboot":
                Hull(b, length, width, id == "roeiboot" ? Plan.Sloop : Plan.Blunt, 0.42f, -0.15f, true);
                Thwarts(b, length, width, 0.3f, [-0.25f, 0.08f]);
                Oars(b, width, 0.46f, 0);
                break;
            case "rubberboot":
                Hull(b, length, width - 0.3f, Plan.Blunt, 0.3f, -0.15f, true, tubes: true);
                Thwarts(b, length, width - 0.4f, 0.26f, [-0.2f, 0.1f]);
                Outboard(b, -hl, 0.3f);
                break;
            case "sloep" or "politieboot":
                Hull(b, length, width, Plan.Sloop, 0.52f, -0.2f, true);
                Thwarts(b, length, width, 0.34f, [-0.34f, -0.18f]);
                b.Box(new Vector3(width * 0.5f, 0.55f, 0.45f), new Vector3(0, 0.4f, 0.2f), White, Surface.Paint);
                b.Box(new Vector3(width * 0.45f, 0.3f, 0.04f), new Vector3(0, 0.82f, 0.42f), Glass, Surface.Glass);
                Outboard(b, -hl, 0.4f);
                NavLights(b, length, width, 0.75f);
                if (id != "politieboot") break;
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                    b.Box(new Vector3(0.03f, 0.14f, length * 0.4f), new Vector3(s * (hw + 0.005f), 0.34f, -0.5f), Hex(0x1f4fa8));
                b.Box(new Vector3(0.06f, 0.9f, 0.06f), new Vector3(0, 1.0f, -0.6f), Chrome, Surface.Chrome);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                    b.Box(new Vector3(0.22f, 0.14f, 0.18f), new Vector3(s * 0.13f, 1.5f, -0.6f), Hex(0x1d55ff), s > 0 ? Surface.BeaconA : Surface.BeaconB);
                break;
            case "speedboot":
                Speedboat(b, length, width);
                break;
            case "zeilboot":
                Hull(b, length, width, Plan.Sloop, 0.5f, -0.25f, true);
                Thwarts(b, length, width, 0.34f, [-0.3f, -0.1f]);
                b.Box(new Vector3(0.09f, 5.6f, 0.09f), new Vector3(0, 2.85f, 0.4f), Wood);
                b.Beam(new Vector3(0, 1.1f, 0.4f), new Vector3(0, 1.1f, -length * 0.4f), 0.07f, Wood);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                {
                    b.Tri(new Vector3(0, 1.16f, 0.36f), new Vector3(0, 5.5f, 0.36f), new Vector3(0, 1.16f, -length * 0.38f), Vector3.Right * s, Head);
                    b.Tri(new Vector3(0, 0.8f, hl - 0.15f), new Vector3(0, 4.6f, 0.46f), new Vector3(0, 0.95f, 0.55f), Vector3.Right * s, Head);
                }
                NavLights(b, length, width, 0.72f);
                break;
            case "watertaxi":
                Hull(b, length, width, Plan.Sloop, 0.55f, -0.25f, false);
                Cabin(b, width * 0.72f, -hl * 0.6f, hl * 0.3f, 0.55f, 1.35f);
                b.Box(new Vector3(0.6f, 0.16f, 0.25f), new Vector3(0, 2.0f, -0.2f), Hex(0xf3d34a), Surface.Sign);
                NavLights(b, length, width, 0.8f);
                break;
            case "kajuitboot":
                Hull(b, length, width, Plan.Sloop, 0.65f, -0.3f, false);
                Cabin(b, width * 0.7f, -hl * 0.45f, hl * 0.35f, 0.66f, 1.2f);
                b.Box(new Vector3(width * 0.6f, 0.05f, length * 0.22f), new Vector3(0, 0.69f, -hl * 0.72f), Wood);
                NavLights(b, length, width, 0.95f);
                break;
            default: // rondvaartboot
                Hull(b, length, width, Plan.Long, 0.55f, -0.3f, false);
                Cabin(b, width * 0.86f, -hl * 0.72f, hl * 0.56f, 0.55f, 1.3f);
                if (!b.Far)
                    for (var z = -hl * 0.72f; z <= hl * 0.56f; z += 1.2f)
                        foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Box(new Vector3(0.05f, 0.75f, 0.08f), new Vector3(s * width * 0.43f, 1.33f, z), White, Surface.Paint);
                NavLights(b, length, width, 0.8f);
                break;
        }
        // the rudder under the stern follows the wheel
        if (!b.Far && length < 20)
        {
            b.Spin(Motion.Steer, new Vector3(0, 0, -length / 2));
            b.Box(new Vector3(0.06f, 0.7f, 0.42f), new Vector3(0, 0.05f, -length / 2 - 0.22f), MeshBuilder.Hex(0x3a3f44));
            b.Box(new Vector3(0.06f, 0.06f, 0.6f), new Vector3(0, 0.55f, -length / 2 + 0.1f), MeshBuilder.Hex(0x8a6a44));
            b.Still();
        }
    }

    /// <summary>
    /// What one sees through the canopy of the baked plane (game/js/cockpitlayout.js, vliegtuigLayout): the body is
    /// closed up to 1.65 m and open above that, there the floor, two seats one behind the other, panel and yoke come.
    /// The bubble of the baked helicopter has its own.
    /// </summary>
    public static MeshData PlaneCockpit()
    {
        var b = new MeshBuilder(false);
        Color floor = Hex(0x2b2e33), seat = Hex(0x6b4a34), dial = Hex(0xd9d6c6);
        b.Box(new Vector3(0.68f, 0.02f, 2.55f), new Vector3(0, 1.66f, 0.2f), floor);
        foreach (var z in (ReadOnlySpan<float>)[0.15f, -0.65f])
        {
            b.Box(new Vector3(0.42f, 0.07f, 0.4f), new Vector3(0, 1.71f, z), seat);
            b.Box(new Vector3(0.4f, 0.55f, 0.08f), new Vector3(0, 2.0f, z - 0.24f), seat);
        }
        b.Box(new Vector3(1.05f, 0.26f, 0.2f), new Vector3(0, 1.81f, 1.36f), Trim);
        foreach (var x in (ReadOnlySpan<float>)[-0.27f, -0.09f, 0.09f, 0.27f]) b.Cylinder(new Vector3(x, 1.85f, 1.25f), 2, 0.055f, 0.02f, 8, dial);
        b.Beam(new Vector3(0, 1.66f, 0.8f), new Vector3(0, 1.9f, 0.72f), 0.04f, Chrome);
        b.Box(new Vector3(0.3f, 0.05f, 0.05f), new Vector3(0, 1.92f, 0.71f), Trim);
        return b.Data;
    }

    public static void Plane(MeshBuilder b, float length, float span)
    {
        var hl = length / 2;
        b.Data.WheelRadius = 0.25f;
        const float axis = 1.35f;
        b.Loft([Ring.Chamfer(-hl, 0.06f, 0.08f, 1.45f, 1.7f), Ring.Chamfer(-1.2f, 0.42f, 0.46f, 0.95f, 1.9f, 0.2f), Ring.Chamfer(0.3f, 0.65f, 0.6f, 0.75f, 2.0f, 0.25f),
            Ring.Chamfer(hl - 1.2f, 0.6f, 0.52f, 0.85f, 1.75f, 0.2f), Ring.Chamfer(hl - 0.25f, 0.3f, 0.28f, 1.1f, 1.6f, 0.12f)], (_, _) => (White, Surface.Paint));
        b.Loft([Ring.Chamfer(0.1f, 0.58f, 0.52f, 1.85f, 2.3f), Ring.Chamfer(1.2f, 0.56f, 0.5f, 1.75f, 2.3f), Ring.Chamfer(2.0f, 0.5f, 0.42f, 1.6f, 1.78f)], (_, _) => (Glass, Surface.Glass));
        b.Paint(new Vector3(span, 0.13f, 1.45f), new Vector3(0, 2.36f, 0.6f));
        b.Paint(new Vector3(span * 0.34f, 0.09f, 0.85f), new Vector3(0, 1.62f, -hl + 0.55f));
        b.Loft([Ring.Chamfer(-hl, 0.05f, 0.05f, 1.6f, 3.1f, 0.01f), Ring.Chamfer(-hl + 0.5f, 0.06f, 0.06f, 1.6f, 3.1f, 0.01f), Ring.Chamfer(-hl + 1.5f, 0.06f, 0.06f, 1.6f, 1.95f, 0.01f)], (_, _) => (new Color(0.8f, 0.8f, 0.8f), Surface.Paint));
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Beam(new Vector3(s * 0.55f, 1.05f, 0.6f), new Vector3(s * span * 0.28f, 2.32f, 0.6f), 0.08f, Chrome, Surface.Chrome);
            b.Beam(new Vector3(s * 0.45f, 0.95f, 0.3f), new Vector3(s * 1.0f, 0.25f, 0.3f), 0.09f, Chrome, Surface.Chrome);
            b.Wheel(s * 1.05f, 0.25f, 0.3f, 0.25f, 0.16f);
            b.Box(new Vector3(0.12f, 0.1f, 0.18f), new Vector3(s * (span / 2 + 0.04f), 2.36f, 0.7f), s > 0 ? NavRed : NavGreen, Surface.NavLamp);
        }
        b.Beam(new Vector3(0, 1.0f, hl - 1.0f), new Vector3(0, 0.25f, hl - 0.9f), 0.08f, Chrome, Surface.Chrome);
        b.Wheel(0, 0.25f, hl - 0.9f, 0.25f, 0.14f, steered: true);
        b.Box(new Vector3(0.1f, 0.1f, 0.08f), new Vector3(0, 3.14f, -hl + 0.25f), Head, Surface.BeaconA);
        var hub = new Vector3(0, axis, hl - 0.12f);
        b.Cylinder(hub, 2, 0.16f, 0.3f, 8, Trim, endRadius: 0.03f);
        b.Spin(Motion.RotorForward, hub);
        b.Box(new Vector3(2.1f, 0.14f, 0.05f), hub, Trim);
        b.Still();
    }

    public static void Helicopter(MeshBuilder b, float length, float width)
    {
        var hl = length / 2;
        b.Loft([Ring.Chamfer(-0.9f, 0.45f, 0.5f, 1.1f, 2.2f, 0.25f), Ring.Chamfer(0.3f, width / 2 - 0.2f, width / 2 - 0.25f, 0.65f, 2.35f, 0.35f), Ring.Chamfer(1.6f, width / 2 - 0.25f, width / 2 - 0.35f, 0.65f, 2.15f, 0.35f)],
            (_, _) => (White, Surface.Paint), capEnd: false);
        b.Loft([Ring.Chamfer(1.6f, width / 2 - 0.25f, width / 2 - 0.35f, 0.65f, 2.15f, 0.35f), Ring.Chamfer(2.7f, 0.4f, 0.32f, 0.85f, 1.55f, 0.2f)], (_, _) => (Glass, Surface.Glass), capStart: false);
        b.Loft([Ring.Chamfer(-hl, 0.08f, 0.1f, 1.8f, 2.05f), Ring.Chamfer(-0.85f, 0.26f, 0.3f, 1.55f, 2.15f, 0.1f)], (_, _) => (White, Surface.Paint));
        b.Paint(new Vector3(0.08f, 1.2f, 0.55f), new Vector3(0, 2.4f, -hl + 0.2f), 0.8f);
        b.Paint(new Vector3(1.4f, 0.06f, 0.4f), new Vector3(0, 1.95f, -hl + 0.9f), 0.8f);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Beam(new Vector3(s * 0.95f, 0.08f, -0.7f), new Vector3(s * 0.95f, 0.08f, 1.9f), 0.1f, Trim);
            foreach (var z in (ReadOnlySpan<float>)[0, 1.3f]) b.Beam(new Vector3(s * 0.95f, 0.08f, z), new Vector3(s * 0.6f, 0.8f, z), 0.08f, Chrome, Surface.Chrome);
            b.Box(new Vector3(0.1f, 0.1f, 0.14f), new Vector3(s * (width / 2 - 0.15f), 1.2f, 0.3f), s > 0 ? NavRed : NavGreen, Surface.NavLamp);
        }
        b.Box(new Vector3(0.3f, 0.12f, 0.12f), new Vector3(0, 0.75f, 2.4f), Head, Surface.HeadLamp);
        b.Box(new Vector3(0.12f, 0.1f, 0.12f), new Vector3(0, 3.06f, -hl + 0.2f), NavRed, Surface.BeaconA);
        var mast = new Vector3(0, 2.75f, 0.35f);
        b.Cylinder(mast - new Vector3(0, 0.22f, 0), 1, 0.1f, 0.44f, 6, Trim);
        b.Spin(Motion.RotorUp, mast);
        b.Box(new Vector3(8.4f, 0.05f, 0.24f), mast, Trim);
        if (!b.Far) b.Box(new Vector3(0.24f, 0.05f, 8.4f), mast + new Vector3(0, 0.01f, 0), Trim);
        // the tail rotor turns on the X axis, like a wheel
        var tail = new Vector3(0.18f, 2.0f, -hl + 0.15f);
        b.Spin(Motion.Wheel, tail);
        b.Box(new Vector3(0.04f, 1.4f, 0.12f), tail, Trim);
        if (!b.Far) b.Box(new Vector3(0.04f, 0.12f, 1.4f), tail, Trim);
        b.Still();
    }
}
