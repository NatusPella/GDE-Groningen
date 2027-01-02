using System.Text.Json;
using Gde.Core;
using Gde.Game.Ui;
using Gde.Net;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game.Multiplayer.Test;

/// <summary>
/// Two headless processes on this machine:
/// <c>godot --headless --path src/Gde.Game res://Multiplayer/Test/LanTest.tscn -- --role=host|guest --dir=tmp --world=dir [--data=dir] [--by=address|internet]</c>.
/// For --by=internet set GDE_BROKERS and GDE_STUN to stand-ins on this machine; never the public ones.
/// The guest joins, drives, and takes over when the host leaves. Exit code 0 means passed.
/// --scenario=load with host, guest and third: the guest proposes loading a game of its own and the host votes; --shot=file.png of that question
/// needs a host with a window (put it off screen).
/// For a restart of a guest: one --role=keep, and --role=visit twice after each other; a visit ends without a word.
/// </summary>
public partial class LanTest : Node
{
    private GameSession _session = null!;
    private LanGame _lan = null!;
    private readonly List<IEvent> _events = [];
    private Dictionary<string, string> _args = [];
    private double _time, _phaseTime, _accumulator;
    private int _phase;
    private WorldPos _start;
    private VotePanel _votes = null!;
    private bool _voted, _staged, _split, _asked;
    private VoteOutcome? _outcome;
    private bool _hosting;
    private double _patience;

    public override void _Ready()
    {
        Engine.MaxFps = 60;
        MouseGrab.Install(this);
        _args = OS.GetCmdlineUserArgs().Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a.Length > 1 ? a[1] : "");
        _hosting = _args["--role"] == "host";
        // a slow machine needs longer for two clients and a server that restarts
        _patience = _args.GetValueOrDefault("--scenario") switch { "dedicated" => 300, "three" or "keep" or "load" => 150, _ => 60 };
        var world = _args["--world"];
        _session = new GameSession(world, GamePaths.DataSource(), Path.Combine(_args["--dir"], "saves-" + _args["--role"]));
        _lan = new LanGame(_session, world, new PlayerId(1)) { Seats = new SeatStore(Path.Combine(_args["--dir"], "gde-seats-" + _args["--role"] + ".json")) };
        _hosting |= _args["--role"] == "keep";
        var internet = _args.GetValueOrDefault("--by") == "internet";
        if (internet)
        {
            if (!Check(_lan.Config.Brokers.All(b => b.IsLoopback) && _lan.Config.StunServers.All(s => s.StartsWith("127.0.0.1:")), "only stand-ins on this machine")) return;
            _lan.Consent = new Gde.Net.Online.OnlineConsent(Path.Combine(_args["--dir"], "consent-" + _args["--role"]));
            Check(!_lan.HostOnline("Te vroeg") && !_lan.Online, "nothing opens without consent");
            _lan.Consent.Give();
            _lan.SameNetworkFirst = false;
        }
        var texts = Texts.Load();
        AddChild(_votes = new VotePanel(_lan, texts));
        var pages = new Dictionary<string, Func<Control>>();
        MultiplayerPages.Register(pages, _lan, texts);
        foreach (var page in pages.Values) AddChild(page());
        if (!_hosting) return;

        var data = _args.GetValueOrDefault("--data") ?? world;
        var manifest = JsonSerializer.Deserialize<BakedManifest>(File.ReadAllText(Path.Combine(data, "manifest.json")))!;
        var (x, y) = new RoutePath(manifest.Route).At(0);
        _session.Simulation.Join(new PlayerId(1), "");
        _session.Simulation.Enqueue(new MoveCommand(new PlayerId(1), new WorldPos(x, y), 0));
        Check(internet ? _lan.HostOnline("Gastvrouw") : _lan.Host("Gastvrouw"), "host opens");
        if (!internet) Publish();
    }

    // moved into place whole: the guest must not read a half written code
    private void Publish()
    {
        File.WriteAllText(Signal("code.tmp"), _lan.RoomCode);
        File.Move(Signal("code.tmp"), Signal("code"));
    }

    private string Signal(string name) => Path.Combine(_args["--dir"], name);

    public override void _Process(double delta)
    {
        _time += delta;
        _phaseTime += delta;
        _lan.Update(delta);
        _accumulator = Math.Min(_accumulator + delta, 0.25);
        while (_accumulator >= Simulation.TickSeconds)
        {
            _accumulator -= Simulation.TickSeconds;
            Drive();
            _lan.Tick();
        }
        if (_time > _patience) Fail($"timeout in phase {_phase}, {_lan.Role}, {_lan.Message?.Id}{Seat()}");
        else if (Three) ThreeSides();
        else if (Loading) LoadSides();
        else if (_args["--role"] == "keep") Keep();
        else if (_args["--role"] == "visit") Visit();
        else if (_hosting) Host();
        else Guest();
    }

    // what a driving step that never ends looked like
    private string Seat()
    {
        if (_hosting || _lan.Guest is not { } guest) return "";
        var seated = guest.TryGetMyVehicle(out var mine);
        return $", vote {_outcome?.ToString() ?? "none"}, seated {seated}, {(seated ? mine.Position.DistanceTo(_start) : 0):0.0} m, {mine.Speed:0.0} m/s";
    }

    private void Next(string what)
    {
        GD.Print($"{_args["--role"]}: {what}");
        _phase++;
        _phaseTime = 0;
    }

    private bool Check(bool ok, string what)
    {
        if (!ok) Fail(what);
        return ok;
    }

    private void Fail(string what)
    {
        GD.PrintErr($"FAIL {_args["--role"]}: {what}");
        Finish(1);
    }

    private void Finish(int code)
    {
        SetProcess(false);
        _lan.Leave();
        GetTree().Quit(code);
    }

    // the host of the restart test: after the second visit there is still one seat for the guest
    private void Keep()
    {
        if (!File.Exists(Signal("seat2"))) return;
        var (first, second) = (File.ReadAllText(Signal("seat1")), File.ReadAllText(Signal("seat2")));
        if (!Check(first == second && _session.Simulation.Players.Count == 2, $"seats {first} and {second}, {_session.Simulation.Players.Count} players")) return;
        GD.Print("PASS keep");
        Finish(0);
    }

    private void Visit()
    {
        if (_phase == 0)
        {
            if (!File.Exists(Signal("code")) || _phaseTime < 0.5) return;
            Check(_lan.Join(File.ReadAllText(Signal("code")), "Gast"), "join starts");
            Next("joining");
        }
        else if (_lan.Guest is { } guest && guest.TryGetMe(out _) && _phaseTime > 3)
        {
            var number = File.Exists(Signal("seat1")) ? "seat2" : "seat1";
            File.WriteAllText(Signal(number + ".tmp"), _lan.Me.Value.ToString());
            File.Move(Signal(number + ".tmp"), Signal(number));
            GD.Print($"PASS visit as player {_lan.Me.Value}");
            // no goodbye: this is a program that was closed or crashed
            SetProcess(false);
            GetTree().Quit(0);
        }
    }

    private void Host()
    {
        if (_lan.OverInternet && _lan.Message?.Id == "multiplayer.hosting_online" && !File.Exists(Signal("code"))) Publish();
        if (!_staged && _session.Simulation.Players.Count == 2 && _session.Simulation.Find(new PlayerId(2)) is { Position: var at } && at != default)
        {
            // something for the guest to see: an ambulance call, a street scene and a ping
            _staged = true;
            // a storm, so that the guest can show it gets the host's weather
            _session.Weather.Forced = Gde.Environment.WeatherKind.Onweer;
            _session.Simulation.Publish(new Gde.Services.IncidentReported(Gde.Services.ServiceKind.Ambulance, at, new TextKey("services.call.medical")));
            var scene = _session.Services.Scenes.Start(0, new WorldPos(at.X + 8, at.Y), 0, _lan.Me, new SimContext(_session.Simulation),
                _session.Simulation.TickCount * Simulation.TickSeconds);
            Check(scene != 0, "the host put a scene down");
        }
        switch (_phase)
        {
            // story groups: the guest goes its own way, anybody may ask it back, and it says yes
            case 0 when !_asked && _session.Simulation.Players.Count == 2 && !_session.Groups.Together(_lan.Me, new PlayerId(2)):
                _asked = true;
                _lan.Submit(new Gde.Story.InviteToGroup(_lan.Me, new PlayerId(2)));
                GD.Print("host: the guest plays its own story, asking it back");
                break;
            case 0 when _asked && _session.Groups.Together(_lan.Me, new PlayerId(2)) && _phaseTime > 8:
                _lan.Submit(new StartParticipationCommand(_lan.Me, "test"));
                Next("guest joined");
                break;
            case 1 when File.Exists(Signal("drove")):
                Check(_session.Vehicles.VehicleOf(new PlayerId(2)) is not null, "host has the guest in a vehicle");
                _lan.Leave();
                Next("leaving, handing over");
                break;
            case 2 when !_lan.Online:
                GD.Print("PASS host");
                Finish(0);
                break;
        }
    }

    private void Drive()
    {
        if (_hosting || Loading || _args.GetValueOrDefault("--scenario") == "dedicated" || _lan.Guest is not { } guest || !guest.TryGetMe(out var me)) return;
        var seated = guest.TryGetMyVehicle(out var mine);
        _lan.Submit(new MoveCommand(_lan.Me, seated ? mine.Position : me.Position, me.Heading));
        if (seated && _phase == 2) _lan.Submit(new DriveCommand(_lan.Me, Throttle: 1));
    }

    private void Guest()
    {
        if (_phase == 0)
        {
            if (!File.Exists(Signal("code")) || _phaseTime < 0.5) return;
            var code = File.ReadAllText(Signal("code"));
            Check(_args.GetValueOrDefault("--by") == "address" ? _lan.JoinAddress("127.0.0.1", code, "Gast") : _lan.Join(code, "Gast"), "join starts");
            Next("joining");
            return;
        }
        if (_phase == 3 && _lan.Role == LanRole.Hosting) Next("took over");
        if (_phase >= 4)
        {
            if (_lan.Role != LanRole.Hosting || _phaseTime < 2) return;
            GD.Print($"after takeover: tick {_session.Simulation.TickCount}, {_session.Traffic.Vehicles.Length} traffic");
            var car = _session.Vehicles.VehicleOf(_lan.Me);
            if (!Check(car is not null && _session.Traffic.Vehicles.Length > 0, "vehicle and traffic survive the takeover")) return;
            Check(_session.Simulation.TickCount > 0 && _session.Simulation.Find(new PlayerId(1))!.Connected == false, "old host is gone");
            GD.Print("PASS guest");
            Finish(0);
            return;
        }
        if (_lan.Guest is not { } guest) return;
        _events.Clear();
        _lan.DrainEvents(_events);
        // the panel heard them through LanGame; answer the group's question like the player would
        if (!_voted && _events.OfType<VoteOpened>().Any())
        {
            _voted = true;
            _votes.Answer(true);
        }
        foreach (var refused in _events.OfType<VehicleRefused>())
            if (refused.Player == _lan.Me) GD.Print($"guest: refused, {refused.Reason.Id}");
        if (!_split && _phase == 1 && _lan.Role == LanRole.Guest && guest.TryGetMe(out _))
        {
            _split = true;
            _lan.Submit(new Gde.Story.GoOwnStory(_lan.Me));
        }
        // the question is on the panel: J
        if (_events.OfType<Gde.Story.GroupInvited>().Any(i => i.Player == _lan.Me))
        {
            _votes.Answer(true);
            GD.Print("guest: said yes to playing together");
        }
        _outcome ??= _events.OfType<VoteResolved>().FirstOrDefault()?.Outcome;
        switch (_phase)
        {
            // the living world reaches a guest with the shared save, once a second: on a busy machine that is later than 3 s
            case 1 when guest.TryGetMe(out var me) && _phaseTime > 3 && (_lan.Session.Services.Scenes.Scenes.Length > 0
                    && _lan.Session.Weather.In(Gde.Environment.Region.Stad).Rain > 0.4 || _phaseTime > 30):
                _start = me.Position;
                int traffic = guest.Count("traffic"), walkers = guest.Count("walkers"), vehicles = guest.Count("vehicles");
                GD.Print($"guest sees {traffic} traffic, {walkers} walkers, {vehicles} vehicles");
                if (!Check(traffic > 0 && walkers > 0 && vehicles > 0, "world replicated")) return;
                Check(guest.TryGetStatus(out var status) && status.Money > 0 && status.Title.Length > 0, "status replicated");
                if (!Check(guest.TryGetVehicleNear(me.Position.X + 2.5, me.Position.Y, out var near), "car for the newcomer")) return;
                Check(_lan.NameOf(new PlayerId(1)) == "Gastvrouw", "names replicated");
                // the name above the other player is in their colour, not in the number of that colour (black on black)
                var others = new RemotePlayers { Colours = _session.Colours };
                AddChild(others);
                others.Show(_lan, 0, 0);
                var name = others.GetChildren().OfType<Label3D>().FirstOrDefault();
                if (!Check(name is not null && name.Modulate == PlayerShapes.Colour(_session.Colours, new PlayerId(1)), "name in the player's colour")) return;
                others.QueueFree();
                var services = _lan.Session.Services;
                var walking = new Gde.Pedestrians.PedestrianView[512];
                var drawn = guest.CopyWalkers(walking);
                GD.Print($"guest has {services.Emergency.Units.Length} service vehicles, {services.Scenes.Scenes.Length} street scenes, {drawn} walkers to draw");
                if (!Check(services.Emergency.Units.Length > 0 && services.Scenes.Scenes.Length > 0 && drawn > 0, "living world mirrored")) return;
                var sky = _lan.Session.Weather.In(Gde.Environment.Region.Stad);
                var carried = walking.Take(drawn).Count(w => w.Gear != Gde.Pedestrians.Gear.None);
                GD.Print($"guest weather: rain {sky.Rain:0.00}, wet {sky.Wet:0.00}, pool {sky.Pool:0.00}; {carried} walkers with gear");
                if (!Check(sky.Rain > 0.4 && sky.Wet > 0.05 && carried > 0, "weather and clothing of the host")) return;
                // the screens read the local simulation: it must show the own wallet, not an empty one
                Check(_lan.Session.Economy.Wallet.Balance(_lan.Me) == status!.Money, "own state shared");
                GD.Print($"guest enters {near.Spec} {near.Position.DistanceTo(me.Position):0.0} m away");
                _lan.Submit(new EnterVehicle(_lan.Me, near.Id));
                Next("entering");
                break;
            case 2 when _outcome == VoteOutcome.Yes && guest.TryGetMyVehicle(out var mine) && mine.Position.DistanceTo(_start) > 8:
                File.WriteAllText(Signal("drove"), "");
                Next($"drove {mine.Position.DistanceTo(_start):0} m");
                break;
        }
    }
}
