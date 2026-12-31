namespace Gde.Game.Audio;

/// <summary>
/// The sound of driving on a flat tyre, made as two loops of one second: the slap of the loose rubber with the knock
/// of the rim, played faster the faster the wheel turns, and the metal that scrapes over the street.
/// </summary>
public static class RimSound
{
    public const double Seconds = 1;
    /// <summary>Slaps in the loop as it is made; at pitch 1 the car does about 40 km/h.</summary>
    public const int Slaps = 6;

    public static double FlapLevel(double speed) => speed < 0.5 ? 0 : 0.34 * Math.Clamp(speed / 4, 0.25, 1);
    public static double FlapPitch(double speed) => Math.Clamp(Math.Abs(speed) / 11, 0.35, 2.4);
    public static double ScrapeLevel(double speed) => 0.26 * Math.Clamp((speed - 2) / 14, 0, 1);
    public static double ScrapePitch(double speed) => 0.8 + Math.Min(35, Math.Abs(speed)) * 0.016;

    public static Func<double, double> Flap()
    {
        var noise = Noise(11);
        return t =>
        {
            var since = t * Slaps % 1 / Slaps;
            var slap = Math.Exp(-since * 45) * Math.Min(1, since * 900);
            var rumble = Math.Sin(Math.Tau * 42 * t) * (0.25 + 0.15 * Math.Sin(Math.Tau * 3 * t));
            return 0.8 * slap * (0.7 * Math.Sin(Math.Tau * 72 * since) + 0.5 * noise(t)) + 0.35 * rumble
                + 0.12 * slap * Math.Sin(Math.Tau * 880 * since);
        };
    }

    public static Func<double, double> Scrape()
    {
        var noise = Noise(23);
        var fine = Noise(37);
        return t =>
        {
            // the grain comes and goes, whole turns per loop so it closes without a click
            var grit = 0.6 + 0.25 * Math.Sin(Math.Tau * 13 * t) + 0.15 * Math.Sin(Math.Tau * 31 * t + 1);
            var hiss = fine(t) - fine(t - 1.0 / 7000);
            var ring = Math.Sin(Math.Tau * 2140 * t + 3 * noise(t)) * 0.18 + Math.Sin(Math.Tau * 3170 * t) * 0.07;
            return grit * (0.45 * hiss + ring + 0.2 * noise(t));
        };
    }

    // the same noise every time and periodic over the loop
    private static Func<double, double> Noise(int seed)
    {
        var random = new Random(seed);
        var table = new double[8192];
        for (var i = 0; i < table.Length; i++) table[i] = random.NextDouble() * 2 - 1;
        return t =>
        {
            var at = (t - Math.Floor(t)) * table.Length;
            var i = (int)at;
            var k = at - i;
            return table[i % table.Length] * (1 - k) + table[(i + 1) % table.Length] * k;
        };
    }
}
