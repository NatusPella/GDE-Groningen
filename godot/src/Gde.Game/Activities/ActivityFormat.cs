using System.Globalization;
using Gde.Activities;

namespace Gde.Game.Activities;

internal static class Dutch
{
    public static readonly CultureInfo Culture = CultureInfo.GetCultureInfo("nl-NL");
}

internal static class ActivityFormat
{
    public static string Score(ActivityDefinition def, double score) => def.Rules switch
    {
        "race" or "swim" or "climb" => Time(score),
        "discgolf" or "discgolf18" or "pitchputt" => score > 0 ? $"+{score:0}" : $"{score:0}",
        "fishing" => score.ToString("0.00", Dutch.Culture) + " kg",
        "walk" => score.ToString("0.0", Dutch.Culture) + " m/s",
        "carillon" => Math.Round(Math.Max(0, score) * 100).ToString("N0", Dutch.Culture) + " punten",
        "dive" => score.ToString("0.0", Dutch.Culture) + " m",
        _ => score.ToString("N0", Dutch.Culture),
    };

    public static string Time(double seconds) => $"{(int)seconds / 60}:{(seconds % 60).ToString("00.0", Dutch.Culture)}";
}

internal sealed record CourseHole(Spot Tee, Spot Target, int Par, Circle[] Bunkers, Circle[] Water);

internal static class ActivityCourse
{
    /// <summary>The hole a golf run is on, as GolfRuns.cs plays it (the second nine reversed).</summary>
    public static CourseHole? Hole(ActivityData data, GolfRun run)
    {
        if (run is PitchPuttRun)
        {
            var putt = data.Courses.Pitchputt;
            if (run.Hole >= putt.Length) return null;
            var h = putt[run.Hole];
            return new CourseHole(h.Tee, h.Cup, h.Par, h.Bunkers, h.Water);
        }
        var disc = data.Courses.Discgolf;
        if (run.Hole >= disc.Length * 2) return null;
        var d = disc[run.Hole % disc.Length];
        return run.Hole < disc.Length ? new CourseHole(d.Tee, d.Basket, d.Par, [], []) : new CourseHole(d.Basket, d.Tee, d.Par, [], []);
    }
}
