namespace Gde.Aviation;

public enum LampColour : byte { White, Green, Red }

/// <summary>
/// What makes a strip look like an airfield (#1635, game/js/airfield.js and papi.js): runway lights, the centre
/// line, the four PAPI boxes beside the landing end, the windsock and the flags. All of it follows from the strip,
/// so every player sees the same field; nothing goes over the network.
/// </summary>
public static class Airfield
{
    private const double LampGap = 30, LampOutside = 2.2, PapiAlong = 0.12, PapiAside = 13, PapiSpacing = 8;
    private const double PapiReach = 1800, Glide = 3, Spread = 0.33;

    /// <summary>The real runway of Eelde (<see cref="Gde.World.EeldeRunway"/>): a field to land on and with its own PAPI.</summary>
    public static readonly AirStrip Runway = new(Gde.World.EeldeRunway.Id, Gde.World.EeldeRunway.Strip.X, Gde.World.EeldeRunway.Strip.Y,
        Gde.World.EeldeRunway.Strip.Heading, Gde.World.EeldeRunway.Strip.Length, Gde.World.EeldeRunway.Strip.Width);

    public static (double X, double Y) Point(AirStrip strip, double along, double across = 0)
    {
        double c = Math.Cos(strip.Heading), s = Math.Sin(strip.Heading);
        return (strip.X + c * along - s * across, strip.Y + s * along + c * across);
    }

    /// <summary>Two rows along the edges, green at the start and red at the end, and a green bar across the threshold.</summary>
    public static List<(double X, double Y, LampColour Colour)> Lamps(AirStrip strip)
    {
        var lamps = new List<(double, double, LampColour)>();
        var half = strip.Width / 2 + LampOutside;
        var n = Math.Max(2, (int)Math.Round(strip.Length / LampGap));
        for (var i = 0; i <= n; i++)
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            {
                var (x, y) = Point(strip, i * strip.Length / n, side * half);
                lamps.Add((x, y, i == 0 ? LampColour.Green : i == n ? LampColour.Red : LampColour.White));
            }
        for (var k = -3; k <= 3; k++)
        {
            var (x, y) = Point(strip, -1.5, k * (strip.Width / 7));
            lamps.Add((x, y, LampColour.Green));
        }
        return lamps;
    }

    /// <summary>The middle of each stripe of the dashed centre line.</summary>
    public static IEnumerable<(double X, double Y)> Stripes(AirStrip strip)
    {
        for (double a = 30; a + 12 < strip.Length - 20; a += 24) yield return Point(strip, a + 6);
    }

    public static (double X, double Y) PapiBox(AirStrip strip, int box) =>
        Point(strip, strip.Length * PapiAlong, strip.Width / 2 + PapiAside + (box - 1.5) * PapiSpacing);

    /// <summary>
    /// How many of the four lights are white for somebody at this place, <paramref name="height"/> above the runway:
    /// two is on the glide path, four too high. -1 when the boxes show nothing (wrong side, too far, too wide).
    /// </summary>
    public static int Papi(AirStrip strip, double x, double y, double height)
    {
        var distance = strip.Length * PapiAlong - strip.Along(x, y);
        if (!(distance > 20) || distance > PapiReach || Math.Abs(strip.Across(x, y)) > 220) return -1;
        var angle = Math.Atan2(height, distance) * 180 / Math.PI;
        var white = 0;
        for (var i = 0; i < 4; i++)
            if (angle > Glide + (i - 1.5) * Spread) white++;
        return white;
    }

    public static (double X, double Y) Windsock(AirStrip strip) => Point(strip, strip.Length * 0.5, -(strip.Width / 2 + 24));

    public static (double X, double Y) Flag(AirStrip strip, int flag) => Point(strip, -10 - flag * 6, -(strip.Width / 2 + 40));

    /// <summary>How far the windsock hangs down, 0 straight out to 1.2 radians limp, for a wind of 0..1.</summary>
    public static double SockDroop(double windStrength) => (1 - Math.Clamp(windStrength * 2, 0, 1)) * 1.2;
}
