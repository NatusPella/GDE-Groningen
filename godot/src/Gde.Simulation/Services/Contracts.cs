using Gde.Core;

namespace Gde.Services;

public enum SpotKind : byte { Square, Pavement, Park, Car, BikeRack, Landmark }

/// <summary>
/// What the emergency services, incidents and street scenes need to know about the rest of the game.
/// Only the clock is required; the rest has a neutral default. Members called every tick must not allocate.
/// </summary>
public interface IServiceSurroundings
{
    /// <summary>Game day, 1 is the first of the summer.</summary>
    int Day { get; }
    double Hour { get; }
    double Wetness(WorldPos where) => 0;
    /// <summary>In a scene, minigame, mission, side job, call, respawn or wanted: nothing new is thrown at this player.</summary>
    bool Busy(PlayerId player) => false;
    bool Indoors(PlayerId player) => false;
    /// <summary>Metres per second.</summary>
    double Speed(PlayerId player) => 0;
    bool Swimming(PlayerId player) => false;
    /// <summary>Drives a police car or ambulance.</summary>
    bool SirenVehicle(PlayerId player) => false;
    bool InWater(double x, double y) => false;
    /// <summary>Area of the province for local street scenes: "kust", "hogeland", "veen", "west" or null. The city is found by distance.</summary>
    string? Area(WorldPos where) => null;
    /// <summary>A free spot, out of sight, 35 to 75 m from <paramref name="near"/>, facing the street.</summary>
    bool TryFindSpot(SpotKind kind, WorldPos near, DeterministicRandom random, out WorldPos spot, out double angle)
    {
        (spot, angle) = (default, 0);
        return false;
    }
}

/// <summary>Roads for emergency vehicles. The default drives in a straight line.</summary>
public interface IServiceRoads
{
    /// <summary>Writes the way to drive (not including <paramref name="from"/>) and returns how many points; 0 is no way.</summary>
    int Route(WorldPos from, WorldPos to, Span<WorldPos> points)
    {
        points[0] = to;
        return 1;
    }

    /// <summary>A point on a drivable road near <paramref name="near"/>.</summary>
    bool TryRoadPoint(WorldPos near, out WorldPos point)
    {
        point = near;
        return true;
    }
}

public sealed class StraightRoads : IServiceRoads;
