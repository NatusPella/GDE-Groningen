namespace Gde.Game.Craft;

/// <summary>A thing the pigeon still has to reach: where, how close and between which heights (metres).</summary>
public readonly record struct PigeonTarget(string Id, double X, double Y, double Reach, double Low = 0, double High = 120);

/// <summary>
/// What the pigeon reads about its targets (game/js/pigeonguidelogic.js): the nearest one with distance and direction in
/// words, and how far the job is. Pure, so it is tested without a world.
/// </summary>
public static class PigeonGuide
{
    /// <summary>Text key suffix of the direction of a target, seen from a bird heading <paramref name="heading"/> (radians).</summary>
    public static string Direction(double heading, double fromX, double fromY, double toX, double toY)
    {
        var turn = Math.IEEERemainder(Math.Atan2(toY - fromY, toX - fromX) - heading, 2 * Math.PI);
        var size = Math.Abs(turn);
        if (size < 0.35) return "ahead";
        if (size > 2.5) return "behind";
        var side = turn > 0 ? "right" : "left";
        return size < 1.2 ? side + "_ahead" : size < 1.95 ? side : side + "_behind";
    }

    /// <summary>Metres to the nearest 5, tens or, from a kilometre, tenths.</summary>
    public static string Distance(double metres)
    {
        metres = double.IsFinite(metres) && metres > 0 ? metres : 0;
        if (metres >= 1000) return (Math.Round(metres / 100) / 10).ToString("0.#", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")) + " km";
        var step = metres < 100 ? 5 : 10;
        return $"{Math.Round(metres / step) * step} m";
    }

    public static int Nearest(IReadOnlyList<PigeonTarget> targets, double x, double y)
    {
        var (best, far) = (-1, double.MaxValue);
        for (var i = 0; i < targets.Count; i++)
        {
            var d = Math.Pow(targets[i].X - x, 2) + Math.Pow(targets[i].Y - y, 2);
            if (d < far) (best, far) = (i, d);
        }
        return best;
    }
}
