using Gde.Vehicles;

namespace Gde.Traffic;

/// <summary>
/// A place in or on a vehicle as it is drawn. Along towards the nose, Right to the right (negative is the driver's
/// side), Hip above the ground. Astride sits on a saddle instead of on a chair, Standing stands on a board.
/// </summary>
public readonly record struct CabSeat(double Along, double Right, double Hip, bool Astride = false, bool Standing = false);

/// <summary>
/// Who sits in a vehicle (game/js/occupants.js): where the places are and how many of them are taken. Everything follows
/// from the model and one number per vehicle, so the same car always has the same people on every screen.
/// </summary>
public static class Occupants
{
    /// <summary>Faster than this a vehicle that nobody said anything about still has somebody at the wheel.</summary>
    public const double Moving = 0.3;

    /// <summary>About one car in twelve is full.</summary>
    public const double FullChance = 1.0 / 12;

    /// <summary>The most that ride a passing bus that is not full.</summary>
    public const int BusUsual = 14;

    /// <summary>
    /// Somebody is at the wheel. <paramref name="crewed"/> is what the caller knows; without that a moving vehicle
    /// always has a driver.
    /// </summary>
    public static bool Manned(VehicleSpec spec, double speed, bool? crewed, bool wrecked) =>
        !wrecked && Places(spec).Length > 0 && (crewed ?? Math.Abs(speed) > Moving);

    private static readonly Dictionary<string, CabSeat[]> Cache = [];

    /// <summary>The places that can be seen, the driver first; never more than the seats of the model.</summary>
    public static CabSeat[] Places(VehicleSpec spec)
    {
        lock (Cache)
        {
            if (Cache.TryGetValue(spec.Id, out var known)) return known;
            var all = Layout(spec);
            return Cache[spec.Id] = all.Length > spec.Seats ? all[..spec.Seats] : all;
        }
    }

    private static CabSeat[] Layout(VehicleSpec spec)
    {
        double len = spec.Length, half = len / 2;
        // the airliner: the flight deck in the nose, the others on the first rows behind it
        if (spec.Heavy)
            // low enough for the pilots to stay under the roof of the nose
            return [new(11.1, -0.45, 2.4), new(11.1, 0.45, 2.4), new(6.4, -0.6, 2.75), new(6.4, 0.6, 2.75), new(5.5, -0.6, 2.75), new(5.5, 0.6, 2.75)];
        switch (spec.Family)
        {
            // a motorbike with a buddy seat
            case VehicleFamily.Motorcycle:
                return [new(-0.1, 0, 1.02, true), new(-0.45, 0, 1.06, true)];
            case VehicleFamily.Car when spec.Id == "quad":
                return [new(-0.3, 0, 0.98, true), new(-0.72, 0, 1.02, true)];
            case VehicleFamily.Car when IsVan(spec.Id):
            {
                // one bench in a cab far forward, the load behind it
                var x = half - 1.55;
                return [new(x, -0.55, 0.88), new(x, 0.55, 0.88), new(x, 0, 0.88)];
            }
            case VehicleFamily.Car:
            {
                var x = len * 0.06 - 0.45;
                // the sports cars sit a little lower, but not so low that the feet come through the floor
                var hip = spec.Id is "wervelwind" or "raket" ? 0.44 : spec.Id is "landjonker" or "borgheer" ? 0.66 : 0.46;
                // a pickup has no back seat: the bed starts there
                if (spec.Id is "laadbak" or "akkerbaas") return [new(x, -0.4, 0.62), new(x, 0.4, 0.62), new(x, 0, 0.62)];
                CabSeat driver = new(x, -0.38, hip), front = new(x, 0.38, hip),
                    left = new(x - 0.75, -0.42, hip - 0.03), right = new(x - 0.75, 0.42, hip - 0.03), middle = new(x - 0.75, 0, hip - 0.03);
                // a fare gets in the back
                return IsTaxi(spec.Id) ? [driver, right, left, front, middle] : [driver, front, right, left, middle];
            }
            case VehicleFamily.Truck:
            {
                var x = half - 1.25;
                return [new(x, -0.6, 1.66), new(x, 0.6, 1.66), new(x, 0, 1.66)];
            }
            // the chairs that are to be seen in it, the driver first
            case VehicleFamily.Bus:
                return [.. Gde.Transit.BusInterior.Of(spec.Id).Chairs.Select(c => new CabSeat(c.X, c.Z, c.Hip))];
            // on the chair of the cab, not in the grain tank behind it
            case VehicleFamily.Tractor when spec.Id == "maaidorser":
                return [new(half - 1.95, 0, 2.5)];
            case VehicleFamily.Tractor when spec.Id == "bietenrooier":
                return [new(half - 2.6, 0, 2.3)];
            case VehicleFamily.Tractor when spec.Id == "laadmachine":
                return [new(-0.5, 0, 1.15)];
            case VehicleFamily.Tractor:
            {
                var k = len / 4.3;
                return [new(-0.68 * k, 0, 1.66 * k)];
            }
            // a paddler stands on the board
            case VehicleFamily.Boat when spec.Id is "boot-sup" or "boot-supWit":
                return [new(-0.2, 0, 1.13, Standing: true)];
            // on the chairs of the model, not between them
            case VehicleFamily.Boat when spec.Id == "waterfiets":
                return [new(-0.3, -0.33, 0.68)];
            case VehicleFamily.Boat when spec.Id == "speedboot":
                return [new(-len * 0.18, -0.33, 0.62)];
            // the tour boat: the skipper aft and the company on the eleven benches either side of the aisle
            case VehicleFamily.Boat when spec.Id == "rondvaartboot":
            {
                var seats = new List<CabSeat> { new(-len * 0.22, 0, 0.5) };
                foreach (var (row, side) in (ReadOnlySpan<(int, int)>)[(0, -1), (1, 1), (3, -1), (3, 1), (4, 1), (6, -1), (7, 1), (7, -1), (9, 1), (10, -1), (10, 1), (5, 1), (8, -1)])
                    seats.Add(new(-4.6 + row * 0.95, side * (row % 2 == 0 ? 0.6 : 1.05), 0.5));
                return [.. seats];
            }
            // somebody at the helm; a ship's wheelhouse is too high up and too closed to show anybody
            case VehicleFamily.Boat:
                // behind the wheelhouse of a boat that has one, not inside its wall
                var aft = spec.Id switch { "sloep" or "politieboot" or "boot-sloepGrijs" => 0.34, "kajuitboot" => 0.36, _ => 0.22 };
                return len < 20 ? [new(-len * aft, 0, len < 4.5 || spec.Width < 1 ? 0.28 : 0.5)] : [];
            // in the cockpit that is open above the belly of the plane, one behind the other
            case VehicleFamily.Plane:
                return [new(0.15, 0, 1.76), new(-0.65, 0, 1.76)];
            // on the two seats in the bubble of the helicopter model
            case VehicleFamily.Helicopter:
                return [new(0.55, -0.4, 1.22), new(0.55, 0.4, 1.22)];
            default:
                return [];
        }
    }

    private static bool IsVan(string id) =>
        id is "kruier" or "kruier-oud" or "laadbaas" or "laadbaas-oud" or "klusbus" or "klusbus-ladders" or "pakezel" or "bezorgbus" or "wendbus" or "poen" or "ambulance" or "fjordfrituur" or "nieuwsbus"
        || id.StartsWith("cat-sjouwer", StringComparison.Ordinal);

    private static bool IsTaxi(string id) => id == "taxi" || id.StartsWith("nachtbraker", StringComparison.Ordinal);

    /// <returns>How many ride along with the driver, from none to every other place.</returns>
    public static int Passengers(long key, VehicleSpec spec)
    {
        var most = Places(spec).Length - 1;
        if (most <= 0 || spec.Family is VehicleFamily.Boat && spec.Id != "rondvaartboot") return 0;
        var roll = Roll(key, 17);
        // a police car or an ambulance has a partner or not
        if (spec.Id == "ambulance" || spec.Id.StartsWith("politie", StringComparison.Ordinal) || spec.Id.StartsWith("surveillant", StringComparison.Ordinal)
            || spec.Id.StartsWith("achtervolger", StringComparison.Ordinal))
            return roll < 0.6 ? 1 : 0;
        // a bus is often well filled, now and then every chair
        if (spec.Family == VehicleFamily.Bus) return roll < FullChance ? most : (int)(Roll(key, 29) * BusUsual);
        // nobody sails an empty tour: at least two in three benches are taken
        if (spec.Family == VehicleFamily.Boat) return most - (int)(Roll(key, 29) * most / 3);
        if (roll < FullChance) return most;
        // mostly the driver alone, sometimes one or two, seldom three
        var (one, two, three) = IsTaxi(spec.Id) ? (0.4, 0.08, 0.02) : (0.2, 0.08, 0.03);
        var rest = roll - FullChance;
        // a bench or a pillion: one along, or all of it
        if (most <= 2) return rest < one + two ? 1 : 0;
        return Math.Min(most, rest < one ? 1 : rest < one + two ? 2 : rest < one + two + three ? 3 : 0);
    }

    /// <summary>The number the looks of the passenger in this place follow from.</summary>
    public static int Seed(long key, int place) => (int)(Mix(key, 41UL + (ulong)place) >> 33);

    private static double Roll(long key, ulong salt) => (Mix(key, salt) >> 11) * (1.0 / (1UL << 53));

    // splitmix: an even spread out of neighbouring keys
    private static ulong Mix(long key, ulong salt)
    {
        var x = unchecked((ulong)key + salt * 0x9E3779B97F4A7C15UL);
        x = unchecked((x ^ (x >> 30)) * 0xBF58476D1CE4E5B9UL);
        x = unchecked((x ^ (x >> 27)) * 0x94D049BB133111EBUL);
        return x ^ (x >> 31);
    }
}
