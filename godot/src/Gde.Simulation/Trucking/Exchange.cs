namespace Gde.Trucking;

/// <summary>A load of the freight exchange. All clients are invented; Rank is the first career rank that may carry it.</summary>
public sealed record Cargo(string Id, string Kind, string Trailer, int MinTons, int MaxTons, int Rank);

/// <summary>The rules of the freight exchange (game/js/vrachtbeurs.js).</summary>
public static class Exchange
{
    public const int BoardSize = 6;
    public const double AverageSpeed = 13, RoadFactor = 1.28, MaxPayloadTons = 24;

    public static readonly IReadOnlyList<Cargo> Cargoes =
    [
        new("groente", "cold", "koel", 8, 18, 1), new("kaas", "cold", "koel", 10, 20, 1), new("roomijs", "cold", "koel", 4, 12, 2),
        new("cement", "normal", "zeil", 14, 24, 1), new("kasten", "normal", "zeil", 6, 14, 1), new("kratten", "normal", "zeil", 5, 16, 1),
        new("zand", "normal", "bak", 16, 24, 1), new("compost", "normal", "bak", 12, 22, 1), new("glas", "fragile", "zeil", 4, 10, 2),
        new("poppen", "fragile", "zeil", 3, 8, 3), new("verf", "dangerous", "zeil", 10, 20, 4), new("zuur", "dangerous", "zeil", 8, 18, 4),
        new("gas", "dangerous", "zeil", 6, 14, 5), new("mast", "oversize", "zeil", 14, 24, 5), new("schip", "oversize", "zeil", 10, 22, 6),
    ];

    /// <summary>Short runs first, regional from rank 3, national from rank 5.</summary>
    public static readonly string[] Classes = ["short", "regional", "national"];

    public static int OpenClasses(int rank) => rank >= 5 ? 3 : rank >= 3 ? 2 : 1;

    public static (double From, double To) Window(int cls) => cls switch { 0 => (2, 14), 1 => (14, 45), _ => (45, 140) };

    public static double KindFactor(string kind) => kind switch { "cold" => 1.1, "fragile" => 1.2, "oversize" => 1.35, "dangerous" => 1.45, _ => 1 };

    /// <summary>The speed limit for this load in m/s, 0 for none.</summary>
    public static double SpeedLimit(string kind) => kind switch { "oversize" => 15, "dangerous" => 19, _ => 0 };

    public static int LoadSeconds(double tons) => (int)Math.Round(8 + Math.Clamp(tons, 0, MaxPayloadTons) * 0.6);
    public static int UnloadSeconds(double tons) => (int)Math.Round(6 + Math.Clamp(tons, 0, MaxPayloadTons) * 0.45);

    public static long Price(double km, double tons, string kind, int cls)
    {
        var (rate, fixedPart) = cls switch { 0 => (80.0, 30), 1 => (68.0, 60), _ => (60.0, 120) };
        return (long)Math.Round(km * rate * (1 + Math.Clamp(tons, 0, MaxPayloadTons) / 40) * KindFactor(kind) / 5) * 5 + fixedPart;
    }

    /// <summary>0 plain, 1 rush (tighter, 20% more), 2 today (very tight, 40% more); it follows from the id of the order.</summary>
    public static int Urgency(string id)
    {
        var h = 2166136261u;
        foreach (var c in id) h = unchecked((h ^ c) * 16777619);
        var x = h % 100;
        return x < 8 ? 2 : x < 30 ? 1 : 0;
    }

    public static (double Time, double Pay) UrgencyFactors(int urgency) => urgency switch { 2 => (0.65, 1.4), 1 => (0.8, 1.2), _ => (1, 1) };

    public static int Deadline(double km, int cls, int loadSeconds, int unloadSeconds, int urgency)
    {
        var slack = cls switch { 0 => 0.4, 1 => 0.3, _ => 0.22 };
        var seconds = km * 1000 / AverageSpeed * (1 + slack) + loadSeconds + unloadSeconds;
        return (int)Math.Max(30, Math.Round(seconds * UrgencyFactors(urgency).Time));
    }

    /// <summary>The delivery statement: price minus lateness (4% a minute, at most 60%) and damage, plus 8% for early and clean.</summary>
    public static Statement Settle(long price, double seconds, double deadline, double damage)
    {
        var minutes = Math.Max(0, seconds - deadline) / 60;
        var late = minutes > 0 ? Math.Clamp(Math.Ceiling(minutes) * 0.04, 0, 0.6) : 0;
        var lateCut = (long)Math.Round(price * late);
        damage = Math.Clamp(damage, 0, 100);
        var damageCut = (long)Math.Round(price * 0.6 * damage / 100);
        var bonus = seconds > 0 && seconds < deadline * 0.85 && damage <= 0 ? (long)Math.Round(price * 0.08) : 0;
        return new Statement((int)Math.Ceiling(minutes), lateCut, damageCut, bonus, Math.Max(0, price - lateCut - damageCut + bonus));
    }

    /// <summary>The cargo damage of a crash that takes this much speed; a fragile load takes it twice as hard.</summary>
    public static double CrashDamage(double drop, string kind)
    {
        var factor = kind == "fragile" ? 2 : kind == "dangerous" ? 1.5 : 1;
        return Math.Max(8, drop < 3.5 ? 0 : Math.Min(40, Math.Round((drop - 3.5) * 3 * factor)));
    }
}

public sealed record Statement(int LateMinutes, long LateCut, long DamageCut, long Bonus, long Pay);
