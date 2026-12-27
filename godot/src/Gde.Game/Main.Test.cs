using System.Globalization;
using Gde.Environment;
using Gde.Saving;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Driving the game from the command line, to check it on screen: --shots=dir with --shot-at=seconds,... ;
/// --demo holds the throttle; --press=Key@seconds,... presses keys; --open=screen@seconds,... opens a screen
/// (menu:tab/part, sheet:closet|barber|clothes|business|farm|career|album|errands|pets, counter:shop or counter:garage, rebind, map, door, host, vote, wanted:stars, mugging, activity:padel); --at=x,y starts on foot there; --cam=x,y,up,yaw,pitch holds the camera; --hour=h moves the
/// clock; --goto=x,y drives the route there by itself; --hud shows the HUD without input; --no-films finishes story scenes unseen.
/// </summary>
public partial class Main
{
    private string? _shots;
    private bool _demo, _noFilms, _title;
    private double[] _shotAt = [3, 11, 19, 28];
    private readonly List<(double At, Key Key)> _presses = [];
    private int _shot, _press, _open;
    private readonly List<(double At, string Screen)> _opens = [];
    private Task<IReadOnlyList<Point>?>? _goto;
    private Key? _releaseKey;

    // --cam=x,y,height,yaw,pitch holds the camera there (degrees, yaw 0 looks towards +y), for pictures of the world
    private double[]? _cam;

    private bool TestCamera()
    {
        if (_cam is not [var x, var y, var up, var yaw, var pitch]) return false;
        var at = Scene(x, y, _session.World.GroundHeight(x, y) + up);
        var (a, p) = (yaw * Math.PI / 180, pitch * Math.PI / 180);
        _camera.Position = at;
        _camera.LookAt(at + new Vector3((float)(Math.Sin(a) * Math.Cos(p)), (float)-Math.Sin(p), (float)(Math.Cos(a) * Math.Cos(p))));
        _camera.Fov = 70;
        // only the world in the picture
        (_car.Visible, _walker.Visible) = (false, false);
        foreach (var layer in GetChildren().OfType<CanvasLayer>()) layer.Visible = false;
        return true;
    }

    private void ReadTestArguments(Dictionary<string, string> args)
    {
        _shots = args.GetValueOrDefault("--shots");
        if (args.TryGetValue("--cam", out var cam))
            _cam = [.. cam.Split(',').Select(v => double.Parse(v, CultureInfo.InvariantCulture))];
        // --demo plays as if the throttle is held, to check the real game path in a screenshot run
        _demo = args.ContainsKey("--demo");
        _noFilms = args.ContainsKey("--no-films");
        _title = args.ContainsKey("--title") || args.Keys.All(k => k is "--data" or "--world" or "--quality");
        if (args.TryGetValue("--shot-at", out var times))
            _shotAt = [.. times.Split(',').Select(t => double.Parse(t, CultureInfo.InvariantCulture))];
        foreach (var press in args.GetValueOrDefault("--press")?.Split(',') ?? [])
        {
            var parts = press.Split('@');
            _presses.Add((double.Parse(parts[1], CultureInfo.InvariantCulture), Enum.Parse<Key>(parts[0], true)));
        }
        _presses.Sort((a, b) => a.At.CompareTo(b.At));
        foreach (var open in args.GetValueOrDefault("--open")?.Split(',') ?? [])
        {
            var parts = open.Split('@');
            _opens.Add((double.Parse(parts[1], CultureInfo.InvariantCulture), parts[0]));
        }
        _opens.Sort((a, b) => a.At.CompareTo(b.At));
    }

    private void SetupStart(Dictionary<string, string> args)
    {
        if (args.TryGetValue("--hour", out var hour))
            _session.Simulation.Enqueue(new ProposeTimeSkipCommand(Me, SkipKind.Wait, double.Parse(hour, CultureInfo.InvariantCulture)));
        if (args.TryGetValue("--import", out var file))
            _session.Simulation.Enqueue(new ImportGameCommand(Me, File.ReadAllText(file)));
        if (ArgumentPosition(args, "--goto") is { } to)
        {
            var (x, y) = (_x, _y);
            _goto = _session.ProvinceRoutes.ContinueWith(router =>
                router.Result.Find(new Point(x, y), new Point(to.X, to.Y), Gde.World.TravelMode.Car)?.Points);
        }
    }

    private void RunTest()
    {
        if (_goto is { IsCompleted: true })
        {
            if (_goto.IsFaulted || _goto.Result is not { Count: > 1 } points) GD.PushError("no route to the goal");
            else (_route, _travelled) = (new RoutePath([.. points.Select(p => new[] { p.X, p.Y })]), 0);
            _goto = null;
        }
        if (_releaseKey is { } released)
        {
            Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = released, Keycode = released, Pressed = false });
            _releaseKey = null;
        }
        if (_press < _presses.Count && _elapsed >= _presses[_press].At)
        {
            var key = _presses[_press++].Key;
            Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = key, Keycode = key, Pressed = true });
            _releaseKey = key;
        }
        if (_open < _opens.Count && _elapsed >= _opens[_open].At) OpenScreen(_opens[_open++].Screen);
        if (_shots is null || _shot >= _shotAt.Length || _elapsed < _shotAt[_shot]) return;
        Directory.CreateDirectory(_shots);
        GetViewport().GetTexture().GetImage().SavePng(Path.Combine(_shots, $"shot-{_shot}.png"));
        GD.Print($"shot {_shot} at {_elapsed:0} s: {FocusX:0},{FocusY:0} h {FocusZ:0.0}, {Engine.GetFramesPerSecond()} fps, {_streamer.LoadedTiles} tiles, {_session.Clock.Hour:0.0} h");
        if (++_shot >= _shotAt.Length) Quit();
    }

    private void OpenScreen(string screen)
    {
        var parts = screen.Split(':', 2);
        var name = parts.Length > 1 ? parts[1] : "";
        _sheet?.Close();
        _counter.Close();
        _hud!.SetMenu(false);
        _rebind?.EmitClosed();
        switch (parts[0])
        {
            case "menu":
                var path = name.Split('/');
                _hud.OpenMenu(path[0], path.Length > 1 ? path[1] : null);
                break;
            case "sheet":
                Open(name switch
                {
                    "closet" => _closetPages, "barber" => _barberPages, "clothes" => _clothesPages, "business" => _businessPages,
                    "farm" => _farmPages, "career" => _careerPages, "pets" => _petPages, "errands" => _errandPages, "journal" => _journal, "failed" => _failPages, _ => _achievementPages,
                });
                break;
            case "counter": OpenCounter(name == "garage" ? null : name); break;
            case "rebind": Rebind(); break;
            case "map": _nav!.OpenMap(); break;
            case "activity":
                if (_activities!.SpotOf(name) is { } spot) Relocate(spot);
                _activities.Start(name);
                break;
            case "door": GoToDoor(); break;
            case "wheel": _wheel.Show(WheelItems()); break;
            case "photo": TakePhoto(); break;
            // a cyclist thrown off a few metres ahead, to see the fall
            case "cyclist":
                var ahead = new Gde.Core.WorldPos(FocusX + Math.Sin(_cameraYaw) * 6, FocusY + Math.Cos(_cameraYaw) * 6, FocusZ);
                HandleMoves(new Gde.Combat.CyclistDown(1, ahead, 0, Math.PI / 2 - _cameraYaw, 5, 9, false, Me, 3));
                break;
            case "wanted": _session.Simulation.Publish(new Gde.Story.StoryWanted(Me, int.Parse(name))); break;
            case "mugging": _session.Muggings.Force(Me); break;
            case "host": _lan!.Host("Tester"); break;
            // a second seat and a question, to see the panel with nobody else around
            case "vote": _lan!.Session.Simulation.Publish(new Gde.Net.VoteOpened(1, Gde.Net.VoteKind.Group, new(2), default, "travel:w", 30)); break;
        }
    }

    // to the nearest door that can be broken open
    private void GoToDoor()
    {
        var buildings = _session.InteriorSurroundings.Buildings;
        var near = new List<long>();
        buildings.Near(FocusX, FocusY, near);
        var plan = near.Select(buildings.Plan).Where(p => p is not null && _session.Interiors.CanBurgle(Me, p))
            .MinBy(p => p!.Door.DistanceTo(Focus));
        if (plan is not null) Relocate(plan.Door);
    }
}
