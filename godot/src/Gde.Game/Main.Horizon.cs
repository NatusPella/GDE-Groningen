using Gde.Game.Driving;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

public partial class Main
{
    private const double SurroundingsEvery = 0.5;
    private readonly HorizonEase _horizon = new();
    private double _surroundingsIn, _openness;
    private RayCast3D? _skylineRay;

    /// <summary>The share of the horizon view for this frame: see <see cref="HorizonEase"/>.</summary>
    private double Horizon(Vector3 body, double yaw, bool cut, double delta)
    {
        if (_options.ClassicCamera || !_options.AutoHorizon || !_ready) return 0;
        _surroundingsIn -= delta;
        if (cut || _surroundingsIn <= 0)
        {
            _surroundingsIn = SurroundingsEvery;
            _openness = Openness(body, yaw);
        }
        var speed = _driving ? Mathf.SmoothStep(12.0, 30.0, Math.Abs(_speed)) : 0;
        var wanted = Math.Max(_openness, 0.6 * speed);
        if (cut) _horizon.Snap(wanted);
        return _horizon.Step(wanted, _manual ? _cameraPitch - FollowRig.DefaultPitch : 0, delta);
    }

    // 1 high above the ground round about (a roof, a bridge, a viaduct, a dike) or with a free view ahead, 0 in a street
    private double Openness(Vector3 body, double yaw)
    {
        var terrain = _session.World.Terrain!;
        double x = body.X + _originX, y = body.Z + _originY;
        double sideX = Math.Cos(yaw) * 25, sideY = -Math.Sin(yaw) * 25;
        var above = body.Y - Math.Max(terrain.TerrainHeight(x + sideX, y + sideY), terrain.TerrainHeight(x - sideX, y - sideY));
        var high = Mathf.SmoothStep(1.5, 4.0, above);

        if (_skylineRay is null) AddChild(_skylineRay = new RayCast3D { Enabled = false, TopLevel = true, CollisionMask = uint.MaxValue });
        const double reach = 60;
        var from = body + Vector3.Up * 2.5f;
        var free = 0.0;
        for (var i = -2; i <= 2; i++)
        {
            var to = yaw + i * 0.5;
            _skylineRay.GlobalPosition = from;
            _skylineRay.TargetPosition = new Vector3((float)(Math.Sin(to) * reach), 0, (float)(Math.Cos(to) * reach));
            _skylineRay.ForceRaycastUpdate();
            free += _skylineRay.IsColliding() ? from.DistanceTo(_skylineRay.GetCollisionPoint()) / reach : 1;
        }
        return Math.Max(high, Mathf.SmoothStep(0.7, 0.95, free / 5));
    }
}
