namespace Gde.Places;

/// <summary>A thing or a person of a dressed mission spot, metres along and to the side of the spot.</summary>
/// <summary><see cref="Text"/> is the text key of what a banner says.</summary>
public readonly record struct DressItem(string Kind, double Along, double Side, double Angle = 0, double Up = 0, string? Text = null);

/// <summary>
/// What stands round a mission spot (game/js/missiedecor.js): only during these stages of that mission. Fixed, so
/// every player sees the same.
/// </summary>
public sealed record Dressing(string Mission, int FirstStage, int LastStage, double X, double Y, DressItem[] Props, DressItem[] People)
{
    public bool Shows(string mission, int stage) => mission == Mission && stage >= FirstStage && stage <= LastStage;

    public (double X, double Y) Spot(double x, double y, in DressItem item) => (x + item.Along, y + item.Side);

    private static DressItem[] Row(string kind, int count, double along, double side, double step) =>
        Enumerable.Range(0, count).Select(i => new DressItem(kind, along + i * step, side)).ToArray();

    private static DressItem[] Ring(string kind, int count, double radius) => Enumerable.Range(0, count)
        .Select(i => new DressItem(kind, Math.Cos(i * Math.Tau / count) * radius, Math.Sin(i * Math.Tau / count) * radius, i * Math.Tau / count + Math.PI / 2)).ToArray();

    public static readonly Dressing[] All =
    [
        // the stunt arena on the Grote Markt
        new("M01", 1, 1, 168.69, 70.04, [.. Ring("dranghek", 12, 14), new("spandoek", 0, -17)],
            [new("kijker", 0, -12.3, 1.57), new("kijker", -10, 7.2, -0.9), new("kijker", 9, 8.6, -2.2)]),
        // the quay where the container waits
        new("M13", 1, 5, 18950.66, -25240,
            [new("kist", 6, -9, 0.2), new("kist", 7.4, -9.6, 0.7), new("kist", 9.5, -8.6, -0.2), new("ton", -6, 9), new("ton", -4.8, 9.8),
                new("ton", 8, 9.6), new("vaandel", 12, -9), new("vaandel", 12, 9)],
            [new("kijker", 5, 7, -1.2), new("kijker", 6.2, 7.8, -1), new("kijker", -5, -8, 1.3)]),
        // the platform of the steam train
        new("M19", 1, 2, 21726.5, 12340.85,
            [new("bank", 6, -8.5), new("bank", 10, -8.5), new("bank", 14, -8.5), new("perronbord", 4.5, -9.6), new("vaandel", 16, 9), new("vaandel", 16, -9)],
            [new("kijker", 8, 7.5, -1.6), new("kijker", 12, 8.6, -1.4), new("kijker", 3, -8, 1.4), .. Row("kijker", 8, -4, 10, 2.5)]),
        // the re-enactment at Bourtange
        new("M20", 1, 12, 42400.47, 22844.48,
            [new("tent", 9, -9.5, -0.25), new("tent", 13, 8.5, 0.35), new("kanon", 7.5, 7.6, -0.15), new("kanon", 8.5, -6.4, 0.2),
                new("vaandel", 5.5, 9.4), new("vaandel", 15, -7.2), new("kist", 11, 4.8, 0.4), new("ton", 11.8, 5.6), new("spandoek", 16.5, 0)],
            [new("speler", 6.8, 6, -0.5), new("speler", 7.4, 5, -0.3), new("speler", 9, 6.6, -0.6), new("speler", 9.8, 5.2, -0.2),
                .. Row("kijker", 3, 13.5, -11, 1.2), .. Row("kijker", 3, 13.5, 11, 1.2)]),
        // the yard of Tinus' barn
        new("M22", 2, 3, -10482.8, -3167.02,
            [new("tractor", -7.5, 7, 1.2), new("baal", 6, -7.5, 0.3), new("baal", 7, -8.4, 1.1), new("baal", 6.4, -8, 2, 0.9), new("kist", -4.5, -5.8, -0.3),
                new("kist", -5.2, -6.6, 0.4), new("ton", -6, 5.4), new("bank", -3, 6.2, -1.2)],
            [new("kijker", -4, 4.8, 1.1), new("kijker", -4.8, 5.6, 1.3), new("kijker", 4.5, 5.6, -1.4)]),
        // the square with the jury and the stalls
        new("M26", 1, 12, 188.69, 65.04,
            [new("jurytafel", 10, 0, Math.PI), new("kraam", 8, -9.5, -0.3), new("kraam", 11.5, -10.5, -0.1), new("kraam", 8, 9.5, 0.3),
                new("kraam", 11.5, 10.5, 0.1), new("vaandel", 14, -6), new("vaandel", 14, 6), new("spandoek", 17, 0)],
            [new("kijker", 11.3, -1.3, Math.PI), new("kijker", 11.3, 0, Math.PI), new("kijker", 11.3, 1.3, Math.PI), new("kijker", 9, -8.2, 1.4),
                .. Ring("kijker", 16, 9).Select(p => p with { Along = p.Along + 12 })]),
    ];
}

/// <summary>What a door shows of the building behind it (game/js/interior_door_cue.js).</summary>
public readonly record struct DoorCue(bool Glow, bool? OpenSign)
{
    /// <summary>A home has no sign, and shows nothing while it is shut.</summary>
    public static DoorCue? For(bool home, bool enterable) =>
        home && !enterable ? null : new DoorCue(enterable, home ? null : enterable);
}
