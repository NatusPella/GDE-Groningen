using Gde.Activities;
using Gde.Core;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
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

    /// <summary>What the player drives now: the ghost has that shape.</summary>
    public Func<VehicleSpec?>? Vehicle { get; set; }

    private readonly StandardMaterial3D _glass = new()
    {
        AlbedoColor = new Color(0.55f, 0.85f, 1, 0.4f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
    };
    private readonly MeshInstance3D _model = new();
    private string? _shape;

    public VehicleCatalog? Catalog { get; set; }

    public override void _Ready()
    {
        _model.MaterialOverride = _glass;
        AddChild(_model);
        Visible = false;
    }

    public void Show(double originX, double originY)
    {
        Visible = _system.Ghost(_me, out var x, out var y, out var heading);
        if (!Visible) return;
        // on foot, or between two vehicles, the last shape stays
        var spec = Vehicle?.Invoke();
        if (spec is not null && spec.Id != _shape || _model.Mesh is null)
        {
            _shape = spec?.Id ?? "mug";
            _model.Mesh = Models.Mesh(spec ?? Catalog!["mug"]);
        }
        Position = new Vector3((float)(x - originX), (float)(Ground?.Invoke(x, y) ?? 0), (float)(y - originY));
        Rotation = new Vector3(0, (float)(Math.PI / 2 - heading), 0);
    }
}
