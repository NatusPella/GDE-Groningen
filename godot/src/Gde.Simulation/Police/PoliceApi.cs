using Gde.Core;

namespace Gde.Police;

/// <summary>
/// What the police need to know about the rest of the game. Every member has a neutral default.
/// Called every tick: implementations must not allocate.
/// </summary>
public interface IPoliceSurroundings
{
    bool SightClear(WorldPos from, WorldPos to) => true;
    /// <summary>A bystander within range who can see this spot.</summary>
    bool WitnessNear(WorldPos where, double range) => false;
    bool InVehicle(PlayerId player) => false;
    /// <summary>Identifies vehicle and paint, or the clothes on foot. A change makes the description wrong.</summary>
    int Appearance(PlayerId player) => 0;
    /// <summary>Knocked down, respawning or swimming: cannot be arrested.</summary>
    bool CannotBeArrested(PlayerId player) => false;
    /// <summary>Emergency service with siren, race or side job vehicle, boat, aircraft.</summary>
    bool ExemptFromSpeeding(PlayerId player) => false;
    /// <summary>The arrest costs nothing (a car lent by a mission).</summary>
    bool ArrestIsFree(PlayerId player) => false;
    /// <summary>Reputation factor on offences, 1 to 1.5.</summary>
    double Pressure(PlayerId player) => 1;
    bool IsNight => false;
    bool IsCountry(WorldPos where) => false;
}

public sealed class OpenSurroundings : IPoliceSurroundings;

public sealed record WantedChanged(PlayerId Player, int Stars, int Previous) : IEvent;

/// <summary>A short line for one player's screen.</summary>
public sealed record PoliceNotice(PlayerId Player, TextKey Text) : IEvent;

/// <summary>Arrest done and paid for; whoever handles respawning takes the player to a station.</summary>
public sealed record PlayerArrested(PlayerId Player, int Stars, long Fine, WorldPos Where) : IEvent;

public sealed record PlayerFined(PlayerId Player, long Amount, TextKey Reason) : IEvent;

/// <summary>Published by whoever breaks or restores a camera post.</summary>
public sealed record SpeedCameraDamaged(int Camera, bool Broken) : IEvent;

public enum PolicePhase { Calm, Chase, Search }

public readonly record struct PoliceStatus(
    int Stars, PolicePhase Phase, WorldPos LastSeen, WorldPos SearchCenter, double SearchRadius,
    double CooldownProgress, double ArrestProgress);

public enum PoliceUnitKind { Patrol, Interceptor, Motor, Foot, Roadblock, Helicopter }

/// <summary>Read-only picture of one unit, for drawing and networking. Heading in radians, 0 east.</summary>
public readonly record struct PoliceUnitView(int Id, PoliceUnitKind Kind, PlayerId Target, WorldPos Position, double Heading, double Speed, bool SeesTarget);

public static class PoliceText
{
    public static readonly TextKey
        WhyCollision = new("police.why.collision"), WhyTheft = new("police.why.theft"), WhyAssault = new("police.why.assault"),
        WhyBurglary = new("police.why.burglary"), WhyRampage = new("police.why.rampage"), WhyWitness = new("police.why.witness"),
        WitnessCalling = new("police.witnessCalling"), Escaped = new("police.escaped"), Swapped = new("police.swapped"),
        BoxedIn = new("police.boxedIn"), Arrested = new("police.arrested"), StatusChase = new("police.status.chase"),
        StatusSearch = new("police.status.search"), CameraWarning = new("police.camera.warning"), CameraFine = new("police.camera.fine"),
        Speeding = new("police.offence.speeding"), FineArrest = new("police.fine.arrest"), FineCamera = new("police.fine.camera"),
        FineSpeeding = new("police.fine.speeding");
}
