using Gde.Vehicles;
using Gde.World;
using Surface = Gde.Vehicles.Surface;

namespace Gde.Terrain;

/// <summary>
/// The ground under vehicles and walkers: paving, grass, water, height, grip, walls and fuel stations. Tiles load on first use,
/// so an answer never depends on what happened to be streamed in. Queries do not allocate once the tiles are there.
/// Single-threaded, apart from <see cref="Read"/>.
/// </summary>
public sealed partial class TerrainWorld : IVehicleWorld
{
    /// <summary>A road or deck this far above the asker is a step up; higher, it passes overhead (game/js/elevation.js STEP_UP).</summary>
    private const double StepUp = 1.1;
    /// <summary>Cosine of how far a road may turn from the heading and still be the one that is driven.</summary>
    private const double AlongRoad = 0.8;
    private const double CutDepth = 0.07, PumpReach = 22;

    /// <summary>Price per litre in euros at a station (game/js/vrachtkosten.js DIESEL_PRIJS).</summary>
    public double PricePerLitre { get; set; } = 1.99;

    /// <summary>On a mapped road or path (the pavement beside a street is not one).</summary>
    public bool OnRoad(double x, double y) => RoadAt(x, y).Road;

    public bool Wades(double x, double y) => !RoadAt(x, y).Road && WaterAt(x, y) is { Shallow: true };

    /// <summary>Tyre grip by place and ground, usually the weather. Without it: paved 1, loose ground 0.85.</summary>
    public Func<double, double, GroundKind, double>? GripModel { get; set; }

    private readonly record struct Cover(bool Road, GroundKind Kind);

    /// <summary>Is there a driving lane here: asphalt wider than a cycle path, not down in a tunnel?</summary>
    public bool OnCarriageway(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        Need(i, j);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
            {
                ref readonly var s = ref tile.Segments[n];
                if (s.Kind == GroundKind.Asphalt && s.Half >= 2.25 && !s.Tunnel && On(s, x, y, out _)) return true;
            }
        }
        return false;
    }

    /// <summary>The floor of the road tunnel that runs this way under the spot, null where there is none.</summary>
    public double? TunnelFloor(double x, double y, double ux, double uy)
    {
        var (i, j) = TileOf(x, y);
        Need(i, j);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
            {
                ref readonly var s = ref tile.Segments[n];
                double dx = s.Bx - s.Ax, dy = s.By - s.Ay, length = Math.Sqrt(dx * dx + dy * dy);
                if (s.Tunnel && length > 0.01 && Math.Abs(dx * ux + dy * uy) / length > 0.7 && On(s, x, y, out var z)) return z;
            }
        }
        return null;
    }

    public Surface SurfaceAt(double x, double y)
    {
        // a mapped road lies over whatever the land use or the water under it says
        if (RoadAt(x, y).Road) return Surface.Road;
        if (WaterAt(x, y) is { } water) return water.Shallow ? Surface.Grass : water.Open ? Surface.OpenWater : Surface.Water;
        return IsGreen(x, y) || !IsBuiltUp(x, y) ? Surface.Grass : Surface.Road;
    }

    /// <summary>From the carriageway onto the pavement of a built up area.</summary>
    public bool Kerb(double fromX, double fromY, double x, double y) =>
        !RoadAt(x, y).Road && RoadAt(fromX, fromY).Road && WaterAt(x, y) is null && !IsGreen(x, y) && IsBuiltUp(x, y);

    public GroundKind KindAt(double x, double y)
    {
        var road = RoadAt(x, y);
        if (road.Road) return road.Kind;
        if (WaterAt(x, y) is not null) return GroundKind.Water;
        return IsGreen(x, y) || !IsBuiltUp(x, y) ? GroundKind.Grass : GroundKind.Paving;
    }

    public double Grip(double x, double y)
    {
        var kind = KindAt(x, y);
        return GripModel?.Invoke(x, y, kind) ?? (kind is GroundKind.Grass or GroundKind.Unpaved ? 0.85 : 1);
    }

    /// <summary>True on water of any depth, also under a bridge: where a boat or a swimmer is.</summary>
    public bool IsWater(double x, double y) => WaterAt(x, y) is not null;

    /// <summary>How near the edge you have to stand to fish (hengelplek.js HENGEL_REIK).</summary>
    private const double CastReach = 3.2;

    /// <summary>The fishing water under or beside this spot, null on dry land.</summary>
    public string? FishingWater(double x, double y)
    {
        if (WaterAt(x, y) is { } under) return under.Fishing;
        for (var ring = 1; ring <= 2; ring++)
        for (var k = 0; k < 8; k++)
        {
            var (sin, cos) = Math.SinCos(k * Math.PI / 4);
            if (WaterAt(x + cos * CastReach * ring / 2, y + sin * CastReach * ring / 2) is { } beside) return beside.Fishing;
        }
        return null;
    }

    /// <summary>Where a boat floats; bridges do not count.</summary>
    public bool Floatable(double x, double y) => IsWater(x, y);

    /// <summary>Whether a spot lies on the forecourt of a fuel station, where nobody parks.</summary>
    public bool OnForecourt(double x, double y)
    {
        foreach (var p in _stations)
            if (Math.Abs(p.X - x) < PumpReach && Math.Abs(p.Y - y) < PumpReach) return true;
        return false;
    }

    public double FuelPrice(double x, double y)
    {
        foreach (var p in _stations)
            if (Math.Abs(p.X - x) < PumpReach && Math.Abs(p.Y - y) < PumpReach) return PricePerLitre;
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (Tile(a, b) is { } tile)
                foreach (var p in tile.Pumps)
                    if (Math.Abs(p.X - x) < PumpReach && Math.Abs(p.Y - y) < PumpReach) return PricePerLitre;
        return 0;
    }

    /// <summary>The terrain itself, without roads.</summary>
    public double TerrainHeight(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        return Tile(i, j)?.Raster?.Sample(x, y) ?? 0;
    }

    /// <summary>
    /// Height for something that does not know its own: street level, or the raised road where there is nothing at street level.
    /// Whoever knows its height asks the other overload, else it drops off a viaduct above a street.
    /// </summary>
    public double GroundHeight(double x, double y)
    {
        var ground = TerrainHeight(x, y);
        if (BankAt(x, y, out var paved) is { } bank && !paved) ground = Math.Max(ground, bank);
        var raised = double.NegativeInfinity;
        var level = false;
        var (i, j) = TileOf(x, y);
        Need(i, j);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
            {
                ref readonly var s = ref tile.Segments[n];
                if (!On(s, x, y, out var z)) continue;
                if (Math.Abs(z - ground) <= StepUp) level = true;
                else if (z > ground && !s.Tunnel) raised = Math.Max(raised, z);
            }
        }
        return !level && raised > double.NegativeInfinity ? raised : GroundHeight(x, y, ground);
    }

    /// <summary>
    /// The highest surface at most a step above <paramref name="from"/>: a car on a viaduct stays on it, the street below stays
    /// the street, and a cutting takes away the ground above it.
    /// </summary>
    public double GroundHeight(double x, double y, double from)
    {
        if (RoofAt(x, y, from) is { } roof) return roof;
        if (NearForum(x, y))
        {
            var at = Gde.Forum.ForumPlan.ToLocal(x, y);
            if (Gde.Forum.ForumGarage.Height(at.U, at.V, from - ForumFoot) is { } under) return ForumFoot + under;
        }
        var ground = TerrainHeight(x, y);
        double best = double.NegativeInfinity, lowest = double.PositiveInfinity;
        var open = false;
        var (i, j) = TileOf(x, y);
        Need(i, j);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
            {
                ref readonly var s = ref tile.Segments[n];
                if (!On(s, x, y, out var z)) continue;
                if (!s.Tunnel && z < ground - CutDepth) open = true;
                if (z <= from + StepUp) best = Math.Max(best, z);
                lowest = Math.Min(lowest, z);
            }
        }
        if (!open)
        {
            if (ground <= from + StepUp) best = Math.Max(best, ground);
            lowest = Math.Min(lowest, ground);
        }
        if (BankAt(x, y, out var paved) is { } bank && !paved && bank <= from + StepUp) best = Math.Max(best, bank);
        best = Math.Max(best, RailDeck(x, y, from + StepUp));
        return best > double.NegativeInfinity ? best : lowest;
    }

    /// <summary>
    /// Height of the road that runs along a heading, for what follows a road and does not know its own height: on a viaduct it
    /// is the deck, on the street below the street, in a tunnel its floor. Off every road that runs this way the other
    /// overloads decide. Never waits for the disk: null while the tiles around are not in.
    /// </summary>
    /// <param name="from">Its height a moment ago, if known: decides between ways that run above or beside each other.</param>
    public double? RoadHeight(double x, double y, double heading, double? from = null)
    {
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (!IsLoaded(a, b)) return null;
        var (uy, ux) = Math.SinCos(heading);
        double best = double.PositiveInfinity, height = 0;
        var kept = false;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
            {
                ref readonly var s = ref tile.Segments[n];
                double dx = s.Bx - s.Ax, dy = s.By - s.Ay, length = Math.Sqrt(dx * dx + dy * dy);
                if (length < 0.01 || Math.Abs(dx * ux + dy * uy) / length < AlongRoad || !On(s, x, y, out var z)) continue;
                // the lane that is driven lies nearest to the middle of its own road
                var off = Distance2(s.Ax, s.Ay, s.Bx, s.By, x, y);
                var keeps = from is { } last && Math.Abs(z - last) <= StepUp;
                if (kept && !keeps) continue;
                if (keeps && !kept) (kept, best) = (true, double.PositiveInfinity);
                if (off < best - 0.01 || off < best + 0.01 && z > height) (best, height) = (Math.Min(best, off), z);
            }
        }
        return !double.IsPositiveInfinity(best) ? height : from is { } level ? GroundHeight(x, y, level) : GroundHeight(x, y);
    }

    /// <summary>The flat roof of the home tower, for whoever is up there already; else null.</summary>
    public double? RoofAt(double x, double y, double from)
    {
        if (Math.Abs(x + 1289) > 25 || Math.Abs(y + 1083) > 25 || !Gde.World.HomeFootprint.InTower(x, y)) return null;
        var roof = HomeRoof;
        return from >= roof - StepUp - 1 ? roof : null;
    }

    /// <summary>The height of the roof of the home tower.</summary>
    public double HomeRoof
    {
        get
        {
            var (x, y) = Gde.World.HomeFootprint.Centre;
            var (i, j) = TileOf(x, y);
            Need(i, j);
            return TerrainHeight(x, y) + Gde.World.HomeFootprint.RoofAbove;
        }
    }

    public double LandingHeight(double x, double y, double z) => RoofAt(x, y, z) ?? GroundHeight(x, y);

    // the car park and the bicycle store under the Forum, heights from the square
    private double? _forumFoot;
    public double ForumFoot => _forumFoot ??= TerrainHeight(Gde.Forum.ForumPlan.CentreX, Gde.Forum.ForumPlan.CentreY);

    private static bool NearForum(double x, double y) =>
        Math.Abs(x - Gde.Forum.ForumPlan.CentreX) < 80 && Math.Abs(y - Gde.Forum.ForumPlan.CentreY) < 65;

    public int ObstaclesFor(double x, double y, double z, double radius, Span<Obstacle> found)
    {
        if (!NearForum(x, y)) return Obstacles(x, y, radius, found);
        if (z - ForumFoot <= Gde.Forum.ForumGarage.Under && Gde.Forum.ForumGarage.Contains(x, y, z - ForumFoot))
            return Gde.Forum.ForumGarage.Obstacles(x, y, z - ForumFoot, ForumFoot, radius, found);
        var count = Obstacles(x, y, radius, found);
        return count + Gde.Forum.ForumGarage.StreetObstacles(x, y, ForumFoot, radius, found[count..]);
    }

    public (double Dx, double Dy) Carry(double x, double y, double z, double seconds) =>
        NearForum(x, y) ? Gde.Forum.ForumGarage.Carry(x, y, z - ForumFoot, seconds) : default;

    public double SpeedCap(double x, double y, double z) =>
        NearForum(x, y) && Gde.Forum.ForumGarage.Pushes(x, y, z - ForumFoot) ? Gde.Forum.BikeStall.PushSpeed : double.PositiveInfinity;

    public (double X, double Y, double Z, double Heading)? Dock(double x, double y, double z)
    {
        if (!NearForum(x, y) || z - ForumFoot > Gde.Forum.ForumGarage.Under) return null;
        var at = Gde.Forum.ForumPlan.ToLocal(x, y);
        var id = Gde.Forum.BikeStall.SlotAt(at.U, at.V);
        if (id < 0) return null;
        var slot = Gde.Forum.BikeStall.Slots[id];
        var (sx, sy) = Gde.Forum.ForumPlan.ToWorld(slot.U, slot.V);
        return (sx, sy, ForumFoot + Gde.Forum.BikeStall.Floor, Gde.Forum.ForumPlan.Angle);
    }

    private readonly List<(double X0, double Y0, double X1, double Y1, Obstacle[] Walls)> _solids = [];

    /// <summary>Fences, bales and the like: low walls that are not part of a tile.</summary>
    public List<IWallSource> LowWalls { get; } = [];

    /// <summary>A solid box of the game itself (not of a tile): walls for cars and walkers, and nothing is seen through it.</summary>
    public void AddSolid(double x0, double y0, double x1, double y1) => _solids.Add((x0, y0, x1, y1,
        [new Obstacle(x0, y0, x1, y0), new Obstacle(x1, y0, x1, y1), new Obstacle(x1, y1, x0, y1), new Obstacle(x0, y1, x0, y0)]));

    /// <summary>Building walls within radius. A border building that is in two tiles is reported once.</summary>
    public int Obstacles(double x, double y, double radius, Span<Obstacle> found)
    {
        var count = 0;
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            for (var cx = Grid.CellOf(x - radius); cx <= Grid.CellOf(x + radius); cx++)
            for (var cy = Grid.CellOf(y - radius); cy <= Grid.CellOf(y + radius); cy++)
                foreach (var n in tile.WallGrid.InCell(cx, cy))
                {
                    ref readonly var w = ref tile.Walls[n];
                    if (count == found.Length) return count;
                    if (Distance2(w.Ax, w.Ay, w.Bx, w.By, x, y) > radius * radius) continue;
                    if (!found[..count].Contains(w)) found[count++] = w;
                }
            foreach (ref readonly var rail in tile.Rails.AsSpan())
                if (count < found.Length && Distance2(rail.Ax, rail.Ay, rail.Bx, rail.By, x, y) <= (radius + rail.Radius) * (radius + rail.Radius))
                    found[count++] = rail;
            count = Abutments(tile, x, y, radius, found, count);
        }
        foreach (var solid in _solids)
            foreach (var w in solid.Walls)
                if (count < found.Length && Distance2(w.Ax, w.Ay, w.Bx, w.By, x, y) <= radius * radius) found[count++] = w;
        foreach (var source in LowWalls) count += source.Walls(x, y, radius, found[count..]);
        return count;
    }

    /// <summary>
    /// The two ends of the ways through a landmark (<see cref="LandmarkWays"/>): open for walkers and bikes, shut for cars
    /// (game/js/museumplan.js: the rooms with bikes).
    /// </summary>
    public int Gates(double x, double y, double radius, Span<Obstacle> found)
    {
        var count = 0;
        // mapped hedges and fences: a car stops at them, somebody on foot finds the way through
        var (ti, tj) = TileOf(x, y);
        for (var a = ti - 1; a <= ti + 1; a++)
        for (var b = tj - 1; b <= tj + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            for (var cx = Grid.CellOf(x - radius); cx <= Grid.CellOf(x + radius); cx++)
            for (var cy = Grid.CellOf(y - radius); cy <= Grid.CellOf(y + radius); cy++)
                foreach (var n in tile.EdgeGrid.InCell(cx, cy))
                {
                    ref readonly var e = ref tile.Edges[n];
                    if (count == found.Length) return count;
                    if (Distance2(e.Ax, e.Ay, e.Bx, e.By, x, y) <= radius * radius && !found[..count].Contains(e)) found[count++] = e;
                }
        }
        foreach (var way in LandmarkWays.All)
        foreach (var end in (ReadOnlySpan<int>)[0, way.Points.Length - 1])
        {
            var at = way.Points[end];
            var next = way.Points[end == 0 ? 1 : end - 1];
            if (Math.Abs(at.X - x) > radius + way.Half + 1 || Math.Abs(at.Y - y) > radius + way.Half + 1 || count == found.Length) continue;
            double dx = next.X - at.X, dy = next.Y - at.Y, length = Math.Sqrt(dx * dx + dy * dy);
            double sx = -dy / length * (way.Half + 0.4), sy = dx / length * (way.Half + 0.4);
            if (Distance2(at.X - sx, at.Y - sy, at.X + sx, at.Y + sy, x, y) <= radius * radius)
                found[count++] = new Obstacle(at.X - sx, at.Y - sy, at.X + sx, at.Y + sy);
        }
        return count;
    }

    /// <summary>True when the straight line from a to b crosses no wall.</summary>
    public bool Clear(double ax, double ay, double bx, double by)
    {
        var (i0, j0) = TileOf(Math.Min(ax, bx), Math.Min(ay, by));
        var (i1, j1) = TileOf(Math.Max(ax, bx), Math.Max(ay, by));
        for (var a = i0 - 1; a <= i1 + 1; a++)
        for (var b = j0 - 1; b <= j1 + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            for (var cx = Grid.CellOf(Math.Min(ax, bx)); cx <= Grid.CellOf(Math.Max(ax, bx)); cx++)
            for (var cy = Grid.CellOf(Math.Min(ay, by)); cy <= Grid.CellOf(Math.Max(ay, by)); cy++)
                foreach (var n in tile.WallGrid.InCell(cx, cy))
                {
                    ref readonly var w = ref tile.Walls[n];
                    if (Side(ax, ay, bx, by, w.Ax, w.Ay) * Side(ax, ay, bx, by, w.Bx, w.By) >= 0) continue;
                    if (Side(w.Ax, w.Ay, w.Bx, w.By, ax, ay) * Side(w.Ax, w.Ay, w.Bx, w.By, bx, by) < 0) return false;
                }
        }
        foreach (var solid in _solids)
            foreach (var w in solid.Walls)
                if (Side(ax, ay, bx, by, w.Ax, w.Ay) * Side(ax, ay, bx, by, w.Bx, w.By) < 0
                    && Side(w.Ax, w.Ay, w.Bx, w.By, ax, ay) * Side(w.Ax, w.Ay, w.Bx, w.By, bx, by) < 0) return false;
        return true;
    }

    /// <summary>
    /// For a step: the low walls count too, unless who steps is over them, and so does a bank that is too steep to step on
    /// (an abutment). Sight passes over them.
    /// </summary>
    public bool Clear(double ax, double ay, double bx, double by, double over) =>
        (LowWalls.Count == 0 || ClearOfLow(ax, ay, bx, by, over)) && ClearOfRails(ax, ay, bx, by, over) && Clear(ax, ay, bx, by)
        && (!InBank(bx, by, over) || InBank(ax, ay, over));

    private bool ClearOfRails(double ax, double ay, double bx, double by, double over)
    {
        var (i, j) = TileOf(ax, ay);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (ref readonly var w in tile.Rails.AsSpan())
                if (w.Radius == 0 && over < w.Top - 0.15 && Side(ax, ay, bx, by, w.Ax, w.Ay) * Side(ax, ay, bx, by, w.Bx, w.By) < 0
                    && Side(w.Ax, w.Ay, w.Bx, w.By, ax, ay) * Side(w.Ax, w.Ay, w.Bx, w.By, bx, by) < 0) return false;
        }
        return true;
    }

    private bool ClearOfLow(double ax, double ay, double bx, double by, double over)
    {
        Span<Obstacle> near = stackalloc Obstacle[24];
        foreach (var source in LowWalls)
        {
            var count = source.Walls((ax + bx) / 2, (ay + by) / 2, 1.5, near);
            foreach (ref readonly var w in near[..count])
            {
                if (over >= w.Top - 0.15) continue;
                if (w.Radius > 0)
                {
                    // only a step towards the middle of a bale is stopped, so one can always walk away from it
                    var (dx, dy) = (bx - w.Ax, by - w.Ay);
                    if (dx * dx + dy * dy < w.Radius * w.Radius && dx * dx + dy * dy < (ax - w.Ax) * (ax - w.Ax) + (ay - w.Ay) * (ay - w.Ay)) return false;
                }
                else if (Side(ax, ay, bx, by, w.Ax, w.Ay) * Side(ax, ay, bx, by, w.Bx, w.By) < 0
                    && Side(w.Ax, w.Ay, w.Bx, w.By, ax, ay) * Side(w.Ax, w.Ay, w.Bx, w.By, bx, by) < 0) return false;
            }
        }
        return true;
    }

    /// <summary>
    /// The distance from a spot to the outline of the building that holds the pin (goalreach.js), infinity when the pin
    /// stands in no building. A passage through the building does not matter here.
    /// </summary>
    public double OutlineDistance(double pinX, double pinY, double x, double y)
    {
        var (i, j) = TileOf(pinX, pinY);
        var best = double.PositiveInfinity;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (Tile(a, b) is { } tile && tile.Footprints.Find(pinX, pinY) is >= 0 and var n)
                best = Math.Min(best, tile.Footprints[n].OutlineDistance(x, y));
        return best;
    }

    /// <summary>In a gateway or passage through a building.</summary>
    public bool InPassage(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        var passage = false;
        var covered = false;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.PassageGrid.At(x, y))
            {
                ref readonly var p = ref tile.PassageSegments[n];
                passage |= Distance2(p.Ax, p.Ay, p.Bx, p.By, x, y) <= p.Half * p.Half;
            }
            covered |= tile.Footprints.Find(x, y) >= 0;
        }
        return passage && covered;
    }

    /// <summary>Inside a footprint and not in a passage through it.</summary>
    public bool InBuilding(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        var inside = false;
        foreach (var solid in _solids)
            if (x > solid.X0 && x < solid.X1 && y > solid.Y0 && y < solid.Y1) return true;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.PassageGrid.At(x, y))
            {
                ref readonly var p = ref tile.PassageSegments[n];
                if (Distance2(p.Ax, p.Ay, p.Bx, p.By, x, y) <= p.Half * p.Half) return false;
            }
            inside |= tile.Footprints.Find(x, y) >= 0;
        }
        return inside;
    }

    /// <summary>
    /// The nearest place to stand for someone who turns out to be inside a building: a spot picked before its tile was
    /// loaded. Outside a building the point is returned as it is.
    /// </summary>
    public (double X, double Y) OutOfBuilding(double x, double y)
    {
        for (var reach = 2.0; InBuilding(x, y) && reach <= 60; reach += 2)
        for (var turn = 0; turn < 16; turn++)
        {
            var (px, py) = (x + reach * Math.Cos(turn * Math.Tau / 16), y + reach * Math.Sin(turn * Math.Tau / 16));
            if (CanStand(px, py, GroundHeight(px, py))) return (px, py);
        }
        return (x, y);
    }

    /// <summary>
    /// Whether a walker at this height can be here: not in a building, and not in water too deep to wade unless a bridge or
    /// quay at that height carries them.
    /// </summary>
    public bool CanStand(double x, double y, double height = 0) =>
        !InBuilding(x, y) && (WaterAt(x, y) is not { Shallow: false } || RoadNear(x, y, height));

    /// <summary>A step on foot. Someone already in the water may move on through it, but walls always stop.</summary>
    public bool CanWalk(double ax, double ay, double bx, double by, double height = 0) =>
        Clear(ax, ay, bx, by) && (CanStand(bx, by, height) || !CanStand(ax, ay, height) && !InBuilding(bx, by));

    private bool RoadNear(double x, double y, double height)
    {
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
                if (On(tile.Segments[n], x, y, out var z) && Math.Abs(z - height) <= 2) return true;
        }
        return RailDeck(x, y, height + 2) >= height - 2;
    }

    private Cover RoadAt(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        Need(i, j);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
            {
                ref readonly var s = ref tile.Segments[n];
                if (On(s, x, y, out _)) return new(true, s.Kind);
            }
        }
        return default;
    }

    private WaterBody? WaterAt(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        Need(i, j);
        WaterBody? shallow = null;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            var n = tile.Waters.Find(x, y);
            if (n < 0) continue;
            // a ditch drawn over a canal is the canal
            if (!tile.Bodies[n].Shallow) return tile.Bodies[n];
            shallow = tile.Bodies[n];
        }
        return PatchAt(x, y) ?? shallow;
    }

    private bool IsGreen(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (Tile(a, b) is { } tile && tile.Greens.Find(x, y) >= 0) return true;
        return false;
    }

    // unmapped ground is paving between buildings and grass outside, as in the city and the country of the JavaScript game
    private bool IsBuiltUp(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        int cx = Grid.CellOf(x), cy = Grid.CellOf(y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            for (var u = cx - 1; u <= cx + 1; u++)
            for (var v = cy - 1; v <= cy + 1; v++)
                if (!tile.WallGrid.InCell(u, v).IsEmpty) return true;
        }
        return false;
    }

    private static bool On(in RoadSegment s, double x, double y, out double z)
    {
        double dx = s.Bx - s.Ax, dy = s.By - s.Ay, l2 = dx * dx + dy * dy;
        var t = l2 > 1e-9 ? Math.Clamp(((x - s.Ax) * dx + (y - s.Ay) * dy) / l2, 0, 1) : 0;
        double ex = s.Ax + dx * t - x, ey = s.Ay + dy * t - y;
        z = s.Za + (s.Zb - s.Za) * t;
        return ex * ex + ey * ey <= s.Half * s.Half;
    }

    private static double Distance2(double ax, double ay, double bx, double by, double x, double y)
    {
        double dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        var t = l2 > 1e-9 ? Math.Clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1) : 0;
        double ex = ax + dx * t - x, ey = ay + dy * t - y;
        return ex * ex + ey * ey;
    }

    private static double Side(double ax, double ay, double bx, double by, double px, double py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}
