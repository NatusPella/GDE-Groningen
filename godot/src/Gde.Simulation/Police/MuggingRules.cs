using Gde.Core;

namespace Gde.Police;

/// <summary>
/// Street robbery (muggingrules.js): in a few quarters after dark a wallet can be snatched. A share of the money
/// goes, nobody is hit and nothing violent is shown; running the thief down brings it back.
/// </summary>
public static class MuggingRules
{
    public const long MinMoney = 25, MinLoss = 10, MaxLoss = 400;
    public const double Share = 0.2, Cooldown = 420, FirstGrace = 90, HazardPerSecond = 1.0 / 190, WarnFrom = 0.35;
    public const double SnatchReach = 1.3, CatchReach = 1.8, CatchGrace = 1.2, GiveUpAfter = 30, GiveUpDistance = 75;
    public const double ApproachSeconds = 7, SpawnMin = 10, SpawnMax = 15, ApproachSpeed = 3.4;
    // muggingrules.js fleeSpeed, against a runner of Stance.RunSpeed (6.8)
    public const double FleeSpeed = 6.0;

    public readonly record struct Risk(int Tier, TextKey Why);

    private static readonly TextKey Station = new("city.mugging.why.station"), Nightlife = new("city.mugging.why.nightlife"),
        Empty = new("city.mugging.why.empty");

    // chosen for what a place is at night, not for who lives there: crowds and empty business parks
    private static readonly Dictionary<string, Risk> Areas = new()
    {
        ["bu:BU00140008"] = new(2, Station),
        ["bu:BU00140000"] = new(2, Nightlife),
        ["bu:BU00140001"] = new(2, Nightlife),
        ["bu:BU00140002"] = new(2, Nightlife),
        ["bu:BU00140003"] = new(2, Nightlife),
        ["bu:BU00140109"] = new(1, Empty),
        ["bu:BU00140110"] = new(1, Empty),
        ["bu:BU00140503"] = new(1, Empty),
        ["bu:BU00140512"] = new(1, Empty),
        ["bu:BU00140513"] = new(1, Empty),
        ["bu:BU00140902"] = new(1, Empty),
    };

    public static bool TryRisk(string area, out Risk risk) => Areas.TryGetValue(area, out risk);

    /// <summary>0..1: how dangerous it is there now. A conquered quarter is safe.</summary>
    public static double Level(string? area, double night, bool conquered) =>
        area is null || conquered || !Areas.TryGetValue(area, out var risk) ? 0 : risk.Tier / 2.0 * Math.Clamp(night, 0, 1);

    public static long Stolen(long money) =>
        money < MinMoney ? 0 : Math.Min(money, Math.Clamp((long)Math.Round(money * Share / 5) * 5, MinLoss, MaxLoss));
}
