namespace Gde.World;

/// <summary>
/// Runway 05/23 of Groningen Airport Eelde as OpenStreetMap has it (way 4623372: 53.111081, 6.5609 to 53.124947,
/// 6.590256, 45 m wide), in world metres. The home strip of the game stays where the school and the missions use it;
/// this is the real runway beside it (#1635). World data, the same for every player.
/// </summary>
public static class EeldeRunway
{
    public const string Id = "eelde-baan";

    /// <summary>Start (south-west end), heading in radians, length and width in metres.</summary>
    public static readonly (double X, double Y, double Heading, double Length, double Width) Strip = (-78.08, 12069.45, -0.68208, 2498.9, 45);

    /// <summary>Whether a tile (i, j) lies on or round the airport: its middle within reach of the runway.</summary>
    public static bool Around(int i, int j)
    {
        double dx = 830 + 1000.0 * i - Strip.X, dy = 575 + 1000.0 * j - Strip.Y, c = Math.Cos(Strip.Heading), s = Math.Sin(Strip.Heading);
        double along = dx * c + dy * s, across = dy * c - dx * s;
        return along > -700 && along < Strip.Length + 900 && Math.Abs(across) < 900;
    }

    /// <summary>Whether a point lies on the paved runway, with its overruns: no grass grows through it.</summary>
    public static bool Paved(double x, double y)
    {
        double dx = x - Strip.X, dy = y - Strip.Y, c = Math.Cos(Strip.Heading), s = Math.Sin(Strip.Heading);
        double along = dx * c + dy * s, across = dy * c - dx * s;
        return along > -30.5 && along < Strip.Length + 30.5 && Math.Abs(across) < Strip.Width / 2 + 0.5;
    }

    /// <summary>How far the approach and departure funnels reach past both ends of the runway: a three degree path is 30 m up there.</summary>
    public const double Funnel = 600;

    /// <summary>
    /// Whether nothing tall may stand at a point: on the runway, in the free strip beside it and in the funnels past both
    /// ends, which widen by 15 in 100. No tree, clump or mast is baked there (a plane landing in a film flew through them).
    /// </summary>
    public static bool Clear(double x, double y)
    {
        double dx = x - Strip.X, dy = y - Strip.Y, c = Math.Cos(Strip.Heading), s = Math.Sin(Strip.Heading);
        double along = dx * c + dy * s, across = dy * c - dx * s;
        var past = Math.Max(0, Math.Max(-along, along - Strip.Length));
        return past < Funnel && Math.Abs(across) < Strip.Width / 2 + 40 + 0.15 * past;
    }
}
