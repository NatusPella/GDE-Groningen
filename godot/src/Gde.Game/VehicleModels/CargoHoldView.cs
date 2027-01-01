using Gde.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The back of the parked van, lorry or car one walks up to stands open, with its load to be seen
/// (game/js/vrachtruimte3d.js). Per player: it follows from where you stand.
/// </summary>
public sealed partial class CargoHoldView(
    IReadOnlyList<Vehicle> vehicles, Func<(double X, double Y)?> walker, Func<(double X, double Y)> origin) : Node3D
{
    private const double Near = 3;
    private Node3D? _hold;
    private long _shown = -1;

    public override void _Process(double delta)
    {
        Vehicle? found = null;
        if (walker() is var (px, py))
            foreach (var v in vehicles)
            {
                if (v.Driver is not null || v.Wrecked || Math.Abs(v.X - px) > 8 || Math.Abs(v.Y - py) > 8) continue;
                double bx = v.X - Math.Cos(v.Heading) * (v.Spec.Length / 2 + 0.8), by = v.Y - Math.Sin(v.Heading) * (v.Spec.Length / 2 + 0.8);
                if ((bx - px) * (bx - px) + (by - py) * (by - py) < Near * Near / 4 && KindOf(v) != HoldKind.None) { found = v; break; }
            }
        if ((found?.Id.Value ?? -1) != _shown)
        {
            _hold?.QueueFree();
            _hold = null;
            _shown = found?.Id.Value ?? -1;
            if (found is not null) AddChild(_hold = Build(found));
        }
        if (found is null || _hold is null) return;
        var (ox, oy) = origin();
        _hold.Position = new Vector3((float)(found.X - ox), (float)found.Position.Height, (float)(found.Y - oy));
        _hold.Rotation = new Vector3(0, (float)(Math.PI / 2 - found.Heading), 0);
    }

    private static HoldKind KindOf(Vehicle v) => CargoHold.KindOf(v.Spec.Id, v.Spec.Family == VehicleFamily.Truck, v.Spec.Family == VehicleFamily.Car);

    private static Node3D Build(Vehicle v)
    {
        var root = new Node3D();
        var kind = KindOf(v);
        float back = -(float)v.Spec.Length / 2, width = (float)v.Spec.Width;
        var (sill, high) = CargoHold.Opening(kind);
        void Box(Vector3 size, Vector3 at, Color colour, float turn = 0) => root.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = size }, Position = at, Rotation = new Vector3(0, turn, 0),
            MaterialOverride = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.9f },
        });
        // a car with a hatch of its own opens it itself (VehiclePanels); the load lies in its boot
        if (DoorShapes.Hinged(v.Spec))
        {
            foreach (var box in CargoHold.Boxes(kind, width - 0.2f, v.Id.Value))
            {
                var tall = Math.Min(box.High, 0.22f);
                Box(new Vector3(box.Wide, tall, box.Depth), new Vector3(box.X, 0.7f + tall / 2, back + 0.3f + box.Depth / 2), new Color((box.Colour << 8) | 0xff));
            }
            return root;
        }
        Box(new Vector3(width - 0.16f, high, 0.02f), new Vector3(0, sill + high / 2, back - 0.02f), new Color("14161a"));
        Box(new Vector3(width - 0.14f, 0.04f, 0.34f), new Vector3(0, sill, back - 0.17f), new Color("2a2c2f"));
        foreach (var box in CargoHold.Boxes(kind, width, v.Id.Value))
            Box(new Vector3(box.Wide, box.High, box.Depth), new Vector3(box.X, box.Y, back - 0.03f - box.Depth / 2), new Color((box.Colour << 8) | 0xff));
        // the two doors swung back; a car has one lid above the opening
        var paint = Models.PaintOf(v);
        if (kind == HoldKind.Trunk) Box(new Vector3(width * 0.86f, 0.05f, 0.5f), new Vector3(0, sill + high + 0.28f, back - 0.2f), paint);
        else
            foreach (var side in (ReadOnlySpan<float>)[-1, 1])
                Box(new Vector3(0.05f, high, width / 2 - 0.1f), new Vector3(side * (width / 2 + 0.04f), sill + high / 2, back - width / 4 + 0.05f), paint);
        return root;
    }
}
