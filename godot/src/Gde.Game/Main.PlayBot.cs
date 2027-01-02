using System.Collections.Concurrent;
using System.Diagnostics;
using Gde.Wardrobe;
using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Game.Controls;
using Gde.Game.Craft;
using Gde.Game.Multiplayer;
using Gde.SideJobs;
using Gde.Story;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// The play bot: --playbot=dir plays the real game with the same input as a player (walks and drives routes, starts
/// missions, side jobs and activities, opens every screen, then does anything), watches for what goes wrong and writes
/// a report in Dutch into the directory. --playbot-parts=walk,drive,province,rooms,story,jobs,activities,menus,fuzz chooses
/// (province, rooms and endurance only when asked for; Main.Endurance.cs),
/// --playbot-steps=n missions (0 is all), --playbot-trips=n walks and rides, --playbot-fuzz=seconds, --playbot-seconds=n
/// the most it may take, --playbot-job=id,id picks side jobs, --playbot-seed=n, --playbot-name=text, --playbot-shots adds a picture to each finding (only with
/// a window). With --host: --playbot-code=file writes the room code there and --playbot-guests=n waits for them; --bind=address
/// keeps the session on that address (127.0.0.1: this computer only).
/// It saves into the report directory; the settings are those of the user directory, so give it one of its own.
/// Run it with scripts/playbot.sh.
/// </summary>
public partial class Main
{
    private const int MaxPictures = 40;
    private const double HitchSeconds = 0.15;

    private sealed partial class BotLogger : Logger
    {
        public readonly ConcurrentQueue<string> Errors = new();

        public override void _LogError(string function, string file, int line, string code, string rationale, bool editorNotify, int errorType,
            Godot.Collections.Array<ScriptBacktrace> scriptBacktraces)
        {
            if ((ErrorType)errorType == ErrorType.Warning || Errors.Count > 200) return;
            var trace = string.Concat(scriptBacktraces.Select(b => "\n" + b.Format()));
            var text = $"{(rationale.Length > 0 ? rationale : code)} ({Path.GetFileName(file)}:{line}){trace}";
            Errors.Enqueue(text.Length > 900 ? text[..900] : text);
        }
    }

    private BotFindings? _findings;
    private BotLogger? _botLogger;
    private IEnumerator<bool>? _chores;
    private readonly Dictionary<string, int> _botDone = [];
    private readonly HashSet<string> _botPressed = [];
    private readonly List<string> _botEvents = [];
    private Dictionary<string, string> _botArgs = [];
    private string _botDirectory = "", _botName = "", _botActivity = "";
    private Random _botChoice = new(1);
    private double _botClock, _botDelta, _botReadyFor, _botScan, _botNotReady, _botSeconds2;
    private long _botFrameAt;
    private int _botPictures;
    private bool _botFinished;

    private void SetupPlayBot(Dictionary<string, string> args)
    {
        if (!args.TryGetValue("--playbot", out var directory) || directory.Length == 0) return;
        _botArgs = args;
        _botDirectory = Path.GetFullPath(directory);
        Directory.CreateDirectory(_botDirectory);
        _botName = args.GetValueOrDefault("--playbot-name") ?? "alleen";
        _botChoice = new Random((int)Number(args, "--playbot-seed", 1));
        _botSeconds2 = Number(args, "--playbot-seconds", 900);
        _findings = new BotFindings(key => T(key));
        _botLogger = new BotLogger();
        OS.AddLogger(_botLogger);
        // the audit looks at the films too
        _noFilms = _audit is null;
        _session.Stepped += () =>
        {
            foreach (var e in _session.Simulation.LastEvents) BotHears(e);
        };
        // a guest never steps: its events come over the session
        if (args.ContainsKey("--join") && _lan is not null) _lan.Happened += BotHears;
        _chores = Chores().GetEnumerator();
    }

    private void BotHears(IEvent e)
    {
        if (e is SideJobRefused refused && refused.Player == Me) _botEvents.Add(T(refused.Why));
        else if (e is Refused denied && denied.Player == Me) _botEvents.Add(T(denied.Why));
        else if (e is JobStarted begun && begun.Starter == Me) _botEvents.Add(nameof(JobStarted));
        else if (e is JobEnded ended && ended.Members.Contains(Me)) _botEvents.Add(T(ended.Reason));
        else if (e is JobFailed) _botEvents.Add(nameof(JobFailed));
        else if (e is StoryNotice notice && notice.Player == Me) _botEvents.Add(T(notice.Text));
    }

    private void PlayBotFrame(double delta)
    {
        if (_findings is null || _botFinished) return;
        var now = Stopwatch.GetTimestamp();
        var frame = _botFrameAt == 0 ? 0 : (now - _botFrameAt) / (double)Stopwatch.Frequency;
        _botFrameAt = now;
        // the clock of the bot is the clock of the game: a slow machine gets the same time to arrive
        _botDelta = Math.Min(delta, 0.25);
        _botClock += _botDelta;
        try
        {
            Watch(frame);
        QaPerf(frame);
            QaFrame();
            EnduranceFrame();
            var running = _botClock < _botSeconds2 && _chores!.MoveNext();
            if (!running) FinishPlayBot();
        }
        catch (Exception e)
        {
            Found(BotSeverity.Fault, "crash", e.ToString());
            FinishPlayBot();
        }
    }

    private void FinishPlayBot()
    {
        _botFinished = true;
        ReleaseAll();
        DrainErrors();
        WriteFindings();
        GD.Print($"playbot: {_findings!.All.Count} findings in {_botDirectory}");
        SetProcess(false);
        LeaveAndSave();
        _streamer.Clear();
        GetTree().Quit(_findings.Failed ? 1 : 0);
    }

    private void WriteFindings()
    {
        var done = _botDone.Select(d => $"{T("playbot.done." + d.Key)}: {d.Value}").ToList();
        File.WriteAllText(Path.Combine(_botDirectory, $"speelbot-{_botName}.md"), _findings!.Write(_botName, _botClock, done));
    }

    private void Done(string what, int count = 1) => _botDone[what] = _botDone.GetValueOrDefault(what) + count;

    private void Found(BotSeverity severity, string kind, string detail = "")
    {
        var at = Focus;
        if (!_findings!.Add(severity, kind, _botActivity, at, _botClock, detail)) return;
        GD.Print($"playbot {_botClock:0.0}: {kind} at {at.X:0},{at.Y:0} during {_botActivity} {detail}");
        if (_botArgs.ContainsKey("--playbot-shots") && DisplayServer.GetName() != "headless" && _botPictures < MaxPictures)
        {
            var name = $"{_botName}-{++_botPictures:00}.png";
            GetViewport().GetTexture().GetImage().SavePng(Path.Combine(_botDirectory, name));
            _findings.Latest!.Picture = name;
        }
        // at once, so that a crash later keeps what was found
        WriteFindings();
    }

    // ---- watching

    private void DrainErrors()
    {
        while (_botLogger!.Errors.TryDequeue(out var error)) Found(BotSeverity.Fault, "error", error);
    }

    private void Watch(double frame)
    {
        DrainErrors();
        if (!_ready)
        {
            _botReadyFor = 0;
            _botNotReady += frame;
            if (_botNotReady > 240)
            {
                Found(BotSeverity.Fault, "loading");
                FinishPlayBot();
            }
            return;
        }
        _botNotReady = 0;
        _botReadyFor += frame;
        // the first seconds after a jump still build the surroundings
        if (_botReadyFor > 3 && frame > HitchSeconds)
            Found(BotSeverity.Note, "hitch", frame > 1 ? "> 1 s" : frame > 0.5 ? "0,5 - 1 s" : "0,15 - 0,5 s");

        if (!double.IsFinite(FocusX + FocusY + FocusZ + _heading + _cameraYaw) || !_camera.Position.IsFinite())
            Found(BotSeverity.Fault, "nan", "speler of camera");
        if ((_botScan += frame) < 0.5) return;
        _botScan = 0;
        foreach (var v in _session.Vehicles.Vehicles)
            if (!double.IsFinite(v.X + v.Y + v.Z + v.Heading + v.Speed)) Found(BotSeverity.Fault, "nan", v.Spec.Id);
        foreach (var p in _session.Simulation.Players)
            if (!double.IsFinite(p.Position.X + p.Position.Y + p.Position.Height)) Found(BotSeverity.Fault, "nan", p.Name);
        if (_botReadyFor < 2 || OnTrain || OnBus || Carried || _room is { Open: true } || (_interiors?.FloorAt(FocusX, FocusY)) is not null) return;
        var terrain = _session.World.Terrain!;
        var surface = terrain.SurfaceAt(FocusX, FocusY);
        if (surface is Gde.Vehicles.Surface.Water or Gde.Vehicles.Surface.OpenWater) return;
        var ground = terrain.TerrainHeight(FocusX, FocusY);
        if (FocusZ < ground - 4) Found(BotSeverity.Fault, "fell", $"{ground - FocusZ:0} m");
    }

    // ---- input

    private void Hold(string action, double strength = 1)
    {
        _botPressed.Add(action);
        Input.ActionPress(GameInput.ActionName(action), (float)Math.Clamp(strength, 0.01, 1));
    }

    private void Release(string action)
    {
        if (_botPressed.Remove(action)) Input.ActionRelease(GameInput.ActionName(action));
    }

    private void ReleaseAll()
    {
        foreach (var action in _botPressed.ToList()) Release(action);
        foreach (var key in _botHeld) BotKey(key, false);
        _botHeld.Clear();
    }

    private IEnumerable<bool> Wait(double seconds)
    {
        for (var until = _botClock + seconds; _botClock < until;) yield return true;
    }

    private IEnumerable<bool> Settle()
    {
        yield return true;
        while (!_ready) yield return true;
        foreach (var frame in Wait(0.5)) yield return frame;
    }

    private IEnumerable<bool> Jump(WorldPos to)
    {
        CloseScreens();
        Relocate(to);
        return Settle();
    }

    private void CloseScreens()
    {
        ReleaseAll();
        if (_audit is not null) _director?.Reset();
        _sheet?.Close();
        _counter?.Close();
        // a pigeon takes no job and starts no activity
        Send(new PigeonMode(Me, false));
        _hud?.SetMenu(false);
        _rebind?.EmitClosed();
        if (_nav?.Capturing ?? false) _nav.Map.Visible = false;
    }

    // ---- what it does

    private IEnumerable<bool> Chores()
    {
        _botActivity = "start";
        foreach (var f in Settle()) yield return f;
        var joining = _botArgs.ContainsKey("--join");
        if (joining || _botArgs.ContainsKey("--host"))
            foreach (var f in Meet(joining)) yield return f;
        var parts = (_botArgs.GetValueOrDefault("--playbot-parts") ?? (joining ? "walk,menus,fuzz" : "walk,drive,story,jobs,activities,menus,fuzz")).Split(',');
        foreach (var part in parts)
        {
            var chore = part switch
            {
                "walk" => Walks(), "drive" => Rides(), "story" => Missions(), "jobs" => Jobs(), "activities" => Games(),
                "menus" => ScreenTour(), "fuzz" => Fuzz(), "province" => ProvinceDrive(), "rooms" => Visits(), "endurance" => Endurance(), _ => QaPart(part),
            };
            CloseScreens();
            GD.Print($"playbot {_botClock:0}: part {part}");
            foreach (var f in chore) yield return f;
            CloseScreens();
        }
    }

    private IEnumerable<bool> Meet(bool joining)
    {
        _botActivity = T("playbot.done.multiplayer");
        var wanted = (int)Number(_botArgs, "--playbot-guests", 1) + 1;
        for (var until = _botClock + 150; _botClock < until;)
        {
            if (!joining && _lan!.Role == LanRole.Hosting && _lan.RoomCode.Length > 0 && _botArgs.TryGetValue("--playbot-code", out var file) && !File.Exists(file))
                File.WriteAllText(file, _lan.RoomCode);
            if (joining ? Guest && _ready : _session.Simulation.Players.Count(p => p.Connected) >= wanted) break;
            yield return true;
        }
        var players = _remote is null ? 0 : _session.Simulation.Players.Count(p => p.Connected);
        if (joining ? !Guest : players < wanted) Found(BotSeverity.Fault, "multiplayer", $"rol {_lan?.Role}, {players}, {_lan?.Message?.Id}");
        else Done("multiplayer", joining ? 1 : players);
        foreach (var f in Wait(2)) yield return f;
    }

    private List<(string Name, WorldPos At)> Places()
    {
        var places = new List<(string, WorldPos)>();
        foreach (var step in _session.StoryContent.Steps)
            if (step.Start is { } start) places.Add((step.Id, new WorldPos(start.X, start.Y)));
        foreach (var activity in _session.Activities.Data.All)
            if (_activities?.SpotOf(activity.Id) is { } spot) places.Add((activity.Id, spot));
        foreach (var (id, job) in _session.SideJobs.Data.Jobs) places.Add((id, job.Start));
        return places;
    }

    private IEnumerable<bool> Walks()
    {
        var places = Places();
        for (var trip = 0; trip < (int)Number(_botArgs, "--playbot-trips", 8) && places.Count > 0; trip++)
        {
            var (name, to) = places[_botChoice.Next(places.Count)];
            _botActivity = T("playbot.activity.walk") + " " + name;
            // a guest may not jump: it walks to something near by
            if (Guest) to = new WorldPos(_walkX + _botChoice.Next(-60, 60), _walkY + _botChoice.Next(-60, 60));
            else
            {
                var angle = _botChoice.NextDouble() * Math.Tau;
                var start = new WorldPos(to.X + Math.Cos(angle) * 120, to.Y + Math.Sin(angle) * 120);
                if (_session.World.Terrain!.NearestRoad(start.X, start.Y, out var road, out _)) start = new WorldPos(road.X, road.Y, road.Height);
                foreach (var f in Jump(start)) yield return f;
            }
            foreach (var f in WalkTo(to, 6, Guest)) yield return f;
            Done("walk");
        }
    }

    // the points of the way there, or null while the router says there is none
    private IEnumerable<bool> Route(Point from, Point to, TravelMode mode, List<Point> into)
    {
        var routes = _session.ProvinceRoutes;
        while (!routes.IsCompleted) yield return true;
        if (routes.Result.Find(from, to, mode) is { } route) into.AddRange(route.Points);
    }

    private IEnumerable<bool> WalkTo(WorldPos to, double reach, bool straight = false)
    {
        var path = new List<Point>();
        if (!straight)
            foreach (var f in Route(new Point(FocusX, FocusY), new Point(to.X, to.Y), TravelMode.Foot, path)) yield return f;
        if (!straight && path.Count == 0 && Focus.DistanceTo(to with { Height = FocusZ }) > 40) Found(BotSeverity.Warning, "noroute", $"{to.X:0}, {to.Y:0}");
        path.Add(new Point(to.X, to.Y));
        var length = Math.Sqrt((to.X - FocusX) * (to.X - FocusX) + (to.Y - FocusY) * (to.Y - FocusY));
        var until = _botClock + length / 2 + 30;
        var (lastX, lastY, checkAt, bumps, next, sideUntil, side) = (FocusX, FocusY, _botClock + 3, 0, 0, 0.0, 1);
        while (_botClock < until)
        {
            if (!_ready || Carried || (_interiors?.FloorAt(FocusX, FocusY)) is not null) { yield return true; continue; }
            double toX = to.X - FocusX, toY = to.Y - FocusY;
            if (toX * toX + toY * toY < reach * reach) break;
            while (next < path.Count - 1 && Square(path[next].X - FocusX, path[next].Y - FocusY) < 4) next++;
            var yaw = Math.Atan2(path[next].X - FocusX, path[next].Y - FocusY);
            _cameraYaw = _botClock < sideUntil ? yaw + side * 1.6 : yaw;
            Hold("foot_forward");
            Hold("foot_run");
            if (_botClock >= checkAt)
            {
                if (Square(FocusX - lastX, FocusY - lastY) < 1)
                {
                    // round it, one side and then the other, with a jump
                    if (++bumps > 4) break;
                    (sideUntil, side) = (_botClock + 0.6 + bumps * 0.3, bumps % 2 == 0 ? 1 : -1);
                    _jumpPressed = true;
                }
                (lastX, lastY, checkAt) = (FocusX, FocusY, _botClock + 3);
            }
            yield return true;
        }
        Release("foot_forward");
        Release("foot_run");
        var left = Math.Sqrt(Square(to.X - FocusX, to.Y - FocusY));
        if (left > Math.Max(reach, 12)) Found(BotSeverity.Warning, bumps > 4 ? "stuck" : "unreachable", $"{T("playbot.detail.left")}: {left:0} m, {T("playbot.detail.goal")}: {to.X:0}, {to.Y:0}");
    }

    private static double Square(double x, double y) => x * x + y * y;

    private IEnumerable<bool> Rides()
    {
        var places = Places();
        for (var trip = 0; trip < (int)Number(_botArgs, "--playbot-trips", 8) && places.Count > 0 && !Guest; trip++)
        {
            var (name, to) = places[_botChoice.Next(places.Count)];
            _botActivity = T("playbot.activity.drive") + " " + name;
            var angle = _botChoice.NextDouble() * Math.Tau;
            var distance = 300 + _botChoice.Next(700);
            var from = new WorldPos(to.X + Math.Cos(angle) * distance, to.Y + Math.Sin(angle) * distance);
            if (!_session.World.Terrain!.NearestRoad(from.X, from.Y, out var road, out _)) continue;
            foreach (var f in Jump(new WorldPos(road.X, road.Y, road.Height))) yield return f;
            var path = new List<Point>();
            foreach (var f in Route(new Point(road.X, road.Y), new Point(to.X, to.Y), TravelMode.Car, path)) yield return f;
            if (path.Count < 2)
            {
                Found(BotSeverity.Note, "noroute", $"{road.X:0}, {road.Y:0} > {to.X:0}, {to.Y:0}");
                continue;
            }
            var first = path[Math.Min(2, path.Count - 1)];
            var car = _session.Vehicles.Spawn("koopman", road.X, road.Y, Math.Atan2(first.Y - road.Y, first.X - road.X));
            foreach (var f in Wait(0.3)) yield return f;
            Enter(car);
            foreach (var f in Wait(1)) yield return f;
            if (MyVehicle?.Id != car.Id)
            {
                Found(BotSeverity.Warning, "vehicle", car.Spec.Id);
                continue;
            }
            foreach (var f in DriveAlong(car, path)) yield return f;
            ReleaseAll();
            Send(new ExitVehicle(Me));
            foreach (var f in Wait(1)) yield return f;
            // hours of rides would fill the streets with the cars of the bot
            if (_endurance) _session.Vehicles.Remove(car.Id);
            Done("drive");
        }
    }

    private IEnumerable<bool> DriveAlong(Vehicle car, List<Point> path)
    {
        var length = 0.0;
        for (var i = 1; i < path.Count; i++) length += Math.Sqrt(Square(path[i].X - path[i - 1].X, path[i].Y - path[i - 1].Y));
        var until = _botClock + Math.Min(length / 5 + 40, 240);
        var (next, still, reverseUntil, bumps) = (0, 0.0, 0.0, 0);
        var goal = path[^1];
        while (_botClock < until && MyVehicle?.Id == car.Id)
        {
            if (!_ready) { yield return true; continue; }
            if (Square(goal.X - car.X, goal.Y - car.Y) < 144) yield break;
            while (next < path.Count - 1 && Square(path[next].X - car.X, path[next].Y - car.Y) < 81) next++;
            var turn = Math.IEEERemainder(Math.Atan2(path[next].Y - car.Y, path[next].X - car.X) - car.Heading, Math.Tau);
            var backing = _botClock < reverseUntil;
            var wanted = Math.Abs(turn) > 0.8 ? 4 : Math.Abs(turn) > 0.3 ? 7 : 12;
            ReleaseDriving();
            if (backing) Hold("vehicle_brake");
            else if (car.Speed < wanted) Hold("vehicle_gas");
            else if (car.Speed > wanted + 1) Hold("vehicle_brake");
            var steer = Math.Clamp((backing ? -turn : turn) * 2, -1, 1);
            if (Math.Abs(steer) > 0.02) Hold(steer > 0 ? "vehicle_right" : "vehicle_left", Math.Abs(steer));
            still = Math.Abs(car.Speed) < 0.5 && !backing ? still + _botDelta : 0;
            if (still > 4)
            {
                (still, reverseUntil) = (0, _botClock + 1.5);
                if (++bumps > 5) break;
            }
            yield return true;
        }
        ReleaseDriving();
        var left = Math.Sqrt(Square(goal.X - car.X, goal.Y - car.Y));
        // the bot cuts corners and does not pass traffic: a note, to look at the place
        if (left > 15) Found(BotSeverity.Note, bumps > 5 ? "stuck" : "unreachable", $"{T("playbot.detail.left")}: {left:0} m, {T("playbot.detail.goal")}: {goal.X:0}, {goal.Y:0}" + (TrafficAhead(car) ? ", " + T("playbot.detail.traffic") : ""));
    }

    private bool TrafficAhead(Vehicle car)
    {
        foreach (var other in _session.Traffic.Vehicles)
            if (Square(other.Position.X - car.X, other.Position.Y - car.Y) < 100) return true;
        return false;
    }

    private void ReleaseDriving()
    {
        Release("vehicle_gas");
        Release("vehicle_brake");
        Release("vehicle_left");
        Release("vehicle_right");
    }

    // from the city through villages and past fields and water, by car, a stretch of each leg
    private static readonly WorldPos[] ProvinceStops =
    [
        new(190, 30), new(-4903, -9437), new(-13285, -7755), new(-9652, -2189), new(154, 6546), new(66, 800),
    ];

    private IEnumerable<bool> ProvinceDrive()
    {
        var terrain = _session.World.Terrain!;
        for (var leg = 0; leg + 1 < ProvinceStops.Length && !Guest; leg++)
        {
            var (start, goal) = (ProvinceStops[leg], ProvinceStops[leg + 1]);
            _botActivity = T("playbot.activity.drive") + $" {goal.X:0}, {goal.Y:0}";
            foreach (var f in Jump(start)) yield return f;
            if (!terrain.NearestRoad(start.X, start.Y, out var road, out _))
            {
                Found(BotSeverity.Note, "noroute", $"{start.X:0}, {start.Y:0}");
                continue;
            }
            // the car stands on the road, which out in the country is too far from the stop to get in
            foreach (var f in Jump(new WorldPos(road.X, road.Y))) yield return f;
            var path = new List<Point>();
            foreach (var f in Route(new Point(road.X, road.Y), new Point(goal.X, goal.Y), TravelMode.Car, path)) yield return f;
            if (path.Count < 2)
            {
                Found(BotSeverity.Note, "noroute", $"{road.X:0}, {road.Y:0} > {goal.X:0}, {goal.Y:0}");
                continue;
            }
            var first = path[Math.Min(2, path.Count - 1)];
            var car = _session.Vehicles.Spawn("koopman", road.X, road.Y, Math.Atan2(first.Y - road.Y, first.X - road.X));
            foreach (var f in Wait(0.3)) yield return f;
            Enter(car);
            foreach (var f in Wait(1)) yield return f;
            if (MyVehicle?.Id != car.Id)
            {
                Found(BotSeverity.Note, "noroute", $"instappen {road.X:0}, {road.Y:0}");
                continue;
            }
            // the first seventy seconds of the way and the arrival: enough to see town edge, road and country
            var until = _botClock + 70;
            foreach (var f in DriveAlong(car, path))
            {
                if (_botClock >= until) break;
                yield return f;
            }
            // nobody gets out of a moving car: without this stop every later leg is skipped
            ReleaseAll();
            for (var stopBy = _botClock + 10; _botClock < stopBy && Math.Abs(car.Speed) > 0.3;)
            {
                ReleaseDriving();
                Hold(car.Speed > 0 ? "vehicle_brake" : "vehicle_gas");
                yield return true;
            }
            ReleaseAll();
            Send(new ExitVehicle(Me));
            foreach (var f in Wait(1)) yield return f;
            foreach (var f in Jump(goal)) yield return f;
            foreach (var f in LookRound()) yield return f;
            Done("drive");
        }
    }

    private IEnumerable<bool> LookRound()
    {
        for (var i = 0; i < 4; i++)
        {
            _cameraYaw += Math.PI / 2;
            foreach (var f in Wait(2.5)) yield return f;
        }
    }

    // plans only what stands near: planning every building ever read fills the plan cache with the whole journey (#1919)
    private IEnumerable<Gde.Interiors.InteriorPlan?> PlansNearby(Gde.Game.Interiors.BuildingIndex buildings) =>
        buildings.All.Where(b => new WorldPos(b.Ring[0].X, b.Ring[0].Y).DistanceTo(Focus with { Height = 0 }) < 700)
            .Select(b => buildings.Plan(b.Id)).Where(p => p is not null && p.Door.DistanceTo(Focus) < 600);

    // a few kinds of building and the halls, seen from inside
    private IEnumerable<bool> Visits()
    {
        if (Guest) yield break;
        var buildings = _session.InteriorSurroundings.Buildings;
        var kinds = new List<string>();
        foreach (var place in new[] { new WorldPos(190, 30), new WorldPos(66, 800) })
        {
            foreach (var f in Jump(place)) yield return f;
            var near = PlansNearby(buildings)
                .Select(p => p!.Key).Distinct().Order().Where(k => !kinds.Contains(k)).Take(6).ToList();
            foreach (var kind in near)
            {
                kinds.Add(kind);
                _botActivity = "binnen " + kind;
                foreach (var f in Jump(place)) yield return f;
                GoInside(kind);
                foreach (var f in Settle()) yield return f;
                foreach (var f in LookRound()) yield return f;
                Done("walk");
            }
        }
        foreach (var hall in buildings.Halls.All.Take(6))
        {
            _botActivity = "hal " + hall.Id;
            GoInside("hall/" + hall.Id);
            foreach (var f in Settle()) yield return f;
            foreach (var f in LookRound()) yield return f;
            Done("walk");
        }
    }

    private IEnumerable<bool> Missions()
    {
        if (Guest) yield break;
        var content = _session.StoryContent;
        var all = content.Steps.Where(s => s.Kind == StepKind.Mission && s.Built && s.Start is not null).ToList();
        var count = (int)Number(_botArgs, "--playbot-steps", 30);
        var chosen = count <= 0 || count >= all.Count ? all : Enumerable.Range(0, count).Select(i => all[i * all.Count / count]).ToList();
        var guide = new StoryGuide();
        foreach (var step in chosen.OrderBy(s => s.Side).ThenBy(s => content.IndexOf(s.Id)))
        {
            _botActivity = T("playbot.activity.mission") + " " + step.Id;
            if (_session.Story.IsDone(Me, step.Id)) continue;
            // everything before it on the main line counts as played
            foreach (var earlier in content.Steps.Take(content.IndexOf(step.Id)))
                if (!step.Side) _session.Story.MarkDone(Me, earlier.Id);
            foreach (var needed in step.Requires)
                if (needed.StartsWith("done:", StringComparison.Ordinal)) _session.Story.MarkDone(Me, needed["done:".Length..]);
                else if (needed == "night") Send(new ProposeTimeSkipCommand(Me, SkipKind.Wait, 23));
                else if (needed == StoryFacts.HeistGearFact) Send(new BuySetCommand(Me, _session.Wardrobe.HeroOf(Me).Id() + ":incognito"));
                else if (needed == "owns:bike") Send(new BuyCommand(Me, "fietsen", "omafiets"));
            if (step.Optional && !step.Side) Send(new PickStoryStep(Me, step.Id));
            foreach (var f in Jump(new WorldPos(step.Start!.X, step.Start.Y))) yield return f;
            _botEvents.Clear();
            foreach (var f in Wait(0.5)) yield return f;
            var startedAt = Focus;
            Send(new StartMission(Me, step.Id));
            foreach (var f in Wait(2)) yield return f;
            if (_session.Story.MissionOf(Me)?.Step.Id != step.Id && !_session.Story.IsDone(Me, step.Id))
            {
                Found(BotSeverity.Fault, "mission", $"{step.Id} op {startedAt.X:0}, {startedAt.Y:0} (start {step.Start.X:0}, {step.Start.Y:0}, straal {step.Start.Radius:0}) {_session.Story.Missing(Me)} {string.Join("; ", _botEvents.Distinct())}");
                continue;
            }
            Done("story");
            // through the opening lines, then a stretch towards what the mission points at
            foreach (var f in Wait(3)) yield return f;
            if (_session.StoryWorld.Describe(Me, _session.Simulation.TickCount, guide, Focus))
            {
                var goal = guide.Target ?? (guide.Spots.Count > 0 ? new WorldPos(guide.Spots[0].X, guide.Spots[0].Y) : null);
                if (goal is { } to && MyVehicle is null && Square(to.X - FocusX, to.Y - FocusY) < 200 * 200)
                    foreach (var f in WalkTo(to, 5)) yield return f;
            }
            foreach (var f in Wait(2)) yield return f;
            CloseScreens();
            Send(new LeaveMission(Me));
            foreach (var f in Wait(1)) yield return f;
            _session.Story.MarkDone(Me, step.Id);
        }
    }

    private IEnumerable<bool> Jobs()
    {
        if (Guest) yield break;
        // every job, also the ones the story opens later
        _session.Cheating.AllOpen = true;
        var only = _botArgs.GetValueOrDefault("--playbot-job")?.Split(',');
        // a list in --playbot-job is followed as written, so that one job can be taken twice in a row
        var picked = only?.Select(id => (Id: id, Job: _session.SideJobs.Data.Jobs[id])) ?? _session.SideJobs.Data.Jobs.Select(j => (Id: j.Key, Job: j.Value));
        foreach (var (id, job) in picked)
        {
            _botActivity = T("playbot.activity.job") + " " + id;
            if (job.Night) Send(new ProposeTimeSkipCommand(Me, SkipKind.Wait, 23));
            else Send(new ProposeTimeSkipCommand(Me, SkipKind.Wait, 11));
            // random keys near a mission start take up a mission, and a mission stops every job
            if (_session.Story.MissionOf(Me) is not null) Send(new LeaveMission(Me));
            foreach (var f in Jump(job.Start)) yield return f;
            _botEvents.Clear();
            var before = _session.Simulation.TickCount;
            Send(new StartJobCommand(Me, id));
            foreach (var f in Wait(2)) yield return f;
            Done("jobs");
            if (_session.SideJobs.RunOf(Me) is null)
            {
                Found(BotSeverity.Warning, "job",
                    $"{id}: {string.Join("; ", _botEvents.Distinct())} stars={_session.Police.Status(Me).Stars} shift={_session.Economy.Jobs.JobOf(Me)} ticks={_session.Simulation.TickCount - before} title={_hud?.Title}");
                continue;
            }
            foreach (var f in Mash(8)) yield return f;
            CloseScreens();
            Send(new StopJobCommand(Me));
            foreach (var f in Wait(1)) yield return f;
        }
    }

    private IEnumerable<bool> Games()
    {
        if (Guest) yield break;
        _session.Cheating.AllOpen = true;
        Send(new ProposeTimeSkipCommand(Me, SkipKind.Wait, 13));
        foreach (var activity in _session.Activities.Data.All)
        {
            _botActivity = T("playbot.activity.outing") + " " + activity.Id;
            if (_activities?.SpotOf(activity.Id) is not { } spot)
            {
                Found(BotSeverity.Note, "activity", activity.Id + ": " + T("playbot.detail.nospot"));
                continue;
            }
            if (_session.Story.MissionOf(Me) is not null) Send(new LeaveMission(Me));
            foreach (var f in Jump(spot)) yield return f;
            _botEvents.Clear();
            _activities!.Start(activity.Id);
            foreach (var f in Wait(2)) yield return f;
            Done("activities");
            if (_session.Activities.RunOf(Me) is null) Found(BotSeverity.Note, "activity", $"{activity.Id} {string.Join("; ", _botEvents.Distinct())}");
            else foreach (var f in Mash(6)) yield return f;
            CloseScreens();
            Send(new QuitActivity(Me));
            foreach (var f in Wait(0.5)) yield return f;
        }
    }

    // the keys a job or game listens to, in any order
    private IEnumerable<bool> Mash(double seconds)
    {
        Key[] keys = [Key.E, Key.F, Key.Space, Key.Key1, Key.Key2, Key.Key3, Key.W, Key.A, Key.S, Key.D, Key.Tab];
        for (var until = _botClock + seconds; _botClock < until;)
        {
            var key = keys[_botChoice.Next(keys.Length)];
            BotKey(key, true);
            foreach (var f in Wait(0.1 + _botChoice.NextDouble() * 0.3)) yield return f;
            BotKey(key, false);
            yield return true;
        }
    }

    private IEnumerable<bool> ScreenTour()
    {
        var screens = BotScreens.Concat(Enumerable.Range(0, 8).Select(i => "menu:" + i))
            .Concat(_session.Economy.Catalog.Shops.Keys.Select(s => "counter:" + s)).ToList();
        foreach (var screen in screens)
        {
            // hosting and a vote are for the session runs; a mugging changes nothing to look at
            if (screen is "keep" or "mugging" || Guest && screen is "door" or "cyclist") continue;
            _botActivity = T("playbot.activity.screen") + " " + screen;
            CloseScreens();
            if (!_ready) foreach (var f in Settle()) yield return f;
            OpenScreen(screen);
            foreach (var f in Wait(0.4)) yield return f;
            for (var i = 0; i < 4 && _hud?.Title is null; i++)
            {
                BotClick(_botChoice);
                foreach (var f in Wait(0.2)) yield return f;
            }
            BotKey(Key.Escape, true);
            yield return true;
            BotKey(Key.Escape, false);
            foreach (var f in Wait(0.2)) yield return f;
            // back from the title screen, if a button led there
            for (var i = 0; i < 40 && _hud?.Title is not null; i++)
            {
                BotClick(_botChoice);
                foreach (var f in Wait(0.5)) yield return f;
            }
            Done("menus");
        }
    }

    private IEnumerable<bool> Fuzz()
    {
        var seconds = Number(_botArgs, "--playbot-fuzz", 90);
        _botActivity = T("playbot.done.fuzz");
        _bot = new Random(_botChoice.Next());
        _botSeconds = double.MaxValue;
        // the random bot runs from _Process and names what it does in the log
        foreach (var f in Wait(seconds)) yield return f;
        _bot = null;
        ReleaseAll();
        Done("fuzz", (int)seconds);
    }
}
