using Gde.Core;

namespace Gde.Police;

public enum RoadblockChoice { Fewer, Normal, More }

/// <summary>Difficulty options of a save that touch the police (difficulty.js).</summary>
public sealed record PoliceSettings(
    double SearchRadius = 1, double WitnessRange = 1, int CutoffFrom = 2, RoadblockChoice Roadblocks = RoadblockChoice.Normal,
    double Escape = 1, double Units = 1, double Fines = 1)
{
    public static readonly PoliceSettings Relaxed = new(0.85, 0.85, 3, RoadblockChoice.Fewer, 0.8, 0.75, 0.5);
    public static readonly PoliceSettings Normal = new();
    public static readonly PoliceSettings Hard = new(1.15, 1.1, 2, RoadblockChoice.More, 1.25, 1.25, 1.5);
}

/// <summary>One star level (wantedlevels.js). Radius in m, shrink in m/s, times in s.</summary>
public readonly record struct WantedLevel(double SearchRadius, double Shrink, double LoseAfter, double Cooldown, double RoadblockEvery, double RoadblockLife, int FootCops);

/// <summary>The numbers of the JavaScript game and the pure rules on them.</summary>
public static class PoliceRules
{
    private static readonly string[] CarModels = ["politie", "achtervolger", "surveillant"];

    /// <summary>The force drives three models (game/js/vehicle.js, POLICE_MODELLEN); a unit keeps its own.</summary>
    public static string CarModel(long unit) => CarModels[(int)(Math.Abs(unit) % CarModels.Length)];

    public const int MaxStars = 5;

    private static readonly WantedLevel[] Levels =
    [
        new(70, 1.4, 4, 10, 0, 0, 1),
        new(85, 1.3, 4.5, 12, 0, 0, 2),
        new(100, 1.2, 5, 14, 22, 45, 3),
        new(115, 1.1, 6, 17, 18, 50, 5),
        new(130, 1.0, 7, 20, 14, 55, 5),
    ];

    public static WantedLevel Level(int stars) => Levels[Math.Clamp(stars, 1, MaxStars) - 1];

    public const double SearchMinRadius = 25;
    public const double SwapCooldown = 60;
    public const double DisguiseCooldown = 60;
    public const double ResprayCooldown = 120;
    public const double MismatchDecay = 2.5;

    public const double SeeRangeCar = 55, SeeRangeFoot = 32, HeliSeeRadius = 14;
    public const double SightInterval = 0.25;

    // crime.js
    public const double StarHeat = 130, RampageHeat = 220, HeatCoolPerSecond = 7;
    public const double WitnessQuiet = 30, WitnessLoud = 45;
    public const double CallMin = 7, CallMax = 11;
    public const int BurglaryStars = 3;

    public static double Severity(CrimeKind kind) => kind switch
    {
        CrimeKind.Theft => 130,
        CrimeKind.Assault => 100,
        CrimeKind.Burglary => 45,
        _ => 0, // a collision is judged by what was hit; speeding is a fine, never a star (offences.js)
    };

    public const double CopBumpEvery = 2, CopContact = 2.6, CopClosing = 1.5, KnownSeconds = 480, KnownFactor = 1.25;
    /// <summary>Money from a crime stays loot the police can seize this long (gepaktinzet.js).</summary>
    public const double LootSeconds = 900;
    public const double GunfireEvery = 1.5, SecondShotAfter = 4, SecondShotPause = 20;

    /// <summary>Heat of an offence and the most stars it can bring on its own (crime.js, gunfirerules.js).</summary>
    public static (double Heat, int Cap) Weight(Offence kind) => kind switch
    {
        Offence.PedHit => (45, MaxStars),
        Offence.PedKill => (130, MaxStars),
        Offence.CopBump => (60, MaxStars),
        Offence.CopHit => (100, MaxStars),
        Offence.DrunkDriving => (40, MaxStars),
        Offence.TunedMoped => (30, MaxStars),
        Offence.CashVanBlown => (120, MaxStars),
        Offence.CashVanLoot => (60, MaxStars),
        Offence.Gunfire => (70, 3),
        Offence.BurglaryNoise => (45, MaxStars),
        _ => (70, 1),
    };

    // traffic (offences.js, flitspaalrules.js)
    public const double SpeedMarginKmh = 35; // speedlimit.js, for the agent and the camera alike
    public const long SpeedFine = 45;
    public const double SpeedingCooldown = 60, SpeedingWatchRange = 45;
    public const double CameraRadius = 6, CameraCooldown = 15, CameraFlatLimitKmh = 60;

    // arrest (police.js)
    // An arrest is telegraphed (a warning at once, a bar that fills) and leaves time to run: the JavaScript game took
    // one second on foot, which felt like no chance at all (owner, 29-12).
    public const double FootBustRange = 1.5, FootBustMaxSpeed = 3.4, FootBustTime = 3;
    public const double CarBustMaxSpeed = 2, CarBustCarRange = 6, CarBustCopRange = 4.1, CarBustTime = 3.5;
    /// <summary>The warning comes once the grip holds this long, and not again within the pause.</summary>
    public const double BustWarnAfter = 0.15, BustWarnPause = 6;

    /// <summary>A fine per star, never more than a fifth of what you carry (economy.js bustFine), scaled by difficulty.</summary>
    public static long BustFine(int stars, long money, double factor = 1)
    {
        var fine = Math.Min(stars * 60L, Math.Max(0, money) / 5);
        return (long)Math.Round(fine * Math.Clamp(factor, 0.5, 1.5), MidpointRounding.AwayFromZero);
    }

    // shooting (police.js): cartoon shots from three stars, seen only; no blood (constitution 6)
    public const int FireStars = 3;
    public const double FireRange = 28, ShotSpeed = 42, ShotDamage = 7, ShotFirstDelay = 1, ShotPause = 1.4, ShotPauseSpread = 1.2;
    public const double ShotSide = 0.62, ShotForward = 0.35, BodyRadius = 0.47, CarBodyRadius = 1.0, ShotVehicleScale = 0.6;

    // rams from behind the fleeing vehicle (police.js updateRam)
    public const double RamStartDistance = 22, RamMinDistance = 5, RamAbortDistance = 35, RamSeconds = 3, RamPauseMin = 4, RamPauseMax = 8;
    public const double RamRate = 0.2, RamRateLight = 0.9, RamBoost = 5, RamBoostLight = 8, RamBoostSpread = 2, RamContact = 2.6, RamMinSpeed = 3;

    // on foot (police/copfoot.js): a grab slows you, breath runs out only while wanted
    public const double GrabReach = 1.2, GrabMinSpeed = 3.6, StumbleSeconds = 1.2, StumbleFactor = 0.4, GrabPause = 6;
    public const double BreathMax = 4.5, BreathRecovery = 0.7, BreathTiredRecovery = 0.5, BreathRecover = 2, TiredPace = 4.2;

    // roadblocks (police.js tryRoadblock)
    public const double RoadblockSpacing = 4.2, RoadblockExtraChance = 0.5, RoadblockExtraBack = 5.5, FastRoadMps = 14, MainRoadMps = 22;
    public const int RoadblockOfficers = 2;

    /// <summary>Cars side by side: one per four metres of carriageway, a fourth on the widest at four stars.</summary>
    public static int RoadblockCars(double speedMps, int stars) => speedMps >= MainRoadMps && stars >= 4 ? 4 : speedMps >= FastRoadMps ? 3 : 2;

    // units (wantedlevels.js, police.js)
    private static readonly int[] CarTargets = [1, 2, 3, 4, 7];
    private static readonly int[] CountryTargets = [1, 1, 2, 2, 3];
    private static readonly double[] TopSpeeds = [30, 32, 35, 39, 44, 50];
    private static readonly double[] Accels = [5.5, 6, 6.5, 7, 7.5, 8];

    public static double TopSpeed(int stars) => TopSpeeds[Math.Clamp(stars, 0, MaxStars)];
    public static double Acceleration(int stars) => Accels[Math.Clamp(stars, 0, MaxStars)];

    public static int CarTarget(int stars, bool country, bool night, double unitsFactor)
    {
        if (stars < 1) return 0;
        var at = Math.Min(stars, MaxStars) - 1;
        var target = Math.Max(1, (int)Math.Round((country ? CountryTargets[at] : CarTargets[at]) * unitsFactor, MidpointRounding.AwayFromZero));
        return night && stars >= 2 ? target + 1 : target;
    }

    public static double CarStagger(int stars, bool country, bool night)
    {
        var stagger = country ? 6 : 1.4 + (stars <= 1 ? 1 : 0);
        return night ? stagger * 0.8 : stagger;
    }

    public static int FootTarget(int stars) => stars < 1 ? 0 : Math.Min(stars >= 4 ? 5 : 3, Level(stars).FootCops);

    public const int InterceptorFrom = 3, InterceptorEvery = 3;
    public const double InterceptorBoost = 1.12;
    public const int MotorFrom = 4, MotorMax = 2, HeliFrom = 4;

    /// <summary>Seconds between roadblocks and their lifetime; false when this level gets none.</summary>
    public static bool TryRoadblockPlan(int stars, RoadblockChoice choice, out double every, out double life)
    {
        var (from, factor) = choice switch { RoadblockChoice.Fewer => (4, 1.4), RoadblockChoice.More => (2, 0.75), _ => (3, 1.0) };
        (every, life) = (0, 0);
        if (stars < from) return false;
        var level = Level(stars);
        (every, life) = level.RoadblockEvery > 0 ? (level.RoadblockEvery * factor, level.RoadblockLife) : (26 * factor, 40);
        return true;
    }
}
