using Gde.Activities;
using Godot;

namespace Gde.Game.Activities;

/// <summary>The few things of a running game that stand in the world: next checkpoint, golf hole and carbid field.</summary>
public sealed partial class ActivityProps : Node3D
{
    private const double FieldX = 1683.9, FieldY = -4025.98, FieldRot = -1.5875; // as in CarbidRun.cs
    private readonly List<MeshInstance3D> _pool = [];
    private int _used;
    private double _originX, _originY;
    private static readonly Color Checkpoint = new(1f, 0.75f, 0.1f, 0.4f), Flag = new(0.85f, 0.15f, 0.1f),
        Ball = new(1, 1, 1), Straw = new(0.8f, 0.7f, 0.35f), Drum = new(0.15f, 0.3f, 0.7f), Doll = new(0.7f, 0.4f, 0.2f);

    private readonly BoxMesh _box = new() { Size = Vector3.One };
    private readonly Dictionary<Color, StandardMaterial3D> _materials = [];

    public void Show(ActivityRun? run, ActivityData data, double originX, double originY)
    {
        (_originX, _originY, _used) = (originX, originY, 0);
        switch (run)
        {
            case CheckpointRun { Next: { } next }:
                Put(next.X, next.Y, 15, new Vector3(1.5f, 30, 1.5f), Checkpoint);
                break;
            case GolfRun golf when ActivityCourse.Hole(data, golf) is { } hole:
                var lie = golf.Strokes == 0 ? hole.Tee : golf.Lie;
                Put(hole.Target.X, hole.Target.Y, 1.2, new Vector3(0.08f, 2.4f, 0.08f), Ball);
                Put(hole.Target.X, hole.Target.Y, 2.2, new Vector3(0.7f, 0.4f, 0.7f), Flag);
                Put(lie.X, lie.Y, 0.12, new Vector3(0.24f, 0.12f, 0.24f), Ball);
                break;
            case CarbidRun carbid:
                foreach (var t in carbid.Targets)
                {
                    var (halfU, halfV, height) = t.Size;
                    var h = t.Hit ? 0.2 : height;
                    Field(t.U, t.V, t.Z * (t.Hit ? 0 : 1) + h / 2, new Vector3((float)halfV * 2, (float)h, (float)halfU * 2),
                        t.Kind == "bale" ? Straw : t.Kind == "drum" ? Drum : Doll);
                }
                var (u, v, z) = carbid.Lid;
                if (u != 0) Field(u, v, z + 0.1, new Vector3(0.4f, 0.2f, 0.4f), Ball);
                break;
        }
        for (var i = _used; i < _pool.Count; i++) _pool[i].Visible = false;
    }

    private void Field(double u, double v, double height, Vector3 size, Color colour) =>
        Put(FieldX + Math.Cos(FieldRot) * u - Math.Sin(FieldRot) * v, FieldY + Math.Sin(FieldRot) * u + Math.Cos(FieldRot) * v, height, size, colour);

    private void Put(double x, double y, double height, Vector3 size, Color colour)
    {
        if (_used == _pool.Count)
        {
            var made = new MeshInstance3D { Mesh = _box };
            _pool.Add(made);
            AddChild(made);
        }
        var node = _pool[_used++];
        if (!_materials.TryGetValue(colour, out var material))
            _materials[colour] = material = new StandardMaterial3D
            {
                AlbedoColor = colour,
                Transparency = colour.A < 1 ? BaseMaterial3D.TransparencyEnum.Alpha : BaseMaterial3D.TransparencyEnum.Disabled,
            };
        node.MaterialOverride = material;
        node.Visible = true;
        node.Scale = size;
        node.Position = new Vector3((float)(x - _originX), (float)height, (float)(y - _originY));
    }
}
