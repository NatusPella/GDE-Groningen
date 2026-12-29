using Gde.Core;

namespace Gde.Services;

public enum SiteKind : byte { BusStation, Parking, Fuel, Pharmacy, Doctors }

/// <summary>A real place an ambulance can be called to.</summary>
public readonly record struct CallSite(SiteKind Kind, WorldPos Where);

public enum YieldKind : byte { None, Aside, Stop }

/// <summary>A running siren. Heading in radians, 0 east (world frame, y south).</summary>
public readonly record struct Siren(WorldPos Position, double Heading, double Speed);

/// <summary>game/js/emergency.js, meldingsdoel.js and trafficyield.js.</summary>
public static class EmergencyRules
{
    public const double CallChancePerSecond = 1.0 / 45, CallTimeout = 120, ArriveMetres = 25, ArriveNearMetres = 80,
        ArriveStillSeconds = 2, ArrivePastMetres = 8, GraceSeconds = 60, GraceNearMetres = 450, GraceStillSeconds = 8,
        SiteMin = 250, SiteMax = 650, Cruise = 15;

    public static bool Arrived(double distance, double still, double best) =>
        distance < ArriveMetres || (distance < ArriveNearMetres && still > ArriveStillSeconds) || (best < ArriveNearMetres && distance > best + ArrivePastMetres);

    public static bool Expired(double now, double until, double distance, double still) =>
        now > until && !(now <= until + GraceSeconds && distance < GraceNearMetres && still < GraceStillSeconds);

    private static int Weight(SiteKind kind) => kind switch { SiteKind.BusStation => 3, SiteKind.Parking => 2, _ => 1 };

    public static TextKey SiteText(SiteKind kind) => SiteTexts[(int)kind];

    private static readonly TextKey[] SiteTexts =
    [
        new("services.call.busstation"), new("services.call.parking"), new("services.call.fuel"),
        new("services.call.pharmacy"), new("services.call.doctors"),
    ];

    /// <summary>Weighted pick among the sites 250 to 650 m away; -1 if none.</summary>
    public static int ChooseSite(IReadOnlyList<CallSite> sites, WorldPos from, double roll)
    {
        var total = 0;
        for (var i = 0; i < sites.Count; i++)
            if (InRange(sites[i], from)) total += Weight(sites[i].Kind);
        if (total == 0) return -1;
        var r = Math.Clamp(roll, 0, 0.999999) * total;
        for (var i = 0; i < sites.Count; i++)
        {
            if (!InRange(sites[i], from)) continue;
            r -= Weight(sites[i].Kind);
            if (r < 0) return i;
        }
        return -1;
    }

    private static bool InRange(CallSite site, WorldPos from) => site.Where.DistanceTo(from) is >= SiteMin and <= SiteMax;

    /// <summary>What a car does about the running sirens around it.</summary>
    public static YieldKind Yield(WorldPos car, double heading, ReadOnlySpan<Siren> sirens)
    {
        var (fx, fy) = (Math.Cos(heading), Math.Sin(heading));
        foreach (var e in sirens)
        {
            if (Math.Abs(e.Speed) < 1.5) continue; // a siren standing at the scene is simply passed
            var (dx, dy) = (e.Position.X - car.X, e.Position.Y - car.Y);
            if (dx * dx + dy * dy > 70 * 70 || Math.Abs(e.Position.Height - car.Height) > 3) continue;
            var forward = dx * fx + dy * fy;
            var lateral = Math.Abs(dy * fx - dx * fy);
            var same = Math.Cos(e.Heading - heading);
            if (forward < 0 && same > 0.5 && lateral < 8) return -forward > 10 ? YieldKind.Aside : YieldKind.Stop;
            if (forward > 0 && same < -0.5 && lateral < 8 && forward < 35) return YieldKind.Aside;
            if (forward > 0 && forward < 25 && Math.Abs(same) < 0.5 && lateral < 22 && Math.Abs(e.Speed) > 3)
                return forward > 10 ? YieldKind.Aside : YieldKind.Stop;
        }
        return YieldKind.None;
    }
}
