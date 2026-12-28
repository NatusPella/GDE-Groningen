using Gde.Core;
using Godot;

namespace Gde.Game;

/// <summary>Yellow arrows that show the way along the route of the minimap: on the street on foot, on the water in a boat.</summary>
public partial class Main
{
    private const int Chevrons = 24;
    private const double FirstChevron = 3, ChevronStep = 2.6, OffStreet = 25;

    private MultiMeshInstance3D? _chevrons;

    private void Guide(bool show)
    {
        if (_nav is null) return;
        var boat = _driving && MyVehicle is { Spec.Family: Gde.Vehicles.VehicleFamily.Boat } sailed ? sailed : null;
        // from a helm the arrows are bigger and farther apart, and they lie on the water
        var (first, step, size) = boat is null ? (FirstChevron, ChevronStep, 1f) : (12.0, 9.0, 2.4f);
        var route = show && (!_driving || boat is not null) && !UnderRoof && !(_director?.Filming ?? false) && _nav.Route is { Route: { } found } tracker ? (Points: found.Points, From: tracker.Segment) : default;
        _chevrons ??= MakeGuide();
        var shown = 0;
        if (route.Points is { } points)
        {
            var (x, y) = (FocusX, FocusY);
            var next = first;
            var run = 0.0;
            for (var i = route.From + 1; i < points.Count && shown < Chevrons; i++)
            {
                // the first leg runs from where you stood to the street: arrows across a meadow look like loose road paint
                if (!_driving && i == 1 && Gde.World.Router.Distance(points[0], points[1]) > OffStreet)
                {
                    (x, y) = (points[i].X, points[i].Y);
                    continue;
                }
                var (dx, dy) = (points[i].X - x, points[i].Y - y);
                var length = Math.Sqrt(dx * dx + dy * dy);
                for (; next < run + length && shown < Chevrons; next += step)
                {
                    var at = (next - run) / length;
                    var (px, py) = (x + dx * at, y + dy * at);
                    var height = boat?.Z ?? _session.World.GroundHeight(px, py);
                    var turn = new Basis(Vector3.Up, (float)Math.Atan2(dx, dy)).Scaled(Vector3.One * size);
                    _chevrons.Multimesh.SetInstanceTransform(shown++, new Transform3D(turn, Scene(px, py, (float)height + 0.08f)));
                }
                run += length;
                (x, y) = (points[i].X, points[i].Y);
            }
        }
        _chevrons.Multimesh.VisibleInstanceCount = shown;
    }

    private MultiMeshInstance3D MakeGuide()
    {
        // a flat chevron that points along +z
        var mesh = new SurfaceTool();
        mesh.Begin(Mesh.PrimitiveType.Triangles);
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector3 tip = new(0, 0, 0.55f), back = new(0, 0, 0.1f), outer = new(0.75f * side, 0, -0.2f), inner = new(0.75f * side, 0, -0.65f);
            foreach (var corner in (ReadOnlySpan<Vector3>)[tip, outer, inner, tip, inner, back]) mesh.AddVertex(corner);
        }
        var paint = new StandardMaterial3D
        {
            AlbedoColor = new Color(Ui.UiTheme.Yellow, 0.75f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
            ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
        };
        var arrows = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh.Commit(), InstanceCount = Chevrons, VisibleInstanceCount = 0 };
        var node = new MultiMeshInstance3D { Multimesh = arrows, MaterialOverride = paint, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        AddChild(node);
        return node;
    }
}
