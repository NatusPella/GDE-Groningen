using Gde.Core;

namespace Gde.Traffic;

public enum VehicleKind : byte { Car, Bike }

/// <summary>A vehicle with blue lights and a horn that traffic makes way for. Heading as in <see cref="VehicleView"/>.</summary>
public readonly record struct BlueLight(double X, double Y, double Heading, double Speed);

/// <summary>Called every tick: must not allocate. Returns how many were written.</summary>
public interface IBlueLights
{
    int Copy(Span<BlueLight> into);
}

public enum SignalColour : byte { Red, Yellow, Green }

/// <summary>Closes or reopens every road with its middle within the radius; traffic drives round it.</summary>
public sealed record RoadClosureChanged(WorldPos Where, double Radius, bool Closed) : IEvent;

/// <summary>Share of the normal amount of traffic (time of day, weather), 0..1.</summary>
public sealed record TrafficDensityChanged(double Cars, double Bikes) : IEvent;

/// <summary>What presentation and networking see of one vehicle. Heading is atan2(dy, dx) in the world frame.</summary>
public readonly record struct VehicleView(long Id, VehicleKind Kind, WorldPos Position, double Heading, double Speed, bool Braking, int Variant);

/// <summary>Takes the car (or the bicycle off its rider) out of the traffic that the player stands at, while it is slow enough.</summary>
public sealed record TakeTrafficCar(PlayerId Player, long Car) : ICommand;

/// <summary>The driver got out; the car leaves the traffic.</summary>
public sealed record TrafficCarTaken(PlayerId Player, WorldPos Where, double Heading, int Variant, bool Bike = false) : IEvent;
