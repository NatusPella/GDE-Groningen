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

/// <summary>A short line for one player's screen.</summary>
public sealed record PoliceNotice(PlayerId Player, TextKey Text) : IEvent;

public sealed record PlayerFined(PlayerId Player, long Amount, TextKey Reason) : IEvent;

/// <summary>Published by whoever breaks or restores a camera post.</summary>
public sealed record SpeedCameraDamaged(int Camera, bool Broken) : IEvent;

/// <summary>What the police take an interest in beyond the offences of <see cref="CrimeKind"/> (crime.js).</summary>
public enum Offence
{
    PedHit, PedKill, CopBump, CopHit, DrunkDriving, TunedMoped, CashVanBlown, CashVanLoot, Gunfire, BurglaryNoise,
    /// <summary>Drove on while an officer was writing a fine: one star, never more.</summary>
    RefusedFine,
    /// <summary>Too long on a road that is not for you, with an officer watching: one star, never more.</summary>
    CyclePath, FootwayCar, FootwayBike, Motorway, NoEntry,
}

/// <summary>Published by whoever saw it happen. Severity above zero overrides the table (a louder gun counts more).</summary>
public sealed record PoliceOffence(PlayerId Player, Offence Kind, WorldPos Where, double Severity = 0) : IEvent;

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
        FineSpeeding = new("police.fine.speeding"),
        WhyPedestrian = new("police.why.pedestrian"), WhyCopHit = new("police.why.copHit"), WhyDrunk = new("police.why.drunk"),
        WhyGunfire = new("police.why.gunfire"), WhyRefused = new("police.why.refused"), WhyCyclePath = new("police.why.cyclePath"),
        WhyFootwayCar = new("police.why.footwayCar"), WhyFootwayBike = new("police.why.footwayBike"),
        WhyMotorway = new("police.why.motorway"), WhyNoEntry = new("police.why.noEntry"), WhySecondWitness = new("police.why.secondShot"),
        FineRedLight = new("police.fine.redLight"), FineWrongWay = new("police.fine.wrongWay"), FinePhone = new("police.fine.phone"),
        FineNoLight = new("police.fine.noLight"), FineTicket = new("police.fine.ticket"), TicketOffer = new("police.ticket.offer"),
        TicketRefused = new("police.ticket.refused");
}
