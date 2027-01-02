using Gde.Core;

namespace Gde.Vehicles;

/// <summary>Seat -1 means: the driver seat if free, otherwise the first free seat.</summary>
public sealed record EnterVehicle(PlayerId Player, EntityId Vehicle, int Seat = -1) : ICommand;

public sealed record ExitVehicle(PlayerId Player) : ICommand;

public sealed record SwitchSeat(PlayerId Player, int Seat) : ICommand;

/// <summary>
/// Input that stays in force until the next one; only the driver's counts. Ground and water: Throttle
/// (negative brakes, then reverses), Steer (positive is right), Brake (handbrake or wheel brake), Sprint.
/// Plane: Throttle moves the lever, Steer rolls, Pitch, Yaw is the rudder. Helicopter: Throttle flies
/// forward or back, Steer turns, Pitch climbs or sinks, Yaw slides sideways.
/// </summary>
public sealed record DriveCommand(PlayerId Player, double Throttle = 0, double Steer = 0, double Brake = 0, double Pitch = 0,
    double Yaw = 0, bool Sprint = false, bool Assist = true, bool Horn = false, int Flaps = 0, bool GearDown = true, bool Trick = false,
    int Stamp = 0) : ICommand;

/// <summary>The driver skips the first drive (#2015). Where to is the game's answer, not the sender's.</summary>
public sealed record SkipDrive(PlayerId Player) : ICommand;

/// <summary>Couples the nearest matching trailer behind the driven vehicle, or uncouples the towed one.</summary>
public sealed record ToggleTrailer(PlayerId Player) : ICommand;

/// <summary>Fills the tank of the vehicle the player sits in, or stands next to, at a place that sells fuel.</summary>
public sealed record Refuel(PlayerId Player, double MaxLitres = double.MaxValue) : ICommand;

public sealed record VehicleEntered(PlayerId Player, EntityId Vehicle, int Seat) : IEvent;

public sealed record VehicleExited(PlayerId Player, EntityId Vehicle) : IEvent;

public sealed record VehicleRefused(PlayerId Player, TextKey Reason) : IEvent;

/// <summary>Strength 0..1, for camera shake, sound and sparks.</summary>
public sealed record VehicleImpact(EntityId Vehicle, WorldPos Where, double Strength) : IEvent;

public sealed record VehicleDisabled(EntityId Vehicle) : IEvent;

/// <summary>People and props within the blast are the concern of their own systems.</summary>
public sealed record VehicleExploded(EntityId Vehicle, WorldPos Where) : IEvent;

public sealed record VehicleWrecked(EntityId Vehicle) : IEvent;

/// <summary>A vehicle hits the water.</summary>
public sealed record VehicleSplashed(EntityId Vehicle, WorldPos Where) : IEvent;

/// <summary>A player hits the water in or on a vehicle; small is a two-wheeler, which lets go at once.</summary>
public sealed record PlayerPlunged(PlayerId Player, EntityId Vehicle, bool Small) : IEvent;

public sealed record TyrePunctured(EntityId Vehicle) : IEvent;

public sealed record FuelEmpty(EntityId Vehicle) : IEvent;
/// <summary>The tank dropped under <see cref="VehicleSystem.FuelLowShare"/>: time to find a pump.</summary>
public sealed record FuelLow(EntityId Vehicle) : IEvent;

/// <summary>Sink, Speed and the point are those of the touchdown.</summary>
public sealed record AircraftLanded(EntityId Vehicle, bool Hard, double Sink = 0, double Speed = 0, double X = 0, double Y = 0) : IEvent;

/// <summary>A fixed wing went in; the figures are those just before the impact.</summary>
public sealed record AircraftCrashed(EntityId Vehicle, double Sink, double Roll, double Pitch) : IEvent;
