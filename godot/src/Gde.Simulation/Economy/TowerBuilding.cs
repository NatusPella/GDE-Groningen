namespace Gde.Economy;

/// <summary>A spot inside the tower: x east along the corridor, z south across it, h the height of the feet.</summary>
public readonly record struct TowerSpot(double X, double Z, double H);

/// <summary>Where the camera of the tower stands and how far it is behind the head.</summary>
public readonly record struct TowerEye(double X, double Y, double Z, double Distance);

/// <summary>
/// The inside of House of Groningen as one walkable shape: the same floor repeated. Level 0 is the lobby, levels 1 to
/// <see cref="Tower.Floors"/> are a corridor with eight front doors and two lifts, level <see cref="RoofLevel"/> is
/// the roof hatch house. At the east end a switchback stairwell joins them all: the south flight goes up to the half
/// landing, the north flight goes on up to the next floor. Pure, so walking all of it can be tested.
/// </summary>
public static class TowerBuilding
{
    public const double Storey = 3.1, Radius = 0.26;
    public const int RoofLevel = Tower.Floors + 1;
    public const int Lifts = 2;

    /// <summary>The corridor runs from 0 to here, the stairwell from here to <see cref="Length"/>.</summary>
    public const double Stairs = 18, Length = 23.4, Width = 2.4;
    /// <summary>The flights run between these, the floor landing before and the half landing after.</summary>
    public const double FlightFrom = 19.4, FlightTo = 22, Middle = Width / 2;

    private static readonly double[] DoorX = [4, 7.5, 11, 14.5];

    /// <summary>Walking pace indoors; with the run key as much faster as out in the street.</summary>
    public static double IndoorPace(double walk, bool run) => run ? walk * Gde.Moves.Stance.RunSpeed / Gde.Moves.Stance.WalkSpeed : walk;

    public static int Level(double h) => (int)Math.Round(h / Storey);

    /// <summary>The front door of apartment 1 to 8 on any floor: 1 to 4 in the north wall (z 0), 5 to 8 opposite.</summary>
    public static (double X, double Z) Door(int door) => (DoorX[(door - 1) % 4], door <= 4 ? 0 : Width);

    /// <summary>Where one stands in front of apartment 1 to 8 on a floor.</summary>
    public static TowerSpot AtDoor(int floor, int door) => new(Door(door).X, door <= 4 ? 0.6 : Width - 0.6, floor * Storey);

    /// <summary>Lift 0 in the north wall, lift 1 in the south wall, at the west end.</summary>
    public static (double X, double Z) Lift(int lift) => (1.3, lift == 0 ? 0 : Width);

    public static TowerSpot AtLift(int level, int lift) => new(1.3, lift == 0 ? 0.6 : Width - 0.6, level * Storey);

    /// <summary>The front door of the lobby (level 0) and the door out on the roof (level <see cref="RoofLevel"/>).</summary>
    public static TowerSpot StreetDoor => new(0.6, Middle, 0);
    public static TowerSpot RoofDoor => new(Stairs + 0.6, Middle, RoofLevel * Storey);

    private static bool Near(double x, double z, double ax, double az, double reach) => (x - ax) * (x - ax) + (z - az) * (z - az) < reach * reach;

    /// <summary>
    /// What is in reach: "door:5" (apartment 5 of this floor), "lift", "street", "roof", or null. Only on a floor,
    /// never halfway up a stair.
    /// </summary>
    public static string? UseAt(TowerSpot at)
    {
        var level = Level(at.H);
        if (Math.Abs(at.H - level * Storey) > 0.2) return null;
        if (level == RoofLevel) return Near(at.X, at.Z, Stairs, Middle, 1.3) ? "roof" : null;
        if (level == 0) { if (Near(at.X, at.Z, 0, Middle, 1.2)) return "street"; }
        else
            for (var door = 1; door <= Tower.PerFloor; door++)
                if (Near(at.X, at.Z, Door(door).X, Door(door).Z, 1.1)) return "door:" + door;
        for (var lift = 0; lift < Lifts; lift++)
            if (Near(at.X, at.Z, Lift(lift).X, Lift(lift).Z, 1.15)) return "lift";
        return null;
    }

    // the height of the floor under a spot, on the storey that is nearest to where the walker is
    private static double HeightAt(double x, double z, double from)
    {
        if (x <= FlightFrom) return Math.Round(from / Storey) * Storey;
        var half = Storey / 2;
        if (x >= FlightTo) return Math.Round((from - half) / Storey) * Storey + half;
        var rise = half * (x - FlightFrom) / (FlightTo - FlightFrom);
        // south goes up to the half landing, north goes on from there to the next floor
        var start = z > Middle ? rise : Storey - rise;
        return Math.Round((from - start) / Storey) * Storey + start;
    }

    /// <summary>May somebody coming from height <paramref name="from"/> stand here, and how high is that.</summary>
    public static bool Free(double x, double z, double from, out double h)
    {
        h = from;
        if (x < Radius || x > Length - Radius || z < Radius || z > Width - Radius) return false;
        // the rail between the two flights
        if (x > FlightFrom && x < FlightTo && Math.Abs(z - Middle) < Radius * 0.6) return false;
        var next = HeightAt(x, z, from);
        // a step, never a fall: this also keeps one from switching flights halfway
        if (Math.Abs(next - from) > 0.35 || next < -0.01 || next > RoofLevel * Storey + 0.01) return false;
        // the hatch house has no corridor
        if (next > Tower.Floors * Storey + 0.4 && x < Stairs + Radius) return false;
        h = Math.Clamp(next, 0, RoofLevel * Storey);
        return true;
    }

    /// <summary>Walks, sliding along walls, up and down the stairs.</summary>
    public static TowerSpot Move(TowerSpot at, double dx, double dz)
    {
        var steps = Math.Max(1, (int)Math.Ceiling(Math.Sqrt(dx * dx + dz * dz) / 0.1));
        var (x, z, h) = (at.X, at.Z, at.H);
        for (var i = 0; i < steps; i++)
        {
            double nx = x + dx / steps, nz = z + dz / steps;
            if (Free(nx, nz, h, out var both)) (x, z, h) = (nx, nz, both);
            else if (Free(nx, z, h, out var ahead)) (x, h) = (nx, ahead);
            else if (Free(x, nz, h, out var aside)) (z, h) = (nz, aside);
        }
        return new TowerSpot(x, z, h);
    }

    /// <summary>The way up one storey from the floor landing, as spots to walk to one after the other.</summary>
    public static readonly (double X, double Z)[] UpRoute = [(18.8, 1.8), (22.6, 1.8), (22.6, 0.6), (18.8, 0.6)];

    public static readonly (double X, double Z)[] DownRoute = [(18.8, 0.6), (22.6, 0.6), (22.6, 1.8), (18.8, 1.8)];

    private const double Margin = 0.14;

    // inside the air of the building: corridor and stairwell are one box, the rail is low
    private static bool Air(double x, double z, double h) =>
        x >= Margin && x <= Length - Margin && z >= Margin && z <= Width - Margin && !(h > Tower.Floors * Storey + 0.4 && x < Stairs + Margin);

    /// <summary>
    /// The camera over the shoulder: <paramref name="want"/> metres behind the head along the yaw (0 looks to +z),
    /// never through a wall. Close to a wall it comes in and rises, to look down past the head.
    /// </summary>
    public static TowerEye Eye(TowerSpot at, double yaw, double want)
    {
        double sin = Math.Sin(yaw), cos = Math.Cos(yaw);
        // a little to the right of the head
        double x = at.X, z = at.Z, sx = -cos * 0.25, sz = sin * 0.25;
        if (Air(x + sx, z + sz, at.H)) (x, z) = (x + sx, z + sz);
        var d = 0.0;
        while (d < want && Air(x - sin * (d + 0.05), z - cos * (d + 0.05), at.H)) d += 0.05;
        d = Math.Min(d, want);
        return new TowerEye(x - sin * d, at.H + 1.85 + Math.Clamp(1.6 - d, 0, 1.2) * 0.65, z - cos * d, d);
    }

    /// <summary>
    /// A neighbour in the corridor of a floor, walking up and down a lane of it. From the clock, so every screen sees
    /// the same one at the same spot, and always inside the walls.
    /// </summary>
    public static (double X, double Z, double Heading) Neighbour(int level, int index, double seconds)
    {
        const double from = 2.4, to = 16.2, pace = 0.6;
        var span = to - from;
        var t = (seconds * pace + level * 7.3 + index * 11.9) % (2 * span);
        if (t < 0) t += 2 * span;
        var there = t < span;
        return (from + (there ? t : 2 * span - t), index == 0 ? 0.55 : Width - 0.55, there ? 0 : Math.PI);
    }
}
