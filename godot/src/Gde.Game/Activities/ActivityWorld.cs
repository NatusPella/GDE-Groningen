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
    /// <summary>The bridges of the world and the waterway file, for the races on the water.</summary>
    public Func<Gde.Transit.BridgeSystem?>? Bridges { get; init; }
    public string? WaterNet { get; init; }
    private Gde.World.VaarNet? _water;

    public IReadOnlyList<(double X, double Y)>? Waterway((double X, double Y) from, (double X, double Y) to)
    {
        if (WaterNet is null || !File.Exists(WaterNet)) return null;
        _water ??= Gde.World.VaarNet.Load(WaterNet);
        var (a, b) = (new Gde.World.Point(from.X, from.Y), new Gde.World.Point(to.X, to.Y));
        var route = _water.Route(a, b, Gde.World.BoatShape.Of("skutsje")) ?? _water.Route(a, b, Gde.World.BoatShape.Of("roeiboot"));
        return route?.Points.Select(p => ((double)p.X, (double)p.Y)).ToList();
    }

    public BridgeAhead? Bridge(int boat, double x, double y, double heading, double speed)
    {
        if (Bridges?.Invoke() is not { } bridges || bridges.Ahead(x, y, heading, 160) is not var (metres, open, seconds)) return null;
        // held before the deck it still wants through, so it keeps reporting way
        bridges.ReportBriefly(new Gde.Transit.BoatPose(-1000 - boat, x, y, heading, Math.Max(1, speed), 9, true));
        return new BridgeAhead(metres, open, seconds);
    }
    private const double HardSink = 3.5;
    private readonly Dictionary<int, (bool Down, double Sink)> _flight = [];

    public int Day => clock.Day;
    public double Hour => clock.Hour;
    public bool Rain => weather.In(Region.Stad).Kind is WeatherKind.Motregen or WeatherKind.Regenbui or WeatherKind.Onweer;
    public double Land(double x, double y) => terrain.TerrainHeight(x, y);
    public bool IsWater(double x, double y) => terrain.IsWater(x, y);
    public string? WaterType(double x, double y) => terrain.FishingWater(x, y);
    // the wind of the weather; discgolf.js blew at most 4.6 m/s on a hole
    public double WindX => Math.Cos(weather.In(Region.Stad).WindAngle) * weather.In(Region.Stad).WindStrength * WeatherSystem.MaxWind;
    public double WindY => Math.Sin(weather.In(Region.Stad).WindAngle) * weather.In(Region.Stad).WindStrength * WeatherSystem.MaxWind;
    public bool StoryCompleted(PlayerId player) => storyDone(player);

    // the built world has no depths: the three wrecks of wrakduiken.js, else by the sort of water (dive.js KIND_DEPTH)
    private static readonly (double X, double Y, double Depth)[] Wrecks =
    [
        (-22744.8, -14141.8, 4.2), (-24210.3, -20486.6, 6.8), (23587.8, -12194.8, 3.4),
    ];

    public double WaterDepth(double x, double y)
    {
        // a dive starts at the pier or quay, so the whole reach of a wreck site counts as its water
        foreach (var w in Wrecks)
            if (Math.Abs(w.X - x) <= 60 && Math.Abs(w.Y - y) <= 60) return w.Depth;
        if (!terrain.IsWater(x, y)) return 0;
        return terrain.SurfaceAt(x, y) switch
        {
            Gde.Vehicles.Surface.OpenWater => 4.5,
            Gde.Vehicles.Surface.Water => 2.4,
            _ => 0.6,
        };
    }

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
