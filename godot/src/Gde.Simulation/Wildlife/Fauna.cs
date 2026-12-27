using Gde.Core;
using Gde.Environment;
using Gde.Pedestrians;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Wildlife;

public enum FaunaKind : byte { Drake, Hen, Goose, Swan, Heron, Seal, Fish, Cat, Dog }

/// <summary>Somebody the animals can see coming: a player on foot, in a car or in a boat.</summary>
public readonly record struct Mover(double X, double Y, double Speed);

/// <summary>Where an animal is at one moment. Heading is atan2(dx, dy), as the models look along +Z.</summary>
public struct FaunaPose
{
    public double X, Y;
    public float Z, Heading, Walk, Flap, Pitch;
    public bool Visible;
}

/// <summary>One animal: its own places, and the last time somebody startled it.</summary>
public sealed class Critter
{
    public FaunaKind Kind;
    public ulong Id;
    public double HomeX, HomeY;
    public float Level, Water;
    public bool Ashore, Tame;
    /// <summary>Places it can reach from home in a straight line.</summary>
    public Point[] Spots = [];

    public double ScaredAt = double.NaN, FromX, FromY, DirX, DirY, Reach, Pace;
    /// <summary>When somebody began to stroke it, where it sat down and which way it looks.</summary>
    public double PettedAt = double.NaN, PetX, PetY;
    public float PetHeading;
}

/// <summary>An animal that was run over; it lies there for a while.</summary>
public readonly record struct Carcass(ulong Id, FaunaKind Kind, int Coat, double X, double Y, float Level, float Heading, double Since, bool Small);

/// <summary>
/// Ducks and geese on the canals, herons, seals, fish, the cats of the city and dogs on a lead (game/js/wildlife.js and
/// dierenplan.js). What lives where follows from the map and the cell, and how it moves from the world clock,
/// so every player in a session sees the same animal at the same place without anything going over the line.
/// Only the fright depends on who is near: every screen works it out from the same player positions.
/// </summary>
public sealed class Fauna(TerrainWorld terrain, Func<double, double, string> region)
{
    public const double Cell = 40;

    // streek: ducks and geese, heron, seal, fish (dierenplan.js STREEK_MIX; "overig" is the city's mix)
    private static (double Duck, double Heron, double Seal, double Fish) Mix(string streek) => streek switch
    {
        "hogeland" => (1.2, 0.4, 0, 0),
        "eemsdelta" => (0.8, 0.8, 0, 1),
        "westerkwartier" => (0.8, 0.7, 0, 0.8),
        "oldambt" => (1.4, 0.4, 0, 0),
        "veenkolonien" => (1.2, 0.9, 0, 1.2),
        "westerwolde" => (1, 0.9, 0, 1),
        "lauwerskust" => (1.5, 1, 0.4, 0.8),
        "hunsingo" => (1.1, 0.5, 0, 0),
        _ => (1, 0.6, 0, 0.8),
    };

    private readonly Dictionary<(int, int), Critter[]> _cells = [];
    private readonly List<(int, int)> _drop = [];
    private readonly Gde.Vehicles.Obstacle[] _walls = new Gde.Vehicles.Obstacle[64];
    private readonly List<Critter> _made = [];
    private readonly List<Point> _spots = [];

    public const double CarcassSeconds = 45, StrokeSeconds = 3.4, BangSeconds = 8;
    private const double BangFactor = 3;
    private readonly (double X, double Y, double At)[] _bangs = new (double, double, double)[8];
    private int _bang;
    private readonly Dictionary<ulong, Carcass> _carcasses = [];
    private readonly Dictionary<ulong, (double X, double Y, float Heading, double At)> _stroked = [];

    public bool Known(int cx, int cy) => _cells.ContainsKey((cx, cy));

    public IReadOnlyDictionary<ulong, Carcass> Carcasses => _carcasses;

    public void Kill(in Carcass carcass) => _carcasses[carcass.Id] = carcass;

    public bool Dead(ulong id, double time) => _carcasses.TryGetValue(id, out var c) && time >= c.Since && time - c.Since < CarcassSeconds;

    /// <summary>A shot or a blast: the animals round it run off (knal.js).</summary>
    public void Bang(double x, double y, double time)
    {
        _bangs[_bang] = (x, y, time);
        _bang = (_bang + 1) % _bangs.Length;
    }

    /// <summary>A cat sits down for whoever strokes it and looks at them.</summary>
    public void Stroke(Critter c, double time, double byX, double byY)
    {
        var pose = Pose(c, time);
        (c.PettedAt, c.PetX, c.PetY, c.ScaredAt) = (time, pose.X, pose.Y, double.NaN);
        c.PetHeading = (float)Math.Atan2(byX - pose.X, byY - pose.Y);
    }

    /// <summary>A dog sits for whoever strokes it, while its owner waits or walks on.</summary>
    public void StrokeDog(ulong id, in FaunaPose pose, double time, double byX, double byY) =>
        _stroked[id] = (pose.X, pose.Y, (float)Math.Atan2(byX - pose.X, byY - pose.Y), time);

    public void Clear()
    {
        _cells.Clear();
        _carcasses.Clear();
        _stroked.Clear();
        Array.Clear(_bangs);
    }

    /// <summary>A lasting number 0..1 of an animal: a weaker machine draws only the ones below its share.</summary>
    public static double Rank(ulong id) => Unit(id, 9);

    /// <summary>The number a pet command carries, out of the way of the ids of the countryside.</summary>
    public static long PetId(ulong id) => (long)(id & 0x0fff_ffff_ffff) | 1L << 61;

    // ---- dogs on a lead ----

    /// <summary>Some grown walkers have a dog with them; every screen picks the same ones by their number.</summary>
    public static bool HasDog(in PedestrianView w) =>
        w.Age != AgeGroup.Student && w.Id.Value % 9 == 5;

    public static ulong DogId(long walker) => Hash(0xd07, (ulong)walker);

    /// <summary>Beside and a little ahead of its owner (wildlife.js updateDog). Z is left to the caller.</summary>
    public FaunaPose DogPose(in PedestrianView w, double time)
    {
        var id = DogId(w.Id.Value);
        if (_stroked.TryGetValue(id, out var s) && time >= s.At && time - s.At < StrokeSeconds)
            return new FaunaPose { X = s.X, Y = s.Y, Heading = s.Heading, Pitch = -0.35f, Visible = true };
        var (sin, cos) = Math.SinCos(w.Heading);
        var ahead = w.Speed > 0.2 ? 0.7 : 0.2;
        var side = Unit(id, 1) < 0.5 ? -0.6 : 0.6;
        // now and then it stops to sniff
        var sniff = w.Speed <= 0.2 && Unit(id, (ulong)(time / 4) + 2) < 0.4;
        return new FaunaPose
        {
            X = w.X + cos * ahead - sin * side, Y = w.Y + sin * ahead + cos * side,
            Heading = (float)Math.Atan2(cos, sin), Walk = w.Speed > 0.2 ? 1 : 0, Pitch = sniff ? 0.25f : 0, Visible = true,
        };
    }

    public static int DogCoat(long walker) => (int)(Hash(0xd08, (ulong)walker) % 3);

    /// <summary>The animals of a cell. The first call reads the map; the ground of the cell must be there.</summary>
    public Critter[] At(int cx, int cy)
    {
        if (_cells.TryGetValue((cx, cy), out var found)) return found;
        _made.Clear();
        var seed = Hash(Hash(0x6af1, (ulong)(long)cx), (ulong)(long)cy);
        var mix = Mix(region((cx + 0.5) * Cell, (cy + 0.5) * Cell));
        Waterfowl(cx, cy, Hash(seed, 1), mix.Duck);
        Heron(cx, cy, Hash(seed, 2), mix.Heron);
        Seals(cx, cy, Hash(seed, 3), mix.Seal);
        Fish(cx, cy, Hash(seed, 4), mix.Fish);
        Cat(cx, cy, Hash(seed, 5));
        for (var i = 0; i < _made.Count; i++) _made[i].Id = Hash(seed, 100 + (ulong)i);
        return _cells[(cx, cy)] = [.. _made];
    }

    /// <summary>Forgets the cells farther than radius from the point.</summary>
    public void Trim(double x, double y, double radius, IReadOnlyList<Player>? others = null)
    {
        _drop.Clear();
        foreach (var (key, _) in _cells)
        {
            double mx = (key.Item1 + 0.5) * Cell, my = (key.Item2 + 0.5) * Cell;
            var keep = Math.Abs(mx - x) <= radius && Math.Abs(my - y) <= radius;
            // the host also keeps what the other players stand in
            for (var i = 0; !keep && others is not null && i < others.Count; i++)
                keep = others[i].Connected && Math.Abs(mx - others[i].Position.X) <= radius && Math.Abs(my - others[i].Position.Y) <= radius;
            if (!keep) _drop.Add(key);
        }
        foreach (var key in _drop) _cells.Remove(key);
    }

    // ---- what lives where ----

    private void Waterfowl(int cx, int cy, ulong seed, double mix)
    {
        if (Unit(seed, 0) >= 0.5 * Math.Clamp(mix, 0.25, 1.6) || !WaterSpot(cx, cy, seed, out var x, out var y)) return;
        var pick = Unit(seed, 1);
        for (var i = 0; i < 2; i++)
        {
            var kind = pick < 0.22 ? FaunaKind.Goose : pick > 0.86 ? FaunaKind.Swan : i == 0 ? FaunaKind.Drake : FaunaKind.Hen;
            var (hx, hy) = (x + (Unit(seed, 10 + (ulong)i) - 0.5) * 1.5, y + (Unit(seed, 20 + (ulong)i) - 0.5) * 1.5);
            if (!Swimmable(hx, hy)) continue;
            Add(kind, hx, hy, (float)terrain.WaterLevel(hx, hy), Swimming(hx, hy, Hash(seed, 30 + (ulong)i), 1.5, 7));
        }
    }

    private void Heron(int cx, int cy, ulong seed, double mix)
    {
        if (Unit(seed, 0) >= 0.14 * Math.Min(1.6, mix) || !WaterSpot(cx, cy, seed, out var x, out var y)) return;
        for (var i = 0; i < 16; i++)
        {
            var (sin, cos) = Math.SinCos(Unit(seed, 40 + (ulong)i) * Math.Tau);
            var far = 2 + i % 6;
            double px = x + cos * far, py = y + sin * far;
            if (!Dry(px, py)) continue;
            var heron = Add(FaunaKind.Heron, px, py, (float)terrain.TerrainHeight(px, py), []);
            // it stands looking at the water
            heron.DirX = x - px;
            heron.DirY = y - py;
            return;
        }
    }

    private void Seals(int cx, int cy, ulong seed, double mix)
    {
        if (mix <= 0 || Unit(seed, 0) >= 0.5 * mix || !WaterSpot(cx, cy, seed, out var x, out var y)) return;
        var count = 2 + (int)(Unit(seed, 1) * 2);
        for (var i = 0; i < count; i++)
        {
            double px = x + (Unit(seed, 10 + (ulong)i) - 0.5) * 4, py = y + (Unit(seed, 20 + (ulong)i) - 0.5) * 4;
            if (!Swimmable(px, py)) continue;
            // one in three lies on the shore and crawls back into the water when scared
            if (Unit(seed, 30 + (ulong)i) < 0.34 && Shore(px, py, Hash(seed, 50 + (ulong)i), out var lx, out var ly))
                {
                var seal = Add(FaunaKind.Seal, lx, ly, (float)terrain.TerrainHeight(lx, ly), [new Point(px, py)]);
                (seal.Ashore, seal.Water) = (true, (float)terrain.WaterLevel(px, py));
            }
            else Add(FaunaKind.Seal, px, py, (float)terrain.WaterLevel(px, py), Swimming(px, py, Hash(seed, 60 + (ulong)i), 2, 7));
        }
    }

    private bool Shore(double x, double y, ulong seed, out double lx, out double ly)
    {
        var water = terrain.WaterLevel(x, y);
        for (var i = 0; i < 12; i++)
        {
            var (sin, cos) = Math.SinCos(Unit(seed, (ulong)i) * Math.Tau);
            (lx, ly) = (x + cos * (1.5 + i % 4), y + sin * (1.5 + i % 4));
            // a seal does not climb a quay wall
            if (Dry(lx, ly) && terrain.TerrainHeight(lx, ly) - water < 1.5) return true;
        }
        (lx, ly) = (0, 0);
        return false;
    }

    private void Fish(int cx, int cy, ulong seed, double mix)
    {
        if (Unit(seed, 0) >= 0.22 * Math.Min(1.6, mix) || !WaterSpot(cx, cy, seed, out var x, out var y)) return;
        var count = 3 + (int)(Unit(seed, 1) * 3);
        for (var i = 0; i < count; i++)
        {
            double px = x + (Unit(seed, 10 + (ulong)i) - 0.5) * 3, py = y + (Unit(seed, 20 + (ulong)i) - 0.5) * 3;
            if (Swimmable(px, py)) Add(FaunaKind.Fish, px, py, (float)terrain.WaterLevel(px, py), Swimming(px, py, Hash(seed, 30 + (ulong)i), 1, 5));
        }
    }

    private void Cat(int cx, int cy, ulong seed)
    {
        if (Unit(seed, 0) >= 0.16) return;
        var walls = terrain.Obstacles((cx + 0.5) * Cell, (cy + 0.5) * Cell, Cell / 2, _walls);
        for (var i = 0; i < 8 && walls > 0; i++)
        {
            var wall = _walls[(int)(Unit(seed, 1 + (ulong)i) * walls)];
            double dx = wall.Bx - wall.Ax, dy = wall.By - wall.Ay, length = Math.Sqrt(dx * dx + dy * dy);
            if (wall.Radius > 0 || length < 3) continue;
            var t = 0.2 + Unit(seed, 20 + (ulong)i) * 0.6;
            double mx = wall.Ax + dx * t, my = wall.Ay + dy * t, nx = -dy / length, ny = dx / length;
            if (terrain.InBuilding(mx + nx * 0.5, my + ny * 0.5)) (nx, ny) = (-nx, -ny);
            double x = mx + nx * 0.35, y = my + ny * 0.35;
            if (!Dry(x, y)) continue;
            _spots.Clear();
            for (var k = 0; k < 16 && _spots.Count < 5; k++)
            {
                var (sin, cos) = Math.SinCos(Unit(seed, 40 + (ulong)k) * Math.Tau);
                var far = 3 + Unit(seed, 60 + (ulong)k) * 10;
                double px = x + cos * far, py = y + sin * far;
                if (Dry(px, py) && terrain.Clear(x, y, px, py)) _spots.Add(new(px, py));
            }
            var cat = Add(FaunaKind.Cat, x, y, (float)terrain.TerrainHeight(x, y), [.. _spots]);
            cat.Tame = Unit(seed, 80) < 0.6;
            (cat.DirX, cat.DirY) = (nx, ny);
            return;
        }
    }

    private Critter Add(FaunaKind kind, double x, double y, float level, Point[] spots)
    {
        var made = new Critter { Kind = kind, HomeX = x, HomeY = y, Level = level, Water = level, Spots = spots };
        _made.Add(made);
        return made;
    }

    // open water, not under a bridge deck
    private bool Swimmable(double x, double y) => terrain.KindAt(x, y) == GroundKind.Water;

    // no animal picks a spot on a carriageway or in a house
    private bool Dry(double x, double y) =>
        terrain.KindAt(x, y) is not (GroundKind.Water or GroundKind.Asphalt) && !terrain.InBuilding(x, y);

    private bool WaterSpot(int cx, int cy, ulong seed, out double x, out double y)
    {
        for (var i = 0; i < 12; i++)
        {
            (x, y) = ((cx + Unit(seed, 200 + (ulong)i)) * Cell, (cy + Unit(seed, 300 + (ulong)i)) * Cell);
            if (Swimmable(x, y)) return true;
        }
        (x, y) = (0, 0);
        return false;
    }

    private Point[] Swimming(double x, double y, ulong seed, double near, double far)
    {
        _spots.Clear();
        for (var i = 0; i < 12 && _spots.Count < 5; i++)
        {
            var (sin, cos) = Math.SinCos(Unit(seed, (ulong)i) * Math.Tau);
            var d = near + Unit(seed, 100 + (ulong)i) * (far - near);
            double px = x + cos * d, py = y + sin * d;
            if (Swimmable(px, py) && Swimmable((x + px) / 2, (y + py) / 2)) _spots.Add(new(px, py));
        }
        return [.. _spots];
    }

    // ---- where it is now ----

    /// <summary>The pose at a moment of the world clock, in seconds. Does not allocate.</summary>
    public static FaunaPose Pose(Critter c, double time)
    {
        var pose = Calm(c, time);
        if (!double.IsNaN(c.PettedAt))
        {
            var stroked = time - c.PettedAt;
            if (stroked >= 0 && stroked < StrokeSeconds)
            {
                (pose.X, pose.Y, pose.Heading, pose.Walk, pose.Pitch) = (c.PetX, c.PetY, c.PetHeading, 0, -0.35f);
                return pose;
            }
            c.PettedAt = double.NaN;
        }
        if (double.IsNaN(c.ScaredAt)) return pose;
        var since = time - c.ScaredAt;
        // a skip of the clock, or long ago
        if (since < 0 || since > Over(c.Kind))
        {
            c.ScaredAt = double.NaN;
            return pose;
        }
        var away = (float)Math.Atan2(c.DirX, c.DirY);
        var gone = Math.Min(c.Reach, c.Pace * since);
        switch (c.Kind)
        {
            case FaunaKind.Heron:
                pose.X = c.FromX + c.DirX * c.Pace * since;
                pose.Y = c.FromY + c.DirY * c.Pace * since;
                pose.Z = c.Level + (float)Math.Min(8, since * 2.5);
                pose.Heading = away;
                pose.Flap = 1;
                pose.Visible = since < 7;
                break;
            case FaunaKind.Seal:
                var crawl = c.Reach / c.Pace;
                pose.X = c.FromX + c.DirX * gone;
                pose.Y = c.FromY + c.DirY * gone;
                pose.Heading = away;
                pose.Walk = since < crawl ? 1 : 0;
                // over the edge it drops to the water, then dives
                pose.Z = since < crawl ? c.Level : (float)(c.Water - Math.Min(1.2, since - crawl) * 0.6);
                pose.Visible = since < crawl + 2.5;
                break;
            case FaunaKind.Cat:
                const double sits = 8;
                var walkBack = c.Reach / 0.9;
                var left = since < sits ? gone : Math.Max(0, c.Reach - (since - sits) * 0.9);
                pose.X = c.FromX + c.DirX * left;
                pose.Y = c.FromY + c.DirY * left;
                pose.Heading = since >= sits && since < sits + walkBack ? away + MathF.PI : away;
                pose.Walk = since < c.Reach / c.Pace ? 1 : since >= sits && left > 0 ? 0.4f : 0;
                pose.Pitch = 0;
                // walked back: blend into what it would have been doing
                var into = Math.Clamp(since - (Over(c.Kind) - 4), 0, 4) / 4;
                if (into > 0)
                {
                    var calm = Calm(c, time);
                    pose.X += (calm.X - pose.X) * into;
                    pose.Y += (calm.Y - pose.Y) * into;
                }
                break;
            default:
                // swimmers shoot off and drift back
                var back = c.Kind == FaunaKind.Fish ? 3 : 7;
                var k = Math.Clamp((since - 2) / back, 0, 1);
                var share = 1 - k * k * (3 - 2 * k);
                pose.X += c.DirX * gone * share;
                pose.Y += c.DirY * gone * share;
                if (since < 2) (pose.Heading, pose.Walk, pose.Pitch, pose.Visible) = (away, 1, 0, true);
                break;
        }
        return pose;
    }

    private static double Over(FaunaKind kind) => kind switch
    {
        FaunaKind.Heron => 60, FaunaKind.Seal => 40, FaunaKind.Cat => 28, FaunaKind.Fish => 5, _ => 9,
    };

    private static FaunaPose Calm(Critter c, double time)
    {
        var pose = new FaunaPose { X = c.HomeX, Y = c.HomeY, Z = c.Level, Visible = true };
        var phase = Unit(c.Id, 1);
        if (c.Ashore && !LowWater(time))
        {
            // the sandbank is under: it swims where it would dive to
            var turn = time * 0.12 + phase * Math.Tau;
            (pose.X, pose.Y, pose.Z, pose.Heading, pose.Walk) = (c.Spots[0].X, c.Spots[0].Y, c.Water - 0.22f, (float)Math.Sin(turn) * 2, 0);
            return pose;
        }
        if (c.Kind == FaunaKind.Heron || c.Ashore)
        {
            // motionless, now and then it looks another way
            var look = (long)Math.Floor(time / 9 + phase * 9);
            var toWater = c.Ashore ? Math.Atan2(c.HomeX - c.Spots[0].X, c.HomeY - c.Spots[0].Y) : Math.Atan2(c.DirX, c.DirY);
            pose.Heading = (float)(toWater + (Unit(c.Id, (ulong)look) - 0.5) * 1.2);
            return pose;
        }
        var (period, speed) = c.Kind switch
        {
            FaunaKind.Cat => (16.0, 0.9),
            FaunaKind.Fish => (4.0, 0.5),
            FaunaKind.Seal => (11.0, 0.3),
            FaunaKind.Goose or FaunaKind.Swan => (13.0, 0.5),
            _ => (11.0, 0.35),
        };
        period *= 0.8 + phase * 0.4;
        var at = time / period + phase * 17;
        var leg = (long)Math.Floor(at);
        var into = (at - leg) * period;
        // out from home on an even leg, back on the odd one, so every path is a checked one
        var spot = c.Spots.Length == 0 ? new Point(c.HomeX, c.HomeY) : c.Spots[(int)(Hash(c.Id, (ulong)(leg >> 1)) % (ulong)c.Spots.Length)];
        var (ax, ay, bx, by) = (leg & 1) == 0 ? (c.HomeX, c.HomeY, spot.X, spot.Y) : (spot.X, spot.Y, c.HomeX, c.HomeY);
        double dx = bx - ax, dy = by - ay, far = Math.Sqrt(dx * dx + dy * dy);
        var needed = Math.Max(far / speed, 0.001);
        var travel = Math.Min(needed, period * 0.85);
        var share = Math.Min(1, into / travel);
        pose.X = ax + dx * share;
        pose.Y = ay + dy * share;
        pose.Heading = far < 0.01 ? (float)(phase * Math.Tau) : (float)Math.Atan2(dx, dy);
        if (share < 1 && far > 0.01)
        {
            pose.Walk = 1;
            return pose;
        }
        // resting: dabbling with the tail up, diving, grooming or just sitting
        var rest = into - travel;
        var what = Unit(c.Id, (ulong)leg + 1000);
        if (c.Kind is FaunaKind.Drake or FaunaKind.Hen or FaunaKind.Goose or FaunaKind.Swan)
        {
            var ease = (float)Math.Clamp(Math.Min(rest, period - into) * 2, 0, 1);
            if (what < 0.5) pose.Pitch = ease * 1.1f * (rest % 3 < 2 ? 1 : 0);
            else if (what < 0.7 && c.Kind is FaunaKind.Drake or FaunaKind.Hen && rest < 2.6 && period - travel > 3) pose.Visible = rest < 0.3;
        }
        else if (c.Kind == FaunaKind.Cat)
            pose.Pitch = what < 0.3 ? 0.35f + 0.1f * MathF.Sin((float)rest * 6) : -0.35f;
        return pose;
    }

    /// <summary>A tide of 12.42 hours on the game calendar (faunagrid.js zeeLaagwaterNu).</summary>
    public static bool LowWater(double time)
    {
        var day = Math.Floor(time / DayClock.DaySeconds);
        var hour = DayClock.ToHour(time - day * DayClock.DaySeconds);
        return Math.Cos((day * 24 + hour) / 12.42 * Math.Tau) > 0;
    }

    // ---- fright ----

    /// <summary>Startles the animal when somebody comes too close. Reads the map only at the moment itself.</summary>
    public void Watch(Critter c, double time, ReadOnlySpan<Mover> movers)
    {
        if (!double.IsNaN(c.ScaredAt) || !double.IsNaN(c.PettedAt)) return;
        var pose = Calm(c, time);
        // a seal that is swimming because the tide is up does not crawl anywhere
        if (c.Ashore && !LowWater(time)) return;
        foreach (var bang in _bangs)
        {
            if (bang.At == 0 || time < bang.At || time - bang.At > BangSeconds) continue;
            double dx = pose.X - bang.X, dy = pose.Y - bang.Y, d = Math.Sqrt(dx * dx + dy * dy);
            var (flee, run) = Shy(c.Kind);
            var reach = flee * BangFactor;
            if (d >= reach) continue;
            d = Math.Max(1e-6, d);
            Startle(c, time, pose, dx / d, dy / d, run * (0.8 + 0.2 * (1 - d / reach)));
            return;
        }
        foreach (var m in movers)
        {
            double dx = pose.X - m.X, dy = pose.Y - m.Y;
            // farther than any animal looks
            if (Math.Abs(dx) > 30 || Math.Abs(dy) > 30) continue;
            if (!Flees(c, Math.Sqrt(dx * dx + dy * dy), m.Speed, out var pace)) continue;
            var d = Math.Max(1e-6, Math.Sqrt(dx * dx + dy * dy));
            Startle(c, time, pose, dx / d, dy / d, pace);
            return;
        }
    }

    /// <summary>The reach of game/js/dierenplan.js fleeFrom and the cat of wildlife.js.</summary>
    public static bool Flees(Critter c, double distance, double speed, out double pace)
    {
        if (c.Kind == FaunaKind.Cat)
        {
            pace = 5;
            // a tame cat stays put for whoever walks up quietly
            if (c.Tame && speed < 2.5 && distance >= 0.4) return false;
            return distance < 2 || distance < 6 && speed > 4;
        }
        var (flee, run) = Shy(c.Kind);
        var moving = speed > 0.5;
        var reach = flee * (speed > 9 ? 1.6 : !moving ? 0.5 : speed > 5 ? 1.3 : 1);
        pace = c.Kind is FaunaKind.Heron ? run : run * (0.6 + 0.4 * Math.Max(0, 1 - distance / reach));
        return distance < reach;
    }

    // distance and speed of the flight (dierenplan.js SPECIES)
    private static (double Flee, double Run) Shy(FaunaKind kind) => kind switch
    {
        FaunaKind.Heron => (16.0, 8.5),
        FaunaKind.Seal => (18.0, 3.5),
        FaunaKind.Fish => (5.0, 3.0),
        FaunaKind.Cat => (10.0, 5.0),
        _ => (6.0, 4.0),
    };

    private void Startle(Critter c, double time, in FaunaPose pose, double dx, double dy, double pace)
    {
        (c.ScaredAt, c.FromX, c.FromY, c.DirX, c.DirY, c.Pace) = (time, pose.X, pose.Y, dx, dy, pace);
        if (c.Kind == FaunaKind.Heron)
        {
            c.Reach = 0;
            return;
        }
        if (c.Ashore)
        {
            double wx = c.Spots[0].X - pose.X, wy = c.Spots[0].Y - pose.Y, far = Math.Sqrt(wx * wx + wy * wy);
            (c.DirX, c.DirY, c.Reach, c.Pace) = (wx / far, wy / far, far, 1.1);
            return;
        }
        if (c.Kind == FaunaKind.Seal)
        {
            c.Reach = 0.5;
            return;
        }
        var want = c.Kind == FaunaKind.Cat ? 12.0 : c.Kind == FaunaKind.Fish ? 4 : 3.5;
        var free = 0.0;
        for (var d = 0.5; d <= want; d += 0.5)
        {
            double x = pose.X + dx * d, y = pose.Y + dy * d;
            if (c.Kind == FaunaKind.Cat ? !Dry(x, y) || !terrain.Clear(pose.X, pose.Y, x, y) : !Swimmable(x, y)) break;
            free = d;
        }
        c.Reach = free;
    }

    // ---- sound ----

    /// <summary>
    /// The call that falls between two moments of the world clock, or null (ambience.js ANIMALS). The same for
    /// every screen.
    /// </summary>
    public static string? Call(Critter c, double from, double to)
    {
        var (gap, key) = c.Kind switch
        {
            FaunaKind.Drake or FaunaKind.Hen or FaunaKind.Goose => (16.0, "dier_eend"),
            FaunaKind.Heron => (27.0, "synth_heron"),
            FaunaKind.Seal => (21.0, "synth_seal"),
            FaunaKind.Fish => (40.0, "synth_water"),
            FaunaKind.Cat => (30.0, "cat_meow"),
            _ => (0.0, null),
        };
        if (key is null) return null;
        var k = (long)Math.Floor(to / gap);
        var when = (k + Unit(c.Id, (ulong)k + 5000) * 0.9) * gap;
        return when > from && when <= to ? key : null;
    }

    private static ulong Hash(ulong a, ulong b)
    {
        var x = a * 0x9E3779B97F4A7C15UL + b + 0x2545F4914F6CDD1DUL;
        x = (x ^ (x >> 30)) * 0xBF58476D1CE4E5B9UL;
        x = (x ^ (x >> 27)) * 0x94D049BB133111EBUL;
        return x ^ (x >> 31);
    }

    private static double Unit(ulong seed, ulong salt) => (Hash(seed, salt) >> 11) * (1.0 / (1UL << 53));
}
