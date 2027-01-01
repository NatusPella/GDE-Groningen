using Gde.Core;

namespace Gde.Game.Audio;

public enum RoadSurface { Asphalt, Cobbles, Grass, Path }

/// <summary>What the local player's vehicle does this frame. Speeds in m/s, throttle and slip 0..1 (throttle negative when braking).</summary>
public readonly record struct VehicleSound(EngineKind Engine, double Speed, double MaxSpeed, double Throttle, double Slip = 0,
    RoadSurface Surface = RoadSurface.Asphalt, bool Horn = false, bool EngineOn = true, double Health = 100,
    bool FlatTyre = false);

/// <summary>Another vehicle close enough to hear.</summary>
public readonly record struct TrafficSound(WorldPos Position, double Speed, EngineKind Engine);

/// <summary>Surroundings of the listener; the shares are 0..1 and the defaults are a city street on a dry day.</summary>
public sealed record EnvironmentState(double Hour = 12, double Rain = 0, double Density = 0.6, double Green = 0.2, double Rural = 0,
    double Open = 0.2, double WaterDistance = 1000, double Crowd = 0, bool Indoors = false, bool ClosedCabin = false, double Fair = 0,
    string? Room = null, double Traffic = 0, double Industry = 0, double Coast = 0, double Busy = 0, ReverbSpace Space = default, RainScene? Around = null);
