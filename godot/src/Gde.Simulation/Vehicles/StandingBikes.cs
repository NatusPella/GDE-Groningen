namespace Gde.Vehicles;

/// <summary>A bicycle that stands somewhere without a rider: its model in the vehicle register and its paint.</summary>
public readonly record struct StandingBike(string Model, int Paint);

/// <summary>
/// Which bicycle stands at a spot of the world. It follows from the place alone, so every screen of a session shows the
/// same one and nothing goes over the net.
/// </summary>
public static class StandingBikes
{
    // how often each stands about, mostly town bikes
    private static readonly (string Model, int Weight)[] Mix =
    [
        ("omafiets", 24), ("stadsfiets", 22), ("herenfiets", 14), ("transportfiets", 7), ("barrel", 10),
        ("mtb", 7), ("racefiets", 5), ("fatbike", 6), ("bakfiets", 3), ("bezorgfiets", 2),
    ];

    // the ones a basket, a crate or panniers fit on
    private static readonly (string Model, int Weight)[] Town = [("omafiets", 4), ("stadsfiets", 4), ("herenfiets", 2)];

    /// <summary>0xRRGGBB; black and dark colours come up more often.</summary>
    public static readonly int[] Paints =
        [0x1e1e1e, 0x1e1e1e, 0x23324a, 0x2f4a3a, 0x5a2a24, 0x3a3b3f, 0x8fb3a3, 0xd8cfb4, 0x6b2a5a, 0x9c2f27, 0x2f5d7c, 0xc9a227];

    /// <summary>The colours the baked scooters stand in.</summary>
    public static readonly int[] ScooterPaints = [0xe6e1d6, 0x8f2f2a, 0x7fa9b8, 0x2a2a2a];

    /// <summary>Stable for a spot, to the decimetre.</summary>
    public static uint Seed(double x, double y)
    {
        unchecked
        {
            var h = (uint)(long)Math.Round(x * 10) * 73856093u ^ (uint)(long)Math.Round(y * 10) * 19349663u;
            h ^= h >> 13;
            h *= 0x5bd1e995u;
            return h ^ (h >> 15);
        }
    }

    public static StandingBike At(double x, double y, bool town = false)
    {
        var seed = Seed(x, y);
        var mix = town ? Town : Mix;
        var sum = 0;
        foreach (var (_, weight) in mix) sum += weight;
        var roll = (int)(seed % (uint)sum);
        var model = mix[0].Model;
        foreach (var (name, weight) in mix)
        {
            if ((roll -= weight) >= 0) continue;
            model = name;
            break;
        }
        return new StandingBike(model, Paints[(seed >> 12) % (uint)Paints.Length]);
    }
}
