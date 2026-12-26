using Gde.Activities;
using Gde.Core;
using Gde.Environment;
using Gde.Game.Craft;
using Gde.Terrain;
using Gde.Vehicles;

namespace Gde.Game.Activities;

/// <summary>What the activity rules see of the world: day, weather, water, the story and the aircraft flown.</summary>
public sealed class ActivityWorld(ClockSystem clock, WeatherSystem weather, TerrainWorld terrain, VehicleSystem vehicles,
    Func<PlayerId, bool> storyDone, Strip[] strips) : IActivityWorld
{
    private const double HardSink = 3.5;
    private readonly Dictionary<int, (bool Down, double Sink)> _flight = [];

    public int Day => clock.Day;
    public double Hour => clock.Hour;
    public bool Rain => weather.In(Region.Stad).Kind is WeatherKind.Motregen or WeatherKind.Regenbui or WeatherKind.Onweer;
    public bool IsWater(double x, double y) => terrain.IsWater(x, y);
    public bool StoryCompleted(PlayerId player) => storyDone(player);

    public AircraftState? Aircraft(PlayerId player)
    {
        if (vehicles.VehicleOf(player) is not { } v || v.Spec.Family is not (VehicleFamily.Plane or VehicleFamily.Helicopter))
        {
            _flight.Remove(player.Value);
            return null;
        }
        var agl = v.Z - terrain.TerrainHeight(v.X, v.Y);
        var known = _flight.TryGetValue(player.Value, out var before);
        // a touchdown is the step from flying to standing
        var touched = known && !before.Down && v.OnGround;
        var hard = touched && before.Sink > HardSink;
        _flight[player.Value] = (v.OnGround, -v.VerticalSpeed);
        return new AircraftState(v.Spec.Family == VehicleFamily.Helicopter, v.X, v.Y, v.Z, Math.Max(0, agl), Math.Abs(v.Speed),
            v.VerticalSpeed, v.Heading, v.OnGround, touched, hard, v.Wrecked, strips.Any(s => s.Contains(v.X, v.Y)));
    }

}
