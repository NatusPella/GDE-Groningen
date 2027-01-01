using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

public enum PanelKind { Bonnet, Boot }

/// <summary>
/// The bonnet and the hatch of a model as parts of their own, for the models with doors built in. Shut, the model is
/// untouched; otherwise the panel turns about its hinge or is gone, with the engine bay or the boot under it.
/// Engine-free.
/// </summary>
internal static class PanelShapes
{
    private static readonly Color Bay = Hex(0x1d1f22), Block = Hex(0x5b5f66), Cover = Hex(0x2a2d31), Can = Hex(0xcfd3d6), Mat = Hex(0x2b2e33);

    // hinges in (y, z): the bonnet at the foot of the windscreen, the hatch at the roof
    private static readonly Vector3 BonnetHinge = new(0, 0.93f, 0.93f), BootHinge = new(0, 1.34f, -1.11f);

    private static bool Inside(Vector3 v, PanelKind kind) => kind == PanelKind.Bonnet
        ? v.Z > 0.855f && v.Z < 1.83f && v.Y > 0.735f && v.Y < 0.96f && MathF.Abs(v.X) < 0.67f
        : MathF.Abs(v.X) < 0.63f && v.Y < 1.37f && v.Z < -1.04f && v.Y > 0.92f
            || MathF.Abs(v.X) < 0.485f && v.Z < -1.62f && v.Y > 0.685f && v.Y < 0.96f;

    private static bool Part(MeshData data, int i, PanelKind kind) =>
        (int)data.Uv[i].X / 32 % 16 == (int)Motion.Static && Inside(data.Vertices[i], kind) && Inside(data.Vertices[i + 1], kind) && Inside(data.Vertices[i + 2], kind)
        // the pillars beside the rear window face sideways and stay on the body
        && (kind == PanelKind.Bonnet || MathF.Abs(data.Normals[i].X) < 0.65f && OfHatch(data, i));

    // bodywork, the rear window and the strip over it; the headrests and lamps behind it stay in the car
    private static bool OfHatch(MeshData data, int i)
    {
        var surface = (int)data.Uv[i].X % 32;
        var colour = data.Colors[i];
        return surface == 0 || colour.A < 0.99f || data.Vertices[i].Y > 1.28f && colour.R < 0.15f && colour.G < 0.15f;
    }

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
    public static MeshData Panel(MeshData data, PanelKind kind)
    {
        var result = new MeshData { WheelRadius = data.WheelRadius };
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
            if (Part(data, i, kind)) Take(result, data, i);
        return result;
    }

    private static float Angle(PanelKind kind, PanelState state) => kind == PanelKind.Bonnet
        ? state == PanelState.Open ? -0.9f : -0.38f
        : state == PanelState.Open ? 1.25f : 0.3f;

    /// <summary>How the panel stands in this state: turned about its hinge, and askew when a crash sprung it.</summary>
    public static Transform3D Turned(PanelKind kind, PanelState state)
    {
        var hinge = kind == PanelKind.Bonnet ? BonnetHinge : BootHinge;
        var basis = new Basis(Vector3.Right, Angle(kind, state));
        if (state == PanelState.Sprung) basis = new Basis(Vector3.Back, 0.06f) * basis;
        return new Transform3D(basis, hinge - basis * hinge);
    }

    /// <summary>The model with its panels as the code of <see cref="VehiclePanels"/> says.</summary>
    public static MeshData Apply(MeshData data, int code)
    {
        if (code == 0) return data;
        var (bonnet, boot) = VehiclePanels.Of(code);
        var result = new MeshData { WheelRadius = data.WheelRadius };
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            var kind = Part(data, i, PanelKind.Bonnet) ? PanelKind.Bonnet : Part(data, i, PanelKind.Boot) ? PanelKind.Boot : (PanelKind?)null;
            var state = kind == PanelKind.Bonnet ? bonnet : kind == PanelKind.Boot ? boot : PanelState.Shut;
            if (state == PanelState.Shut) Take(result, data, i);
            else if (state != PanelState.Off) Take(result, data, i, Turned(kind!.Value, state));
        }
        var under = new MeshBuilder(false);
        if (bonnet != PanelState.Shut) EngineBay(under);
        if (boot != PanelState.Shut) BootSpace(under);
        result.Add(under.Data);
        return result;
    }

    private static void EngineBay(MeshBuilder b)
    {
        b.Box(new Vector3(1.14f, 0.03f, 0.84f), new Vector3(0, 0.5f, 1.34f), Bay);
        b.Box(new Vector3(1.22f, 0.4f, 0.03f), new Vector3(0, 0.71f, 0.93f), Bay);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Box(new Vector3(0.03f, 0.26f, 0.82f), new Vector3(s * 0.57f, 0.63f, 1.34f), Bay);
        // the radiator at the front, the engine with its cover, the battery and the washer bottle
        b.Box(new Vector3(0.86f, 0.22f, 0.05f), new Vector3(0, 0.62f, 1.7f), Cover);
        b.Box(new Vector3(0.52f, 0.2f, 0.44f), new Vector3(-0.06f, 0.62f, 1.3f), Block);
        b.Box(new Vector3(0.42f, 0.06f, 0.34f), new Vector3(-0.06f, 0.75f, 1.3f), Cover);
        b.Box(new Vector3(0.18f, 0.18f, 0.24f), new Vector3(0.38f, 0.61f, 1.13f), Cover);
        b.Box(new Vector3(0.13f, 0.13f, 0.15f), new Vector3(-0.41f, 0.62f, 1.1f), Can);
        b.Box(new Vector3(0.1f, 0.07f, 0.4f), new Vector3(0.22f, 0.76f, 1.42f), Block);
    }

    private static void BootSpace(MeshBuilder b)
    {
        b.Box(new Vector3(1.14f, 0.03f, 0.76f), new Vector3(0, 0.68f, -1.43f), Mat);
        b.Box(new Vector3(0.96f, 0.05f, 0.06f), new Vector3(0, 0.69f, -1.82f), Cover);
        b.Box(new Vector3(1.16f, 0.3f, 0.04f), new Vector3(0, 0.83f, -1.06f), Mat);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Box(new Vector3(0.03f, 0.22f, 0.6f), new Vector3(s * 0.55f, 0.8f, -1.36f), Mat);
    }
}
