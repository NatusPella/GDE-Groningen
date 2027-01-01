using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

public enum PanelKind { Bonnet, Boot }

/// <summary>
/// Where the bonnet and boot of one model are, in the frame of the mesh: the box the bonnet lies in, the rear window
/// from its foot to its head, and whether the boot is a hatch with that window or a lid on a long deck.
/// </summary>
internal sealed record PanelPlan(float Half, float Belt, float Nose, float Tail, float Cowl, float FootZ, float FootY, float HeadZ, float HeadY, bool Hatch, bool Authored)
{
    /// <summary>How far in from the skin a lid ends; a model with a wide bonnet or tail needs less.</summary>
    public float BonnetIn { get; init; } = 0.15f;
    public float BootIn { get; init; } = 0.19f;
    /// <summary>How far behind the nose the bonnet ends, and how much a lid has to face up to be one.</summary>
    public float NoseIn { get; init; } = 0.19f;
    public float LidUp { get; init; } = 0.5f;

    // the numbers the Escapade was drawn with, which the other models are measured against
    private static readonly PanelPlan Escapade = new(0.82f, 0.94f, 2.02f, -2.23f, 0.93f, -1.49f, 0.98f, -1.11f, 1.33f, true, true);

    public static PanelPlan Of(VehicleSpec spec, MeshData data)
    {
        if (!BodyMeasure.Car(spec.Id)) return Escapade;
        var m = BodyMeasure.Of(data);
        var plan = new PanelPlan(m.Half, m.Glass.Belt, m.Nose, m.Tail, m.Screen.FootZ, m.Window.FootZ, m.Window.FootY, m.Window.HeadZ, m.Window.HeadY,
            // behind the window of a saloon lies a deck, with a lid of its own
            m.Window.FootZ - m.Tail < 0.63f, false);
        // a saloon lid goes down the sloping back to the lamps and reaches nearly to the sides
        if (!plan.Hatch) plan = plan with { BootIn = 0.12f, LidUp = 0.3f };
        while (plan.BonnetIn > 0.04f && PanelShapes.Panel(plan, data, PanelKind.Bonnet).Triangles < 8) plan = plan with { BonnetIn = plan.BonnetIn - 0.05f };
        while (plan.BootIn > 0.04f && PanelShapes.Panel(plan, data, PanelKind.Boot).Triangles < 8) plan = plan with { BootIn = plan.BootIn - 0.05f };
        // a boxy tail has a wide window: a hatch without it is no more than the rail above it
        while (plan.Hatch && plan.BootIn > 0.04f && PanelShapes.LeavesWindow(plan, data)) plan = plan with { BootIn = plan.BootIn - 0.05f };
        // a long sloping nose: a bonnet of the usual box would be no more than a strip down the middle
        if (!plan.Hatch && PanelShapes.Panel(plan, data, PanelKind.Bonnet).Triangles < 30) plan = plan with { BonnetIn = 0.08f, NoseIn = 0.14f };
        return plan;
    }
}

/// <summary>
/// The bonnet and the hatch of a model as parts of their own, for the models with doors built in. Shut, the model is
/// untouched; otherwise the panel turns about its hinge or is gone, with the engine bay or the boot under it.
/// Engine-free.
/// </summary>
internal static class PanelShapes
{
    private static readonly Color Bay = Hex(0x1d1f22), Block = Hex(0x5b5f66), Cover = Hex(0x2a2d31), Can = Hex(0xcfd3d6), Mat = Hex(0x33373d), Cap = Hex(0xc9a227), Seat = Hex(0x424f5d);

    private static Vector3 Hinge(PanelPlan p, PanelKind kind) => kind == PanelKind.Bonnet ? new Vector3(0, p.Belt - 0.01f, p.Cowl)
        : p.Hatch ? new Vector3(0, p.HeadY + 0.01f, p.HeadZ) : new Vector3(0, p.FootY, p.FootZ);

    private static bool Inside(PanelPlan p, Vector3 v, PanelKind kind)
    {
        var x = MathF.Abs(v.X);
        // a measured nose may slope further down than that of the Escapade
        if (kind == PanelKind.Bonnet) return v.Z > p.Cowl - 0.075f && v.Z < p.Nose - p.NoseIn && v.Y > p.Belt - (p.Authored ? 0.205f : 0.31f) && v.Y < p.Belt + 0.02f && x < p.Half - p.BonnetIn;
        if (!p.Hatch) return x < p.Half - p.BootIn + 0.02f && v.Z < p.FootZ + 0.02f && v.Y > p.Belt - 0.22f && v.Y < p.FootY + 0.04f;
        return x < p.Half - p.BootIn && v.Y < p.HeadY + 0.04f && v.Z < p.HeadZ + 0.07f && v.Y > p.Belt - 0.02f
            || x < p.Half - p.BootIn - 0.145f && v.Z < p.FootZ - 0.13f && v.Y > p.Belt - 0.255f && v.Y < p.Belt + 0.02f;
    }

    // what is fixed on a hatch goes up with it: the spoiler on its roof edge and a lamp strip across its back
    private static bool Fitted(PanelPlan p, MeshData data, int i)
    {
        if (p.Authored || !p.Hatch || (int)data.Uv[i].X / 32 % 16 != (int)Motion.Static || (int)data.Uv[i].X % 32 == (int)VehicleModels.Surface.Paint || data.Colors[i].A < 0.99f) return false;
        Vector3 a = data.Vertices[i], b = data.Vertices[i + 1], c = data.Vertices[i + 2];
        var low = MathF.Min(a.Y, MathF.Min(b.Y, c.Y));
        return MathF.Max(a.Z, MathF.Max(b.Z, c.Z)) < p.FootZ - 0.05f && low > p.Belt - 0.28f && (low > p.Belt - 0.03f || MathF.Abs(a.X + b.X + c.X) < 0.9f);
    }

    private static bool Part(PanelPlan p, MeshData data, int i, PanelKind kind) =>
        kind == PanelKind.Boot && Fitted(p, data, i) ||
        (int)data.Uv[i].X / 32 % 16 == (int)Motion.Static && Inside(p, data.Vertices[i], kind) && Inside(p, data.Vertices[i + 1], kind) && Inside(p, data.Vertices[i + 2], kind)
        // the pillars beside the rear window face sideways and stay on the body
        // on a measured model only what faces up is bonnet or lid, not the grille under its edge
        && (p.Authored || kind == PanelKind.Boot && p.Hatch || data.Normals[i].Y > (kind == PanelKind.Bonnet ? 0.35f : p.LidUp))
        && (kind == PanelKind.Bonnet || MathF.Abs(data.Normals[i].X) < 0.65f && OfHatch(p, data, i));

    /// <summary>Glass that looks back and is not part of the hatch yet.</summary>
    internal static bool LeavesWindow(PanelPlan p, MeshData data)
    {
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
            if (data.Colors[i].A < 0.99f && data.Normals[i].Z < -0.5f && data.Vertices[i].Y > p.Belt - 0.02f && data.Vertices[i].Z < p.HeadZ + 0.07f && !Part(p, data, i, PanelKind.Boot))
                return true;
        return false;
    }

    // bodywork, the rear window and the strip over it; the headrests and lamps behind it stay in the car
    private static bool OfHatch(PanelPlan p, MeshData data, int i)
    {
        var surface = (int)data.Uv[i].X % 32;
        var colour = data.Colors[i];
        // the white of a police car is not tinted paint, so its deck counts by its colour
        return surface == 0 || IsLivery(data, i) || colour.A < 0.99f || data.Vertices[i].Y > p.HeadY - 0.05f && colour.R < 0.15f && colour.G < 0.15f;
    }

    private static bool IsLivery(MeshData data, int i) =>
        (int)data.Uv[i].X % 32 == (int)VehicleModels.Surface.Matte && data.Colors[i].R > 0.8f && data.Colors[i].G > 0.8f && data.Colors[i].B > 0.8f;

    private static void Take(MeshData into, MeshData from, int i, Transform3D? turn = null)
    {
        for (var k = i; k < i + 3; k++)
        {
            into.Vertices.Add(turn is { } t ? t * from.Vertices[k] : from.Vertices[k]);
            into.Normals.Add(turn is { } n ? n.Basis * from.Normals[k] : from.Normals[k]);
            into.Colors.Add(from.Colors[k]);
            into.Uv.Add(from.Uv[k]);
            into.Uv2.Add(from.Uv2[k]);
        }
    }

    /// <summary>The panel by itself, as it sits on the shut car.</summary>
    public static MeshData Panel(PanelPlan plan, MeshData data, PanelKind kind)
    {
        var result = new MeshData { WheelRadius = data.WheelRadius };
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
            if (Part(plan, data, i, kind)) Take(result, data, i);
        return result;
    }

    private static float Angle(PanelKind kind, PanelState state) => kind == PanelKind.Bonnet
        ? state == PanelState.Open ? -0.9f : -0.38f
        : state == PanelState.Open ? 1.15f : 0.3f;


    /// <summary>The panel with a body to it, for when it does not sit shut: a painted edge all round and a lining under it.</summary>
    public static MeshData Solid(PanelPlan plan, MeshData data, PanelKind kind)
    {
        var panel = Panel(plan, data, kind);
        var up = kind == PanelKind.Bonnet ? Vector3.Up : new Vector3(0, 1, -1).Normalized();
        static Vector3I Key(Vector3 v) => new((int)MathF.Round(v.X * 250), (int)MathF.Round(v.Y * 250), (int)MathF.Round(v.Z * 250));
        var normals = new Dictionary<Vector3I, Vector3>();
        var edges = new Dictionary<(Vector3I, Vector3I), (Vector3 A, Vector3 B, Vector3 Middle, int Count)>();
        var painted = new List<int>();
        var middle = Vector3.Zero;
        for (var i = 0; i + 2 < panel.Vertices.Count; i += 3)
        {
            // only the outer bodywork: glass stays see-through, and the spoiler strip has faces of its own
            if ((int)panel.Uv[i].X % 32 != (int)VehicleModels.Surface.Paint && !IsLivery(panel, i) || panel.Colors[i].A < 0.99f || panel.Normals[i].Dot(up) <= 0.1f) continue;
            painted.Add(i);
            var centre = (panel.Vertices[i] + panel.Vertices[i + 1] + panel.Vertices[i + 2]) / 3;
            for (var k = 0; k < 3; k++)
            {
                Vector3 a = panel.Vertices[i + k], b = panel.Vertices[i + (k + 1) % 3];
                Vector3I from = Key(a), to = Key(b);
                normals[from] = normals.GetValueOrDefault(from) + panel.Normals[i];
                var key = from < to ? (from, to) : (to, from);
                edges[key] = (a, b, centre, edges.GetValueOrDefault(key).Count + 1);
            }
        }
        // the lower part of a tailgate is a box of its own, the top and a bonnet are thinner
        Vector3 Under(Vector3 v) => v - normals.GetValueOrDefault(Key(v)).Normalized() * (kind == PanelKind.Bonnet ? 0.045f : v.Y < plan.Belt + 0.08f && plan.Hatch ? 0.12f : 0.06f);
        var solid = new MeshBuilder(false);
        var paint = painted.Count > 0 ? panel.Colors[painted[0]] : Colors.White;
        var finish = painted.Count > 0 ? (VehicleModels.Surface)((int)panel.Uv[painted[0]].X % 32) : VehicleModels.Surface.Paint;
        foreach (var i in painted)
        {
            Vector3 a = panel.Vertices[i], b = panel.Vertices[i + 1], c = panel.Vertices[i + 2];
            solid.Tri(Under(a), Under(b), Under(c), -panel.Normals[i], Mat);
        }
        foreach (var e in edges.Values)
            if (e.Count == 1)
                solid.Quad(e.A, e.B, Under(e.B), Under(e.A), (e.A + e.B) / 2 - e.Middle, paint, finish);
        panel.Add(solid.Data);
        return panel;
    }

    /// <summary>How the panel stands in this state: turned about its hinge, and askew when a crash sprung it.</summary>
    public static Transform3D Turned(PanelPlan plan, PanelKind kind, PanelState state)
    {
        var hinge = Hinge(plan, kind);
        var basis = new Basis(Vector3.Right, Angle(kind, state));
        if (state == PanelState.Sprung) basis = new Basis(Vector3.Back, 0.06f) * basis;
        return new Transform3D(basis, hinge - basis * hinge);
    }

    /// <summary>The model with its panels as the code of <see cref="VehiclePanels"/> says.</summary>
    public static MeshData Apply(PanelPlan plan, MeshData data, int code)
    {
        if (code == 0) return data;
        var (bonnet, boot) = VehiclePanels.Of(code);
        var result = new MeshData { WheelRadius = data.WheelRadius };
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            var kind = Part(plan, data, i, PanelKind.Bonnet) ? PanelKind.Bonnet : Part(plan, data, i, PanelKind.Boot) ? PanelKind.Boot : (PanelKind?)null;
            var state = kind == PanelKind.Bonnet ? bonnet : kind == PanelKind.Boot ? boot : PanelState.Shut;
            if (state == PanelState.Shut) Take(result, data, i);
        }
        // with the hatch away the tips at the back of the rear quarters would stick out above the opening
        if (boot != PanelState.Shut)
            for (var k = 0; k < result.Vertices.Count; k++)
            {
                var v = result.Vertices[k];
                if (v.Z < plan.FootZ - 0.01f && v.Y > plan.Belt - 0.025f && MathF.Abs(v.X) > plan.Half - 0.37f && (int)result.Uv[k].X == (int)VehicleModels.Surface.Paint)
                    result.Vertices[k] = new Vector3(v.X, plan.Belt - 0.025f, v.Z);
            }
        foreach (var (kind, state) in ((PanelKind, PanelState)[])[(PanelKind.Bonnet, bonnet), (PanelKind.Boot, boot)])
        {
            if (state is PanelState.Shut or PanelState.Off) continue;
            var solid = Solid(plan, data, kind);
            if (kind == PanelKind.Boot && state == PanelState.Open && plan.Hatch) Straighten(plan, solid);
            var turn = Turned(plan, kind, state);
            for (var i = 0; i + 2 < solid.Vertices.Count; i += 3) Take(result, solid, i, turn);
        }
        var under = new MeshBuilder(false);
        // what lies under them is drawn on the Escapade and stretched to the model
        if (bonnet != PanelState.Shut)
        {
            var z = (plan.Nose - 0.29f - plan.Cowl) / (1.73f - 0.93f);
            Stretch(under.Data, Built(EngineBay), new Vector3((plan.Half - 0.25f) / 0.57f, 1, z), new Vector3(0, plan.Belt - 0.94f, plan.Cowl - 0.93f * z));
        }
        if (boot != PanelState.Shut)
        {
            float back = plan.Tail + 0.4f, fore = (plan.Hatch ? plan.HeadZ : plan.FootZ) + 0.05f, z = (fore - back) / (1.83f - 1.06f);
            Stretch(under.Data, Built(BootSpace), new Vector3((plan.Half - 0.25f) / 0.57f, 1, z), new Vector3(0, plan.Belt - 0.94f, back + 1.83f * z));
        }
        // the two struts that hold the hatch up
        if (boot == PanelState.Open && plan.Hatch)
            foreach (var side in (ReadOnlySpan<float>)[-1, 1])
                under.Beam(new Vector3(side * (plan.Half - 0.3f), plan.Belt - 0.06f, plan.HeadZ - 0.09f),
                    Turned(plan, PanelKind.Boot, boot) * new Vector3(side * (plan.Half - 0.36f), plan.Belt - 0.01f, plan.HeadZ - 0.29f), 0.028f, Can);
        result.Add(under.Data);
        return result;
    }

    // Shut, the tail of the hatch lies as a shelf behind the window; raised that reads as a bent strip. Raised, the
    // shelf runs on in the line of the window and the back of it hangs down as the lip of a tailgate.
    private static void Straighten(PanelPlan plan, MeshData lid)
    {
        var at = new Vector3(0, plan.Belt + 0.04f, plan.FootZ);
        var bend = new Basis(Vector3.Right, -0.6f);
        for (var i = 0; i < lid.Vertices.Count; i++)
        {
            if (lid.Vertices[i].Z >= at.Z) continue;
            lid.Vertices[i] = at + bend * (lid.Vertices[i] - at);
            lid.Normals[i] = bend * lid.Normals[i];
        }
    }

    private static void Stretch(MeshData into, MeshData from, Vector3 scale, Vector3 move)
    {
        for (var i = 0; i < from.Vertices.Count; i++)
        {
            into.Vertices.Add(from.Vertices[i] * scale + move);
            into.Normals.Add((from.Normals[i] / scale).Normalized());
            into.Colors.Add(from.Colors[i]);
            into.Uv.Add(from.Uv[i]);
            into.Uv2.Add(from.Uv2[i]);
        }
    }

    private static MeshData Built(Action<MeshBuilder> draw)
    {
        var b = new MeshBuilder(false);
        draw(b);
        return b.Data;
    }

    private static void EngineBay(MeshBuilder b)
    {
        b.Box(new Vector3(1.14f, 0.03f, 0.84f), new Vector3(0, 0.5f, 1.34f), Bay);
        b.Box(new Vector3(1.22f, 0.4f, 0.03f), new Vector3(0, 0.71f, 0.93f), Bay);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Box(new Vector3(0.03f, 0.26f, 0.82f), new Vector3(s * 0.57f, 0.63f, 1.34f), Bay);
            // the painted channel the bonnet closes on, and the suspension turrets
            b.Paint(new Vector3(0.07f, 0.025f, 0.74f), new Vector3(s * 0.545f, 0.745f, 1.34f), 0.75f);
            b.Cylinder(new Vector3(s * 0.43f, 0.66f, 1.36f), 1, 0.1f, 0.12f, 8, Block);
            b.Cylinder(new Vector3(s * 0.43f, 0.73f, 1.36f), 1, 0.035f, 0.03f, 6, Can);
        }
        // the brace along the bulkhead, and the radiator at the front with its filler cap
        b.Box(new Vector3(1.08f, 0.05f, 0.08f), new Vector3(0, 0.79f, 0.99f), Cover);
        b.Box(new Vector3(0.86f, 0.22f, 0.05f), new Vector3(0, 0.62f, 1.7f), Cover);
        b.Box(new Vector3(0.9f, 0.04f, 0.09f), new Vector3(0, 0.74f, 1.7f), Block);
        b.Cylinder(new Vector3(0.24f, 0.775f, 1.7f), 1, 0.035f, 0.03f, 6, Cap);
        // the engine with its ribbed cover and oil cap
        b.Box(new Vector3(0.52f, 0.2f, 0.44f), new Vector3(-0.06f, 0.6f, 1.31f), Block);
        b.Box(new Vector3(0.44f, 0.06f, 0.36f), new Vector3(-0.06f, 0.73f, 1.31f), Cover);
        foreach (var x in (ReadOnlySpan<float>)[-0.17f, -0.06f, 0.05f]) b.Box(new Vector3(0.04f, 0.025f, 0.3f), new Vector3(x, 0.77f, 1.31f), Block);
        b.Cylinder(new Vector3(0.11f, 0.775f, 1.4f), 1, 0.04f, 0.04f, 6, Cap);
        // the air filter with its hose, the battery with its poles, the washer bottle
        b.Box(new Vector3(0.18f, 0.16f, 0.26f), new Vector3(0.33f, 0.62f, 1.13f), Cover);
        b.Beam(new Vector3(0.3f, 0.71f, 1.13f), new Vector3(0.06f, 0.75f, 1.22f), 0.07f, Cover);
        b.Box(new Vector3(0.16f, 0.14f, 0.2f), new Vector3(-0.41f, 0.62f, 1.11f), Bay);
        foreach (var z in (ReadOnlySpan<float>)[1.05f, 1.17f]) b.Box(new Vector3(0.035f, 0.04f, 0.035f), new Vector3(-0.41f, 0.71f, z), z < 1.1f ? Cap : Can);
        b.Box(new Vector3(0.11f, 0.12f, 0.13f), new Vector3(-0.42f, 0.66f, 1.6f), Can);
    }

    private static void BootSpace(MeshBuilder b)
    {
        // a floor of carpet with the lid over the spare wheel let into it
        b.Box(new Vector3(1.14f, 0.03f, 0.76f), new Vector3(0, 0.68f, -1.43f), Mat);
        b.Box(new Vector3(0.74f, 0.012f, 0.52f), new Vector3(0, 0.7f, -1.46f), Cover);
        b.Box(new Vector3(0.14f, 0.012f, 0.03f), new Vector3(0, 0.71f, -1.66f), Can);
        // the sill one loads over, with its catch
        b.Paint(new Vector3(0.96f, 0.035f, 0.07f), new Vector3(0, 0.695f, -1.83f), 0.85f);
        b.Box(new Vector3(0.09f, 0.02f, 0.04f), new Vector3(0, 0.72f, -1.82f), Can);
        // the back of the rear seat in two parts, under the parcel shelf
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Box(new Vector3(0.54f, 0.24f, 0.06f), new Vector3(s * 0.285f, 0.81f, -1.08f), Seat);
            // trim along the side with the wheel arch under it
            b.Box(new Vector3(0.03f, 0.2f, 0.6f), new Vector3(s * 0.55f, 0.8f, -1.36f), Mat);
            b.Box(new Vector3(0.14f, 0.11f, 0.34f), new Vector3(s * 0.47f, 0.745f, -1.24f), Cover);
        }
        b.Box(new Vector3(1.16f, 0.025f, 0.18f), new Vector3(0, 0.955f, -1.14f), Cover);
    }
}
