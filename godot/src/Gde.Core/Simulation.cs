using System.Text.Json.Nodes;

namespace Gde.Core;

public sealed class Player(PlayerId id, string name)
{
    public PlayerId Id { get; } = id;
    public string Name { get; set; } = name;
    public WorldPos Position { get; set; }
    public double Heading { get; set; }
    public bool Connected { get; set; } = true;
}

/// <summary>
/// One part of the game. Systems hold their own state (per player where it belongs to a player),
/// never a "main player", and must cope with players joining and leaving at any tick.
/// </summary>
public interface ISystem
{
    /// <summary>Stable key of this system's save section.</summary>
    string Key { get; }

    void Handle(ICommand command, SimContext context) { }

    void Tick(SimContext context);

    void On(IEvent happened, SimContext context) { }

    JsonNode? Save() => null;

    void Load(JsonNode data) { }

    /// <summary>
    /// Forget what belongs to the game in progress and is not saved. Runs before every load; a system
    /// whose section is missing is then given the state it had when it was added.
    /// </summary>
    void Reset() { }
}

public sealed class SimContext(Simulation simulation)
{
    public double Delta => Simulation.TickSeconds;
    public long Tick => simulation.TickCount;
    public DeterministicRandom Random => simulation.Random;
    public IReadOnlyList<Player> Players => simulation.Players;
    public Player? Find(PlayerId id) => simulation.Find(id);
    /// <summary>The shared clock, or null in a simulation without one.</summary>
    public IClock? Clock => simulation.Clock;
    public void Publish(IEvent happened) => simulation.Publish(happened);
}

/// <summary>A system that can make the whole world wait.</summary>
public interface IHolds
{
    bool Held { get; }
}

/// <summary>A system that goes on while the world waits: it takes commands and ticks.</summary>
public interface IRunsWhileHeld;

/// <summary>The authoritative game. Playing alone is a session with one player.</summary>
public sealed class Simulation
{
    public const double TickSeconds = 1.0 / 30;

    private readonly List<Player> _players = [];
    private readonly List<ISystem> _systems = [];
    private readonly Queue<ICommand> _commands = new();
    private List<IEvent> _pending = [], _dispatching = [];
    private readonly SimContext _context;
    private readonly Dictionary<string, JsonNode> _pristine = [];
    /// <summary>Sections of a loaded save that no system has claimed (yet); they are saved again as they were.</summary>
    private readonly Dictionary<string, JsonNode> _unclaimed = [];

    public Simulation(ulong seed = 1)
    {
        Random = new DeterministicRandom(seed);
        _context = new SimContext(this);
    }

    /// <summary>
    /// Set by whoever runs the simulation for others: true lets the game go on when this command made a system throw.
    /// </summary>
    public Func<ICommand, Exception, bool>? Survives { get; set; }

    /// <summary>Set by the game: false drops the command before any system sees it, such as a second thing started while busy.</summary>
    public Func<ICommand, SimContext, bool>? Admits { get; set; }

    /// <summary>Set by the game: a system that throws while it ticks or hears an event is counted and the rest goes on.</summary>
    public FrameGuard? Guard { get; set; }

    public long TickCount { get; private set; }
    public DeterministicRandom Random { get; }
    public IReadOnlyList<Player> Players => _players;

    /// <summary>Events dispatched during the last step, for presentation and networking.</summary>
    public IReadOnlyList<IEvent> LastEvents => _dispatching;

    public void Add(ISystem system)
    {
        if (_systems.Any(s => s.Key == system.Key)) throw new InvalidOperationException($"duplicate system {system.Key}");
        _systems.Add(system);
        if (system is IClock clock) Clock = clock;
        if (system.Save() is { } empty) _pristine[system.Key] = empty;
        // a system wired in after a load still gets its section
        if (_unclaimed.Remove(system.Key, out var saved)) system.Load(saved);
    }

    public IClock? Clock { get; private set; }

    public Player Join(PlayerId id, string name)
    {
        var player = Find(id);
        if (player is null) _players.Add(player = new Player(id, name));
        player.Connected = true;
        Publish(new PlayerJoined(id));
        return player;
    }

    public void Leave(PlayerId id)
    {
        if (Find(id) is not { } player) return;
        player.Connected = false;
        Publish(new PlayerLeft(id));
    }

    public Player? Find(PlayerId id)
    {
        foreach (var p in _players)
            if (p.Id == id) return p;
        return null;
    }

    public void Enqueue(ICommand command) => _commands.Enqueue(command);

    public void Publish(IEvent happened) => _pending.Add(happened);

    public void Step()
    {
        TickCount++;
        var held = false;
        for (var i = 0; i < _systems.Count; i++)
            if (_systems[i] is IHolds { Held: true }) held = true;
        while (_commands.TryDequeue(out var command))
        {
            if (Find(command.Player) is not { Connected: true } player) continue;
            if (Admits?.Invoke(command, _context) == false) continue;
            // a world that waits moves nobody
            if (!held && command is MoveCommand move) (player.Position, player.Heading) = (move.Position, move.Heading);
            foreach (var s in _systems)
            {
                if (held && s is not IRunsWhileHeld) continue;
                try { s.Handle(command, _context); }
                catch (Exception e) when (Survives?.Invoke(command, e) == true) { }
            }
        }
        foreach (var s in _systems)
        {
            if (held && s is not IRunsWhileHeld) continue;
            try { s.Tick(_context); }
            catch (Exception e) when (Guard is not null) { Guard.Fail(s.Key, e, TickCount); }
        }

        // events published while dispatching are delivered in the next step
        (_pending, _dispatching) = (_dispatching, _pending);
        _pending.Clear();
        foreach (var happened in _dispatching)
        foreach (var s in _systems)
        {
            try { s.On(happened, _context); }
            catch (Exception e) when (Guard is not null) { Guard.Fail(s.Key, e, TickCount); }
        }
    }

    public JsonObject Save()
    {
        var players = new JsonArray();
        foreach (var p in _players)
            players.Add(new JsonObject { ["id"] = p.Id.Value, ["name"] = p.Name, ["x"] = p.Position.X, ["y"] = p.Position.Y, ["h"] = p.Position.Height, ["heading"] = p.Heading });
        var systems = new JsonObject();
        foreach (var s in _systems)
            if (s.Save() is { } data) systems[s.Key] = data;
        foreach (var (key, data) in _unclaimed) systems[key] = data.DeepClone();
        return new JsonObject { ["version"] = 1, ["tick"] = TickCount, ["random"] = Random.State, ["players"] = players, ["systems"] = systems };
    }

    /// <summary>
    /// Loads a saved game. A save that breaks half-way leaves the state from before (game/js/loadrollback.js); the
    /// error still reaches the caller.
    /// </summary>
    public void Load(JsonObject save)
    {
        var before = Save();
        var connected = _players.Where(p => p.Connected).Select(p => p.Id).ToHashSet();
        try
        {
            Apply(save);
        }
        catch
        {
            Apply(before);
            foreach (var p in _players) p.Connected = connected.Contains(p.Id);
            throw;
        }
    }

    private void Apply(JsonObject save)
    {
        TickCount = save["tick"]!.GetValue<long>();
        Random.State = save["random"]!.GetValue<ulong>();
        _commands.Clear();
        _pending.Clear();
        _dispatching.Clear();
        _players.Clear();
        foreach (var p in save["players"]!.AsArray())
            _players.Add(new Player(new PlayerId(p!["id"]!.GetValue<int>()), p["name"]!.GetValue<string>())
            {
                Position = new WorldPos(p["x"]!.GetValue<double>(), p["y"]!.GetValue<double>(), p["h"]!.GetValue<double>()),
                Heading = p["heading"]!.GetValue<double>(),
                Connected = false,
            });
        var sections = save["systems"]!.AsObject();
        _unclaimed.Clear();
        foreach (var (key, data) in sections)
            if (data is not null && !_systems.Any(s => s.Key == key)) _unclaimed[key] = data.DeepClone();
        foreach (var s in _systems)
        {
            s.Reset();
            if (sections[s.Key] is { } data) s.Load(data);
            else if (_pristine.TryGetValue(s.Key, out var empty)) s.Load(empty.DeepClone());
        }
    }
}
