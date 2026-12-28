namespace Gde.Game.Audio;

// The station card (radiocard.js), pure: what it says and how long it stays.

/// <param name="Dial">Where the needle stands on the FM band, 0..1; null when off.</param>
public sealed record RadioCardModel(string? Channel, double? Dial, double[] Marks);

public static class RadioCards
{
    public const double ShowSeconds = 4.5, TitleExtraSeconds = 2.5;
    /// <summary>A key held this long opens the station wheel instead of tuning on.</summary>
    public const double WheelHoldSeconds = 0.35;
    private const double DialMin = 87.5, DialMax = 108.5;
    private const int NowMax = 46;

    public static double? DialAt(string? frequency) =>
        double.TryParse(frequency?.Replace(',', '.'), System.Globalization.CultureInfo.InvariantCulture, out var f)
            ? Math.Clamp((f - DialMin) / (DialMax - DialMin), 0, 1) : null;

    /// <param name="channel">The station on, null when the radio is off.</param>
    public static RadioCardModel Model(string? channel, IEnumerable<(string Id, string Frequency)> open)
    {
        var all = open.ToList();
        var own = all.FirstOrDefault(c => c.Id == channel).Frequency;
        return new RadioCardModel(channel, DialAt(own), [.. all.Select(c => DialAt(c.Frequency)).OfType<double>()]);
    }

    public static string Clip(string text)
    {
        var t = text.Trim();
        return t.Length <= NowMax ? t : t[..(NowMax - 1)].TrimEnd() + "…";
    }

    /// <summary>A record that starts while the card is up keeps it up long enough to read.</summary>
    public static double Extend(double left) => Math.Max(left, TitleExtraSeconds);
}
