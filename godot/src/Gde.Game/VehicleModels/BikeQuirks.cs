using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Old student bikes are never quite whole (game/js/studentenfiets.js): a bent front mudguard, a missing lamp or the
/// blue tyres of a cheap rental. Which bike has what follows from its number, so every player sees the same one.
/// </summary>
internal sealed class BikeQuirks
{
    private const int Room = 32;
    private readonly MultiMesh _fender, _lamp, _tyres;

    public BikeQuirks(Node parent)
    {
        _fender = Batch(parent, new BoxMesh { Size = new Vector3(0.07f, 0.02f, 0.34f), Material = Paint(new Color("6e7276")) }, Room);
        _lamp = Batch(parent, new BoxMesh { Size = new Vector3(0.09f, 0.09f, 0.05f), Material = Paint(new Color("101012")) }, Room);
        _tyres = Batch(parent, new TorusMesh { InnerRadius = 0.29f, OuterRadius = 0.345f, Rings = 16, RingSegments = 6, Material = Paint(new Color("2f6fb0")) }, Room * 2);
    }

    private static StandardMaterial3D Paint(Color colour) => new() { AlbedoColor = colour, Roughness = 0.8f };

    private static MultiMesh Batch(Node parent, Mesh mesh, int count)
    {
        var batch = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = count, VisibleInstanceCount = 0 };
        parent.AddChild(new MultiMeshInstance3D { Multimesh = batch, CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)) });
        return batch;
    }

    public void Begin() => (_fender.VisibleInstanceCount, _lamp.VisibleInstanceCount, _tyres.VisibleInstanceCount) = (0, 0, 0);

    private static void Add(MultiMesh batch, in Transform3D pose)
    {
        var at = batch.VisibleInstanceCount;
        if (at >= batch.InstanceCount) return;
        batch.SetInstanceTransform(at, pose);
        batch.VisibleInstanceCount = at + 1;
    }

    public void Add(long id, in Transform3D pose)
    {
        var bits = (uint)(id * 2654435761L >> 7);
        // at least one thing is wrong, else it is just a bike
        var (fender, lamp, blue) = (bits % 10 < 5, bits / 10 % 10 < 4, bits / 100 % 10 < 2);
        if (!fender && !lamp && !blue) fender = true;
        if (fender) Add(_fender, pose * new Transform3D(new Basis(Vector3.Back, 0.45f), new Vector3(0.05f, 0.69f, 0.56f)));
        if (lamp) Add(_lamp, pose * new Transform3D(Basis.Identity, new Vector3(0, 0.82f, 0.62f)));
        if (!blue) return;
        foreach (var z in (ReadOnlySpan<float>)[-0.55f, 0.55f])
            Add(_tyres, pose * new Transform3D(new Basis(Vector3.Back, Mathf.Pi / 2), new Vector3(0, 0.345f, z)));
    }
}
