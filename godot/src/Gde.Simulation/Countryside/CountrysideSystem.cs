using Gde.Combat;
using Gde.Core;
using Gde.Pedestrians;
using Gde.World;

namespace Gde.Countryside;

/// <summary>
/// Everything alive in the countryside: herds on the meadows, wild animals, pets and farmers. It belongs to the world:
/// one peer runs it and every player is equal in it (animals react to the nearest, budgets are shared between places).
/// Pets and the animal book are per player.
/// </summary>
public sealed partial class CountrysideSystem : ISystem, Gde.Saving.IAdoptsPlayer
{
    private const double TileReach = 320, TileDrop = 700;
    private const double AheadReach = 600;
    private const int MaxReadAhead = 64;
    public const double TileMetres = 1000, OriginX = 330, OriginY = 75;

    private sealed class Animal
    {
        public int Id;
        public AnimalKind Kind;
        public AnimalState State;
        public double X, Y, Heading, Speed, TargetX, TargetY, HomeX, HomeY, HomeRadius, Timer, FleeFor, RestAt;
        public float Size;
        public PlayerId? Owner;
        public Herd? Herd;
        public int Index;
        // wolf
        public int Bites;
        public double BiteWait, FledFor;
        public bool Tracks, Gone;
        public Animal? Prey;
    }

    private sealed class LoadedTile
    {
        public int I, J;
        public CountryTile Tile = null!;
        public readonly List<Herd> Herds = [];
    }

    private struct Seen
    {
        public PlayerId Id;
        public double X, Y, Vx, Vy, Speed;
        public bool InVehicle, Valid;
    }

    private readonly CountrysideData _data;
    private readonly ICountrysideMap _map;
    private readonly ICountrysideEnvironment _environment;
    private readonly ICountrysideSurroundings? _surroundings;
    private readonly Fields _fields;
    private readonly List<LoadedTile> _tiles = [];
    private readonly HashSet<(int, int)> _empty = [];
    private readonly Dictionary<(int, int), Task<CountryTile?>> _reading = [];
    private Task? _ahead;
    private readonly List<Animal> _animals = [];
    private readonly Stack<Animal> _pool = new();
    private readonly List<Seen> _players = [];
    private readonly CountryVehicle[] _vehicles = new CountryVehicle[128];
    private int _vehicleCount, _nextId = 1;
    private double _day, _hour;

    public CountrysideSystem(CountrysideData data, ICountrysideMap map, ICountrysideEnvironment environment, ICountrysideSurroundings? surroundings = null)
    {
        (_data, _map, _environment, _surroundings) = (data, map, environment, surroundings);
        _fields = new Fields(data);
    }

    public string Key => "countryside";
    public Fields Fields => _fields;
    public int AnimalCount => _mirroring ? _mirrorAnimals.Count : _animals.Count;

    public int CopyTo(Span<AnimalView> buffer)
    {
        var n = 0;
        if (_mirroring)
        {
            for (; n < buffer.Length && n < _mirrorAnimals.Count; n++) buffer[n] = _mirrorAnimals[n];
            return n;
        }
        foreach (var a in _animals)
        {
            if (n == buffer.Length) break;
            buffer[n++] = new AnimalView(a.Id, a.Kind, a.State, a.X, a.Y, a.Heading, a.Speed, a.Size, a.Owner);
        }
        return n;
    }

    /// <summary>Goes up when a tile comes or goes, so that whoever keeps a picture of the parcels knows it is out of date.</summary>
    public int Revision { get; private set; }

    /// <summary>The parcels of the loaded tiles within <paramref name="radius"/> of a point, nearest tiles only.</summary>
    public void ParcelsNear(double x, double y, double radius, List<Parcel> into)
    {
        into.Clear();
        foreach (var t in _tiles)
        foreach (var p in t.Tile.Parcels)
            if (p.MinX - radius < x && x < p.MaxX + radius && p.MinY - radius < y && y < p.MaxY + radius) into.Add(p);
    }

    public void Reset()
    {
        for (var i = _animals.Count - 1; i >= 0; i--) Release(i);
        // a guest loads the shared save every second: its parcels stay
        if (!_mirroring)
        {
            _tiles.Clear();
            Revision++;
            _empty.Clear();
            _reading.Clear();
            _ahead = null;
        }
        _players.Clear();
        _keepers.Clear();
        (_vehicleCount, _nextId) = (0, 1);
    }

    public void Tick(SimContext context)
    {
        _day = _environment.Day;
        _hour = _environment.Hour;
        TrackPlayers(context);
        _vehicleCount = _surroundings?.CopyVehicles(_vehicles) ?? 0;
        StreamTiles();
        ReadAhead();
        if (context.Tick % 15 == 0)
        {
            StreamHerds();
            Discover(context);
        }
        if (context.Tick % 75 == 1) MaintainWild(context);
        for (var i = 0; i < _animals.Count; i++)
        {
            var a = _animals[i];
            if (a.Owner is not null || a.Gone) continue;
            if (a.Herd is not null) Graze(a, context);
            else if (a.Kind == AnimalKind.Wolf) Hunt(a, context);
            else Roam(a, context);
        }
        for (var i = _animals.Count - 1; i >= 0; i--)
            if (_animals[i].Gone) Release(i);
        TickPets(context);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case AdoptPetCommand c: Adopt(c, context); break;
            case CarePetCommand c: Care(c, context); break;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PedestrianDisturbance d: Scare(d.Where.X, d.Where.Y, d.Radius, context); break;
            case Explosion e: Scare(e.Where.X, e.Where.Y, 80, context); break;
            case PlayerLeft left: HidePets(left.Player); break;
        }
    }

    private void TrackPlayers(SimContext context)
    {
        for (var i = _players.Count - 1; i >= 0; i--)
            if (context.Find(_players[i].Id) is not { Connected: true }) _players.RemoveAt(i);
        for (var i = 0; i < context.Players.Count; i++)
        {
            var p = context.Players[i];
            if (!p.Connected) continue;
            var at = -1;
            for (var k = 0; k < _players.Count; k++)
                if (_players[k].Id == p.Id) at = k;
            var s = at < 0 ? new Seen { Id = p.Id, X = p.Position.X, Y = p.Position.Y } : _players[at];
            double vx = (p.Position.X - s.X) / context.Delta, vy = (p.Position.Y - s.Y) / context.Delta;
            // a jump (travel, joining) is not a run
            if (vx * vx + vy * vy > 80 * 80) (vx, vy) = (0, 0);
            (s.X, s.Y, s.Vx, s.Vy, s.Speed, s.Valid) = (p.Position.X, p.Position.Y, vx, vy, Math.Sqrt(vx * vx + vy * vy), true);
            s.InVehicle = _surroundings?.InVehicle(p.Id) ?? false;
            if (at < 0) _players.Add(s);
            else _players[at] = s;
        }
    }

    private static int TileI(double x) => (int)Math.Floor((x - OriginX) / TileMetres);
    private static int TileJ(double y) => (int)Math.Floor((y - OriginY) / TileMetres);

    private bool Loaded(int i, int j)
    {
        foreach (var t in _tiles)
            if (t.I == i && t.J == j) return true;
        return false;
    }

    // at most one tile per tick is read
    private void StreamTiles()
    {
        foreach (var p in _players)
        {
            for (var i = TileI(p.X - TileReach); i <= TileI(p.X + TileReach); i++)
            for (var j = TileJ(p.Y - TileReach); j <= TileJ(p.Y + TileReach); j++)
            {
                if (_empty.Contains((i, j)) || Loaded(i, j)) continue;
                if (Fetch(i, j) is not { } tile)
                {
                    _empty.Add((i, j));
                    continue;
                }
                var loaded = new LoadedTile { I = i, J = j, Tile = tile };
                PlanHerds(loaded);
                _tiles.Add(loaded);
                Revision++;
                return;
            }
        }
        for (var t = _tiles.Count - 1; t >= 0; t--)
        {
            var tile = _tiles[t];
            double x = OriginX + TileMetres * (tile.I + 0.5), y = OriginY + TileMetres * (tile.J + 0.5);
            var needed = false;
            foreach (var p in _players)
                needed |= Math.Abs(p.X - x) < TileDrop + TileMetres / 2 && Math.Abs(p.Y - y) < TileDrop + TileMetres / 2;
            if (needed) continue;
            foreach (var herd in tile.Herds) Dismiss(herd);
            _tiles.RemoveAt(t);
            Revision++;
            return;
        }
    }

    // Tiles are parsed on a worker, mostly before anybody is near. When one is added does not change:
    // who needs a tile that is not there yet waits for it.
    private CountryTile? Fetch(int i, int j)
    {
        if (!_reading.Remove((i, j), out var read)) read = ReadAside(i, j);
        return read.GetAwaiter().GetResult();
    }

    private Task<CountryTile?> ReadAside(int i, int j) => Task.Run(() => _map.Read(i, j));

    private void ReadAhead()
    {
        if (_ahead is { IsCompleted: false }) return;
        foreach (var p in _players)
        {
            for (var i = TileI(p.X - AheadReach); i <= TileI(p.X + AheadReach); i++)
            for (var j = TileJ(p.Y - AheadReach); j <= TileJ(p.Y + AheadReach); j++)
            {
                if (_empty.Contains((i, j)) || Loaded(i, j) || _reading.ContainsKey((i, j))) continue;
                Ahead(i, j);
                return;
            }
        }
        Span<WorldPos> far = stackalloc WorldPos[64];
        var count = _surroundings?.CopyDestinations(far) ?? 0;
        foreach (var to in far[..count])
        {
            for (var i = TileI(to.X - TileReach); i <= TileI(to.X + TileReach); i++)
            for (var j = TileJ(to.Y - TileReach); j <= TileJ(to.Y + TileReach); j++)
            {
                if (_empty.Contains((i, j)) || Loaded(i, j) || _reading.ContainsKey((i, j))) continue;
                Ahead(i, j);
                return;
            }
        }
    }

    private void Ahead(int i, int j)
    {
        // what nobody came for is not kept for ever
        if (_reading.Count >= MaxReadAhead) _reading.Clear();
        _ahead = _reading[(i, j)] = ReadAside(i, j);
    }

    private LoadedTile? TileAt(double x, double y)
    {
        int i = TileI(x), j = TileJ(y);
        foreach (var t in _tiles)
            if (t.I == i && t.J == j) return t;
        return null;
    }

    private bool Wet(double x, double y)
    {
        if (TileAt(x, y) is not { } t) return false;
        foreach (var ring in t.Tile.Water)
            if (Parcel.InRing(ring, x, y)) return true;
        return false;
    }

    private int BuildingsNear(double x, double y, double radius)
    {
        if (TileAt(x, y) is not { } t) return 0;
        var n = 0;
        foreach (var b in t.Tile.Buildings)
            if ((b.X - x) * (b.X - x) + (b.Y - y) * (b.Y - y) < radius * radius) n++;
        return n;
    }

    private bool Open(double x, double y) => !Wet(x, y) && BuildingsNear(x, y, 7) == 0;

    private Animal Take(AnimalKind kind, double x, double y, DeterministicRandom random)
    {
        var a = _pool.Count > 0 ? _pool.Pop() : new Animal();
        (a.Id, a.Kind, a.State) = (_nextId++, kind, AnimalState.Graze);
        (a.X, a.Y, a.TargetX, a.TargetY, a.HomeX, a.HomeY) = (x, y, x, y, x, y);
        a.Heading = random.NextDouble() * Math.Tau - Math.PI;
        (a.Speed, a.FleeFor, a.HomeRadius, a.Size) = (0, 0, 12, 1);
        a.Timer = 1 + random.NextDouble() * 6;
        a.RestAt = random.NextDouble();
        (a.Owner, a.Herd, a.Prey, a.Index, a.Bites, a.BiteWait, a.FledFor, a.Tracks, a.Gone) = (null, null, null, 0, 0, 0, 0, false, false);
        _animals.Add(a);
        return a;
    }

    private void Release(int index)
    {
        var a = _animals[index];
        a.Herd?.Members.Remove(a);
        foreach (var other in _animals)
            if (other.Prey == a) other.Prey = null;
        a.Herd = null;
        a.Prey = null;
        _animals[index] = _animals[^1];
        _animals.RemoveAt(_animals.Count - 1);
        _pool.Push(a);
    }

    private int Nearest(double x, double y, out double distance)
    {
        var best = -1;
        distance = 1e9;
        for (var i = 0; i < _players.Count; i++)
        {
            var d = Distance(x, y, _players[i].X, _players[i].Y);
            if (d < distance) (best, distance) = (i, d);
        }
        return best;
    }

    private static double Distance(double ax, double ay, double bx, double by) => Math.Sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

    private void Scare(double x, double y, double radius, SimContext context)
    {
        foreach (var a in _animals)
        {
            if (a.Owner is not null || Distance(a.X, a.Y, x, y) > radius) continue;
            if (a.Kind == AnimalKind.Wolf) DriveOff(a, x, y);
            else Flee(a, x, y, 2.5 + context.Random.NextDouble() * 2);
        }
    }
}
