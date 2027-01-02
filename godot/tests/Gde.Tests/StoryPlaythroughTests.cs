using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Linked;
using Gde.Environment;
using Gde.Police;
using Gde.SideJobs;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;
using Gde.Wardrobe;
using Gde.World;
using StageDef = Gde.Story.StageDef;
using Surface = Gde.Vehicles.Surface;

namespace Gde.Tests;

/// <summary>
/// The whole story, played with the real systems: a bot that only sends commands. No signal is published by hand.
/// The world is flat and empty; water is wherever the bot's boat is.
/// </summary>
public static class StoryPlaythroughTests
{
    private static readonly PlayerId One = new(1);

    private static string Data()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return Path.Combine(dir?.FullName ?? throw new InvalidOperationException("godot root not found"), "data-src");
    }

    private sealed class Ground : IVehicleWorld
    {
        public bool Sea;
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
        // the strip of Roelfien is the only runway
        public Surface SurfaceAt(double x, double y) => Sea ? Surface.OpenWater
            : (x - 30056.2) * (x - 30056.2) + (y - 1501.9) * (y - 1501.9) < 500 * 500 ? Surface.Runway : Surface.Road;
    }

    private sealed class Streets(IClock clock) : ISideJobWorld
    {
        public double Hour => clock.Hour;
    }

    // a shuttle from the platform of h7x-spoor, a departure every clock hour
    private static TrainPlan Shuttle()
    {
        var rails = new RailData();
        rails.Pieces.Add(new RailPiece([new Point(-130, 940), new Point(2000, 940)], false));
        rails.Stations["A"] = new Point(-28, 940);
        rails.Stations["B"] = new Point(1900, 940);
        var there = string.Join(",", Enumerable.Range(0, 24).Select(h => $"[{h * 3600},\"1\",\"1\",0,0,{h * 3600},2]"));
        var back = string.Join(",", Enumerable.Range(0, 24).Select(h => $"[{h * 3600 + 1200},\"1\",\"1\",0,0,{h * 3600 + 1200},1]"));
        var day = "{\"0\":[" + there + "],\"1\":[" + back + "]}";
        var timetable = TrainTimetable.Parse("""{"v":1,"stations":[{"naam":"A","code":"a"},{"naam":"B","code":"b"}],"bestemmingen":["B"],"lijnen":["Stoptrein B"],"rit":{"werk":DAY,"za":DAY,"zo":DAY}}""".Replace("DAY", day));
        return TrainPlan.Build(rails, timetable, """{"portals":{},"outside":{},"origins":{},"junctions":[]}""");
    }

    internal sealed class Game
    {
        public readonly Simulation Sim;
        private readonly Ground Ground = new();
        public readonly ClockSystem Clock;
        public readonly EconomyModule Economy;
        public readonly VehicleSystem Vehicles;
        public readonly PoliceSystem Police;
        public readonly SideJobSystem Jobs;
        public readonly ActivitySystem Activities;
        public readonly TrainSystem Trains;
        public readonly StoryModule Story;
        public readonly StoryWorldData World;
        public readonly StoryGuide Guide = new();
        private readonly SideJobView _view = new();
        public readonly List<string> Failures = [];
        public readonly List<(PlayerId Player, string Scene)> Cued = [];
        private string? _refused;

        private readonly GameSession? _session;
        public bool Real => _session is not null;
        private readonly StoryDriver? _driver;

        /// <summary>The bot in the real game: the built world, with its walls, water and traffic.</summary>
        public Game(string worldDirectory)
        {
            var data = Data();
            _session = new GameSession(worldDirectory, data, Path.Combine(Path.GetTempPath(), "gde-story-" + Path.GetRandomFileName()));
            (Sim, Clock, Economy, Vehicles, Police) = (_session.Simulation, _session.Clock, _session.Economy, _session.Vehicles, _session.Police);
            (Jobs, Activities, Trains) = (_session.SideJobs, _session.Activities, _session.Trains!);
            Story = new StoryModule(_session.Story, _session.StoryWorld, _session.StoryContent) { Groups = _session.Groups };
            World = StoryWorldData.Load(data);
            _driver = new StoryDriver(_session.World.Terrain!);
            // walls, water and ground are what is tried here; dodging traffic is not something the bot can do
            _session.World.Cars(() => default);
            Sim.Join(One, "speler");
            Step(2);
        }

        public Game()
        {
            var data = Data();
            Sim = new Simulation(seed: 3);
            Clock = new ClockSystem();
            Sim.Add(Clock);
            var catalog = EconomyCatalog.Load(Path.Combine(data, "economy"));
            Economy = EconomyModule.AddTo(Sim, catalog);
            Vehicles = new VehicleSystem(VehicleCatalog.Parse(File.ReadAllText(Path.Combine(data, "vehicles", "vehicles.json"))), Ground, Economy.Wallet);
            Sim.Add(Vehicles);
            Police = new PoliceSystem(Economy.Wallet);
            Sim.Add(Police);
            Jobs = SideJobsModule.AddTo(Sim, SideJobData.Load(Path.Combine(data, "sidejobs")), new Streets(Clock));
            Activities = new ActivitySystem(ActivityData.Load(Path.Combine(data, "activities")), Economy.Wallet);
            Sim.Add(Activities);
            Trains = new TrainSystem(Shuttle(), Clock, Economy.Wallet);
            Sim.Add(Trains);
            Story = StoryModule.AddTo(Sim, data, Economy, Police, Vehicles);
            World = StoryWorldData.Load(data);
            Sim.Join(One, "speler");
            Step(2);
        }

        private Player Me => Sim.Find(One)!;

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                if (_session is null) Sim.Step();
                else
                {
                    ClearTheWay();
                    _session.Step();
                }
                foreach (var e in Sim.LastEvents)
                    if (e is SceneCued cue) Cued.Add((cue.Player, cue.Scene));
                    else if (e is SideJobRefused no) _refused = $"{no.Job}: {no.Why.Id}";
                    else if (e is Refused denied) _refused = denied.Why.Id;
                    else if (e is JobEnded or JobFailed) _refused ??= e.GetType().Name;
                    else if (e is MissionFailed f)
                    {
                        Failures.Add($"{f.Step}: {f.Reason?.Id}");
                        if (Environment.GetEnvironmentVariable("GDE_STORY_LOG") is not null) Console.WriteLine($"failed {f.Step}: {f.Reason?.Id} at ({Me.Position.X:0},{Me.Position.Y:0})");
                    }
            }
        }

        // a player steers around cyclists and waiting buses, the bot cannot: those just ahead of its car are not there
        private void ClearTheWay()
        {
            if (Riding is not { } v || v.Spec.Family is not (VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor)) return;
            // a scheduled bus waits for what is in its way (ADR 0136), here for a bot that never gives way
            for (var i = Vehicles.Vehicles.Count - 1; i >= 0; i--)
            {
                var bus = Vehicles.Vehicles[i];
                if (bus.Passing && bus.Driver is null && bus.Spec.Id == Gde.Transit.RealBusSystem.Model && bus.Position.DistanceTo(v.Position) < 30)
                    Vehicles.Remove(bus.Id);
            }
            var bikes = _session!.Traffic.Vehicles;
            for (var i = 0; i < bikes.Length; i++)
                if (bikes[i].Kind == Gde.Traffic.VehicleKind.Bike && bikes[i].Position.DistanceTo(v.Position) < 30 && _session.Traffic.Remove(bikes[i].Id))
                {
                    bikes = _session.Traffic.Vehicles;
                    i = -1;
                }
        }

        private void Send(ICommand command) => Sim.Enqueue(command);

        // ---- moving

        private Vehicle? Riding => Vehicles.VehicleOf(One);

        private void Leave()
        {
            for (var i = 0; i < 600 && Riding is { } v; i++)
            {
                if (v.Spec.Flies && !v.OnGround) { Fly(v, null); Step(); continue; }
                Send(new DriveCommand(One, Brake: 1));
                if (Math.Abs(v.Speed) < 7) Send(new ExitVehicle(One));
                Step();
            }
        }

        private void Walk(double x, double y)
        {
            if (Riding is not null) Leave();
            Send(new MoveCommand(One, new WorldPos(x, y), 0));
        }

        // a column behind: as a player would, the bot does not drive away from it
        private bool Column => Guide.Movers.Exists(m => m.Kind == MoverKind.Column);

        /// <summary>One tick towards a spot, behind the wheel.</summary>
        private void Drive(Vehicle v, double x, double y, double arrive)
        {
            if (_driver is not null && Steer(v, x, y, arrive)) return;
            double dx = x - v.X, dy = y - v.Y, distance = Math.Sqrt(dx * dx + dy * dy);
            var angle = Math.IEEERemainder(Math.Atan2(dy, dx) - v.Heading, Math.PI * 2);
            var wanted = distance < arrive * 0.5 ? 0 : Math.Clamp(distance * 0.4, 3, Column ? 13 : 30);
            if (Math.Abs(angle) > 0.5) wanted = Math.Min(wanted, 4);
            if (Fragile) wanted = Math.Min(wanted, 10);
            Send(new DriveCommand(One, Throttle: v.Speed < wanted ? 1 : 0, Steer: Math.Clamp(angle * 2, -1, 1), Brake: v.Speed > wanted + 1 ? 1 : 0));
        }

        // a load of eggs breaks from speed and hard braking: roll slowly and let go instead of braking
        private bool Fragile => Story.Story.MissionOf(One)?.Step.Eggs is not null;

        /// <summary>Follows a path around walls and water; false for the last metres, which are driven straight.</summary>
        private bool Steer(Vehicle v, double x, double y, double arrive)
        {
            if (_driver!.Next(v, x, y, arrive) is not { } next) return false;
            if (next.Reverse) Send(new DriveCommand(One, Throttle: v.Speed > -4 ? -1 : 0, Steer: next.Steer, Brake: 0));
            else
            {
                var angle = Math.IEEERemainder(Math.Atan2(next.Y - v.Y, next.X - v.X) - v.Heading, Math.PI * 2);
                var boat = v.Spec.Family == VehicleFamily.Boat;
                var wanted = Math.Abs(angle) > (boat ? 1.4 : 1) ? 3 : Math.Abs(angle) > (boat ? 0.7 : 0.35) ? 6 : next.Speed;
                if (Column) wanted = Math.Min(wanted, 13);
                // with somebody on its tail a player floors it: only that is faster than the chaser
                if (Guide.Movers.Exists(m => m.Kind == MoverKind.Pursuer))
                    wanted = Math.Abs(angle) > 1 ? 6 : Math.Abs(angle) > 0.5 ? 12 : v.Spec.TopSpeed;
                if (Fragile) wanted = Math.Min(wanted, 10);
                Send(new DriveCommand(One, Throttle: v.Speed < wanted ? 1 : 0, Steer: Math.Clamp(angle * 2, -1, 1), Brake: v.Speed > wanted + (Fragile ? 4 : 1) ? 1 : 0));
            }
            return true;
        }

        private PointDef[]? _chasing;
        private readonly List<(double X, double Y)> _chase = [];
        private int _chaseAt;

        /// <summary>Drives the road the target takes; slows down once it is near.</summary>
        private void Chase(Vehicle v, TaskDef task, WorldPos target)
        {
            if (_chasing != task.Path)
            {
                (_chasing, _chaseAt) = (task.Path, 0);
                _chase.Clear();
                for (var i = 1; i < task.Path.Length; i++)
                {
                    var (a, b) = (task.Path[i - 1], task.Path[i]);
                    var length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
                    for (var d = 0.0; d < length; d += 3) _chase.Add((a.X + (b.X - a.X) * d / length, a.Y + (b.Y - a.Y) * d / length));
                }
                _chase.Add((task.Path[^1].X, task.Path[^1].Y));
            }
            double To(int i) => Math.Sqrt((_chase[i].X - v.X) * (_chase[i].X - v.X) + (_chase[i].Y - v.Y) * (_chase[i].Y - v.Y));
            var stop = _chase.Count - 1;
            if (!task.Race)
            {
                stop = _chaseAt;
                while (stop < _chase.Count - 1 && target.DistanceTo(new WorldPos(_chase[stop].X, _chase[stop].Y)) > 5) stop++;
            }
            while (_chaseAt < stop && To(_chaseAt) < 8) _chaseAt++;
            // first find the way onto the road of the chase
            if (To(_chaseAt) > 40 && Steer(v, _chase[_chaseAt].X, _chase[_chaseAt].Y, 5)) return;
            var (px, py) = _chase[_chaseAt];
            var angle = Math.IEEERemainder(Math.Atan2(py - v.Y, px - v.X) - v.Heading, Math.PI * 2);
            var near = v.Position.DistanceTo(target) < task.Reach * 0.6 && !task.Race;
            if (_reversing > 0 || v.Speed < 0.5 && ++_stuck > 90)
            {
                if (_reversing == 0) (_reversing, _stuck) = (45, 0);
                _reversing--;
                Send(new DriveCommand(One, Throttle: -1, Steer: -Math.Sign(angle)));
                return;
            }
            var wanted = near ? task.Speed : Math.Abs(angle) > 0.8 ? 5 : Math.Abs(angle) > 0.3 ? 9 : 18;
            if (SomebodyAhead(v)) wanted = Math.Min(wanted, 3);
            Send(new DriveCommand(One, Throttle: v.Speed < wanted ? 1 : 0, Steer: Math.Clamp(angle * 2, -1, 1), Brake: v.Speed > wanted + 1 ? 1 : 0));
        }

        private int _stuck, _reversing;
        private readonly Gde.Pedestrians.PedestrianView[] _walkers = new Gde.Pedestrians.PedestrianView[512];

        // whoever runs people over gets the police after the car: brake for who is in the way, under 4 m/s nobody is hurt
        private bool SomebodyAhead(Vehicle v)
        {
            if (_session is null) return false;
            var count = _session.Pedestrians.CopyTo(_walkers, Sim.TickCount);
            double fx = Math.Cos(v.Heading), fy = Math.Sin(v.Heading), reach = 6 + Math.Abs(v.Speed) * 1.5;
            for (var i = 0; i < count; i++)
            {
                double dx = _walkers[i].X - v.X, dy = _walkers[i].Y - v.Y, ahead = dx * fx + dy * fy;
                if (ahead > 0 && ahead < reach && Math.Abs(dy * fx - dx * fy) < 2.5 && _walkers[i].Mood != Gde.Pedestrians.Mood.Down) return true;
            }
            return false;
        }

        private void Fly(Vehicle v, (double X, double Y)? to, bool land = false)
        {
            var angle = to is { } t ? Math.IEEERemainder(Math.Atan2(t.Y - v.Y, t.X - v.X) - v.Heading, Math.PI * 2) : 0;
            var distance = to is { } d ? Math.Sqrt((d.X - v.X) * (d.X - v.X) + (d.Y - v.Y) * (d.Y - v.Y)) : 0;
            var down = to is null || land && distance < 60;
            if (v.Spec.Family == VehicleFamily.Helicopter)
            {
                Send(new DriveCommand(One, Throttle: down || Math.Abs(angle) > 0.5 ? 0 : Math.Clamp(distance / 200, 0.15, 1),
                    Steer: down ? 0 : Math.Clamp(angle * 2, -1, 1), Pitch: down ? -1 : v.Z < (_session is null ? 40 : 150) ? 1 : 0));
                return;
            }
            var over = land && distance < 450;
            Send(new DriveCommand(One, Throttle: over ? -1 : v.Lever < 1 ? 1 : 0, Steer: v.OnGround ? Math.Clamp(angle * 2, -1, 1) : Math.Clamp(angle * 1.5, -1, 1),
                Pitch: over ? -0.6 : v.Z < 30 ? 0.6 : v.Z > 60 ? -0.3 : 0, Brake: v.OnGround && over ? 1 : 0));
        }

        private EntityId? _bike;

        private int _lane, _slow, _back;

        // the real streets bend: ride the lap the riders take, with the handlebars and pedals a player has
        private void Ride(Vehicle v, PointDef[] lap, PointDef to)
        {
            double To(int i) => v.Position.DistanceTo(new WorldPos(lap[i].X, lap[i].Y));
            // not past the checkpoint that is wanted now: the lap ends where it starts
            var stop = _lane;
            while (stop < lap.Length - 1 && new WorldPos(lap[stop].X, lap[stop].Y).DistanceTo(new WorldPos(to.X, to.Y)) > 6) stop++;
            while (_lane < stop && To(_lane) < 6) _lane++;
            var angle = Math.IEEERemainder(Math.Atan2(lap[_lane].Y - v.Y, lap[_lane].X - v.X) - v.Heading, Math.PI * 2);
            if (_back > 0 || Math.Abs(v.Speed) < 0.5 && ++_slow > 60)
            {
                if (_back == 0) (_back, _slow) = (30, 0);
                _back--;
                Send(new DriveCommand(One, Throttle: -1, Steer: -Math.Sign(angle)));
                return;
            }
            var wanted = Math.Abs(angle) > 0.8 ? 3 : 7.0;
            Send(new DriveCommand(One, Throttle: v.Speed < wanted ? 1 : 0, Steer: Math.Clamp(angle * 2, -1, 1), Brake: v.Speed > wanted + 1 ? 1 : 0));
        }

        // the race is on a bike: the bot has one and rides it in straight lines between the checkpoints
        private void Pedal(PointDef to, PointDef[]? lap)
        {
            if (_bike is not { } id || Vehicles.Find(id) is null) id = (_bike = Vehicles.Spawn("omafiets", Me.Position.X, Me.Position.Y).Id).Value;
            if (!Board(id)) return;
            var v = Riding!;
            if (Real && lap is { Length: > 1 }) { Ride(v, lap, to); return; }
            double dx = to.X - v.X, dy = to.Y - v.Y, d = Math.Sqrt(dx * dx + dy * dy), step = Math.Min(d, 8 * Simulation.TickSeconds);
            if (d > 0) (v.X, v.Y) = (v.X + dx / d * step, v.Y + dy / d * step);
        }

        private bool Board(EntityId id)
        {
            if (Vehicles.Find(id) is not { } v) return false;
            if (Riding?.Id == id) return true;
            if (Riding is not null) Leave();
            Send(new MoveCommand(One, v.Position, 0));
            Send(new EnterVehicle(One, id, 0));
            Ground.Sea = v.Spec.Family == VehicleFamily.Boat;
            Step(2);
            return Riding?.Id == id;
        }

        /// <summary>Towards a spot: in the mission vehicle when there is one, else on foot.</summary>
        private void Travel(double x, double y, double radius, bool onFoot = false)
        {
            if (!onFoot && Story.World.Describe(One, Sim.TickCount, Guide) && Guide.Vehicle is { } id && Vehicles.Find(id) is { Wrecked: false } own
                && !own.Spec.Flies && Board(id))
                Drive(own, x, y, radius);
            else Walk(x, y);
        }

        // ---- playing

        private void SideJob(string job)
        {
            // the loaded van has to be driven, so the bot stays in it
            if (Riding is not null && Jobs.RunOf(One) is not MovingRun { Stage: MovingRun.Phase.Drive }) Leave();
            if (Jobs.Data.Jobs[job].Night) Night();
            if (!Jobs.Describe(One, _view) || _view.Job != job)
            {
                if (Jobs.RunOf(One) is not null) Send(new StopJobCommand(One));
                Send(new MoveCommand(One, Jobs.Data.Jobs[job].Start, 0));
                Send(new StartJobCommand(One, job));
                Step(3);
                return;
            }
            var run = Jobs.RunOf(One)!;
            var at = Me.Position;
            void Go(WorldPos to) { if (to.DistanceTo(at) > 0.3) Send(new MoveCommand(One, to, 0)); }
            if (_view.Goal == SideJobs.Texts.Wait) return;
            switch (run)
            {
                case FieldRun f when !f.Hauling && job != "fruitplukken":
                    var (from, to) = f.Row(_view.Done);
                    var onRow = Math.Abs(at.Y - from.Y) < 0.1 && at.X >= Math.Min(from.X, to.X) - 0.1 && at.X <= Math.Max(from.X, to.X) + 0.1;
                    Send(new MoveCommand(One, onRow ? new WorldPos(at.X + Math.Sign(to.X - from.X) * 5 * Simulation.TickSeconds, at.Y) : from, 0));
                    break;
                case FieldRun f when !f.Hauling:
                    if (_view.Marker is { } tree) { Go(tree); if (tree.DistanceTo(at) < 1) Send(new SideJobAct(One)); }
                    break;
                case DeskRun d:
                    Go(d.Target);
                    if (d.Asking && _view.Options.Count > 0) Send(new SideJobAct(One, d.RightChoice));
                    break;
                case RhythmRun r:
                    Go(Jobs.Data.Jobs[job].Start);
                    if (Math.Abs(r.Meter - (r.From + r.To) / 2) < 0.02) Send(new SideJobAct(One));
                    break;
                case WeighRun w:
                    Go(Jobs.Data.Jobs[job].Start);
                    if (w.Grams != w.Target) Send(new SideJobAdjust(One, w.Target > w.Grams ? 1 : -1));
                    else Send(new SideJobAct(One));
                    break;
                case FryerRun y:
                    Go(Jobs.Data.Jobs[job].Start);
                    for (var i = 0; i < 5; i++)
                    {
                        if (y.Tray[i] >= y.Order[i]) continue;
                        var (frying, ready) = i == 4 ? (false, false) : y.Frying(i);
                        if (frying && !ready) continue;
                        Send(new SideJobAct(One, i + 1));
                        break;
                    }
                    break;
                case RuleRun { Rules: BridgeRules b }:
                    Go(Jobs.Data.Jobs[job].Start);
                    if (!b.Open && b.Boats > 0 && b.Cars < 2 || b.Open && b.Cars > 8) Send(new SideJobAct(One));
                    break;
                case RuleRun { Rules: FairRules f }:
                    Go(Jobs.Data.Jobs[job].Start);
                    if (f.Clock >= f.From + 0.2 && f.Clock < f.From + 0.3) Send(new SideJobAct(One));
                    break;
                case RuleRun { Rules: BeachRules } r:
                    if (r.Target is { } swimmer) { Go(swimmer); if (swimmer.DistanceTo(at) < 1) Send(new SideJobAct(One)); }
                    break;
                case WatchRun w:
                    var (low, high) = WatchRun.Band(100 - _view.TimeLeft!.Value);
                    if (w.Volume != (low + high) / 2) Send(new SideJobAdjust(One, (low + high) / 2 - w.Volume));
                    break;
                case TimetableRun:
                    if (_view.Marker is { } halt) Go(halt);
                    if (_view.Goal == SideJobs.Texts.BusOpen || _view.Goal == SideJobs.Texts.BusClose) Send(new SideJobAct(One));
                    break;
                case MovingRun m when m.Stage == MovingRun.Phase.Drive:
                    if (_session is null) Send(new MoveCommand(One, m.New, 0));
                    else if (Vehicles.Vehicles.Where(v => v.Spec.Id == Jobs.Data.Jobs[job].Vehicle).MinBy(v => v.Position.DistanceTo(Jobs.Data.Jobs[job].Start)) is { } van && Board(van.Id))
                        (Riding!.X, Riding.Y) = (m.New.X, m.New.Y);
                    break;
                case MovingRun or DepotRun:
                    if (_view.Marker is { } spot) { Go(spot); if (spot.DistanceTo(at) < 1) Send(new SideJobAct(One)); }
                    break;
                case PaperRun:
                    if (_view.Marker is { } box) { Go(box); if (box.DistanceTo(at) < 0.5) Send(new SideJobAct(One)); }
                    break;
                default:
                    if (_view.Marker is { } target) Go(target);
                    break;
            }
        }

        private bool _asked;
        private (string Signal, PointDef Spot) _shop;

        private void Night()
        {
            if (Clock.Hour >= StoryFacts.NightFrom || Clock.Hour < StoryFacts.NightUntil) return;
            Send(new ProposeTimeSkipCommand(One, SkipKind.Wait, 23));
            Step(3);
        }

        private void Train()
        {
            if (Trains.Rider(One) is not null) { if (!_asked) Send(new SkipRideCommand(One)); _asked = true; Send(new LeaveTrainCommand(One)); return; }
            _asked = false;
            if (_session is not null)
            {
                // the real timetable: stand at whatever is at a platform near the station
                foreach (var t in Trains.Trains)
                    if (t.Boardable && t.Position.DistanceTo(new WorldPos(-28, 932)) < 600) { Walk(t.Position.X, t.Position.Y); break; }
            }
            else Walk(-28, 943);
            if (Trains.BoardableNear(Me.Position) is { } train) Send(new BoardTrainCommand(One, train, 1));
        }

        private void Signal(StoryRun run, StageDef stage)
        {
            var signal = stage.Signal!;
            var task = World.Tasks.GetValueOrDefault($"{run.Step.Id}:{run.Stage}");
            var guided = Story.World.Describe(One, Sim.TickCount, Guide);

            if (signal.StartsWith("sidejob:", StringComparison.Ordinal)) SideJob(signal["sidejob:".Length..]);
            else if (signal == "garage:resprayed") Send(new ResprayCommand(One));
            else if (signal.StartsWith("arrive:shop:", StringComparison.Ordinal))
            {
                // one shop for the whole stage: the nearest may change while driving
                if (_shop.Signal != signal) _shop = (signal, World.Shops[signal["arrive:shop:".Length..]].MinBy(s => Me.Position.DistanceTo(new WorldPos(s.X, s.Y)))!);
                var shop = _shop.Spot;
                Travel(shop.X, shop.Y, 10);
            }
            else if (signal == "landmark")
            {
                foreach (var (id, x, y) in World.Landmarks)
                    if (!run.HasSeen(id) && stage.At!.Contains(new WorldPos(x, y))) { Walk(x, y); break; }
            }
            else if (signal == "telling:trein") Train();
            else if (signal == StorySystem.HomeEntered)
            {
                Walk(stage.At!.X, stage.At.Y);
                Send(new EnterOwnHome(One));
            }
            else if (signal == "kermis:ride")
            {
                Walk(146.6, 62.6);
                if (Activities.RunOf(One) is null) Send(new StartActivity(One, "hoogvlieger"));
                else Send(new QuitActivity(One));
            }
            else if (signal == "stunt-points")
            {
                if (guided && Guide.Vehicle is { } own && Board(own))
                {
                    var v = Riding!;
                    // ride over whatever still stands, the nearest first
                    var next = Story.World.StandingProps(run).OrderBy(p => (p.X - v.X) * (p.X - v.X) + (p.Y - v.Y) * (p.Y - v.Y))
                        .Select(p => (X: p.X, Y: p.Y)).DefaultIfEmpty((X: stage.At!.X, Y: stage.At.Y)).First();
                    Drive(v, next.X, next.Y, 0);
                }
            }
            else if (task is { Type: TaskKind.Rounds })
            {
                // the rounds of a side mission: walk to the spot and press on the beat
                var spot = task.Spots[0];
                if (Me.Position.DistanceTo(new WorldPos(spot.X, spot.Y)) > spot.Radius) Walk(spot.X, spot.Y);
                else if (Guide.Meter is not { } meter || meter > Guide.ZoneFrom + 0.05 && meter < Guide.ZoneTo - 0.05) Send(new StoryAct(One));
            }
            else if (task is { Type: TaskKind.Board })
            {
                if (guided && Guide.Vehicle is { } own) Board(own);
            }
            else if (task is { Type: TaskKind.Act })
            {
                if (Guide.Spots.Count == 0) return;
                var spot = Guide.Spots[0];
                var here = Me.Position.DistanceTo(new WorldPos(spot.X, spot.Y)) <= spot.Radius;
                if (!here) Travel(spot.X, spot.Y, spot.Radius * 0.8, onFoot: task.Speeds.Length == 0);
                else if (Guide.Meter is not { } meter || meter > Guide.ZoneFrom + 0.05 && meter < Guide.ZoneTo - 0.05) Send(new StoryAct(One));
            }
            else if (task is { Type: TaskKind.Touch, Aircraft: false }) Walk(Guide.Spots[0].X, Guide.Spots[0].Y);
            else if (task is { Type: TaskKind.Touch or TaskKind.Land or TaskKind.Flight })
            {
                if (!guided || Guide.Vehicle is not { } own || !Board(own)) return;
                var v = Riding!;
                if (task.Type == TaskKind.Touch) Fly(v, (Guide.Spots[0].X, Guide.Spots[0].Y));
                else if (task.Type == TaskKind.Land) Fly(v, (task.Spots[0].X, task.Spots[0].Y), land: true);
                // a round trip: up, and straight down again
                else Fly(v, v.OnGround || v.Z < 25 && v.VerticalSpeed > 0 ? (v.X + Math.Cos(v.Heading) * 100, v.Y + Math.Sin(v.Heading) * 100) : null);
            }
            else if (task is { Type: TaskKind.Rail })
            {
                if (Guide.PressToAct)
                {
                    if (Riding is not null || Me.Position.DistanceTo(Guide.Target!.Value) > 5) Walk(Guide.Target!.Value.X, Guide.Target.Value.Y);
                    else Send(new StoryAct(One));
                    return;
                }
                var end = task.Path[^1];
                var near = Guide.Target!.Value.DistanceTo(new WorldPos(end.X, end.Y)) < task.Reach;
                Send(new DriveCommand(One, Throttle: near ? 0 : 1, Brake: near ? 1 : 0));
            }
            else if (task is { Type: TaskKind.Follow })
            {
                if (Guide.Target is not { } target) return;
                if (task.Aircraft)
                {
                    if (!guided || Guide.Vehicle is not { } heli || !Board(heli)) return;
                    var craft = Riding!;
                    // the basket of a balloon is only near at its own height
                    var height = task.Height > 0 ? task.Height : 30;
                    var pitch = craft.Z < height ? 1 : craft.Z > height + 8 ? -1 : 0;
                    double dx = target.X - craft.X, dy = target.Y - craft.Y;
                    var turn = Math.IEEERemainder(Math.Atan2(dy, dx) - craft.Heading, Math.PI * 2);
                    var far = craft.Position.DistanceTo(target);
                    if (far > 15) Send(new DriveCommand(One, Throttle: Math.Abs(turn) > 0.5 ? 0 : Math.Clamp(far / 200, 0.15, 1), Steer: Math.Clamp(turn * 2, -1, 1), Pitch: pitch));
                    else Send(new DriveCommand(One, Pitch: pitch));
                    return;
                }
                // a car that is really there: get in and it is ours
                if (task.Hits > 0 && _session is null)
                {
                    foreach (var other in Vehicles.Vehicles)
                        if (other.Spec.Id == task.Look && other.Position.DistanceTo(target) < 30) { Board(other.Id); return; }
                }
                if (_driver is not null && guided && Guide.Vehicle is { } ride && Board(ride) && Riding is { } wheels)
                {
                    Chase(wheels, task, target);
                    return;
                }
                if (task.Race) target = new WorldPos(task.Path[^1].X, task.Path[^1].Y);
                Travel(target.X, target.Y, Math.Max(4, task.Reach * 0.6));
            }
        }

        public void Tick(StepDef step)
        {
            var run = Story.Story.MissionOf(One) ?? Story.Story.ActivityOf(One);
            if (run is null)
            {
                (_lane, _chasing) = (0, null);
                if (step.Kind != StepKind.Mission) { Step(); return; }
                if (step.Requires.Contains("night")) Night();
                if (step.Requires.Contains("owns:bike") && Economy.Garage.Find(One, "omafiets") is null) Send(new BuyCommand(One, "fietsen", "omafiets"));
                // the heist asks for black clothes (#1611); without a wardrobe, as headless, nothing is asked
                if (_session is not null && step.Requires.Contains(StoryFacts.HeistGearFact) && !_session.Wardrobe.OwnsSet(One, "incognito"))
                    Send(new BuySetCommand(One, _session.Wardrobe.HeroOf(One).Id() + ":incognito"));
                Walk(step.Start!.X, step.Start.Y);
                Step();
                Send(new StartMission(One, step.Id));
                Step(2);
                return;
            }
            var stage = run.Current;
            switch (stage.Kind)
            {
                case StageKind.Scene:
                    foreach (var scene in run.Playing) Send(new SceneFinished(One, scene));
                    break;
                case StageKind.Hold when Story.World.Heist?.PanelOf(One) is { } panel && stage.At!.Contains(Me.Position):
                    // the night at the museum: press on the needle, turn the dial to the number and press
                    if (panel.Game == HeistGame.Dial)
                        Send(panel.Dial == HeistSystem.DialTarget(panel.Done) ? new StoryAct(One) : new ChooseOption(One, 1));
                    else if (Story.World.Describe(One, Sim.TickCount, Guide, Me.Position) && Guide.Meter is { } needle && needle >= Guide.ZoneFrom && needle <= Guide.ZoneTo)
                        Send(new StoryAct(One));
                    break;
                case StageKind.Goto or StageKind.Hold:
                    var area = stage.At!;
                    // in the searchlight's reach the bot stays low, as a player would
                    Send(new SetCrouching(One, stage.Light is not null));
                    var foot = stage.Mode == StageMode.Foot;
                    // before a talk the bot has to come as close as a player
                    var reach = ArrivalCircle.Radius(run.Step, run.Stage, Riding is not null);
                    if (foot && Riding is not null) Leave();
                    else if (Me.Position.DistanceTo(new WorldPos(area.X, area.Y)) > reach) Travel(area.X, area.Y, reach, onFoot: foot);
                    else if (Riding is { } v) Send(new DriveCommand(One, Brake: 1));
                    if (stage.NoFact == "wanted" && area.Contains(Me.Position) && Police.Status(One).Stars > 0) Send(new ResprayCommand(One));
                    break;
                case StageKind.Route:
                    var next = stage.Points[run.Count];
                    if (stage.Mode == StageMode.Bike) Pedal(next, World.Tasks.GetValueOrDefault($"{run.Step.Id}:{run.Stage}")?.Rivals);
                    else Walk(next.X, next.Y);
                    break;
                case StageKind.Choice:
                    Send(new ChooseOption(One, 0));
                    break;
                case StageKind.Signal:
                    Signal(run, stage);
                    break;
            }
            Step();
        }

        /// <summary>Skips to a mission step and plays it until it stands at this stage.</summary>
        public StoryRun Reach(string id, int stage)
        {
            var content = Story.Content;
            foreach (var s in content.Steps.TakeWhile(s => s.Id != id)) Story.Story.MarkDone(One, s.Id);
            var step = content.Steps[content.IndexOf(id)];
            for (var i = 0; i < 30 * 1500; i++)
            {
                if (Story.Story.MissionOf(One) is { } run && run.Step == step && run.Stage >= stage) return run;
                Tick(step);
            }
            throw new InvalidOperationException($"never reached {id} stage {stage}; fails: {string.Join(", ", Failures)}");
        }

        public void Do(ICommand command, int ticks = 1)
        {
            Send(command);
            Step(ticks);
        }

        /// <summary>Plays one step until it is done; null, or where it got stuck.</summary>
        public string? Play(StepDef step)
        {
            var failed = Failures.Count;
            _refused = null;
            for (var i = 0; i < 30 * (_session is null ? 1500 : 2400); i++)
            {
                if (Story.Story.IsDone(One, step.Id))
                {
                    if (Jobs.RunOf(One) is not null) Send(new StopJobCommand(One));
                    Step(2);
                    return null;
                }
                if (Failures.Count > failed + (_session is null ? 1 : 3)) break;
                Tick(step);
            }
            var run = Story.Story.MissionOf(One) ?? Story.Story.ActivityOf(One);
            Story.World.Describe(One, Sim.TickCount, Guide);
            var vehicle = Riding is { } v ? $"{v.Spec.Id} ({v.X:0},{v.Y:0}) speed {v.Speed:0} z {v.Z:0} health {v.Health:0}" : "on foot";
            return $"{step.Id} stage {run?.Stage} {run?.Current.Kind} {run?.Current.Signal} count {run?.Count}: player ({Me.Position.X:0},{Me.Position.Y:0}), {vehicle}, " +
                $"target {Guide.Target}, spots {Guide.Spots.Count}, money {Economy.Wallet.Balance(One)}, stars {Police.Status(One).Stars}, job {_refused ?? _view.Goal.Id}; fails: {string.Join(", ", Failures.Skip(failed))}";
        }
    }

    [Test]
    public static void EverySignalStageHasAProvider() =>
        Check.Equal("", string.Join("; ", StoryWorldData.Load(Data()).Validate(StoryContent.Load(Path.Combine(Data(), "story")))), "without provider");

    [Test]
    public static void AChaseKeepsItsRoadClearFromTheStartOfTheMission()
    {
        var game = new Game();
        foreach (var id in new[] { "M07", "M14" })
        {
            game = new Game();
            var run = game.Reach(id, 1);
            var path = game.World.Tasks[$"{id}:2"].Path;
            game.Step(2);
            Check.That(game.Story.World.KeepClear(path[10].X, path[10].Y), $"{run.Step.Id}: the route is free");
            Check.That(!game.Story.World.KeepClear(path[10].X + 500, path[10].Y + 500), "elsewhere people keep parking");
        }
    }

    // found by the bot: a player with less than the price of a respray stood in the paint shop of M02 for ever
    [Test]
    public static void AStoryRespraySavesAPlayerWithoutMoney()
    {
        var game = new Game();
        game.Economy.Wallet.Import(One, 0);
        game.Reach("M02", 2);
        Check.Equal(0L, game.Economy.Wallet.Balance(One), "broke");
        game.Do(new ResprayCommand(One), 3);
        var run = game.Story.Story.MissionOf(One);
        Check.That(run is null || run.Stage > 2, "the mission goes on");
        Check.Equal(0, game.Police.Status(One).Stars, "the police lost the car");
    }

    // found by the bot: the jobs of early story steps belong to worlds that open much later
    [Test]
    public static void EveryJobAStoryStepAsksForIsOpenAtThatStep()
    {
        var game = new Game();
        var content = game.Story.Content;
        var gate = new Gde.Progress.StoryGate(Gde.Progress.UnlockData.Parse(File.ReadAllText(Path.Combine(Data(), "progress", "unlock.json"))),
            step => content.Steps[content.IndexOf(step)].Order) { Trial = (player, job) => game.Story.Story.StepAsks(player, "sidejob:" + job) };
        var bad = new List<string>();
        var asked = 0;
        foreach (var step in content.Steps.Where(s => !s.Side))
        {
            foreach (var job in step.Stages.Select(s => s.Signal).Where(s => s?.StartsWith("sidejob:", StringComparison.Ordinal) == true).Select(s => s!["sidejob:".Length..]))
            {
                if (step.Optional) game.Sim.Enqueue(new PickStoryStep(One, step.Id));
                game.Step();
                asked++;
                if (game.Story.Story.CurrentStep(One)?.Id != step.Id) bad.Add($"{step.Id}: not in hand");
                else if (gate.Job(One, job) is { } why) bad.Add($"{step.Id}: {job} {why.Id}");
            }
            game.Story.Story.MarkDone(One, step.Id);
        }
        Check.That(asked > 5, "no job steps found");
        Check.Equal("", string.Join("; ", bad), "locked");
    }

    [Test]
    public static void TheWholeStoryCanBePlayedToTheEnd()
    {
        PlayThrough(new Game());
    }

    internal static void PlayThrough(Game game)
    {
        var content = game.Story.Content;
        var story = game.Story.Story;
        var played = 0;
        var unfinished = new List<string>();
        // GDE_STORY_SKIP: mark the steps before it as done, to look at one part quickly
        if (Environment.GetEnvironmentVariable("GDE_STORY_SKIP") is { Length: > 0 } from)
            foreach (var s in content.Steps.TakeWhile(s => s.Id != from)) story.MarkDone(One, s.Id);
        var skipped = content.Steps.Count(s => story.IsDone(One, s.Id));
        while (true)
        {
            var main = story.CurrentStep(One);
            var end = main is null ? content.Steps.Length : content.IndexOf(main.Id);
            var side = content.Steps.Take(end).FirstOrDefault(s => s.Optional && !s.Side && !story.IsDone(One, s.Id));
            var step = side ?? main;
            if (step is null) break;
            if (Environment.GetEnvironmentVariable("GDE_STORY_ONLY") is { Length: > 0 } only && !only.Split(',').Contains(step.Id))
            {
                story.MarkDone(One, step.Id);
                skipped++;
                continue;
            }
            if (side is not null) game.Sim.Enqueue(new PickStoryStep(One, side.Id));
            var started = game.Sim.TickCount;
            if (game.Play(step) is { } stuck)
            {
                if (!game.Real) throw new InvalidOperationException($"after {played} steps: {stuck}");
                // in the real world: note it and go on, so that one run names every step the bot cannot finish
                unfinished.Add(stuck);
                Console.WriteLine("stuck: " + stuck);
                game.Do(new LeaveMission(One));
                story.MarkDone(One, step.Id);
            }
            if (side is not null) game.Sim.Enqueue(new PickStoryStep(One, null));
            game.Step();
            played++;
            if (Environment.GetEnvironmentVariable("GDE_STORY_LOG") is not null) Console.WriteLine($"{step.Id} {(game.Sim.TickCount - started) / 30.0:0}s");
        }
        // the side missions stand outside the story line: walk up to each one and play it, in the order of their chains
        foreach (var step in content.Steps.Where(s => s.Side && !story.IsDone(One, s.Id)))
        {
            var started = game.Sim.TickCount;
            if (game.Play(step) is { } stuck)
            {
                unfinished.Add(stuck);
                Console.WriteLine("stuck: " + stuck);
                game.Do(new LeaveMission(One));
                story.MarkDone(One, step.Id);
            }
            game.Step();
            played++;
            if (Environment.GetEnvironmentVariable("GDE_STORY_LOG") is not null) Console.WriteLine($"{step.Id} {(game.Sim.TickCount - started) / 30.0:0}s");
        }
        Check.That(unfinished.Count == 0, $"{unfinished.Count} steps not finished:\n  " + string.Join("\n  ", unfinished));
        Check.Equal(content.Steps.Length, played + skipped, "steps played");
        // the end of a new game: nothing left to do and nothing left running
        Check.Equal("", string.Join(", ", content.Steps.Where(s => !story.IsDone(One, s.Id)).Select(s => s.Id)), "steps not done");
        Check.That(story.CurrentStep(One) is null && story.MissionOf(One) is null && story.ActivityOf(One) is null, "the story did not end: something still runs");
        // in the real world the bot may wreck a car on the way; trying again then has to work, which the count above shows
        if (!game.Real) Check.Equal("", string.Join("; ", game.Failures), "failed missions on the way");
    }
}
