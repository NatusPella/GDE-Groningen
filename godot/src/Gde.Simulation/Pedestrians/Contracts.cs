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
    /// <summary>Rain, cloud cover and heat now, 0..1, for how people dress and behave.</summary>
    double Rain => Sky is SkyKind.Rain or SkyKind.Thunder ? 0.6 : 0;
    double Overcast => 0;
    double Heat => 0;
    /// <summary>How busy the weather makes the street, 1 on an ordinary day.</summary>
    double CrowdFactor => 1;
    /// <summary>The nearest thing to stand under: a tree or a bus shelter within reach.</summary>
    bool Cover(double x, double y, double reach, out double cx, out double cy) { (cx, cy) = (x, y); return false; }
    /// <summary>Whether this player made the neighbourhood here theirs: people greet them as its mayor.</summary>
    bool Conquered(PlayerId player, WorldPos where) => false;
    /// <summary>Whether the police are after this player: people do not want to talk then.</summary>
    bool Wanted(PlayerId player) => false;
    /// <summary>Which of the two this player is: residents call them by that name.</summary>
    bool Tessa(PlayerId player) => false;
    /// <summary>0 to 100.</summary>
    double Health(PlayerId player) => 100;
    /// <summary>How many of this snack the player carries, and handing one over.</summary>
    int Carries(PlayerId player, string food) => 0;
    void HandOver(PlayerId player, string food) { }
    /// <summary>What their name does to a greeting: below 1 people often walk on.</summary>
    double GreetFactor(PlayerId player) => 1;
    /// <summary>The chance that somebody stares at this player instead of greeting.</summary>
    double StareChance(PlayerId player) => 0;
    /// <summary>The region here for the talk on the street (regioleven.js), "stad" when there is none.</summary>
    string Region(WorldPos where) => "stad";
    /// <summary>Walkers extra around this spot because something is on.</summary>
    int ExtraWalkers(WorldPos where) => 0;
}

public sealed class PedestrianEnvironment : IPedestrianEnvironment
{
    public double Hour { get; set; } = 14;
    public int Day { get; set; } = 1;
    public double Wetness { get; set; }
    public SkyKind Sky { get; set; } = SkyKind.Dry;
    public double Rain { get; set; }
    public double Overcast { get; set; }
    public double Heat { get; set; }
    public double CrowdFactor { get; set; } = 1;
    public (double X, double Y)? Shelter { get; set; }
    public bool Cover(double x, double y, double reach, out double cx, out double cy)
    {
        (cx, cy) = Shelter ?? (x, y);
        return Shelter is { } s && (s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y) <= reach * reach;
    }
    public double Greet { get; set; } = 1;
    public bool Police { get; set; }
    public double Life { get; set; } = 100;
    public bool Second { get; set; }
    public bool Wanted(PlayerId player) => Police;
    public double Health(PlayerId player) => Life;
    public bool Tessa(PlayerId player) => Second;
    public double Stare { get; set; }
    public int Extra { get; set; }
    public double GreetFactor(PlayerId player) => Greet;
    public double StareChance(PlayerId player) => Stare;
    public int ExtraWalkers(WorldPos where) => Extra;
}

/// <summary>
/// A moving vehicle. Heading in radians, atan2(dy, dx) in the world frame. <paramref name="Hits"/>: at speed it runs
/// people over (<see cref="RunOverSystem"/>), so they are not moved out of its way first.
/// </summary>
public readonly record struct Obstacle(double X, double Y, double Heading, double Speed, double HalfLength, double HalfWidth, bool Horn, bool OffRoad);

/// <summary>The lights and level crossings somebody on foot waits for.</summary>
public interface IPedestrianGate
{
    /// <summary>Whether the step from a spot to one a little further on the way goes into a road or track that is not free.</summary>
    bool MustWait(double x, double y, double aheadX, double aheadY);
}

public interface IPedestrianObstacles
{
    /// <summary>Writes the vehicles into the buffer and returns how many.</summary>
    int CopyTo(Span<Obstacle> buffer);

    /// <summary>Writes the boxes of the vehicles that stand still, which walkers go round, and returns how many.</summary>
    int CopySolids(Span<Gde.Moves.Solid> buffer) => 0;
}

public enum DisturbanceKind { Gunshot, Explosion, Crash, Assault, Theft }

/// <summary>Published by whatever makes noise or trouble; walkers nearby react.</summary>
public sealed record PedestrianDisturbance(DisturbanceKind Kind, WorldPos Where, double Radius) : IEvent;

/// <summary>Published by vehicles or combat when a walker is hit.</summary>
public sealed record PedestrianImpact(EntityId Target, double Speed, WorldPos From) : IEvent;

/// <summary>A walker finished phoning in a crime a player committed.</summary>
public sealed record WitnessReported(PlayerId Player, CrimeKind Kind, WorldPos Where) : IEvent;
