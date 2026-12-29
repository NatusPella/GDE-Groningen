namespace Gde.Vehicles;

/// <summary>
/// Dirt, rust and a sticker per vehicle (game/js/vehiclewear.js): follows from a number every player has, so
/// everyone sees the same dirty car and nothing goes over the net. Two bits of dirt, two of rust, three of sticker.
/// </summary>
public static class VehicleWear
{
    /// <summary>How the damage shows, as three bits: dents from none to badly (two bits) and burnt out.</summary>
    public static int Damage(Vehicle vehicle)
    {
        if (vehicle.Wrecked) return 7;
        return vehicle.Disabled || vehicle.Health < 25 ? 3 : vehicle.Health < 55 ? 2 : vehicle.Health < 85 ? 1 : 0;
    }

    /// <summary>The loader's arm and bucket in six bits each.</summary>
    public static int ArmCode(double lift, double tilt) => ((int)Math.Round(lift / 0.012) & 63) | (((int)Math.Round(tilt / 0.03) & 63) << 6);

    /// <summary>
    /// What hangs behind a tractor, above the twelve bits of <see cref="ArmCode"/> in the same number: the work in three
    /// bits, the load in four and whether it is broken.
    /// </summary>
    /// <summary>The implement number of the mower, after those of the farm tasks (#1969).</summary>
    public const byte Mower = 7;

    public static int ImplementCode(int work, double load, bool broken) =>
        ((work & 7) << 12) | ((int)Math.Round(Math.Clamp(load, 0, 1) * 15) << 15) | (broken ? 1 << 19 : 0);

    public static (int Work, double Load, bool Broken) Implement(int code) => ((code >> 12) & 7, ((code >> 15) & 15) / 15.0, (code & (1 << 19)) != 0);

    public static int Code(long id, VehicleSpec spec)
    {
        if (spec.Family is not (VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus)) return 0;
        if (spec.Id is "politie" or "ambulance" or "fjordfrituur" or "taxi" or "nachtbraker" or "poen" or "escapade"
            || spec.Id.StartsWith("achtervolger", StringComparison.Ordinal) || spec.Id.StartsWith("surveillant", StringComparison.Ordinal)) return 0;
        // rust buckets and the older generations are dirty more often
        var old = spec.Id is "roestbak" or "tokkie" || spec.Id.EndsWith("-oud", StringComparison.Ordinal) ? 1.0 : 0;
        var state = unchecked((ulong)id * 2654435761ul + 0x9e3779b97f4a7c15ul);
        double Next()
        {
            unchecked
            {
                state += 0x9e3779b97f4a7c15ul;
                var h = (state ^ (state >> 30)) * 0xbf58476d1ce4e5b9ul;
                h = (h ^ (h >> 27)) * 0x94d049bb133111ebul;
                return ((h ^ (h >> 31)) >> 11) / 9007199254740992.0;
            }
        }
        var wide = Next() < 0.3 + old * 0.3 ? 4 : 2;
        var dirt = (int)(Next() * wide);
        var rust = Next() < 0.1 + old * 0.35 ? 1 + (int)(Next() * 3) : 0;
        var sticker = Next() < 0.14 + old * 0.1 ? 1 + (int)(Next() * 4) : 0;
        if (spec.Family == VehicleFamily.Bus) return Math.Min(dirt, 2);
        return dirt | (rust << 2) | (sticker << 4);
    }
}
