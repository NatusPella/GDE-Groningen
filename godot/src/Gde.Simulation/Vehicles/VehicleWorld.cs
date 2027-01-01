namespace Gde.Vehicles;

public enum Surface { Road, Grass, Water, OpenWater, Runway }

/// <summary>A wall segment (radius 0) or a round obstacle (A equals B). Top is an absolute height.</summary>
public readonly record struct Obstacle(double Ax, double Ay, double Bx, double By, double Radius = 0, double Top = double.PositiveInfinity)
{
    public static Obstacle Circle(double x, double y, double radius, double top = double.PositiveInfinity) => new(x, y, x, y, radius, top);
}

/// <summary>Low obstacles of a system on top of the terrain. Must not allocate once a spot has been seen.</summary>
public interface IWallSource
{
    int Walls(double x, double y, double radius, Span<Obstacle> found);
}

/// <summary>What vehicles need to know about the world. Implementations must not allocate.</summary>
public interface IVehicleWorld
{
    /// <summary>Writes obstacles within radius of the point into found and returns how many.</summary>
    int Obstacles(double x, double y, double radius, Span<Obstacle> found);

    /// <summary>Like <see cref="Obstacles"/>, for what only stops motor vehicles (the bike passage through a landmark).</summary>
    int Gates(double x, double y, double radius, Span<Obstacle> found) => 0;
    /// <summary>Lowered arms of level crossings near a spot, solid for a driven vehicle; a hard hit snaps one off.</summary>
    int Booms(double x, double y, double radius, Span<Obstacle> found, Span<int> arms) => 0;
    void SnapBoom(int arm) { }

    Surface SurfaceAt(double x, double y) => Surface.Road;

    double GroundHeight(double x, double y) => 0;

    /// <summary>Whether a wheel that goes from the first spot to the second leaves the road over a kerb.</summary>
    bool Kerb(double fromX, double fromY, double x, double y) => false;

    /// <summary>The same for who knows its height already: it stays on a viaduct where a street runs underneath.</summary>
    double GroundHeight(double x, double y, double from) => GroundHeight(x, y);

    /// <summary>Whether a spot lies inside the bank of a raised road, for something at this height.</summary>
    bool InBank(double x, double y, double z) => false;

    /// <summary>What a helicopter at height z comes down on: the ground, or a roof with a landing deck under it.</summary>
    double LandingHeight(double x, double y, double z) => GroundHeight(x, y);

    /// <summary>Like <see cref="Obstacles"/>, for something at height z: a level below the street has walls of its own.</summary>
    int ObstaclesFor(double x, double y, double z, double radius, Span<Obstacle> found) => Obstacles(x, y, radius, found);

    /// <summary>What a moving walkway adds to a position in <paramref name="seconds"/>.</summary>
    (double Dx, double Dy) Carry(double x, double y, double z, double seconds) => default;

    /// <summary>The fastest something may go here: a bike that is pushed.</summary>
    double SpeedCap(double x, double y, double z) => double.PositiveInfinity;

    /// <summary>The place in a rack that takes a bike left here, or null.</summary>
    (double X, double Y, double Z, double Heading)? Dock(double x, double y, double z) => null;

    /// <summary>Whether a boat floats here; a bridge over the water does not count.</summary>
    bool Floatable(double x, double y) => SurfaceAt(x, y) is Surface.Water or Surface.OpenWater;

    /// <summary>Height of the water surface, where there is water.</summary>
    double WaterLevel(double x, double y) => -2.3;

    /// <summary>Where a boat floats here; null on land or where the water is not known.</summary>
    double? FloatHeight(double x, double y) => null;

    /// <summary>Shallow water with no road over it: a ditch, which a car wades through.</summary>
    bool Wades(double x, double y) => false;

    /// <summary>0..1, lower on a wet road.</summary>
    double Grip(double x, double y) => 1;

    /// <summary>Price per litre where fuel is sold here, 0 elsewhere.</summary>
    double FuelPrice(double x, double y) => 0;
}

/// <summary>Flat, dry, empty road.</summary>
public sealed class EmptyVehicleWorld : IVehicleWorld
{
    public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
}
