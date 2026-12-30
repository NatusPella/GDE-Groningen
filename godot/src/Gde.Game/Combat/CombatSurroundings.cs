using System.Text.Json;
using Gde.Combat;
using Gde.Core;
using Gde.Pedestrians;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Game.Combat;

/// <summary>
/// What combat sees of the running game: walkers, walls, vehicles, missions and hospitals. Called inside the tick,
/// so nothing here allocates. The walker picture is copied once per tick.
/// </summary>
public sealed class CombatSurroundings(PedestrianSystem pedestrians, VehicleSystem vehicles, TrafficSystem traffic, GameWorld world,
    Simulation simulation, Func<PlayerId, bool> missionActive, IReadOnlyList<WorldPos> hospitals) : ICombatSurroundings
{
    private const double WalkerRadius = 0.3, CarRadius = 1.3;
    private readonly PedestrianView[] _walkers = new PedestrianView[1024];
    private int _count;
    private long _tick = -1;

    private void Read()
    {
        if (_tick == simulation.TickCount) return;
        _tick = simulation.TickCount;
        _count = pedestrians.CopyTo(_walkers, _tick);
    }

    public int NpcsNear(WorldPos where, double radius, Span<NpcTarget> into)
    {
        Read();
        var n = 0;
        for (var i = 0; i < _count && n < into.Length; i++)
        {
            var w = _walkers[i];
            double dx = w.X - where.X, dy = w.Y - where.Y;
            if (dx * dx + dy * dy <= radius * radius)
                into[n++] = new NpcTarget(w.Id, w.X, w.Y, WalkerRadius, false);
        }
        return Police?.OfficersNear(where, radius, into, n) ?? n;
    }

    /// <summary>The officers and police cars of the same game.</summary>
    public Gde.Police.PoliceSystem? Police { get; set; }

    /// <summary>Are two players in different rooms; the walls of the street see to the rest.</summary>
    public Func<PlayerId, PlayerId, bool>? Apart { get; set; }

    public bool SameRoom(PlayerId a, PlayerId b) => Apart?.Invoke(a, b) != true;

    /// <summary>Where a walker of another machine is; a guest has none of its own.</summary>
    public Func<EntityId, WorldPos?>? Elsewhere { get; set; }

    /// <summary>Where a walker is now, for effects; false when gone.</summary>
    public bool TryLocate(EntityId id, out WorldPos where)
    {
        if (Elsewhere?.Invoke(id) is { } there)
        {
            where = there;
            return true;
        }
        if (Police?.TryLocate(id, out where) == true) return true;
        Read();
        for (var i = 0; i < _count; i++)
            if (_walkers[i].Id == id)
            {
                where = new WorldPos(_walkers[i].X, _walkers[i].Y);
                return true;
            }
        where = default;
        return false;
    }

    public bool WallOnPath(WorldPos from, WorldPos to, out WorldPos where)
    {
        where = to;
        if (world.Clear(from.X, from.Y, to.X, to.Y)) return false;
        // the world only answers yes or no: halve the way to the wall
        double low = 0, high = 1;
        for (var i = 0; i < 12; i++)
        {
            var mid = (low + high) / 2;
            if (world.Clear(from.X, from.Y, from.X + (to.X - from.X) * mid, from.Y + (to.Y - from.Y) * mid)) low = mid;
            else high = mid;
        }
        where = new WorldPos(from.X + (to.X - from.X) * low, from.Y + (to.Y - from.Y) * low, from.Height);
        return true;
    }

    public bool VehicleOnPath(WorldPos from, WorldPos to, PlayerId shooter, out EntityId vehicle, out WorldPos where)
    {
        var best = 2.0;
        vehicle = default;
        var own = vehicles.VehicleOf(shooter);
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var v = list[i];
            if (v != own && Math.Abs(v.Z - from.Height) < 3 && Enters(from, to, v.X, v.Y, out var t) && t < best)
                (best, vehicle) = (t, v.Id);
        }
        // traffic stops a bullet too; it has no vehicle id, so it takes no damage
        foreach (var car in traffic.Vehicles)
            if (car.Kind != Gde.Traffic.VehicleKind.Bike && Math.Abs(car.Position.Height - from.Height) < 3
                && Enters(from, to, car.Position.X, car.Position.Y, out var t) && t < best)
                (best, vehicle) = (t, default);
        if (Police is not null && Police.VehicleOnPath(from, to, out var police, out var along) && along < best) (best, vehicle) = (along, police);
        where = best > 1 ? to : new WorldPos(from.X + (to.X - from.X) * best, from.Y + (to.Y - from.Y) * best, from.Height);
        return best <= 1;
    }

    private static bool Enters(WorldPos from, WorldPos to, double x, double y, out double t)
    {
        double dx = to.X - from.X, dy = to.Y - from.Y, fx = from.X - x, fy = from.Y - y;
        double a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - CarRadius * CarRadius;
        var d = b * b - 4 * a * c;
        t = 0;
        if (c <= 0) return true;
        if (a <= 0 || d < 0) return false;
        t = (-b - Math.Sqrt(d)) / (2 * a);
        return t is >= 0 and <= 1;
    }

    public bool LampOnPath(WorldPos from, WorldPos to, out long key, out WorldPos where)
    {
        (key, where) = (0, to);
        return Breakables is not null && Breakables.LampOnPath(from, to, out key, out where);
    }

    public Gde.Breakables.BreakableSystem? Breakables { get; set; }

    public bool MissionActive(PlayerId player) => missionActive(player);

    public WorldPos Hospital(WorldPos from)
    {
        var best = from;
        var near = double.MaxValue;
        for (var i = 0; i < hospitals.Count; i++)
        {
            var d = hospitals[i].DistanceTo(from);
            if (d < near) (best, near) = (hospitals[i], d);
        }
        return best;
    }

    /// <summary>The hospital and the care sites of a built world. Their names are never shown.</summary>
    public static List<WorldPos> LoadHospitals(string worldDirectory)
    {
        const int PoiSection = 11;
        var found = new List<WorldPos>();
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var root = index.RootElement;
        if (!root.TryGetProperty("pois", out var pois) || !pois.TryGetProperty("layers", out var layers)) return found;
        var keys = new HashSet<string>();
        foreach (var layer in (ReadOnlySpan<string>)["hospital", "careSites"])
            if (layers.TryGetProperty(layer, out var l))
                foreach (var key in l.GetProperty("tiles").EnumerateArray()) keys.Add(key.GetString()!);
        foreach (var key in keys)
        {
            if (!root.GetProperty("tiles").TryGetProperty(key, out var tile)) continue;
            var pack = root.GetProperty("packs").GetProperty(tile.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
            var blob = new byte[tile.GetProperty("len").GetInt32()];
            using (var f = File.OpenRead(Path.Combine(worldDirectory, pack)))
            {
                f.Position = tile.GetProperty("off").GetInt64();
                f.ReadExactly(blob);
            }
            if (!Gdt.ReadTile(blob).TryGetValue(PoiSection, out var table)) continue;
            for (var r = 0; r < table.Rows; r++)
                if (table.Text("_l", r) is "hospital" or "careSites" && table.Get("x", r) is double x && table.Get("y", r) is double y)
                    found.Add(new WorldPos(x, y));
        }
        return found;
    }
}
