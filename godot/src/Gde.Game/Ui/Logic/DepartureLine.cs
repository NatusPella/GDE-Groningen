namespace Gde.Ui;

/// <summary>One train on the time axis of the board; the wait in seconds of the game clock.</summary>
public readonly record struct LinePoint(double Wait, bool Late, bool Cancelled);

/// <summary>
/// The time line of the departure board (departuretimeline.js): the next trains as marks on an axis from "nu" onwards.
/// The shape says as much as the colour: a dot is on time, a diamond is late, a cross does not run.
/// </summary>
public static class DepartureLine
{
    public const int Most = 5, Cells = 24;
    public const double Shortest = 900, Longest = 3600, Step = 900;

    public static double Horizon(IEnumerable<LinePoint> points)
    {
        var far = points.Aggregate(0.0, (m, p) => Math.Max(m, p.Wait));
        return Math.Clamp(Math.Ceiling(far / Step) * Step, Shortest, Longest);
    }

    public static string Draw(IReadOnlyList<LinePoint> points)
    {
        if (points.Count == 0) return "";
        var horizon = Horizon(points.Take(Most));
        var axis = Enumerable.Repeat('─', Cells + 1).ToArray();
        foreach (var p in points.Take(Most).Reverse())
            axis[(int)Math.Round(Math.Clamp(p.Wait / horizon, 0, 1) * Cells)] = p.Cancelled ? '✕' : p.Late ? '◆' : '●';
        return $"nu {new string(axis)} +{horizon / 60:0} min";
    }
}
