using Gde.Core;

namespace Gde.Pedestrians;

public sealed record PedestrianConfig
{
    /// <summary>Hard ceiling on walkers, vignettes included.</summary>
    public int Capacity { get; init; } = 300;
    /// <summary>Walkers around one group of players on a dry day in a busy street.</summary>
    public int BaseCrowd { get; init; } = 36;
    /// <summary>Street crowd setting (worldDensity).</summary>
    public double Density { get; init; } = 1;
    /// <summary>All groups of players together get at most this many times what one player gets.</summary>
    public double TotalShare { get; init; } = 1.5;
    public bool Vignettes { get; init; } = true;
}

/// <summary>
/// The people on the street. They belong to the world, not to a player: they live around every connected
/// player, and every player counts the same. Walkers are not saved; the street fills up again after a load.
/// State is kept in arrays by slot, and a tick does not allocate.
/// </summary>
public sealed partial class PedestrianSystem : ISystem
{
    private const int MaxPath = 48;
    private const int MaxPlayers = 32;
    private const int PlansPerTick = 4;

    private WalkNetwork _net;
    private readonly IPedestrianEnvironment _environment;
    private readonly IPedestrianObstacles? _obstacles;
    private readonly PedestrianConfig _config;
    private readonly int _capacity;

    private readonly bool[] _alive;
    private readonly long[] _id;
    private readonly double[] _x, _y, _heading, _speed, _along, _pushX, _pushY, _threatX, _threatY, _anchorX, _anchorY;
    private readonly float[] _pace, _side;
    private readonly int[] _edge, _look, _pathAt, _pathLength, _goal, _leader, _line, _path, _vignette;
    private readonly long[] _leaderId, _until, _lineUntil, _bumpAt, _greetAt, _stopAt, _expires;
    private readonly Mood[] _mood;
    private readonly Pose[] _pose;
    private readonly Role[] _role;
    private readonly AgeGroup[] _age;
    private readonly int[] _free;
    private int _freeCount, _high;
    private long _nextId = 1;

    /// <summary>The street furniture and trees the people walk round.</summary>
    public Gde.Breakables.IWalkerProps? Props { get; set; }

    public PedestrianSystem(WalkNetwork network, IPedestrianEnvironment environment, PedestrianConfig? config = null, IPedestrianObstacles? obstacles = null)
    {
        (_net, _environment, _obstacles, _config) = (network, environment, obstacles, config ?? new PedestrianConfig());
        var n = _capacity = _config.Capacity;
        _chair = new (double, double, double)?[n];
        _alive = new bool[n];
        _id = new long[n];
        (_x, _y, _heading, _speed, _along) = (new double[n], new double[n], new double[n], new double[n], new double[n]);
        (_pushX, _pushY, _threatX, _threatY, _anchorX, _anchorY) = (new double[n], new double[n], new double[n], new double[n], new double[n], new double[n]);
        (_pace, _side) = (new float[n], new float[n]);
        (_edge, _look, _pathAt, _pathLength, _goal) = (new int[n], new int[n], new int[n], new int[n], new int[n]);
        (_leader, _line, _path, _vignette) = (new int[n], new int[n], new int[n * MaxPath], new int[n]);
        (_leaderId, _until, _lineUntil, _bumpAt, _greetAt, _stopAt, _expires) = (new long[n], new long[n], new long[n], new long[n], new long[n], new long[n], new long[n]);
        _resident = [.. Enumerable.Repeat(-1, n)];
        (_gear, _sheltering, _shadeAt) = (new Gear?[n], new bool[n], new long[n]);
        (_mood, _pose, _role, _age) = (new Mood[n], new Pose[n], new Role[n], new AgeGroup[n]);
        _free = new int[n];
        (_health, _dead, _hitAt, _slideX, _slideY) = (new float[n], new bool[n], new long[n], new double[n], new double[n]);
        for (var i = 0; i < n; i++) _free[i] = n - 1 - i;
        _freeCount = n;
    }

    public string Key => "pedestrians";

    /// <summary>
    /// Takes over a network of other tiles between two ticks. Walkers keep their way; one whose way is no
    /// longer loaded looks for another and otherwise disappears.
    /// </summary>
    public void Use(WalkNetwork network)
    {
        var old = _net;
        _net = network;
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i]) continue;
            var had = _edge[i] >= 0;
            if (had) _edge[i] = network.Find(old, _edge[i]);
            var kept = _pathAt[i];
            while (kept < _pathLength[i])
            {
                var e = network.Find(old, _path[i * MaxPath + kept]);
                if (e < 0) break;
                _path[i * MaxPath + kept++] = e;
            }
            _pathLength[i] = kept;
            if (_goal[i] >= 0) _goal[i] = network.NodeAt(old.X(_goal[i]), old.Y(_goal[i]));
            if (had && _edge[i] < 0)
            {
                _pathLength[i] = 0;
                Rejoin(i);
                if (_edge[i] < 0) Remove(i);
            }
        }
    }

    public int Count => _capacity - _freeCount;

    public void Reset()
    {
        Array.Clear(_alive);
        for (var i = 0; i < _capacity; i++) _free[i] = _capacity - 1 - i;
        (_freeCount, _high, _nextId) = (_capacity, 0, 1);
        (_players, _last, _refill, _freeSpawnUntil, _caller) = (0, 0, false, 0, -1);
        ResetLife();
    }

    /// <summary>Writes the walkers into the buffer and returns how many.</summary>
    public int CopyTo(Span<PedestrianView> views, long tick)
    {
        var n = 0;
        for (var i = 0; i < _high && n < views.Length; i++)
            if (_alive[i])
                views[n++] = new PedestrianView(new EntityId(_id[i]), _x[i], _y[i], _heading[i], _speed[i], _mood[i], _pose[i],
                    _role[i], _age[i], _look[i], _lineUntil[i] > tick ? LineKey(_line[i]) : null, _gear[i] ?? Gear.None);
        return n;
    }

    public void Tick(SimContext context)
    {
        ReadPlayers(context);
        ReadObstacles();
        ReadWeather(context);
        if (context.Tick % PopulationInterval == 1 || _refill) ManagePopulation(context);
        Chatter(context);
        BuildHash(context.Tick);
        _plansLeft = PlansPerTick;
        for (var i = 0; i < _high; i++)
            if (_alive[i])
                Step(i, context);
        Separate(context.Tick);
        LeavePosts();
        LeaveVehicles();
    }

    private int Allocate()
    {
        if (_freeCount == 0) return -1;
        var i = _free[--_freeCount];
        if (i >= _high) _high = i + 1;
        _alive[i] = true;
        _id[i] = _nextId++;
        (_pushX[i], _pushY[i], _speed[i], _heading[i]) = (0, 0, 0, 0);
        _resident[i] = -1;
        (_gear[i], _sheltering[i], _shadeAt[i]) = (null, false, 0);
        (_pathAt[i], _pathLength[i], _goal[i], _leader[i], _vignette[i], _edge[i]) = (0, 0, -1, -1, -1, -1);
        (_until[i], _lineUntil[i], _bumpAt[i], _greetAt[i], _stopAt[i], _expires[i]) = (0, 0, 0, 0, 0, 0);
        (_mood[i], _pose[i], _pace[i], _side[i]) = (Mood.Walk, Pose.None, 1, 1);
        (_health[i], _dead[i], _hitAt[i], _slideX[i], _slideY[i]) = (FullHealth, false, 0, 0, 0);
        return i;
    }

    private void Remove(int i)
    {
        if (!_alive[i]) return;
        Release(i);
        _chair[i] = null;
        _alive[i] = false;
        _free[_freeCount++] = i;
    }

    private int Find(EntityId id)
    {
        for (var i = 0; i < _high; i++)
            if (_alive[i] && _id[i] == id.Value)
                return i;
        return -1;
    }

    private void Say(int i, LineGroup group, SimContext context, double seconds = 2.6)
    {
        _line[i] = PedestrianLines.Pick(group, context.Random);
        _lineUntil[i] = context.Tick + Ticks(seconds);
    }

    private static long Ticks(double seconds) => (long)Math.Round(seconds / Simulation.TickSeconds);

    private static double Sq(double v) => v * v;
}
