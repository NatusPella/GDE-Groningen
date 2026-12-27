namespace Gde.Aviation;

/// <summary>A runway from its threshold along its heading; Id names the field of a record.</summary>
public sealed record AirStrip(string Id, double X, double Y, double Heading, double Length, double Width)
{
    public double Along(double x, double y) => (x - X) * Math.Cos(Heading) + (y - Y) * Math.Sin(Heading);

    /// <summary>Metres beside the centre line, right is positive.</summary>
    public double Across(double x, double y) => -(x - X) * Math.Sin(Heading) + (y - Y) * Math.Cos(Heading);

    public bool Contains(double x, double y) =>
        Along(x, y) is >= -20 and var a && a <= Length + 20 && Math.Abs(Across(x, y)) <= Width / 2 + 6;
}

/// <summary>Grade 1..10 in tenths; Distance is metres past the aim point (negative: short of it), Pace is speed over stall speed.</summary>
public readonly record struct Grade(double Mark, double Sink, double Distance, double Line, double Pace, int Kmh, bool Hard, int Medal)
{
    /// <summary>The word of the card, as a text key suffix.</summary>
    public string Word => Mark >= 9 ? "butter" : Mark >= 8 ? "nice" : Mark >= 6.5 ? "tidy" : Mark >= 4.5 ? "better" : "rough";
}

/// <summary>The landing as a moment (game/js/landinggrade.js and landingchallenges.js).</summary>
public static class LandingGrading
{
    public const double AimPoint = 80, HardCap = 5;
    public const double Stall = 22;

    // 1 at `good` or better, 0 at `bad` or worse
    private static double Linear(double v, double good, double bad) => Math.Clamp(1 - (v - good) / (bad - good), 0, 1);

    public static double AimOf(double length) => Math.Min(AimPoint, (length > 0 ? length : 520) * 0.2);

    public static Grade? Of(double sink, double speed, AirStrip? strip, double x, double y, bool hard, double stall = Stall)
    {
        if (!double.IsFinite(sink) || !double.IsFinite(speed)) return null;
        var along = strip?.Along(x, y) ?? AimOf(0);
        var line = strip?.Across(x, y) ?? 0;
        var distance = along - AimOf(strip?.Length ?? 0);
        var pace = speed / (stall > 0 ? stall : Stall);
        var mark = 1 + 9 * (0.4 * Linear(Math.Max(0, sink), 1, 7) + 0.25 * Linear(Math.Abs(distance), 25, 250)
            + 0.2 * Linear(Math.Abs(line), 2, 15) + 0.15 * Linear(pace, 1.25, 2));
        if (hard) mark = Math.Min(mark, HardCap);
        mark = Math.Round(Math.Clamp(mark, 1, 10) * 10, MidpointRounding.AwayFromZero) / 10;
        var medal = mark >= 9 ? 3 : mark >= 7.5 ? 2 : mark >= 6 ? 1 : 0;
        return new Grade(mark, Math.Max(0, sink), distance, line, pace, (int)Math.Round(speed * 3.6), hard, medal);
    }

    /// <summary>The fixed list of small challenges, in the order of the bits of <see cref="Challenges"/>.</summary>
    public static readonly string[] ChallengeIds = ["boterzacht", "op-het-mikpunt", "middenlijn", "rustig-aan", "schoon", "driemaal-netjes"];

    /// <summary>The challenges this landing meets, one bit each.</summary>
    public static int Challenges(in Grade r)
    {
        if (r.Hard) return 0;
        bool soft = r.Sink < 1.5, aim = Math.Abs(r.Distance) <= 20, line = Math.Abs(r.Line) <= 3;
        return (soft ? 1 : 0) | (aim ? 2 : 0) | (line ? 4 : 0) | (r.Pace <= 1.3 ? 8 : 0) | (r.Mark >= 9 ? 16 : 0) | (soft && aim && line ? 32 : 0);
    }
}
