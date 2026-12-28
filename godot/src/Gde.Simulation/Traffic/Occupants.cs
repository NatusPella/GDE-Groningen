namespace Gde.Traffic;

/// <summary>Who sits next to the driver of a car (game/js/occupants.js): the same car always has the same people.</summary>
public static class Occupants
{
    private static double Chance(string model) => model switch
    {
        "hatch" => 0.18, "sedan" => 0.22, "wagon" => 0.3, "suv" => 0.28, "sport" => 0.12, "van" or "foodtruck" or "cashvan" => 0.3,
        "taxi" => 0.5, "politieauto" => 0.55,
        "bus" or "streekbus" or "stadsbus" or "midibus" or "truck" or "tractor" or "quad" => 0,
        _ => 0.15,
    };

    private const double Rear = 0.25;

    /// <returns>0, 1 (the front seat) or 2 (front and back).</returns>
    public static int Passengers(long key, string model)
    {
        var chance = Chance(model);
        if (chance <= 0 || Roll(key, 17) >= chance) return 0;
        return model != "politieauto" && Roll(key, 29) < Rear ? 2 : 1;
    }

    // splitmix: an even spread out of neighbouring keys
    private static double Roll(long key, ulong salt)
    {
        var x = unchecked((ulong)key + salt * 0x9E3779B97F4A7C15UL);
        x = unchecked((x ^ (x >> 30)) * 0xBF58476D1CE4E5B9UL);
        x = unchecked((x ^ (x >> 27)) * 0x94D049BB133111EBUL);
        return ((x ^ (x >> 31)) >> 11) * (1.0 / (1UL << 53));
    }
}
