namespace Gde.Transit;

/// <summary>One chair of a bus. X runs towards the nose from the middle, Z to the right (the driver sits left, Z below 0).</summary>
public readonly record struct BusChair(double X, double Z, double Hip);

/// <summary>A doorway on the right side, from <paramref name="From"/> to <paramref name="To"/> along the bus.</summary>
public readonly record struct BusDoorway(double From, double To)
{
    public double Middle => (From + To) / 2;
}

/// <summary>The inside of one kind of bus, in the frame of the bus (x along, z right). The one truth for where chairs are.</summary>
public sealed class BusLayout
{
    public required double Length, HalfWidth, Aisle;
    /// <summary>The ends of the floor one can stand on.</summary>
    public required double Rear, Front;
    /// <summary>The rear door first. The trailer of the articulated bus has one.</summary>
    public readonly List<BusDoorway> Doors = [];
    /// <summary>The driver first, then the passengers from the front to the back; empty driver chair only on a trailer.</summary>
    public readonly List<BusChair> Chairs = [];
    public bool HasDriver;

    /// <summary>The doorway somebody uses to get to this chair: the front one for the front of the bus.</summary>
    public BusDoorway DoorFor(int chair)
    {
        var x = Chairs[chair].X;
        return Doors.Count > 1 && x > (Doors[0].Middle + Doors[^1].Middle) / 2 ? Doors[^1] : Doors[0];
    }
}

/// <summary>
/// The layout of the inside of the buses and walking in it: seats in rows of two and two with the aisle between, none in
/// front of a door. The chairs of the model (BusBody) and the places of the passengers follow from this too.
/// </summary>
public static class BusInterior
{
    /// <summary>Floor, top of a seat and hip of somebody sitting, above the road.</summary>
    public const double FloorY = 0.52, SeatTop = 1.02, SeatedHip = 1.12, RowPitch = 0.95, ChairOffset = 0.22, BenchWidth = 0.84,
        WalkSpeed = 1.6, SitReach = 0.9;

    private static readonly Dictionary<string, BusLayout> Cache = [];

    /// <summary>Whether this model has an inside of its own here.</summary>
    public static bool Is(string model) => model is "stadsbus" or "streekbus" or "midibus" or "stadsbus-achter";

    public static BusLayout Of(string model)
    {
        lock (Cache)
        {
            if (Cache.TryGetValue(model, out var known)) return known;
            return Cache[model] = Build(model);
        }
    }

    private static BusLayout Build(string model)
    {
        // length and width as vehicles.json has them; the doorways as they are cut in the baked models
        var (length, width, doors) = model switch
        {
            "midibus" => (8.4, 2.3, new BusDoorway[] { new(-0.4, 0.8), new(2.55, 3.75) }),
            "streekbus" => (12.0, 2.55, [new(-1.08, 0.12), new(4.27, 5.47)]),
            "stadsbus-achter" => (6.8, 2.55, [new(1.2, 2.4)]),
            _ => (11.2, 2.55, [new(-1.08, 0.12), new(4.27, 5.47)]),
        };
        var half = width / 2;
        var bench = half - 0.52;
        var trailer = model == "stadsbus-achter";
        var layout = new BusLayout
        {
            Length = length, HalfWidth = half, Aisle = Math.Max(0.2, bench - BenchWidth / 2),
            Rear = -length / 2 + 0.25, Front = length / 2 - 0.4, HasDriver = !trailer,
        };
        layout.Doors.AddRange(doors);
        if (!trailer) layout.Chairs.Add(new(length / 2 - 1.35, -0.7, 1.45));
        var rows = new List<double>();
        for (var x = -length / 2 + 0.65; x < length / 2 - (trailer ? 0.6 : 2.6); x += RowPitch) rows.Add(x);
        for (var r = rows.Count - 1; r >= 0; r--)
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            {
                if (side > 0 && InDoor(layout, rows[r], 0.45)) continue;
                foreach (var one in (ReadOnlySpan<double>)[-ChairOffset, ChairOffset])
                    layout.Chairs.Add(new(rows[r], side * bench + one, SeatedHip));
            }
        return layout;
    }

    private static bool InDoor(BusLayout bus, double x, double margin)
    {
        foreach (var door in bus.Doors)
            if (x > door.From - margin && x < door.To + margin) return true;
        return false;
    }

    public static bool CanStand(BusLayout bus, double x, double z)
    {
        if (x < bus.Rear || x > bus.Front) return false;
        // the well of a doorway reaches out to the door
        if (InDoor(bus, x, -0.2) && z >= 0) return z <= bus.HalfWidth - 0.25;
        var ahead = x > bus.Length / 2 - 2.45;
        if (!ahead) return Math.Abs(z) <= bus.Aisle;
        // the front: all of the floor, but for the seat of the driver
        var driver = bus.HasDriver && z < -0.2 && x > bus.Chairs[0].X - 0.55;
        return !driver && Math.Abs(z) <= bus.HalfWidth - 0.3;
    }

    /// <summary>One step per axis, so that one slides along the chairs.</summary>
    public static (double X, double Z) Walk(BusLayout bus, double x, double z, double dx, double dz)
    {
        if (CanStand(bus, x + dx, z)) x += dx;
        if (CanStand(bus, x, z + dz)) z += dz;
        return (x, z);
    }

    /// <summary>The spot in the aisle beside a chair, where one stands up to and sits down from.</summary>
    public static (double X, double Z) Beside(BusLayout bus, int chair) =>
        bus.HasDriver && chair == 0 ? (bus.Chairs[0].X - 0.6, 0) : (bus.Chairs[chair].X, 0);

    /// <summary>The free chair nearest within reach of somebody standing here, or -1.</summary>
    public static int ChairNear(BusLayout bus, double x, double z, Func<int, bool> free)
    {
        var (best, far) = (-1, SitReach * SitReach);
        for (var i = 0; i < bus.Chairs.Count; i++)
        {
            var (bx, _) = Beside(bus, i);
            // the window seat is as near as the aisle seat of the same bench, which comes first
            var d = (bx - x) * (bx - x) + Math.Pow(bus.Chairs[i].Z - z, 2) * 0.25;
            if (d < far && free(i)) (best, far) = (i, d);
        }
        return best;
    }

    /// <summary>The travellers of a scheduled bus: their chairs, the same on every computer.</summary>
    public static List<Passenger> Passengers(BusLayout bus, int seed, double fill)
    {
        var first = bus.HasDriver ? 1 : 0;
        var order = Enumerable.Range(first, bus.Chairs.Count - first).ToArray();
        var random = (uint)seed;
        for (var i = order.Length - 1; i > 0; i--)
        {
            random = random * 1664525u + 1013904223u;
            var j = (int)((random >> 8) % (uint)(i + 1));
            (order[i], order[j]) = (order[j], order[i]);
        }
        var count = Math.Clamp((int)Math.Round(fill * order.Length), 2, order.Length - 2);
        return [.. order.Take(count).Order().Select(chair => new Passenger(chair, bus.Chairs[chair].X, bus.Chairs[chair].Z, true, 0,
            (int)((unchecked((uint)(seed * 31 + chair)) * 2654435761u) % 100_000)))];
    }
}
