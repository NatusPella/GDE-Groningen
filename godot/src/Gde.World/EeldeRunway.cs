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

    /// <summary>Whether a point lies on the runway or in the free strip beside it: no tree stands there.</summary>
    public static bool Clear(double x, double y)
    {
        double dx = x - Strip.X, dy = y - Strip.Y, c = Math.Cos(Strip.Heading), s = Math.Sin(Strip.Heading);
        double along = dx * c + dy * s, across = dy * c - dx * s;
        return along > -90 && along < Strip.Length + 90 && Math.Abs(across) < Strip.Width / 2 + 40;
    }
}
