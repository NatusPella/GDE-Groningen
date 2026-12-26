using System.Globalization;
using Gde.Environment;
using Gde.Saving;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Driving the game from the command line, to check it on screen: --shots=dir with --shot-at=seconds,... ;
/// --demo holds the throttle; --press=Key@seconds,... presses keys; --at=x,y starts on foot there; --hour=h moves the
/// clock; --goto=x,y drives the route there by itself; --hud shows the HUD without input; --no-films finishes story scenes unseen.
/// </summary>
public partial class Main
{
    private string? _shots;
    private bool _demo, _noFilms, _title;
    private double[] _shotAt = [3, 11, 19, 28];
    private readonly List<(double At, Key Key)> _presses = [];
    private int _shot, _press;
    private Task<IReadOnlyList<Point>?>? _goto;
    private Key? _releaseKey;

    private void ReadTestArguments(Dictionary<string, string> args)
    {
        _shots = args.GetValueOrDefault("--shots");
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
        if (_shots is null || _shot >= _shotAt.Length || _elapsed < _shotAt[_shot]) return;
        Directory.CreateDirectory(_shots);
        GetViewport().GetTexture().GetImage().SavePng(Path.Combine(_shots, $"shot-{_shot}.png"));
        GD.Print($"shot {_shot} at {_elapsed:0} s: {FocusX:0},{FocusY:0} h {FocusZ:0.0}, {Engine.GetFramesPerSecond()} fps, {_streamer.LoadedTiles} tiles, {_session.Clock.Hour:0.0} h");
        if (++_shot >= _shotAt.Length) Quit();
    }
}
