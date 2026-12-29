using Gde.Core;

namespace Gde.Activities;

public enum Difficulty { Relaxed, Normal, Hard }

public static class Difficulties
{
    /// <summary>Factor on medal targets: divides "higher is better", multiplies "lower is better".</summary>
    public static double Target(Difficulty d) => d == Difficulty.Relaxed ? 1.25 : d == Difficulty.Hard ? 0.8 : 1;
}

[Flags]
public enum Buttons
{
    None = 0, Primary = 1, Secondary = 2, Left = 4, Right = 8, Up = 16, Down = 32, Jump = 64, Grab = 128, Extra = 256,
}

/// <summary>Start an activity. Option picks a variant inside it (tune, lesson, course).</summary>
public sealed record StartActivity(PlayerId Player, string Activity, Difficulty Difficulty = Difficulty.Normal, int Option = 0) : ICommand;

/// <summary>J or N on an invitation to take part.</summary>
public sealed record AnswerInvite(PlayerId Player, bool Join, Difficulty Difficulty = Difficulty.Normal) : ICommand;

public sealed record QuitActivity(PlayerId Player) : ICommand;

/// <summary>Held controls inside an activity; they stay until the next one.</summary>
public sealed record ActivityControls(PlayerId Player, double X, double Y, Buttons Held) : ICommand;

/// <summary>One press inside an activity: throw, shot, stroke. A, B and C are aim and power.</summary>
public sealed record ActivityPress(PlayerId Player, Buttons Button, int Index = 0, double A = 0, double B = 0, double C = 0) : ICommand;

/// <summary>Stroke a tame animal within reach (no reward in money).</summary>
public sealed record PetAnimal(PlayerId Player, EntityId Animal, WorldPos Where) : ICommand;

/// <summary>A result that another system measured (match engine, flight lesson, skate physics, bumper cars).</summary>
public sealed record ActivityOutcome(PlayerId Player, string Activity, double Value, int Medal = -1, bool Final = true) : IEvent;

public sealed record ActivityInvited(PlayerId Player, PlayerId From, string Activity, double Seconds) : IEvent;
public sealed record ActivityStarted(PlayerId Player, string Activity) : IEvent;
public sealed record ActivityRefused(PlayerId Player, string Activity, TextKey Reason) : IEvent;
public sealed record ActivityAborted(PlayerId Player, string Activity) : IEvent;
public sealed record ActivityCue(PlayerId Player, string Activity, string Cue, double Value) : IEvent;
public sealed record ActivityFinished(PlayerId Player, string Activity, double Score, int Medal, int Place, long Reward, bool NewRecord) : IEvent;

/// <summary>Career points; the career system applies its own factor.</summary>
public sealed record ActivityXp(PlayerId Player, string Trade, int Xp) : IEvent;

/// <summary>Standing for the first time on a terp, dyke, dune or hill: Kind is "terp", "dijk", "duin" or "heuvel".</summary>
public sealed record HighPlaceReached(PlayerId Player, string Kind, double X, double Y) : IEvent;
public sealed record ItemDiscovered(PlayerId Player, string Set, string Item, int Found, int Total, long Reward) : IEvent;
public sealed record AnimalPetted(PlayerId Player, EntityId Animal, int Health) : IEvent;

/// <summary>What activities need to know of the world. The game supplies it; the default is a calm summer noon.</summary>
/// <summary>The next movable bridge on a boat's course: metres to the deck, and the seconds until it is open.</summary>
public readonly record struct BridgeAhead(double Metres, bool Open, double Seconds);

public interface IActivityWorld
{
    /// <summary>The way a boat sails over water from one spot to another, or null when the world knows none.</summary>
    IReadOnlyList<(double X, double Y)>? Waterway((double X, double Y) from, (double X, double Y) to) => null;
    /// <summary>The bridge ahead of a racing boat; asking about a near one also asks it to open.</summary>
    BridgeAhead? Bridge(int boat, double x, double y, double heading, double speed) => null;
    int Day => 1;
    double Hour => 12;
    bool Rain => false;
    double WindX => 0;
    double WindY => 0;
    bool IsWater(double x, double y) => false;
    /// <summary>Height of the land itself, without buildings.</summary>
    double Land(double x, double y) => 0;
    double WaterDepth(double x, double y) => 0;
    /// <summary>Fish water type at a spot (gracht, plas, meer, kanaal, rivier, sloot, wad) or null.</summary>
    string? WaterType(double x, double y) => "plas";
    bool StoryCompleted(PlayerId player) => false;
    /// <summary>The aircraft the player is flying, or null on the ground without one.</summary>
    AircraftState? Aircraft(PlayerId player) => null;
}

public sealed class CalmWorld : IActivityWorld;

/// <summary>What a flight lesson sees. Agl is the height above ground or water; a touchdown is reported once.</summary>
public readonly record struct AircraftState(
    bool Helicopter, double X, double Y, double Altitude, double Agl, double Speed, double VerticalSpeed, double Heading,
    bool OnGround, bool Touchdown = false, bool HardTouchdown = false, bool Crashed = false, bool OnRunway = false);
