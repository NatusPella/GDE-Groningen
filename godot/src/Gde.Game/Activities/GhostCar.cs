using Gde.Activities;
using Gde.Core;
using Godot;

namespace Gde.Game.Activities;

/// <summary>The best earlier run, see-through, beside the one being driven. Only the player's own.</summary>
public partial class GhostCar : Node3D
{
    private readonly ActivitySystem _system = null!;
    private readonly PlayerId _me;

    public GhostCar() => throw new NotSupportedException();

    public GhostCar(ActivitySystem system, PlayerId me) => (_system, _me) = (system, me);

    /// <summary>The height of the land.</summary>
    public Func<double, double, double>? Ground { get; set; }

    public override void _Ready()
    {
        var glass = new StandardMaterial3D
        {
            AlbedoColor = new Color(0.55f, 0.85f, 1, 0.4f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
            ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        };
        void Box(float length, float height, float width, float x, float y) => AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(length, height, width) }, Position = new Vector3(x, y, 0), MaterialOverride = glass,
        });
        Box(2.6f, 0.5f, 1.4f, 0, 0.55f);
        Box(1.2f, 0.45f, 1.2f, -0.2f, 1.0f);
        Visible = false;
    }

    public void Show(double originX, double originY)
    {
        Visible = _system.Ghost(_me, out var x, out var y, out var heading);
        if (!Visible) return;
        Position = new Vector3((float)(x - originX), (float)(Ground?.Invoke(x, y) ?? 0), (float)(y - originY));
        Rotation = new Vector3(0, -(float)heading, 0);
    }
}
