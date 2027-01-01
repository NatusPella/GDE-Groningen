namespace Gde.Vehicles;

/// <summary>Parts that come off in a hard crash (game/js/vehicledamage.js). One bit each.</summary>
[Flags]
public enum LooseParts : byte { None = 0, Grille = 1, Mirrors = 2, Hubcaps = 4, Exhaust = 8 }

/// <summary>
/// How hard every side of a vehicle was hit, and which parts that knocked off. World state: the same for every
/// player; the loose bits travel in the snapshot of the vehicle. A repair empties it.
/// </summary>
public struct VehicleDents
{
    public double Front, Rear, Side;

    /// <summary>How much of <see cref="Side"/> was on the right; the rest was on the left.</summary>
    public double Right;

    public readonly LooseParts Loose(VehicleSpec spec)
    {
        if (spec.Family is not (VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor)) return LooseParts.None;
        var loose = LooseParts.None;
        if (Front >= 1.0) loose |= LooseParts.Grille;
        if (Side >= 0.9) loose |= LooseParts.Mirrors;
        if (Side >= 1.6) loose |= LooseParts.Hubcaps;
        if (Rear >= 1.2) loose |= LooseParts.Exhaust;
        return loose;
    }

    /// <summary>A hit at <paramref name="closing"/> m/s; (nx, ny) points from what was hit towards the vehicle.</summary>
    public void Add(double heading, double nx, double ny, double closing)
    {
        if (closing < 3) return;
        var strength = Math.Min(1, closing / 14);
        double c = Math.Cos(heading), s = Math.Sin(heading);
        double along = -(nx * c + ny * s), across = -(-nx * s + ny * c);
        if (Math.Abs(along) < Math.Abs(across))
        {
            Side += strength;
            if (across > 0) Right += strength;
        }
        else if (along >= 0) Front += strength;
        else Rear += strength;
    }
}
