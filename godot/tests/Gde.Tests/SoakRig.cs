using System.Diagnostics;
using System.Reflection;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Linked;
using Gde.Linked.Phone;
using Gde.Net;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Traffic;
using Gde.Transit;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>Cost of one system, gathered by wrapping it inside the simulation.</summary>
internal sealed class SoakProbe(ISystem inner, SoakCost cost) : ISystem
{
    public string Key => inner.Key;
    public JsonNode? Save() => inner.Save();
    public void Load(JsonNode data) => inner.Load(data);
    public void Reset() => inner.Reset();

    public void Handle(ICommand command, SimContext context)
    {
        var (time, bytes) = (Stopwatch.GetTimestamp(), GC.GetAllocatedBytesForCurrentThread());
        inner.Handle(command, context);
        cost.Add(time, bytes);
    }

    public void Tick(SimContext context)
    {
        var (time, bytes) = (Stopwatch.GetTimestamp(), GC.GetAllocatedBytesForCurrentThread());
        inner.Tick(context);
        cost.Add(time, bytes);
    }

    public void On(IEvent happened, SimContext context)
    {
        var (time, bytes) = (Stopwatch.GetTimestamp(), GC.GetAllocatedBytesForCurrentThread());
        inner.On(happened, context);
        cost.Add(time, bytes);
    }
}

internal sealed class SoakCost
{
    public long Time, Bytes, Worst;

    public void Add(long startTime, long startBytes)
    {
        Bytes += GC.GetAllocatedBytesForCurrentThread() - startBytes;
        var spent = Stopwatch.GetTimestamp() - startTime;
        Time += spent;
        Worst = Math.Max(Worst, spent);
    }

    public void Reset() => (Time, Bytes, Worst) = (0, 0, 0);
}

internal sealed record SoakStats(int Ticks, double P50, double P99, double P999, double Max, double MeanBytes, long P99Bytes, long HeapGrowth,
    long SaveBytes, double LoadSeconds)
{
    public override string ToString() =>
        $"{Ticks} ticks: tick ms p50 {P50:F3}, p99 {P99:F3}, p99.9 {P999:F3}, max {Max:F1}; bytes/tick mean {MeanBytes:F0}, p99 {P99Bytes}; " +
        $"heap growth {HeapGrowth / 1024.0 / 1024:F1} MB; save {SaveBytes / 1024.0:F0} kB; session load {LoadSeconds:F1} s";
}

/// <summary>The whole game on the real city, played by scripted players. Same seed, same run.</summary>
internal sealed class SoakRig : IDisposable
{
    private delegate object LoadSpots(ReadOnlySpan<Point> spots);

    private const double WalkSpeed = 4, DriveSpeed = 11;

    private sealed class Bot
    {
        public required PlayerId Id;
        public bool Online, Driving, Passenger;
        public double X, Y, Heading;
        public int From = -1, To = -1;
        public EntityId? Car;
        public int Stuck, Reverse, Bumps, ModeUntil, Back;
    }

    private readonly string _world = Check.World();
    private readonly string _saves = Directory.CreateTempSubdirectory("gde-soak-").FullName;
    private readonly NavGraph _graph;
    private readonly Random _random;
    private readonly List<Bot> _bots = [];
    private readonly Dictionary<string, SoakCost> _costs = [];
    private readonly PedestrianView[] _walkers = new PedestrianView[512];
    private readonly List<BridgeSpan> _spans = [];
    private readonly List<LockDefinition> _lockDefinitions;
    private readonly string[] _foods, _weapons, _shopVehicles, _jobs;
    private readonly int _playerCount;
    private int _tick, _subject, _everyoneBack = -1;

    /// <summary>Waits for a world build under way, see <see cref="Step"/>.</summary>
    private Action _worldBuilt = null!;
    /// <summary>Puts the networks of one fixed area in use, see <see cref="SettledHeap"/>.</summary>
    private Action _sameArea = null!;

    public GameSession Session { get; private set; } = null!;
    public BridgeSystem Bridges { get; private set; } = null!;
    public LockSystem Locks { get; private set; } = null!;
    public VoteSystem Votes { get; private set; } = null!;
    public MapSystem Map { get; private set; } = null!;
    public PhoneSystem Phone { get; private set; } = null!;
    public double LoadSeconds { get; private set; }

    /// <summary>How often each kind of event happened, to prove the run exercised something.</summary>
    public Dictionary<string, int> Seen { get; } = [];

    private static string Repository()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
            if (Directory.Exists(Path.Combine(dir.FullName, "godot", "data-src"))) return dir.FullName;
        throw new Skip("repository not found");
    }

    public SoakRig(int players, int seed = 1)
    {
        _playerCount = players;
        // as the game does while it loads: else the first run of a method is compiled inside a measured tick
        Prejit.Start(typeof(Simulation).Assembly, typeof(NavGraph).Assembly, typeof(VehicleSystem).Assembly, typeof(ProposeGroupVoteCommand).Assembly,
            typeof(GameSession).Assembly).Wait();
        // and full collections run beside the game, as Main sets it
        System.Runtime.GCSettings.LatencyMode = System.Runtime.GCLatencyMode.SustainedLowLatency;
        _random = new Random(seed);
        _graph = NavGraph.Load(_world);
        _lockDefinitions = LockSystem.LoadDefinitions(File.ReadAllText(Gde.World.SharedData.File(Repository(), "sluizen.json")));
        foreach (var edge in _graph.Edges)
        {
            if (_spans.Count == 8) break;
            var (a, b) = (_graph.Nodes[edge.From], _graph.Nodes[edge.To]);
            if (edge.Bridge && edge.Length >= 6 && _spans.TrueForAll(s => Math.Abs(s.Ax - a.X) + Math.Abs(s.Ay - a.Y) > 80))
                _spans.Add(new BridgeSpan(_spans.Count + 1, a.X, a.Y, b.X, b.Y, 4));
        }
        Session = Open();
        var catalog = Session.Economy.Catalog;
        _foods = catalog.Items.Values.Where(i => i.Kind == "food").Select(i => i.Id).Order(StringComparer.Ordinal).ToArray();
        _weapons = catalog.Items.Values.Where(i => i.Kind == "weapon").Select(i => i.Id).Order(StringComparer.Ordinal).ToArray();
        _shopVehicles = catalog.Vehicles.Values.Where(v => !v.Starter).Select(v => v.Id).Order(StringComparer.Ordinal).ToArray();
        _jobs = catalog.Jobs.Keys.Order(StringComparer.Ordinal).ToArray();
        for (var i = 1; i <= players; i++)
        {
            var bot = new Bot { Id = new PlayerId(i) };
            _bots.Add(bot);
            // spread the players so that several parts of the city are live at once
            Place(bot, 200 + (i - 1) * 220 * Math.Cos(i * 1.7), (i - 1) * 220 * Math.Sin(i * 1.7));
            Join(bot);
        }
    }

    public void Dispose() => Directory.Delete(_saves, recursive: true);

    /// <summary>A game session as the client builds it, plus the finished systems it does not wire yet.</summary>
    private GameSession Open()
    {
        var start = Stopwatch.GetTimestamp();
        var session = new GameSession(_world, Path.Combine(Repository(), "godot", "data-src"), _saves);
        Bridges = session.Bridges!;
        Locks = session.Locks!;
        Votes = session.Votes;
        Map = new MapSystem();
        Phone = new PhoneSystem();
        session.Economy.Property.AddArea("binnenstad", "wijk");
        session.Economy.Property.AddParcel(new ParcelDef("p-1", "a", 2.5, "vrij", "overig"));
        var field = typeof(Simulation).GetField("_systems", BindingFlags.NonPublic | BindingFlags.Instance)!;
        var systems = (List<ISystem>)field.GetValue(session.Simulation)!;
        Systems = systems.ToArray();
        for (var i = 0; i < systems.Count; i++)
        {
            if (!_costs.TryGetValue(systems[i].Key, out var cost)) _costs[systems[i].Key] = cost = new SoakCost();
            systems[i] = new SoakProbe(systems[i], cost);
        }
        var streamer = typeof(GameSession).GetField("_streamer", BindingFlags.NonPublic | BindingFlags.Instance)!.GetValue(session)!;
        _worldBuilt = streamer.GetType().GetMethod("Wait")!.CreateDelegate<Action>(streamer);
        var loadNow = streamer.GetType().GetMethod("LoadNow")!;
        var use = typeof(GameSession).GetMethod("Use", BindingFlags.NonPublic | BindingFlags.Instance)!;
        var load = loadNow.CreateDelegate<LoadSpots>(streamer);
        _sameArea = () =>
        {
            // first far out of the world, or tiles the players had loaded near the middle would stay
            load([new Point(1e7, 1e7)]);
            use.Invoke(session, [load([new Point(0, 0)])]);
        };
        LoadSeconds = Stopwatch.GetElapsedTime(start).TotalSeconds;
        return session;
    }

    private Simulation Sim => Session.Simulation;

    /// <summary>Every system of the session, without the measuring wrappers.</summary>
    public IReadOnlyList<ISystem> Systems { get; private set; } = [];

    private void Send(ICommand command) => Sim.Enqueue(command);

    private bool Chance(double p) => _random.NextDouble() < p;

    private T Pick<T>(IReadOnlyList<T> list) => list[_random.Next(list.Count)];

    private void Join(Bot bot)
    {
        Sim.Join(bot.Id, "speler " + bot.Id.Value);
        bot.Online = true;
        Send(new MoveCommand(bot.Id, new WorldPos(bot.X, bot.Y), bot.Heading));
    }

    private void Leave(Bot bot, int ticks)
    {
        Sim.Leave(bot.Id);
        bot.Online = false;
        bot.Back = _tick + ticks;
    }

    private int NearestNode(double x, double y, Access mode)
    {
        var best = -1;
        var bestD = double.MaxValue;
        for (var i = 0; i < _graph.Nodes.Count; i++)
        {
            var d = (_graph.Nodes[i].X - x) * (_graph.Nodes[i].X - x) + (_graph.Nodes[i].Y - y) * (_graph.Nodes[i].Y - y);
            if (d >= bestD || Onward(i, -1, mode) < 0) continue;
            (best, bestD) = (i, d);
        }
        return best;
    }

    /// <summary>A random next node for this mode, not back where we came from unless that is all there is.</summary>
    private int Onward(int node, int from, Access mode)
    {
        var (count, back, chosen) = (0, -1, -1);
        foreach (var e in _graph.Outgoing(node))
        {
            var edge = _graph.Edges[e];
            if ((edge.Access & mode) == 0 || (mode == Access.Car && edge.AgainstOneWay)) continue;
            if (edge.To == from) back = edge.To;
            else if (_random.Next(++count) == 0) chosen = edge.To;
        }
        return chosen >= 0 ? chosen : back;
    }

    private void Place(Bot bot, double x, double y)
    {
        bot.From = NearestNode(x, y, Access.Foot);
        bot.To = Onward(bot.From, -1, Access.Foot);
        (bot.X, bot.Y) = (_graph.Nodes[bot.From].X, _graph.Nodes[bot.From].Y);
    }

    private void Walk(Bot bot)
    {
        var target = _graph.Nodes[bot.To];
        double dx = target.X - bot.X, dy = target.Y - bot.Y, d = Math.Sqrt(dx * dx + dy * dy);
        var step = WalkSpeed * Simulation.TickSeconds;
        if (d <= step)
        {
            var next = Onward(bot.To, bot.From, Access.Foot);
            (bot.From, bot.To) = next < 0 ? (bot.To, bot.From) : (bot.To, next);
        }
        else
        {
            bot.Heading = Math.Atan2(dy, dx);
            bot.X += dx / d * step;
            bot.Y += dy / d * step;
        }
        Send(new MoveCommand(bot.Id, new WorldPos(bot.X, bot.Y), bot.Heading));
    }

    private void DropCar(Bot bot)
    {
        if (bot.Car is { } id) Session.Vehicles.Remove(id);
        (bot.Car, bot.Driving, bot.Passenger) = (null, false, false);
    }

    private void TakeCar(Bot bot)
    {
        DropCar(bot);
        var from = NearestNode(bot.X, bot.Y, Access.Car);
        if (from < 0) return;
        var to = Onward(from, -1, Access.Car);
        var (a, b) = (_graph.Nodes[from], _graph.Nodes[to]);
        var heading = Math.Atan2(b.Y - a.Y, b.X - a.X);
        var car = Session.Vehicles.Spawn(Chance(0.2) ? "omafiets" : "mug", a.X, a.Y, heading, foreign: Chance(0.3));
        (bot.Car, bot.Driving, bot.From, bot.To, bot.Stuck, bot.Reverse, bot.Bumps) = (car.Id, true, from, to, 0, 0, 0);
        (bot.X, bot.Y) = (a.X, a.Y);
        Send(new MoveCommand(bot.Id, new WorldPos(a.X, a.Y), heading));
        Send(new EnterVehicle(bot.Id, car.Id));
    }

    private void Drive(Bot bot)
    {
        var car = Session.Vehicles.VehicleOf(bot.Id);
        if (car is null || car.Wrecked || car.Disabled || bot.Bumps > 3)
        {
            TakeCar(bot);
            return;
        }
        (bot.X, bot.Y, bot.Heading) = (car.X, car.Y, car.Heading);
        if (car.Driver != bot.Id) return;
        var target = _graph.Nodes[bot.To];
        double dx = target.X - car.X, dy = target.Y - car.Y, d = Math.Sqrt(dx * dx + dy * dy);
        if (d < 7)
        {
            var next = Onward(bot.To, bot.From, Access.Car);
            (bot.From, bot.To) = next < 0 ? (bot.To, bot.From) : (bot.To, next);
        }
        else if (d > 120) bot.Bumps = 99;
        var angle = Math.IEEERemainder(Math.Atan2(dy, dx) - car.Heading, Math.Tau);
        bot.Stuck = Math.Abs(car.Speed) < 0.7 ? bot.Stuck + 1 : 0;
        if (bot.Stuck > 60) (bot.Stuck, bot.Reverse, bot.Bumps) = (0, 40, bot.Bumps + 1);
        if (bot.Reverse > 0)
        {
            bot.Reverse--;
            Send(new DriveCommand(bot.Id, Throttle: -0.7, Steer: angle > 0 ? -1 : 1));
            return;
        }
        var fast = car.Speed > (Math.Abs(angle) > 0.6 ? 5 : DriveSpeed);
        Send(new DriveCommand(bot.Id, Throttle: fast ? 0 : 0.8, Steer: Math.Clamp(angle * 2, -1, 1), Brake: fast && car.Speed > 8 ? 0.5 : 0));
    }

    private void Move(Bot bot)
    {
        if (_tick >= bot.ModeUntil)
        {
            bot.ModeUntil = _tick + _random.Next(600, 1800);
            var friend = _bots.Find(b => b != bot && b.Online && b.Driving && !b.Passenger && b.Car is not null);
            if (bot.Driving)
            {
                Send(new ExitVehicle(bot.Id));
                (bot.Driving, bot.Passenger) = (false, false);
                Place(bot, bot.X, bot.Y);
                return;
            }
            if (friend is not null && Chance(0.5) && Session.Vehicles.Find(friend.Car!.Value) is { } theirs)
            {
                DropCar(bot);
                (bot.Driving, bot.Passenger) = (true, true);
                Send(new MoveCommand(bot.Id, theirs.Position, theirs.Heading));
                Send(new EnterVehicle(bot.Id, theirs.Id));
            }
            else TakeCar(bot);
            return;
        }
        if (bot.Passenger)
        {
            if (Session.Vehicles.VehicleOf(bot.Id) is { } ride) (bot.X, bot.Y) = (ride.X, ride.Y);
            else
            {
                (bot.Driving, bot.Passenger) = (false, false);
                Place(bot, bot.X, bot.Y);
            }
        }
        else if (bot.Driving) Drive(bot);
        else Walk(bot);
    }

    private void Travel(Bot bot, double x, double y)
    {
        DropCar(bot);
        Place(bot, x, y);
        (bot.X, bot.Y) = (x, y);
        bot.ModeUntil = _tick + 300;
        Send(new MoveCommand(bot.Id, new WorldPos(x, y), bot.Heading));
    }

    private void PlayStory(Bot bot)
    {
        var story = Session.Story;
        if ((story.MissionOf(bot.Id) ?? story.ActivityOf(bot.Id)) is not { } run)
        {
            if (story.CurrentStep(bot.Id) is not { Kind: StepKind.Mission, Built: true, Start: { } at } step) return;
            if (step.Requires.Length > 0) story.MarkDone(bot.Id, step.Id);
            else
            {
                Travel(bot, at.X, at.Y);
                Send(new StartMission(bot.Id, step.Id));
            }
            return;
        }
        var stage = run.Current;
        switch (stage.Kind)
        {
            case StageKind.Scene:
                foreach (var scene in stage.Scenes) Send(new SceneFinished(bot.Id, scene));
                break;
            case StageKind.Goto or StageKind.Hold:
                if (!stage.At!.Contains(new WorldPos(bot.X, bot.Y))) Travel(bot, stage.At.X, stage.At.Y);
                break;
            case StageKind.Route:
                Travel(bot, stage.Points[run.Count].X, stage.Points[run.Count].Y);
                break;
            case StageKind.Signal:
                Sim.Publish(new StorySignal(bot.Id, stage.Signal!, stage.Distinct ? 1 : Math.Max(1, stage.Count / 2 + 1), "s" + ++_subject,
                    stage.At is { } area ? new WorldPos(area.X, area.Y) : null));
                break;
            case StageKind.Choice:
                Send(new ChooseOption(bot.Id, 0));
                break;
        }
    }

    private void Spend(Bot bot)
    {
        var (id, economy) = (bot.Id, Session.Economy);
        var here = new WorldPos(bot.X, bot.Y);
        var owned = _shopVehicles.FirstOrDefault(v => economy.Garage.Find(id, v) is not null);
        switch (_random.Next(16))
        {
            case 0:
                var food = economy.Catalog.Items[Pick(_foods)];
                Send(new BuyCommand(id, food.Shops[0], food.Id, Chance(0.5)));
                Send(new EatCommand(id, food.Id));
                break;
            case 1:
                var weapon = economy.Catalog.Items[Pick(_weapons)];
                Send(new BuyCommand(id, weapon.Shops[0], weapon.Id));
                if (Chance(0.3)) Send(new SellWeaponCommand(id, weapon.Id));
                break;
            case 2:
                var vehicle = economy.Catalog.Vehicles[Pick(_shopVehicles)];
                Send(new BuyCommand(id, vehicle.Shop!, vehicle.Id));
                break;
            case 3 when owned is not null:
                Sim.Publish(new VehicleDamaged(id, owned, 40, 2, Gde.Vehicles.FlatWheel.FrontLeft, Chance(0.3)));
                Sim.Publish(new VehicleParked(id, owned, here));
                Send(new RepairVehicleCommand(id, owned));
                Send(new DeliverVehicleCommand(id, owned));
                if (Chance(0.3)) Send(new SellVehicleCommand(id, owned));
                break;
            case 4: Send(new ResprayCommand(id)); break;
            case 5: Send(new StartJobCommand(id, Pick(_jobs))); break;
            case 6 when economy.Jobs.CurrentShift(id) is { } shift:
                Sim.Publish(new JobRoundCompleted(shift, 40, 5, Chance(0.5), Aboard: [id]));
                break;
            case 7 when economy.Jobs.CurrentShift(id) is { } shift:
                if (Chance(0.5)) Send(new StopJobCommand(id));
                else if (Chance(0.3)) Sim.Publish(new JobFailed(shift));
                break;
            case 8:
                Sim.Publish(new StatRecorded(id, "vis"));
                Sim.Publish(new DistanceTravelled(id, "vervoer", 850));
                Sim.Publish(new SharedReward(_bots.Where(b => b.Online).Select(b => b.Id).ToArray(), 25, Texts.Job));
                break;
            case 9:
                Send(new BuyHouseCommand(id, "binnenstad"));
                Send(new BuyParcelCommand(id, "p-1"));
                if (Chance(0.3)) Send(new LeaseParcelCommand(id, "p-1", true));
                if (Chance(0.2)) Send(new SellParcelCommand(id, "p-1"));
                break;
            case 10:
                var field = economy.Catalog.Farm.StartField.Id;
                Send(new StartFarmTaskCommand(id, field, (FarmTask)_random.Next(4), "aardappelen"));
                Sim.Publish(new FarmWorkDone(id, field, 0.9));
                Sim.Publish(new CropDelivered(id, 0.8));
                break;
            case 11:
                Sim.Publish(new StolenVehiclePawned(id, "car"));
                Sim.Publish(new PlayerDowned(id, 0, ByPlayer: Chance(0.5)));
                break;
            case 12: Send(new SetWaypoint(id, bot.X + 300, bot.Y - 200)); break;
            case 13:
                Send(new ArriveAtWaypoint(id));
                Sim.Publish(new PhoneMessage(id, PhoneApp.Message, new TextKey("speaker.tessa"), new TextKey("ui.saved")));
                Send(new ReadThread(id, new TextKey("speaker.tessa")));
                break;
            case 14: Send(new Refuel(id)); break;
            case 15: Send(new ToggleTrailer(id)); break;
        }
    }

    private void Misbehave(Bot bot)
    {
        var here = new WorldPos(bot.X, bot.Y);
        var kind = (CrimeKind)_random.Next(5);
        Sim.Publish(new CrimeCommitted(bot.Id, kind, here));
        if (kind == CrimeKind.Assault) Sim.Publish(new PedestrianDisturbance(DisturbanceKind.Gunshot, here, 40));
        var count = Session.Pedestrians.CopyTo(_walkers, Sim.TickCount);
        for (var i = 0; i < count; i++)
            if (_walkers[i] is var w && Math.Abs(w.X - bot.X) < 15 && Math.Abs(w.Y - bot.Y) < 15)
            {
                Sim.Publish(new PedestrianImpact(w.Id, 9, here));
                break;
            }
        if (Chance(0.1) && Session.Police.Cameras.Count > 0)
            Sim.Publish(new SpeedCameraDamaged(_random.Next(Session.Police.Cameras.Count), Chance(0.5)));
    }

    private void RunWorld()
    {
        var online = _bots.Where(b => b.Online).ToList();
        if (online.Count == 0) return;
        var bot = Pick(online);
        if (_tick % 1700 == 850) Send(new ProposeTimeSkipCommand(bot.Id, Chance(0.5) ? SkipKind.Sleep : SkipKind.Wait, _random.Next(24)));
        if (_tick % 1100 == 300) Send(new ProposeGroupVoteCommand(bot.Id, "trein"));
        if (_tick % 1300 == 700) Send(new StartParticipationCommand(bot.Id, "race"));
        if (_tick % 4100 == 2000 && online.Count > 1) Send(new ProposeKickCommand(bot.Id, Pick(online.Where(b => b != bot).ToList()).Id));
        if (_tick % 500 == 100) Sim.Publish(new RoadClosureChanged(new WorldPos(bot.X + 60, bot.Y), 30, true));
        if (_tick % 500 == 400) Sim.Publish(new RoadClosureChanged(new WorldPos(bot.X + 60, bot.Y), 30, false));
        if (_tick % 900 == 0) Sim.Publish(new TrafficDensityChanged(_random.NextDouble(), _random.NextDouble()));
        if (_tick % 200 == 0) Send(new RequestLockCommand(bot.Id, Pick(_lockDefinitions).Id, _random.Next(2)));
        if (_tick % 200 == 100)
            for (var i = 0; i < Locks.Count; i++)
                if (Locks.View(i) is { State: LockState.Ready } view) Send(new EnterLockCommand(bot.Id, view.Lock.Id));
        if (_spans.Count == 0) return;
        // a boat sails back and forth under one of the bridges
        var span = _spans[_tick / 3000 % _spans.Count];
        double cx = (span.Ax + span.Bx) / 2, cy = (span.Ay + span.By) / 2;
        var heading = Math.Atan2(span.By - span.Ay, span.Bx - span.Ax) + Math.PI / 2;
        var along = _tick % 3000 * Simulation.TickSeconds * 4 - 200;
        var boat = new BoatPose(1, cx + Math.Cos(heading) * along, cy + Math.Sin(heading) * along, heading, 4, 6, true);
        if (_tick % 3000 == 2999) Bridges.Remove(1);
        else Bridges.Report(boat);
        if (_tick % 3000 == 600) Send(new SoundHornCommand(bot.Id, boat));
    }

    private void Lifecycle()
    {
        foreach (var bot in _bots)
            if (!bot.Online && _tick >= bot.Back) Join(bot);
        if (_tick % 2400 == 1500)
        {
            var online = _bots.Where(b => b.Online).ToList();
            if (online.Count > 0) Leave(Pick(online), _random.Next(150, 600));
        }
        // once in a while the server is empty for a moment
        if (_tick % 7200 == 5000)
        {
            _everyoneBack = _tick + 150;
            foreach (var bot in _bots) if (bot.Online) Leave(bot, 150); else bot.Back = _everyoneBack;
        }
    }

    private void React()
    {
        foreach (var happened in Sim.LastEvents)
        {
            var name = happened.GetType().FullName!;
            Seen[name] = Seen.GetValueOrDefault(name) + 1;
            switch (happened)
            {
                case MissionInvited m:
                    Send(new JoinMission(m.Player, m.Mission, Chance(0.8)));
                    break;
                case JobInvited j:
                    Send(new AnswerJobCommand(j.Player, j.Shift, Chance(0.6)));
                    break;
                case VoteOpened v:
                    foreach (var b in _bots)
                        if (b.Online && b.Id != v.Proposer && Chance(0.7)) Send(new CastVoteCommand(b.Id, v.Vote, v.Kind != VoteKind.Kick || Chance(0.3)));
                    break;
                case PlayerVotedOut votedOut when _bots.Find(b => b.Id == votedOut.Player) is { Online: true } gone:
                    Leave(gone, 300);
                    break;
                case TimeSkipProposed t:
                    foreach (var b in _bots)
                        if (b.Online && b.Id != t.Proposer && Chance(0.7)) Send(new AnswerTimeSkipCommand(b.Id, t.Proposal, Chance(0.6)));
                    break;
                case VehicleImpact hit when hit.Strength > 0.35 && Session.Vehicles.Find(hit.Vehicle)?.Driver is { } driver:
                    Sim.Publish(new CrimeCommitted(driver, CrimeKind.Collision, hit.Where));
                    break;
            }
        }
    }

    /// <summary>One tick of play. Only the cost of Session.Step is measured.</summary>
    public (double Milliseconds, long Bytes) Step()
    {
        _tick++;
        Lifecycle();
        foreach (var bot in _bots)
        {
            if (!bot.Online) continue;
            Move(bot);
            if ((_tick + bot.Id.Value * 11) % 45 == 0) PlayStory(bot);
            if ((_tick + bot.Id.Value * 23) % 60 == 0) Spend(bot);
            if ((_tick + bot.Id.Value * 97) % 400 == 0) Misbehave(bot);
        }
        RunWorld();
        // The game gives a build a second of real time. The rig plays far faster than that, so it waits
        // (outside the measurement); otherwise the tick a build lands on would differ between runs.
        _worldBuilt();
        // The same for the ground: a tick takes 33 ms there, and after a jump through the world the game waits with a
        // loading screen until it is in. A read inside a tick is only the game's when the game would not have waited.
        foreach (var bot in _bots)
            while (bot.Online && !Session.TerrainReady(bot.X, bot.Y)) Thread.Sleep(1);
        var bytes = GC.GetAllocatedBytesForCurrentThread();
        var start = Stopwatch.GetTimestamp();
        Session.Step();
        var milliseconds = Stopwatch.GetElapsedTime(start).TotalMilliseconds;
        bytes = GC.GetAllocatedBytesForCurrentThread() - bytes;
        React();
        return (milliseconds, bytes);
    }

    /// <summary>Save, load (into this session or a new one) and join again, as a player would mid game.</summary>
    public long SaveAndLoad(bool newSession)
    {
        var expected = Sim.Save();
        Check.Equal(WriteStatus.Ok, Session.Saves.Write(1, Sim, "duurtest"), "write");
        var size = new FileInfo(Session.Saves.PathOf(1)).Length;
        var loaded = Session.Saves.Load(1);
        Check.That(loaded is { Status: ReadStatus.Ok, Document: not null }, $"load {loaded.Status}");
        if (newSession) Session = Open();
        Check.That(SaveStore.TryApply(Sim, loaded.Document!), $"apply failed at tick {_tick}");
        var actual = Sim.Save();
        foreach (var (key, section) in expected["systems"]!.AsObject())
        {
            var (before, after) = (section!.ToJsonString(), actual["systems"]![key]?.ToJsonString() ?? "null");
            Check.That(JsonNode.DeepEquals(JsonNode.Parse(before), JsonNode.Parse(after)),
                $"system {key} differs after save and load at tick {_tick}: {Around(before, after)}");
        }
        Check.Equal(expected["players"]!.ToJsonString(), actual["players"]!.ToJsonString(), "players");
        foreach (var bot in _bots)
            if (bot.Online) Sim.Join(bot.Id, "speler " + bot.Id.Value);
        return size;
    }

    public static string Around(string a, string b)
    {
        var at = 0;
        while (at < Math.Min(a.Length, b.Length) && a[at] == b[at]) at++;
        string Cut(string s) => s[Math.Max(0, at - 120)..Math.Min(s.Length, at + 120)];
        return $"at {at}: ...{Cut(a)}... became ...{Cut(b)}...";
    }

    /// <summary>Things that must hold at every moment, whatever the players did.</summary>
    public void Verify()
    {
        var at = $"tick {_tick}";
        static bool Sane(double v) => double.IsFinite(v) && Math.Abs(v) < 100_000;
        var seated = new HashSet<PlayerId>();
        foreach (var v in Session.Vehicles.Vehicles)
        {
            Check.That(Sane(v.X) && Sane(v.Y) && Sane(v.Z) && Sane(v.Speed) && Sane(v.Heading), $"vehicle {v.Id.Value} not sane at {at}");
            foreach (var p in v.Occupants)
                if (p is { } id && Sim.Find(id) is { Connected: true }) Check.That(seated.Add(id), $"player {id.Value} in two seats at {at}");
        }
        var others = Session.Vehicles.Vehicles.Count - Session.Street.Count;
        Check.That(others <= 4 * _playerCount + Session.CraftData.Berths.Length, $"{others} vehicles at {at}");
        Check.That(Session.Street.Count <= 120, $"{Session.Street.Count} street vehicles at {at}");
        var traffic = Session.Traffic.Vehicles;
        Check.That(traffic.Length <= 340, $"{traffic.Length} traffic at {at}");
        foreach (var t in traffic) Check.That(Sane(t.Position.X) && Sane(t.Position.Y) && Sane(t.Speed), $"traffic {t.Id} not sane at {at}");
        var walkers = Session.Pedestrians.CopyTo(_walkers, Sim.TickCount);
        Check.That(walkers <= 300, $"{walkers} pedestrians at {at}");
        for (var i = 0; i < walkers; i++) Check.That(Sane(_walkers[i].X) && Sane(_walkers[i].Y), $"pedestrian not sane at {at}");
        var units = 0;
        for (var i = 0; i < Session.Police.UnitSlots; i++)
            if (Session.Police.TryGetUnit(i, out var unit))
            {
                units++;
                Check.That(Sane(unit.Position.X) && Sane(unit.Position.Y), $"police unit not sane at {at}");
            }
        foreach (var p in Sim.Players)
        {
            Check.That(Sane(p.Position.X) && Sane(p.Position.Y), $"player {p.Id.Value} not sane at {at}");
            Check.That(Session.Economy.Wallet.Balance(p.Id) >= 0, $"negative money at {at}");
            Check.That(Phone.Messages(p.Id).Count <= PhoneSystem.Keep, $"phone overflow at {at}");
        }
        Check.That(Sim.LastEvents.Count < 500, $"{Sim.LastEvents.Count} events in one tick at {at}");
        // the empty server: everything that lives around players is gone
        if (_everyoneBack - _tick is > 0 and < 60)
            Check.That(traffic.Length == 0 && walkers == 0 && units == 0, $"empty session keeps {traffic.Length} traffic, {walkers} walkers, {units} units at {at}");
    }

    /// <summary>Plays for a number of ticks with invariants and a save/load now and then.</summary>
    public SoakStats Run(int ticks, int warmup = 900, int saveEvery = 0)
    {
        var times = new double[ticks];
        var bytes = new long[ticks];
        for (var i = 0; i < warmup; i++) Step();
        // Reading the world leaves about 50 MB of working buffers cached on the threads that read it. The runtime gives
        // those back at a full collection once they lay idle for half a minute. Measured at once, the first figure holds
        // them and the last does not: the growth read -59 MB and could have hidden a leak of that size. So the first
        // collection only marks them, and the measure is taken after the wait.
        SettledHeap();
        Thread.Sleep(IdleSeconds * 1000);
        var heap = SettledHeap();
        // the tiles come back first, outside the measured window: reading them again is not what a tick costs
        for (var i = 0; i < Reload; i++) Step();
        foreach (var cost in _costs.Values) cost.Reset();
        long saveBytes = 0;
        var saves = 0;
        for (var i = 0; i < ticks; i++)
        {
            (times[i], bytes[i]) = Step();
            if (i % 30 == 29) Verify();
            // every second load goes into a brand new session, as after a restart of the game
            if (saveEvery > 0 && i % saveEvery == saveEvery / 2) saveBytes = SaveAndLoad(newSession: saves++ % 2 == 1);
        }
        var growth = SettledHeap() - heap;
        var mean = bytes.Average();
        Array.Sort(times);
        Array.Sort(bytes);
        _measured = ticks;
        return new SoakStats(ticks, times[ticks / 2], times[ticks * 99 / 100], times[ticks * 999 / 1000], times[^1], mean, bytes[ticks * 99 / 100],
            growth, saveBytes, LoadSeconds);
    }

    private const int Reload = 90, IdleSeconds = 35;

    /// <summary>
    /// The heap without what depends on where the players happen to be. The terrain cache fills as far as they travel (up
    /// to what the game keeps), and the networks of the area around them are tens of megabytes larger in the city than in
    /// the country, once more while the next area stands built but not yet taken over. With those in, the growth would
    /// say where the bots were and not whether something is never let go. So both measures see the same area, and none
    /// waiting. The first ticks after it build the players' own area again.
    /// </summary>
    private long SettledHeap()
    {
        _sameArea();
        Session.World.Terrain!.Trim([]);
        return GC.GetTotalMemory(forceFullCollection: true);
    }

    private int _measured = 1;

    public string CostTable() => string.Join("\n", _costs.OrderByDescending(c => c.Value.Time).Select(c =>
        $"  {c.Key,-22} {c.Value.Time * 1000.0 / Stopwatch.Frequency / _measured,8:F4} ms/tick, worst call {c.Value.Worst * 1000.0 / Stopwatch.Frequency,7:F2} ms, {c.Value.Bytes / (double)_measured,7:F0} B/tick"));
}
