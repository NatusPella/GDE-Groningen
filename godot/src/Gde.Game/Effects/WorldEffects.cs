using Gde.Core;
using Gde.Environment;
using Gde.Game.Atmosphere;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// Everything light and dust around the vehicles and the city, drawn from what is already there: the fleet as drawn,
/// the clock, the weather and the map. Local presentation only.
/// </summary>
public partial class WorldEffects(GameWorld world, NavGraph graph, AtmosphereDirector atmosphere) : Node3D
{
    private readonly VehicleFx _fx = new() { SurfaceAt = world.SurfaceAt };
    private readonly VehicleLightField _lights = new();
    private readonly CityMood _city = new() { World = world, Graph = graph };
    private readonly SkylineBeacon _beacon = new();
    private readonly ParticlePool _flies = new(90, true);
    private double _time, _flyTimer;
    private bool _headlights;
    private QualityName _quality = (QualityName)(-1);

    public override void _Ready()
    {
        AddChild(_fx);
        AddChild(_lights);
        AddChild(_city);
        AddChild(_beacon);
        AddChild(_flies);
    }

    /// <summary>A farm machine at work, called every frame it moves; thinned out here.</summary>
    public void FarmDust(double x, double y, double up, double heading, bool harvesting)
    {
        // about twelve clouds a second per machine, whatever the frame rate
        if (GD.Randf() < _step * 12) _fx.FieldDust(x, y, up, heading, harvesting);
    }

    private float _step;

    /// <summary>A step of a walker the camera can see.</summary>
    public void Footfall(WorldPos at, double speed)
    {
        if (!atmosphere.Indoors) _fx.Footfall(at.X, at.Y, at.Height, speed);
    }

    public void FootDust(double x, double y, double up, int puffs) => _fx.FootDust(x, y, up, puffs, world.SurfaceAt(x, y) != Gde.Vehicles.Surface.Grass);

    // the ground under the tower of the skyline, read once (see MarktView)
    private double? _towerFoot;

    /// <summary>Once per frame. own: the vehicle whose cabin the camera is in, which the fleet does not draw.</summary>
    public void Update(VehicleFleet fleet, float blend, double delta, double originX, double originY, double focusX, double focusY, Camera3D camera,
        in WeatherSample weather, float night, (VehicleSpec Spec, double X, double Y, double Up, double Heading, VehicleLights Lights)? own)
    {
        _time += delta;
        _step = (float)delta;
        if (atmosphere.Quality != _quality) _lights.SetSpotCount((_quality = atmosphere.Quality, atmosphere.HeadLights).Item2);
        var eye = camera.GlobalPosition;
        _fx.Pool = (float)weather.Pool;
        _fx.Start(delta, originX, originY, eye, (float)weather.Wet, night);
        fleet.Watch(_fx, blend);
        _fx.Finish();
        // on and off at different strengths, or a passing shower makes the lights stutter
        _headlights = Looks.Headlights(night, weather.Rain, weather.Mist) > (_headlights ? 0.3 : 0.4);
        _lights.Start(originX, originY, eye, _headlights, _time);
        fleet.Watch(_lights, blend);
        if (own is { } mine) _lights.See(0, mine.Spec, mine.X, mine.Y, mine.Up, mine.Heading, mine.Lights);
        _lights.Finish();
        _city.Update(originX, originY, focusX, focusY, night, delta);
        _beacon.Update(originX, originY, (float)(_towerFoot ??= world.Terrain?.TerrainHeight(213.81, 10.1) ?? 0), eye, atmosphere.SkylineFog,
            atmosphere.SkylineFogDensity, Looks.SkylineCap(weather.Mist));

        // midges and pollen in the warm evening light
        _flies.Advance(delta, originX, originY);
        var strength = (float)weather.Summer.Flies;
        if (strength < 0.02f || (_flyTimer -= delta) > 0) return;
        _flyTimer = 0.05 / Math.Max(0.2f, strength);
        double x = eye.X + originX + GD.RandRange(-14.0, 14.0), y = eye.Z + originY + GD.RandRange(-14.0, 14.0);
        _flies.Emit(x, y, Math.Max(0.3, eye.Y - 2) + GD.Randf() * 4, new Vector3(GD.Randf() - 0.5f, (GD.Randf() - 0.5f) * 0.4f, GD.Randf() - 0.5f), 4, 0.07f, 0.07f,
            new Color(0.95f, 0.9f, 0.75f, Math.Min(0.8f, strength)), 0, 0);
    }
}
