using Gde.Core;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Effects;

/// <summary>Draws <see cref="SkyTraffic"/>: no collision, nothing to do with it, the same for everybody.</summary>
public partial class SkyTrafficView : Node3D
{
    private const string Heli = "wiekenwubbo";
    private const double Reach = 2500;

    private readonly Node3D[] _balloons = new Node3D[SkyTraffic.Balloons];
    private VehicleFleet? _fleet;

    /// <summary>Who draws the pilot.</summary>
    public IRiderSink? Riders { get; set; }

    public override void _Ready()
    {
        for (var i = 0; i < _balloons.Length; i++)
        {
            var model = new MeshInstance3D { Mesh = Models.Extra($"luchtballon-{(i + 1) % 3}"), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
            Models.Apply(model, Colors.White);
            AddChild(_balloons[i] = model);
        }
    }

    public void Update(double time, VehicleCatalog catalog, double originX, double originY, Camera3D eye, double delta, Func<double, double, double> ground)
    {
        _fleet ??= new VehicleFleet(this, catalog) { MaxDistance = (float)Reach, FarDistance = 250, Riders = Riders };
        _fleet.Begin();
        if (SkyTraffic.Helicopter(time) is { } heli && Math.Abs(heli.X - originX) < Reach && Math.Abs(heli.Y - originY) < Reach)
            _fleet.Set(1, Heli, new WorldPos(heli.X, heli.Y, ground(SkyTraffic.PadX, SkyTraffic.PadY) + heli.Height), heli.Heading,
                Models.PaintColor(1), speed: heli.Rotor ? 1 : 0, lights: VehicleLights.None);
        _fleet.Draw(1, delta, originX, originY, eye.GlobalPosition, -eye.GlobalBasis.Z, 0);
        for (var i = 0; i < _balloons.Length; i++)
        {
            var at = SkyTraffic.Balloon(i, time);
            _balloons[i].Visible = at is not null;
            if (at is { } b) _balloons[i].Position = new Vector3((float)(b.X - originX), (float)b.Height, (float)(b.Y - originY));
        }
    }
}
