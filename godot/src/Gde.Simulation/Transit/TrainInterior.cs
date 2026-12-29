namespace Gde.Transit;

/// <summary>The inside of one car. x runs along the track towards the front of the train, z across it.</summary>
public sealed class CarLayout
{
    public required double Length, FloorY;
    /// <summary>+1 a cab at the front end, -1 at the back end, 0 none.</summary>
    public required int Cab;
    public required bool Power;
    /// <summary>Where the wall of the cab stands; only with a cab.</summary>
    public double Bulkhead;
    public double SaloonFrom, SaloonTo;
    public readonly List<double> Doors = [];
    public readonly List<(double X, double Z)> Seats = [], Stand = [], Poles = [];
}

/// <summary>A traveller in a car; the seed gives the same look on every computer.</summary>
public readonly record struct Passenger(int Index, double X, double Z, bool Seated, double Facing, int Seed);

/// <summary>
/// The layout of the inside of the trains, walking in it and who rides along (game/js/treinlayout.js and
/// trainpassengers.js). Everything follows from the run and the car, so every player sees the same people.
/// </summary>
public static class TrainInterior
{
    public const double HalfWidth = 1.45, Aisle = 0.36, DoorZone = 1, Gangway = 0.62, CabDepth = 1.2, SeatPitch = 0.92, WalkSpeed = 2.2, Gap = 0.35;

    /// <summary>The cars of a set from the front to the back; a module without seats has Power.</summary>
    public static CarLayout[] Train(TrainLeg leg) => Train(SetOf(leg));

    private static readonly double[][] Lengths = [[17.5, 4.6, 17.5], [19.5, 5, 19.5], [26.5, 26.5, 26.5]];
    private static readonly CarLayout[]?[] Cache = new CarLayout[3][];

    /// <summary>0 a regional set, 1 the Wink of the east, 2 the double decker.</summary>
    public static int SetOf(TrainLeg leg) =>
        leg.Intercity ? 2 : leg.Destination.Contains("Winschoten") || leg.Destination.Contains("Veendam") ? 1 : 0;

    public static CarLayout[] Train(int set) => Cache[set] ??= [.. Lengths[set].Select((length, i) =>
        Car(length, i == 0 ? 1 : i == 2 ? -1 : 0, set != 2 && i == 1, set == 2))];

    private static CarLayout Car(double length, int cab, bool power, bool doubleDeck)
    {
        var car = new CarLayout { Length = length, Cab = cab, Power = power, FloorY = doubleDeck ? 0.55 : 0.75, SaloonFrom = -length / 2 + 0.1, SaloonTo = length / 2 - 0.1 };
        if (power) return car;
        var nose = doubleDeck ? 1.9 : 1.6;
        if (cab != 0)
        {
            car.Bulkhead = cab * (length / 2 - nose - CabDepth);
            if (cab > 0) car.SaloonTo = car.Bulkhead - 0.15;
            else car.SaloonFrom = car.Bulkhead + 0.15;
        }
        if (doubleDeck)
        {
            car.Doors.Add(-length / 2 + (cab == -1 ? nose : 0) + 3);
            car.Doors.Add(length / 2 - (cab == 1 ? nose : 0) - 3);
        }
        else
        {
            var end = cab != 0 ? cab : 1;
            car.Doors.Add(-end * (length / 2 - 3.2));
            car.Doors.Add(end * (length / 2 - 6.5));
        }
        car.Doors.Sort();
        for (var x = car.SaloonFrom + 0.55; x < car.SaloonTo - 0.5; x += SeatPitch)
        {
            if (NearDoor(car, x, 1.15) || cab != 1 && x > length / 2 - 1.2 || cab != -1 && x < -length / 2 + 1.2) continue;
            foreach (var z in (ReadOnlySpan<double>)[-1.07, -0.62, 0.62, 1.07]) car.Seats.Add((x, z));
        }
        foreach (var d in car.Doors)
        {
            foreach (var sx in (ReadOnlySpan<double>)[-0.78, 0.78])
                foreach (var sz in (ReadOnlySpan<double>)[-0.62, 0.62]) car.Poles.Add((d + sx, sz));
            foreach (var sx in (ReadOnlySpan<double>)[-0.45, 0.45])
                foreach (var sz in (ReadOnlySpan<double>)[-1.0, 1.0]) car.Stand.Add((d + sx, sz));
        }
        return car;
    }

    private static bool NearDoor(CarLayout car, double x, double reach)
    {
        foreach (var d in car.Doors)
            if (Math.Abs(x - d) < reach) return true;
        return false;
    }

    public static bool CanStand(CarLayout car, double x, double z)
    {
        if (x < -car.Length / 2 + 0.12 || x > car.Length / 2 - 0.12) return false;
        if (car.Power) return Math.Abs(z) <= Gangway;
        if (car.Cab != 0 && (x - car.Bulkhead) * car.Cab > 0)
            return Math.Abs(z) <= HalfWidth - 0.3 && x * car.Cab <= car.Length / 2 - 1.05 && (Math.Abs(x - car.Bulkhead) >= 0.12 || Math.Abs(z) <= Aisle);
        if (car.Cab != 0 && Math.Abs(x - car.Bulkhead) < 0.12) return Math.Abs(z) <= Aisle;
        var door = NearDoor(car, x, DoorZone);
        var open = car.Cab != 1 && x > car.Length / 2 - 1 || car.Cab != -1 && x < -car.Length / 2 + 1;
        if (open && !door) return Math.Abs(z) <= Gangway;
        return Math.Abs(z) <= (door ? HalfWidth - 0.3 : Aisle);
    }

    /// <summary>One step per axis, so that one slides along a wall; past the end of a car one is in the next.</summary>
    public static (int Car, double X, double Z) Walk(CarLayout[] train, int car, double x, double z, double dx, double dz)
    {
        if (CanStand(train[car], x + dx, z)) x += dx;
        else if (dx != 0 && Math.Abs(z) <= Gangway && Math.Abs(x + dx) > train[car].Length / 2 - 0.12 && Math.Sign(x + dx) == Math.Sign(dx))
        {
            // car 0 is the front: forwards is one car lower
            var next = car - Math.Sign(dx);
            if (next >= 0 && next < train.Length)
            {
                var nx = -Math.Sign(dx) * (train[next].Length / 2 - 0.2);
                if (CanStand(train[next], nx, z)) (car, x) = (next, nx);
            }
        }
        if (CanStand(train[car], x, z + dz)) z += dz;
        return (car, x, z);
    }

    /// <summary>How full the trains are at an hour of the game clock.</summary>
    public static double FillAt(double hour)
    {
        var h = (hour % 24 + 24) % 24;
        return h is >= 7 and < 9.5 or >= 16 and < 18.5 ? 0.55 : h is >= 9.5 and < 16 ? 0.35 : h is >= 18.5 and < 23 ? 0.25 : 0.1;
    }

    /// <summary>How full a run is: by the hour it leaves its first call.</summary>
    public static double FillOf(TrainLeg leg) => FillAt(Gde.Environment.DayClock.ToHour(leg.Calls[0].Depart % Gde.Environment.DayClock.DaySeconds));

    public static int Seed(TrainId id, int car) => unchecked((int)Mix((ulong)(((int)id.Type * 100_000 + id.Leg + 5000) * 8 + car)) & 0x7fffffff);

    private static ulong Mix(ulong v)
    {
        v ^= v >> 30;
        v *= 0xbf58476d1ce4e5b9;
        v ^= v >> 27;
        v *= 0x94d049bb133111eb;
        return v ^ (v >> 31);
    }

    /// <summary>The travellers of a car. There are always at least five seated, so a conductor always has a round.</summary>
    public static List<Passenger> Passengers(CarLayout car, int seed, double fill)
    {
        var found = new List<Passenger>();
        if (car.Power) return found;
        var random = new DeterministicRandomLite(seed);
        Pick(car.Seats, Math.Clamp((int)Math.Round(fill * 12), 5, 7), true);
        Pick(car.Stand, Math.Clamp((int)Math.Round(fill * 4), 0, 2), false);
        return found;

        void Pick(List<(double X, double Z)> spots, int most, bool seated)
        {
            var order = Enumerable.Range(0, spots.Count).ToArray();
            for (var i = order.Length - 1; i > 0; i--)
            {
                var j = random.Next(i + 1);
                (order[i], order[j]) = (order[j], order[i]);
            }
            foreach (var i in order.Take(most).Order())
                found.Add(new Passenger(found.Count, spots[i].X, spots[i].Z, seated, seated ? 0 : random.Next(628) / 100.0, random.Next(100_000)));
        }
    }

    private struct DeterministicRandomLite(int seed)
    {
        private ulong _state = (ulong)seed;
        public int Next(int below) => (int)(Mix(_state += 0x9e3779b97f4a7c15) % (ulong)below);
    }
}
