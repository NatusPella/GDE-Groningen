using Gde.Core;

namespace Gde.Pedestrians;

public enum SkyKind { Dry, Clear, Rain, Thunder, Fog }

/// <summary>Clock and weather as the walkers see them. The owner of the world clock implements this.</summary>
public interface IPedestrianEnvironment
{
    double Hour { get; }
    /// <summary>Game day, 1 is Friday 14 August (calendar.js).</summary>
    int Day { get; }
    double Wetness { get; }
    SkyKind Sky { get; }
    /// <summary>Whether this player made the neighbourhood here theirs: people greet them as its mayor.</summary>
    bool Conquered(PlayerId player, WorldPos where) => false;
    /// <summary>Whether the police are after this player: people do not want to talk then.</summary>
    bool Wanted(PlayerId player) => false;
}

public sealed class PedestrianEnvironment : IPedestrianEnvironment
{
    public double Hour { get; set; } = 14;
    public int Day { get; set; } = 1;
    public double Wetness { get; set; }
    public SkyKind Sky { get; set; } = SkyKind.Dry;
}

/// <summary>A moving vehicle. Heading in radians, atan2(dy, dx) in the world frame.</summary>
public readonly record struct Obstacle(double X, double Y, double Heading, double Speed, double HalfLength, double HalfWidth, bool Horn, bool OffRoad);

public interface IPedestrianObstacles
{
    /// <summary>Writes the vehicles into the buffer and returns how many.</summary>
    int CopyTo(Span<Obstacle> buffer);
}

public enum DisturbanceKind { Gunshot, Explosion, Crash, Assault, Theft }

/// <summary>Published by whatever makes noise or trouble; walkers nearby react.</summary>
public sealed record PedestrianDisturbance(DisturbanceKind Kind, WorldPos Where, double Radius) : IEvent;

/// <summary>Published by vehicles or combat when a walker is hit. Children are never knocked down.</summary>
public sealed record PedestrianImpact(EntityId Target, double Speed, WorldPos From) : IEvent;

/// <summary>A walker finished phoning in a crime a player committed.</summary>
public sealed record WitnessReported(PlayerId Player, CrimeKind Kind, WorldPos Where) : IEvent;
