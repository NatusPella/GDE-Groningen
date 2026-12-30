namespace Gde.Game.Audio;

/// <summary>The reverb of the space round the ears, all 0..1 except the delay before the first echo; the default is the open air.</summary>
public readonly record struct ReverbSpace(double Wet = 0, double Size = 0, double Damping = 0.5, double DelayMs = 20);

public static class Acoustics
{
    /// <summary>A wall further than this counts as no wall.</summary>
    public const double Reach = 34;

    /// <summary>The distances at which the walls are looked for, from near to far.</summary>
    public static readonly double[] Steps = [3, 5, 8, 11, 15, 20, 26, 33];

    /// <summary>
    /// What the space does to a sound. <paramref name="walls"/> holds eight distances to the nearest wall, a quarter of a
    /// quarter turn apart, so that i and i + 4 face each other; <see cref="double.PositiveInfinity"/> is none.
    /// </summary>
    public static ReverbSpace For(bool tunnel, bool passage, bool indoors, string? room, bool cabin, ReadOnlySpan<double> walls)
    {
        var space = tunnel ? new ReverbSpace(0.42, 0.75, 0.2, 40)
            : indoors ? Room(room)
            : passage ? new ReverbSpace(0.32, 0.45, 0.3, 15)
            : Outside(walls);
        // the inside of a car keeps most of it out, except in a tunnel
        return cabin ? space with { Wet = space.Wet * (tunnel ? 0.6 : 0.3) } : space;
    }

    private static ReverbSpace Room(string? kind) => kind switch
    {
        "kerk" => new ReverbSpace(0.5, 0.9, 0.3, 60),
        "station" => new ReverbSpace(0.3, 0.75, 0.35, 45),
        "museum" or "bibliotheek" => new ReverbSpace(0.2, 0.55, 0.4, 25),
        "magazijn" or "garage" => new ReverbSpace(0.25, 0.6, 0.25, 25),
        "school" or "sportschool" or "ziekenhuis" => new ReverbSpace(0.18, 0.5, 0.4, 20),
        _ => new ReverbSpace(0.09, 0.2, 0.75, 8),
    };

    private static ReverbSpace Outside(ReadOnlySpan<double> walls)
    {
        if (walls.Length < 8) return default;
        double width = double.PositiveInfinity, far = 0;
        var around = 0;
        for (var i = 0; i < 8; i++)
        {
            if (walls[i] <= Reach) (around, far) = (around + 1, far + walls[i]);
            if (i < 4) width = Math.Min(width, walls[i] + walls[i + 4]);
        }
        // walls close on two sides: a narrow street or an alley, the narrower the more it rings
        if (width < 24)
        {
            var narrow = Math.Clamp((24 - width) / 16, 0, 1);
            return new ReverbSpace(0.07 + 0.15 * narrow, 0.3, 0.5, Math.Clamp(width / 2 / 343 * 1000 * 2, 10, 60));
        }
        // walls all round but far: a square, with a late and thin answer
        if (around >= 5) return new ReverbSpace(0.11 * Math.Min(1, (around - 3) / 4.0), 0.65, 0.6, Math.Clamp(far / around * 2 / 343 * 1000, 40, 180));
        return default;
    }
}
