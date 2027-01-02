using Gde.Core;
using System.Globalization;
using Gde.Environment;
using Gde.Saving;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Driving the game from the command line, to check it on screen: --shots=dir with --shot-at=seconds,... ;
/// --demo holds the throttle; --press=Key@seconds,... presses keys; --tap=x/y@seconds+seconds,... puts a finger there
/// (in the units of the screen, as long as the second number) for a run with --touch; --open=screen@seconds,... opens a screen
/// (visit:plan and room:name show a home or a room of the story, inside:kind or inside:hall/id walks into a building)
/// (words:name, press:text, quit, menu:tab/part or menu:number, sheet:closet|barber|clothes|business|farm|career|album|errands|pets|help|playlists|cheats, counter:shop or counter:garage, rebind, map, door, host, vote, wanted:stars, mugging, activity:padel); --at=x,y starts on foot there; --eye=x,y,h with --look=x,y,h looks from a camera of its own; --hour=h moves the
/// clock; --hero=tessa plays them as Tessa; --film=id,... with --shots saves every shot of those films (the middle of it), --film-shots=n only n of each,
/// spread over the film; --yaw=radians turns the camera (0 is north, clockwise);
/// --cam=x,y,up,yaw,pitch holds the camera;
/// --figures=file.png draws the sheet of Tammo and Tessa (Main.Figures.cs);
/// --goto=x,y drives the route there by itself; --hud shows the HUD without input; --no-films finishes story scenes unseen;
/// --face=x,y turns the camera that way, --fov=degrees zooms, --pitch=radians tilts, --close-crossings keeps every level crossing shut;
/// --day=n the calendar day, --clock=h sets the clock after the start, --weather=kind holds the sky, --watch=a mount, dog,
/// doing or prop follows the first such thing of the outdoor life;
/// --riders=dir the sheets of the riders and the beards and the time of a crowd of cyclists (Main.Riders.cs).
/// </summary>
public partial class Main
{
    private string? _shots;
    private Queue<string> _films = new();
    private Gde.Cutscenes.CutsceneDef? _madeFilm;
    private int _filmShot = -1, _filmFrames, _filmShots;
    private bool _demo, _noFilms, _title;
    private double? _wantedHour;
    private double _demoAfter;
    private double[] _shotAt = [3, 11, 19, 28];
    private readonly List<(double At, Key Key, double Hold)> _presses = [];
    private int _shot, _press, _open, _tap;
    private readonly List<(double At, Vector2 Where, double Hold)> _taps = [];
    private (double At, Vector2 Where)? _lift;
    private FrameStats? _frameCount;
    private readonly List<(double At, string Screen)> _opens = [];
    private Task<IReadOnlyList<Point>?>? _goto;
    private Key? _releaseKey;
    private double _releaseAt;
    private double[]? _eye, _look;
    private Camera3D? _closeUp;

    // --cam=x,y,height,yaw,pitch holds the camera there (degrees, yaw 0 looks towards +y), for pictures of the world
    private double[]? _cam;
    // several cameras separated by ';' give one picture each, in order, at the times of --shot-at
    private double[][] _cams = [];

    private bool TestCamera()
    {
        if (_cams.Length > 0) _cam = _cams[Math.Min(_shot, _cams.Length - 1)];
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

    // --sky-check prints how bright the top of every picture of --shots is
    private bool _skyCheck;

    private void ReadTestArguments(Dictionary<string, string> args)
    {
        _skyCheck = args.ContainsKey("--sky-check");
        _shots = args.GetValueOrDefault("--shots");
        ReadPointArguments(args);
        _figureSheet = args.GetValueOrDefault("--figures");
        _riderDir = args.GetValueOrDefault("--riders");
        _films = new(args.GetValueOrDefault("--film")?.Split(',') ?? []);
        _filmShots = int.Parse(args.GetValueOrDefault("--film-shots") ?? "0", CultureInfo.InvariantCulture);
        _outfit = args.GetValueOrDefault("--outfit");
        _asTessa = args.GetValueOrDefault("--hero") == "tessa";
        if (args.TryGetValue("--cam", out var cam))
            _cams = [.. cam.Split(';').Select(one => one.Split(',').Select(v => double.Parse(v, CultureInfo.InvariantCulture)).ToArray())];
        // --demo plays as if the throttle is held, to check the real game path in a screenshot run
        _demo = args.ContainsKey("--demo");
        // --demo-after=seconds: throttle only from then on, so a press can first get into a car
        if (args.TryGetValue("--demo-after", out var later)) _demoAfter = double.Parse(later, CultureInfo.InvariantCulture);
        _noFilms = args.ContainsKey("--no-films");
        _title = args.ContainsKey("--title") || args.Keys.All(k => k is "--data" or "--world" or "--quality" or "--load-report" or "--phone");
        _loadReport = args.ContainsKey("--load-report");
        if (args.TryGetValue("--shot-at", out var times))
            _shotAt = [.. times.Split(',').Select(t => double.Parse(t, CultureInfo.InvariantCulture))];
        foreach (var press in args.GetValueOrDefault("--press")?.Split(',') ?? [])
        {
            var parts = press.Split('@');
            // Key@seconds+seconds holds the key that long
            var when = parts[1].Split('+');
            _presses.Add((double.Parse(when[0], CultureInfo.InvariantCulture), Enum.Parse<Key>(parts[0], true),
                when.Length > 1 ? double.Parse(when[1], CultureInfo.InvariantCulture) : 0));
        }
        _presses.Sort((a, b) => a.At.CompareTo(b.At));
        foreach (var tap in args.GetValueOrDefault("--tap")?.Split(',') ?? [])
        {
            var parts = tap.Split('@', '/', '+');
            var n = parts.Select(v => double.Parse(v, CultureInfo.InvariantCulture)).ToArray();
            _taps.Add((n[2], new Vector2((float)n[0], (float)n[1]), n.Length > 3 ? n[3] : 0.3));
        }
        _taps.Sort((a, b) => a.At.CompareTo(b.At));
        static double[]? Triple(string? text) => text?.Split(',').Select(t => double.Parse(t, CultureInfo.InvariantCulture)).ToArray();
        (_eye, _look) = (Triple(args.GetValueOrDefault("--eye")), Triple(args.GetValueOrDefault("--look")));
        _lookoutArgument = args.GetValueOrDefault("--look-out");
        _watch = args.GetValueOrDefault("--watch");
        _noOutdoor = args.ContainsKey("--no-outdoor");
        _clockStage = args.TryGetValue("--clock", out var clock) ? double.Parse(clock, CultureInfo.InvariantCulture) : null;
        _opens.AddRange(Gde.Ui.ShotArguments.Opens(args.GetValueOrDefault("--open")));
    }

    private void SetupStart(Dictionary<string, string> args)
    {
        if (args.TryGetValue("--yaw", out var yaw)) _cameraYaw = double.Parse(yaw, CultureInfo.InvariantCulture);
        // asked for now, proposed once somebody is in the game to say yes (RunTest)
        if (args.TryGetValue("--hour", out var hour)) _wantedHour = double.Parse(hour, CultureInfo.InvariantCulture);
        if (args.TryGetValue("--day", out var day))
            _session.Clock.ImportDay(int.Parse(day, CultureInfo.InvariantCulture), new Gde.Core.SimContext(_session.Simulation));
        if (args.TryGetValue("--weather", out var sky))
            _session.Weather.Forced = Enum.Parse<WeatherKind>(sky, true);
        // --soak=wet,pool holds the streets this wet
        if (args.TryGetValue("--soak", out var soak))
        {
            var parts = soak.Split(',').Select(v => double.Parse(v, CultureInfo.InvariantCulture)).ToArray();
            _session.Weather.Soaked = (parts[0], parts[1]);
        }
        // to look at something from a chosen side: the direction of the camera as x,y of the map, its lens and its tilt
        if (ArgumentPosition(args, "--face") is { } face) _cameraYaw = Math.Atan2(face.X, face.Y);
        if (args.TryGetValue("--fov", out var fov)) _fov = float.Parse(fov, CultureInfo.InvariantCulture);
        if (args.TryGetValue("--pitch", out var pitch)) _cameraPitch = double.Parse(pitch, CultureInfo.InvariantCulture);
        if (args.ContainsKey("--close-crossings") && _session.Trains is { } held) held.HoldClosed = true;
        if (args.TryGetValue("--import", out var file))
            _session.Simulation.Enqueue(new ImportGameCommand(Me, File.ReadAllText(file)));
        if (ArgumentPosition(args, "--goto") is { } to)
        {
            var (x, y) = (_x, _y);
            _goto = _session.ProvinceRoutes.ContinueWith(router =>
                router.Result.Find(new Point(x, y), new Point(to.X, to.Y), Gde.World.TravelMode.Car)?.Points);
        }
    }

    private string? _watch;
    // for measuring what the outdoor life costs
    private bool _noOutdoor;
    private double? _clockStage;

    // stands next to the first of a kind of outdoor figure and looks at it
    private void Watch()
    {
        // implement:.../drive: the tractor rolls on by itself, so the discs turn and the sprayer sprays
        if (_towed is { } rolling)
        {
            var step = 2 * GetProcessDeltaTime();
            var (ox, oy) = (Math.Cos(rolling.Heading) * step, Math.Sin(rolling.Heading) * step);
            (rolling.X, rolling.Y) = (rolling.X + ox, rolling.Y + oy);
            if (_cam is { } c) (c[0], c[1]) = (c[0] + ox, c[1] + oy);
        }
        if (_watch == "crew") { WatchCrew(); return; }
        if (_watch is null || _clockStage is not null || _elapsed < 5 || _outdoor?.Current is not { } frame) return;
        (double X, double Y, double Heading)? found = null;
        foreach (var r in frame.Riders)
            if (r.Mount.ToString().Equals(_watch, StringComparison.OrdinalIgnoreCase)) { found = (r.X, r.Y, r.Heading); break; }
        if (_watch == "dog" && frame.Dogs.Count > 0) found = (frame.Dogs[0].X, frame.Dogs[0].Y, frame.Dogs[0].Heading);
        foreach (var p in frame.People)
            if (found is null && p.Doing.ToString().Equals(_watch, StringComparison.OrdinalIgnoreCase)) found = (p.X, p.Y, p.Heading);
        foreach (var p in frame.Props)
            if (found is null && p.Kind.ToString().Equals(_watch, StringComparison.OrdinalIgnoreCase)) found = (p.X, p.Y, p.Heading);
        if (found is not var (x, y, heading)) return;
        var (dx, dy) = (Math.Cos(heading), Math.Sin(heading));
        _cam = [x + dx * 6 - dy * 4, y + dy * 6 + dx * 4, 2.2, Math.Atan2(-dx * 6 + dy * 4, -dy * 6 - dx * 4) * 180 / Math.PI, 12];
    }

    private int _crewShot;
    private double _crewNext, _crewSeen = -1;
    private long _crewCar;

    // stands beside the first vehicle somebody gets out of or into and keeps taking pictures (crew-nn.png) until the run ends
    private void WatchCrew()
    {
        if (_elapsed < 3 || VehicleModels.VehicleDoorView.Latest is not var (pose, frame) || Engine.GetProcessFrames() - frame > 2)
        {
            // over: the next one is watched afresh
            if (_crewSeen >= 0 && _elapsed - _crewSeen > 2.5) (_crewSeen, _cam) = (-1, null);
            return;
        }
        var car = pose.Vehicle;
        if (_crewSeen < 0 || car.Id != _crewCar)
        {
            if (_crewSeen >= 0 && _elapsed - _crewSeen < 0.5) return;
            var at = car.ToWorld((car.Spec.Length * 0.65 + 2.5, pose.Door.Side * 5.0));
            var target = car.ToWorld((pose.Door.Along, pose.Door.Side * 1.0));
            // never from inside a house: as close as the view is free
            var floor = _session.World.GroundHeight(at.X, at.Y);
            var free = Unblocked(Scene(target.X, target.Y, floor + 1.0), Scene(at.X, at.Y, floor + 2.0));
            at = new Gde.Core.WorldPos(free.X + _originX, free.Z + _originY, at.Height);
            _cam = [at.X, at.Y, 2.0, Math.Atan2(target.X - at.X, target.Y - at.Y) * 180 / Math.PI, 8];
            (_crewCar, _crewNext) = (car.Id, _elapsed + 0.05);
        }
        _crewSeen = _elapsed;
        if (_shots is null || _elapsed < _crewNext || _crewShot >= 30) return;
        _crewNext = _elapsed + 0.2;
        SavePicture(Path.Combine(_shots, $"crew-{_crewShot++:00}.png"));
        GD.Print($"crew {_crewShot - 1} at {_elapsed:0.00} s: car {car.Id} {car.Spec.Id} {pose.Phase} {pose.Progress:0.00}");
        // whatever stands close enough to be in the same spot, so a picture with two cars in one can be traced
        void Near(string what, double x, double y)
        {
            var d = Math.Sqrt(Math.Pow(x - car.Position.X, 2) + Math.Pow(y - car.Position.Y, 2));
            if (d is > 0.3 and < 4.5) GD.Print($"  near: {what} at {d:0.0} m");
        }
        for (var i = 0; i < _session.Police.UnitSlots; i++)
            if (_session.Police.TryGetUnit(i, out var u) && u.Kind != Gde.Police.PoliceUnitKind.Foot) Near($"police {u.Id} {u.Kind} speed {u.Speed:0.0}", u.Position.X, u.Position.Y);
        foreach (var v in _session.Traffic.Vehicles) Near($"traffic {v.Id} speed {v.Speed:0.0}", v.Position.X, v.Position.Y);
        foreach (var v in _session.Vehicles.Vehicles) Near($"vehicle {v.Spec.Id} speed {v.Speed:0.0}", v.X, v.Y);
    }

    private bool Staged(double hour)
    {
        _session.Clock.StageHour(hour);
        return true;
    }

    private readonly List<double[]> _testCuts = [];

    private void CutTest()
    {
        var a = new Vector4[32];
        var b = new Vector4[32];
        for (var i = 0; i < _testCuts.Count; i++)
        {
            var c = _testCuts[i];
            var floor = (float)_session.World.GroundHeight(c[0], c[1]);
            a[i] = new Vector4((float)(c[0] - _originX), (float)(c[1] - _originY), (float)Math.Cos(c[2]), (float)Math.Sin(c[2]));
            b[i] = new Vector4((float)c[3], (float)c[4], floor + 70, floor + 0.12f);
        }
        _streamer.Cut(a, b, _testCuts.Count);
    }

    private void Finger(Vector2 where, bool down) =>
        Input.ParseInputEvent(new InputEventScreenTouch { Position = GetTree().Root.GetFinalTransform() * where, Pressed = down });

    private void RunTest()
    {
        if (_wantedHour is { } wanted && _elapsed >= 1)
        {
            _session.Simulation.Enqueue(new ProposeTimeSkipCommand(Me, SkipKind.Wait, wanted));
            _wantedHour = null;
        }
        // a set time for a picture, once the game has started and set its own
        if (_clockStage is { } staged && _elapsed > 3) (_clockStage, _) = (null, Staged(staged));
        Watch();
        if (_testCuts.Count > 0) CutTest();
        if (_eye is { } eye && _look is { } seen)
        {
            if (_closeUp is null) AddChild(_closeUp = new Camera3D { Fov = 55 });
            _closeUp.Far = _camera!.Far;
            _closeUp.Position = new Vector3((float)(eye[0] - _originX), (float)eye[2], (float)(eye[1] - _originY));
            _closeUp.LookAt(new Vector3((float)(seen[0] - _originX), (float)seen[2], (float)(seen[1] - _originY)));
            _closeUp.MakeCurrent();
        }
        if (_goto is { IsCompleted: true })
        {
            if (_goto.IsFaulted || _goto.Result is not { Count: > 1 } points) GD.PushError("no route to the goal");
            else (_route, _travelled) = (new RoutePath([.. points.Select(p => new[] { p.X, p.Y })]), 0);
            _goto = null;
        }
        if (_releaseKey is { } released && _elapsed >= _releaseAt)
        {
            Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = released, Keycode = released, Pressed = false });
            _releaseKey = null;
        }
        if (_lift is var (upAt, up) && _elapsed >= upAt)
        {
            Finger(up, false);
            _lift = null;
        }
        if (_lift is null && _tap < _taps.Count && _elapsed >= _taps[_tap].At)
        {
            var (_, where, held) = _taps[_tap++];
            Finger(where, true);
            _lift = (_elapsed + held, where);
        }
        _demo |= _demoAfter > 0 && _elapsed >= _demoAfter;
        if (_press < _presses.Count && _elapsed >= _presses[_press].At)
        {
            var (at, key, held) = _presses[_press++];
            _releaseAt = at + held;
            Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = key, Keycode = key, Pressed = true });
            _releaseKey = key;
        }
        _frameCount?.Sample();
        if (_open < _opens.Count && _elapsed >= _opens[_open].At) OpenScreen(_opens[_open++].Screen);
        if (_riderDir is not null)
        {
            ShootRiders();
            return;
        }
        if (_figureSheet is not null)
        {
            ShootFigures();
            return;
        }
        if (_films.Count > 0 && _shots is not null)
        {
            ShootFilms();
            return;
        }
        if (_shots is not null && _points is not null)
        {
            RunPoints();
            return;
        }
        if (_shots is null || _shot >= _shotAt.Length || _elapsed < _shotAt[_shot]) return;
        if (_frameCount is not null) GD.Print("frames " + System.Text.Json.JsonSerializer.Serialize(_frameCount.Report(0, 0, _streamer.LoadedTiles)));
        SavePicture(Path.Combine(_shots, $"shot-{_shot}.png"));
        GD.Print($"shot {_shot} at {_elapsed:0} s: {FocusX:0},{FocusY:0} h {FocusZ:0.0}, {Engine.GetFramesPerSecond()} fps, {_streamer.LoadedTiles} tiles, {_session.Clock.Hour:0.0} h, {Performance.GetMonitor(Performance.Monitor.RenderTotalDrawCallsInFrame):0} draws, {Performance.GetMonitor(Performance.Monitor.RenderTotalPrimitivesInFrame) / 1000:0}k triangles, {_session.Pedestrians?.Count} walkers (target {_session.Pedestrians?.CrowdTarget(FocusX, FocusY, 1)}), outdoor {_outdoor?.Current.People.Count} on foot {_outdoor?.Current.Riders.Count} riding");
        if (++_shot >= _shotAt.Length) Quit();
    }

    private int _filmWaits, _filmTries;

    // --outfit=pieces/pieces dresses Tammo / Tessa for the pictures ("bouwhelm.geel+rugzak.zwart/zonnehoed.geel")
    private string? _outfit;

    // --hero=tessa plays the films as Tessa instead of Tammo
    private bool _asTessa;

    private void WearTestOutfit()
    {
        if (_asTessa)
        {
            _asTessa = false;
            _session.Story.SetTessa(Me, true);
            Send(new Gde.Wardrobe.ChooseHeroCommand(Me, Gde.Wardrobe.Hero.Anita));
        }
        if (_outfit is not { } asked) return;
        _outfit = null;
        var wanted = asked.Split('/');
        var own = Characters.CharacterRenderer.Leads!;
        Characters.CharacterRenderer.Leads = hero =>
        {
            var was = own(hero);
            var pieces = wanted[Math.Min((int)hero, wanted.Length - 1)].Split('+');
            return new Characters.PersonStyle(was.Female, was.HairStyle, was.Skin, was.Hair, was.Cover, was.Height, was.Width, pieces, was.Eyes);
        };
    }

    private void ShootFilms()
    {
        var id = _films.Peek();
        WearTestOutfit();
        // pictures of a film show it where the story plays it, wherever the player of the run stands
        _director!.AtPlace = true;
        // the return scenes (return.f1-pan) are made on the spot; the library of films does not hold those
        if (_madeFilm?.Id != id && Gde.Story.ReturnScenes.All.FirstOrDefault(r => Gde.Cutscenes.ReturnFilm.SceneId(r) == id) is { } back)
        {
            var (made, spoken) = Gde.Cutscenes.ReturnFilm.Build(back, T);
            // not behind whatever a new game opens with
            _director!.Reset();
            _director.Play(made, spoken);
            (_madeFilm, _filmShot, _filmFrames) = (made, -1, 0);
            return;
        }
        if ((_madeFilm?.Id == id ? _madeFilm : _director!.Film(id)) is not { } film)
        {
            GD.PushError("no film " + id);
            _films.Dequeue();
            if (_films.Count == 0) Quit();
            return;
        }
        if (_director!.Showing != id)
        {
            // something else holds the director (a talk that waits for a key): put it aside and ask again
            if (++_filmWaits > 600)
            {
                GD.Print($"film {id} waited: playing {_director.Playing}, showing {_director.Showing}, scene known {film.Scenes.All(s => _session.StoryContent.Scene(s) is not null)}");
                _filmWaits = 0;
                _director.Reset();
                if (++_filmTries > 2)
                {
                    GD.PushError("cannot show film " + id);
                    _films.Dequeue();
                    _filmTries = 0;
                    if (_films.Count == 0) Quit();
                }
                return;
            }
            if (_director.Playing) return;
            // a return scene is queued already
            foreach (var scene in film.Scenes)
                if (_session.StoryContent.Scene(scene) is { } known) _director.Cue(known);
            (_filmShot, _filmFrames) = (-1, 0);
            return;
        }
        (_filmWaits, _filmTries) = (0, 0);
        double Middle(int i) => (film.Shots[i].T + (i + 1 < film.Shots.Length ? film.Shots[i + 1].T : film.Duration)) / 2;
        if (_filmShot >= 0)
        {
            // the world around a travelling shot first, then some frames for the figures and the tiles
            if (_director.Elsewhere is { } there && !_streamer.Settled(there.X, there.Y)) _filmFrames = 0;
            else _filmFrames++;
            // run up to the moment, so walking and sitting down have happened as in the film
            _director.Seek(Math.Max(0, Middle(_filmShot) - Math.Max(0, 40 - _filmFrames) / 30.0));
            // what moved since the first frames is looked at once more, with the world around it loaded
            if (_filmFrames == 20) _director.Recheck();
            if (_filmFrames < 40) return;
            Directory.CreateDirectory(_shots!);
            GetViewport().GetTexture().GetImage().SavePng(Path.Combine(_shots!, $"{id.Replace(':', '_')}-{_filmShot:00}.png"));
            GD.Print($"film {id} shot {_filmShot} {film.Shots[_filmShot].Shot} at {Middle(_filmShot):0.0} s {_director.Complaint} {_director.WrongClothes}");
            if (_director.WrongClothes is { Length: > 0 } wrong) GD.PushError($"film {id}: {wrong}");
        }
        do _filmShot++; while (_filmShot < film.Shots.Length && !Wanted(_filmShot, film.Shots.Length));
        if (_filmShot < film.Shots.Length)
        {
            _director.Seek(Math.Max(0, Middle(_filmShot) - 40 / 30.0));
            _filmFrames = 0;
            return;
        }
        _director.Reset();
        _films.Dequeue();
        if (_films.Count == 0) Quit();
    }

    // with --film-shots: the first shot, then evenly spread
    private bool Wanted(int shot, int of) => _filmShots <= 0 || _filmShots >= of || Enumerable.Range(0, _filmShots).Any(n => n * of / _filmShots == shot);

    private void StageCarjack()
    {
        var variant = 1;
        while (Gde.Traffic.Occupants.Passengers(variant, _session.VehicleCatalog[Gde.Vehicles.TrafficRigs.Of(variant).Model]) < 2
            || _session.VehicleCatalog[Gde.Vehicles.TrafficRigs.Of(variant).Model].Family != Gde.Vehicles.VehicleFamily.Car) variant++;
        var heading = Math.PI / 2 - _heading;
        var where = new WorldPos(_walkX + Math.Cos(heading) * 3, _walkY + Math.Sin(heading) * 3, _walkZ);
        _session.Simulation.Publish(new Gde.Traffic.TrafficCarTaken(Me, where, heading + Math.PI / 2, variant));
    }

    private void Finger(string kind, float[] at)
    {
        var from = new Vector2(at[0], at[1]);
        var to = kind == "drag" ? from + new Vector2(at[2], at[3]) : from;
        var seconds = kind == "tap" ? 0.1f : at[^1];
        Input.ParseInputEvent(new InputEventScreenTouch { Index = 7, Position = from, Pressed = true });
        if (to != from) GetTree().CreateTimer(0.05).Timeout += () => Input.ParseInputEvent(new InputEventScreenDrag { Index = 7, Position = to, Relative = to - from });
        GetTree().CreateTimer(seconds).Timeout += () => Input.ParseInputEvent(new InputEventScreenTouch { Index = 7, Position = to, Pressed = false });
    }

    private void OpenScreen(string screen)
    {
        var parts = screen.Split(':', 2);
        var name = parts.Length > 1 ? parts[1] : "";
        // measuring and pressing leave the screen as it is
        switch (parts[0])
        {
            case "words": CountWords(name); return;
            case "press": Press(name); return;
            case "quit": Quit(); return;
            case "state": PrintState(name); return;
            case "title": ToTitle(); return;
            // --open=story:all@3 marks every step of the story done, for a journal as full as it gets
            case "story":
                foreach (var step in _session.StoryContent.Steps) _session.Story.MarkDone(Me, step.Id);
                return;
            // --open=tap:x/y@5 puts a finger on that pixel of the window, hold:x/y/seconds keeps it there,
            // drag:x/y/dx/dy/seconds moves it that far first: the way a phone is played
            case "tap" or "hold" or "drag": Finger(parts[0], [.. name.Split('/').Select(v => float.Parse(v, CultureInfo.InvariantCulture))]); return;
            // --open=carjack@15: as if a car of the traffic with passengers is taken from its driver, right ahead
            case "carjack": StageCarjack(); return;
            // --open=inside:winkel@5 walks into the nearest building of that kind (inside:list prints them), inside:hall/forum into a hall
            case "inside": GoInside(name); return;
            // --open=flat@5 walks into the flat, flat:bed@5 beside a thing in it, flat:bed/90@5 looking that way (degrees)
            case "flat":
                var at = name.Split('/');
                if (!_room!.Open) _room.Show(Me, spot: at[0].Length > 0 ? at[0] : null);
                else _room.Go(at[0]);
                if (at.Length > 1) _room.Face(double.Parse(at[1], CultureInfo.InvariantCulture));
                return;
            // --open=visit:kamer-oma@5 walks into a home of the story
            case "visit": _room!.Visit(Me, name); return;
            // --open=tower:5@5 stands at the lift of the home tower on that floor, tower:lift@6 calls it, stairs:up@7
            // walks all the stairs from where one is, apartment:502@5 goes into that flat
            case "tower":
                if (name == "lift") _room!.LiftPanel?.Invoke(_room.HallSpot is { } spot ? Gde.Economy.TowerBuilding.Level(spot.H) : 0);
                else if (name == "lobby") _room!.EnterLobby(Me);
                else if (name == "roof")
                {
                    _room!.Abort();
                    OutOnRoof();
                }
                else if (name.Split('/') is { Length: 4 } xyz)
                    _room!.EnterHall(Me, new Gde.Economy.TowerSpot(double.Parse(xyz[0], CultureInfo.InvariantCulture), double.Parse(xyz[1], CultureInfo.InvariantCulture),
                        double.Parse(xyz[2], CultureInfo.InvariantCulture) * Gde.Economy.TowerBuilding.Storey), Mathf.DegToRad(double.Parse(xyz[3], CultureInfo.InvariantCulture)));
                else _room!.EnterHall(Me, Gde.Economy.TowerBuilding.AtLift(int.TryParse(name, CultureInfo.InvariantCulture, out var floor) ? floor : 0, 0), Math.PI / 2);
                return;
            case "stairs": _room!.Climb(name != "down"); return;
            // --open=flat@5,talk@7 plays the first talk in the flat
            case "talk": _room!.Stage(_session.StoryContent.Scene(Gde.Rooms.FlatStaging.Scene)!); return;
            case "apartment":
                _sheet?.Close();
                _room!.ToApartment(Me, "tower:" + name, false);
                return;
            // after host: --open=mate:home:toren@5 puts a second player in that room, to see the two of them
            case "mate":
                var second = new Gde.Core.PlayerId(2);
                if (_session.Simulation.Find(second) is null) _session.Simulation.Join(second, "Testmaat");
                var (mx, mz) = name.StartsWith("visit:", StringComparison.Ordinal) && Street.HomeRoomView.Visits.TryGetValue(name[6..], out var home)
                    ? (home.Entry.X + 0.9, home.Entry.Z - 0.7) : (Gde.Rooms.FlatModel.Entry.X - 0.7, Gde.Rooms.FlatModel.Entry.Z - 1.6);
                _session.Simulation.Enqueue(new Gde.Interiors.HomeStand(second, name, mx, mz, -1.6, 0));
                return;
            // --open=ring:arm@4 fills the pockets; ring:radio/3@6 and ring:weapons/2@6 open a wheel with that sector pointed at
            case "ring": Ring(name.Split('/')); return;
            // --open=room:loket@5 puts a room of a mission step round the player
            case "room":
                var view = name.Split('~');
                if (view.Length > 1) _cameraYaw = double.Parse(view[1], CultureInfo.InvariantCulture) * Math.PI / 180;
                _storyRoom.Preview(view[0], Focus);
                return;
        }
        // --open=go:x;y@5 stands there on foot, for pictures of several places from one run
        if (parts[0] == "go")
        {
            var to = name.Split(';').Select(t => double.Parse(t, CultureInfo.InvariantCulture)).ToArray();
            (_eye, _look) = (null, null);
            _camera.MakeCurrent();
            Relocate(new Gde.Core.WorldPos(to[0], to[1], 0));
            return;
        }
        _sheet?.Close();
        _counter.Close();
        _hud!.SetMenu(false);
        _rebind?.EmitClosed();
        switch (parts[0])
        {
            case "menu":
                var path = name.Split('/');
                // menu:2 is the third tab
                var tab = int.TryParse(path[0], out var index) ? _hud.TabId(index) : path[0];
                _hud.OpenMenu(tab, path.Length > 1 ? path[1] : null);
                break;
            case "sheet":
                // sheet:journal/1 opens the journal on that tab
                if (name.StartsWith("journal/", StringComparison.Ordinal))
                    (_journalTab, name) = (int.Parse(name["journal/".Length..], CultureInfo.InvariantCulture), "journal");
                Open(name switch
                {
                    "closet" => _closetPages, "barber" => _barberPages, "clothes" => _clothesPages, "business" => _businessPages,
                    "farm" => _farmPages, "career" => _careerPages, "pets" => _petPages, "errands" => _errandPages, "help" => _helpPages, "playlists" => _playlistPages,
                    "cheats" => _cheatPages, "journal" => _journal, "failed" => _failPages, _ => _achievementPages,
                });
                break;
            // the licences page sits behind a tile of the menu; the package smoke test opens it directly
            case "licences":
                var credits = Ui.CreditsPage.Build(_texts);
                AddChild(credits);
                credits.CallDeferred(Control.MethodName.GrabFocus);
                break;
            case "counter": OpenCounter(name == "garage" ? null : name); break;
            case "rebind": Rebind(); break;
            // the consent question, for a picture; the answer is not kept
            case "consent": AddChild(new Privacy.ConsentDialog(_texts, _ => { })); break;
            // "map:province" shows the whole province, "goal:x;y" sets your own waypoint there
            case "map":
                _nav!.OpenMap();
                if (name == "province") _nav.Map.ShowProvince();
                else if (name == "legend") _nav.Map.ToggleLegend();
                else if (name.StartsWith("layers/", StringComparison.Ordinal)) _nav.Map.ShowGroup(name["layers/".Length..]);
                else if (name.Length > 0) _nav.Map.ZoomTo(float.Parse(name, CultureInfo.InvariantCulture));
                break;
            case "goal":
                var spotXy = name.Split(';');
                _session.Simulation.Enqueue(new Gde.Atlas.SetWaypoint(Me, double.Parse(spotXy[0], CultureInfo.InvariantCulture), double.Parse(spotXy[1], CultureInfo.InvariantCulture)));
                break;
            // team mates around you, to see their signs on both maps
            case "mates":
                foreach (var (seat, who, dx, dy) in new[] { (2, "Sanne", 55.0, -30.0), (3, "Daan", -70.0, 45.0), (4, "Noor", 900.0, 350.0) })
                    _session.Simulation.Join(new Gde.Core.PlayerId(seat), who).Position = new Gde.Core.WorldPos(FocusX + dx, FocusY + dy, FocusZ);
                break;
            // the pause key as a player presses it, and a saved game for the title screen to continue
            case "pause": _hud.PauseOrMenu(); break;
            case "keep": _hud.Keep(); break;
            case "loading":
                var cover = new Ui.LoadingScreen(_texts, Quit) { Boot = name == "boot", Error = name == "error" ? "ui.load.no_world" : null, Cancel = name == "join" ? () => { } : null, Place = name is "" or "boot" or "error" or "join" ? null : name };
                AddChild(cover);
                cover.Show(0.7f);
                break;
            case "activity":
                if (_activities!.SpotOf(name) is { } spot) Relocate(spot);
                _activities.Start(name);
                break;
            case "door": GoToDoor(); break;
            // --open=burgle:kick@5 kicks in the nearest door that can be burgled, burgle:enter@8 walks in behind it
            case "burgle":
                // burgle:look@20 holds the camera over the resident, from the side of the front door
                if (name == "look")
                {
                    if (_burgled is { } lived && _session.Interiors.TryGetResident(lived.Building, out var sleeper, out var lies))
                    {
                        var (bx, by) = (lies.X + lived.Frame.Nx * 1.7, lies.Y + lived.Frame.Ny * 1.7);
                        _cam = [bx, by, 2.3, Math.Atan2(lies.X - bx, lies.Y - by) * 180 / Math.PI, 45];
                        GD.Print($"burgle: resident {sleeper.State} at {lies.X:0},{lies.Y:0}");
                    }
                    else GD.Print("burgle: nobody home");
                    break;
                }
                if (name != "enter") GoToDoor();
                var home = _session.InteriorSurroundings.Buildings;
                var around = new List<long>();
                home.Near(FocusX, FocusY, around);
                var broken = name == "enter" ? _burgled : around.Select(home.Plan).Where(p => p is not null && _session.Interiors.CanBurgle(Me, p)).MinBy(p => p!.Door.DistanceTo(Focus));
                if (broken is null) { GD.Print("burgle: no door"); break; }
                if (name == "enter")
                {
                    var within = broken.Frame.ToWorld(0, 1.6);
                    _interiors!.Step?.Invoke(within);
                    Send(new Gde.Core.MoveCommand(Me, new Gde.Core.WorldPos(within.X, within.Y), 0));
                    Send(new Gde.Interiors.EnterBuilding(Me, broken.Building));
                    _cameraYaw = Math.Atan2(-broken.Frame.Nx, -broken.Frame.Ny);
                }
                else
                {
                    _burgled = broken;
                    Send(new Gde.Core.MoveCommand(Me, new Gde.Core.WorldPos(broken.Door.X, broken.Door.Y), 0));
                    Send(new Gde.Interiors.KickDoor(Me, broken.Building));
                }
                GD.Print($"burgle: {name} {broken.Kind} {broken.Building} at {broken.Door.X:0},{broken.Door.Y:0} broken {_session.Interiors.BrokenOpen(broken.Building)}");
                break;
            // beside the stairs or the lift of the building one is in
            case "lift":
                if (_interiors?.WayAt is { } way) _interiors.Step?.Invoke(way);
                GD.Print("lift: " + (_interiors?.WayAt is { } at2 ? $"{at2.X:0},{at2.Y:0}" : "none here"));
                break;
            // --open=implement:task/load[/broken][/side] hangs an implement behind the nearest tractor, lowered and turning
            case "implement":
                var set = name.Split('/');
                var tractor = _session.Vehicles.Vehicles.Where(v => v.Spec.Family == Gde.Vehicles.VehicleFamily.Tractor)
                    .OrderBy(v => Math.Pow(v.X - FocusX, 2) + Math.Pow(v.Y - FocusY, 2)).FirstOrDefault();
                if (tractor is null) { GD.Print("implement: no tractor"); break; }
                (tractor.Work, tractor.Load, tractor.ImplementBroken) = ((byte)(int.Parse(set[0]) + 1), float.Parse(set[1], CultureInfo.InvariantCulture), set.Contains("broken"));
                (tractor.Lowered, tractor.Pto) = (true, true);
                // clear of whatever stands behind it where the cheat put it down
                if (!set.Contains("stay") && _cleared.Add(tractor.Id.Value))
                    (tractor.X, tractor.Y) = (tractor.X + Math.Cos(tractor.Heading) * 12, tractor.Y + Math.Sin(tractor.Heading) * 12);
                var across = set.Contains("side") ? 1.0 : 0.6;
                var bearing = tractor.Heading + Math.PI - across;
                double cx = tractor.X + Math.Cos(bearing) * 6.5, cy = tractor.Y + Math.Sin(bearing) * 6.5;
                var rear = (X: tractor.X - Math.Cos(tractor.Heading) * 2.5, Y: tractor.Y - Math.Sin(tractor.Heading) * 2.5);
                var high = set.Contains("high");
                _cam = [cx, cy, high ? 7.5 : 3.0, Math.Atan2(rear.X - cx, rear.Y - cy) * 180 / Math.PI, high ? 42 : 18];
                _towed = set.Contains("drive") ? tractor : null;
                GD.Print($"implement: {tractor.Spec.Id} task {set[0]} at {tractor.X:0},{tractor.Y:0}");
                break;
            // --open=friend[:east/north]@15: a level camera on the companion, to judge how she stands
            case "friend":
                if (_stage.Mate is not { } mate) { GD.Print("friend: not here"); break; }
                var off = name.Split('/') is [var e, var n] ? (double.Parse(e, CultureInfo.InvariantCulture), double.Parse(n, CultureInfo.InvariantCulture)) : (0.0, 2.6);
                _cam = [mate.X + off.Item1, mate.Y + off.Item2, 1.1, Math.Atan2(-off.Item1, -off.Item2) * 180 / Math.PI, 0];
                GD.Print($"friend: at {mate.X:0.0},{mate.Y:0.0}");
                break;
            case "forum": ForumStand(name); break;
            case "museum": MuseumStand(name); break;
            // frame times from here on, printed with the next picture
            case "frames":
                RenderingServer.ViewportSetMeasureRenderTime(GetViewport().GetViewportRid(), true);
                _frameCount = new FrameStats(GetViewport().GetViewportRid());
                break;
            // --open=fuel:5@8 leaves five litres in the tank of the own vehicle, to try a pump; --open=fuel@12 only says
            case "fuel":
                if (name.Length > 0 && MyVehicle is { } thirsty) thirsty.Fuel = double.Parse(name, CultureInfo.InvariantCulture);
                GD.Print($"fuel: {MyVehicle?.Fuel:0.0} l, price {(MyVehicle is { } at3 ? _session.World.FuelPrice(at3.X, at3.Y) : 0):0.00}");
                break;
            // next to the nearest parked vehicle, so a script can get in
            case "beside":
                // beside:model takes the nearest of that model, at its side
                var car = _session.Vehicles.Vehicles.Where(v => name.Length == 0 || v.Spec.Id == name).OrderBy(v => Math.Pow(v.X - FocusX, 2) + Math.Pow(v.Y - FocusY, 2)).FirstOrDefault();
                if (car is null) { GD.Print($"beside: no {name}"); break; }
                var aside = name.Length == 0 ? 1.8 : car.Spec.Width / 2 + 0.7;
                Relocate(new Gde.Core.WorldPos(car.X + Math.Cos(car.Heading) * aside, car.Y - Math.Sin(car.Heading) * aside, car.Z));
                if (name.Length > 0) GD.Print($"beside: {car.Spec.Id} at {car.X:0.0},{car.Y:0.0} manned {car.Manned}");
                break;
            // --open=tyre:FrontRight@5 flattens that tyre of the own (or nearest) vehicle; tyrecam:angle@9 puts the camera
            // beside it, degrees from its nose
            case "tyre":
                if (TestTyreCar() is { } punctured)
                {
                    punctured.FlatWheel = Enum.Parse<Gde.Vehicles.FlatWheel>(name);
                    _session.Simulation.Publish(new Gde.Vehicles.TyrePunctured(punctured.Id));
                }
                break;
            case "tyrecam":
                if (name == "off")
                {
                    _cam = null;
                    foreach (var layer in GetChildren().OfType<CanvasLayer>()) layer.Visible = true;
                }
                else if (TestTyreCar() is { } seen)
                {
                    var round = seen.Heading + double.Parse(name, CultureInfo.InvariantCulture) * Math.PI / 180;
                    double atX = seen.X + Math.Cos(round) * 6, atY = seen.Y + Math.Sin(round) * 6;
                    _cam = [atX, atY, 1.5, Math.Atan2(seen.X - atX, seen.Y - atY) * 180 / Math.PI, 10];
                }
                break;
            // --open=vehicle:model@5 (with --cheats) has one brought to the player
            case "vehicle": Send(new CheatCommand(Me, Cheats.Vehicle, name)); break;
            // --open=eye:x/y/h/lx/ly/lh@5 moves the camera of its own, for several pictures from one run
            // --open=old@5 and new@9 picture the world as it was and with the landmarks
            case "old":
                _testCuts.Clear();
                _streamer.Cut(new Vector4[32], new Vector4[32], 0);
                _landmarks!.Visible = false;
                return;
            case "new":
                _landmarks!.Visible = true;
                return;
            // --open=cut:x/y/angle/halfLength/halfWidth@5 hides the baked city above the ground in a box: to picture a new
            // building on a world that still holds the old one
            case "cut":
                _testCuts.Add([.. name.Split('/').Select(t => double.Parse(t, CultureInfo.InvariantCulture))]);
                return;
            case "eye":
                // pictures of buildings without the screen texts over them
                foreach (var layer in FindChildren("*", "CanvasLayer", true, false)) ((CanvasLayer)layer).Visible = false;
                var view = name.Split('/').Select(t => double.Parse(t, CultureInfo.InvariantCulture)).ToArray();
                (_eye, _look) = (view[..3], view[3..]);
                break;
            case "wheel": _wheel.Show(WheelItems()); break;
            case "photo": TakePhoto(); break;
            // a cyclist thrown off a few metres ahead, to see the fall
            case "cyclist":
                var ahead = new Gde.Core.WorldPos(FocusX + Math.Sin(_cameraYaw) * 6, FocusY + Math.Cos(_cameraYaw) * 6, FocusZ);
                HandleMoves(new Gde.Combat.CyclistDown(1, ahead, 0, Math.PI / 2 - _cameraYaw, 5, 9, false, Me, 3));
                break;
            // --open=moment:passed@5 queues a popup of that kind; --open=overlap@8 prints what on the HUD lies over something
            case "moment":
                // passed and failed show as the banner of a mission
                _hud.Show(Gde.Ui.BigMoment.Of(Enum.Parse<Gde.Ui.MomentKind>(name, true), name is "milestone" or "newarea" ? "Zuidhorn" : null, 250)
                    .AsOutcomeOf(_session.StoryContent.Steps.First(s => s.Kind == Gde.Story.StepKind.Mission)));
                break;
            case "overlap": GD.Print("overlap: ", _hud.Overlaps()); break;
            case "cheat": Send(new CheatCommand(Me, name)); break;
            case "wanted": _session.Simulation.Publish(new Gde.Story.StoryWanted(Me, int.Parse(name))); break;
            case "mugging": _session.Muggings.Force(Me); break;
            // the driver of a car a few metres ahead has it taken, or gets out angry (the nearest car of the traffic)
            case "carjack":
                var taken = new Gde.Core.WorldPos(FocusX + Math.Sin(_cameraYaw) * 7, FocusY + Math.Cos(_cameraYaw) * 7, FocusZ);
                _session.Simulation.Publish(new Gde.Traffic.TrafficCarTaken(Me, taken, -_cameraYaw, name.Length > 0 ? int.Parse(name) : 3));
                break;
            case "rage":
                Gde.Traffic.VehicleView? angry = null;
                var near = double.MaxValue;
                foreach (var v in _session.Traffic.Vehicles)
                    if (v.Kind == Gde.Traffic.VehicleKind.Car && Math.Pow(v.Position.X - FocusX, 2) + Math.Pow(v.Position.Y - FocusY, 2) is var d && d < near) (angry, near) = (v, d);
                if (angry is { } driver) _session.Rage.Start(Me, driver, null, new Gde.Core.SimContext(_session.Simulation));
                GD.Print("rage: " + (angry is { } a ? $"car {a.Id} at {a.Position.X:0},{a.Position.Y:0}" : "no car"));
                break;
            case "host": _lan!.Host("Tester"); break;
            // a second seat and a question, to see the panel with nobody else around
            case "vote": _lan!.Session.Simulation.Publish(new Gde.Net.VoteOpened(1, Gde.Net.VoteKind.Group, new(2), default, "travel:w", 30)); break;
        }
    }

    // where a scripted player stands; "state:file" also writes the whole save there, to compare two games
    private void PrintState(string file)
    {
        GD.Print($"state {_elapsed:0.0} s: tick {_session.Simulation.TickCount}, ready {_ready}, title {_hud?.Title is not null}, menu {_hud?.MenuOpen}, " +
            $"film {_director?.Showing ?? "-"}, step {_session.Story.CurrentStep(Me)?.Id}, at {FocusX:0.0},{FocusY:0.0},{_walkZ:0.0}, driving {_driving}, " +
            $"orphans {Performance.GetMonitor(Performance.Monitor.ObjectOrphanNodeCount)}, money {_session.Economy.Wallet.Balance(Me)}, hour {_session.Clock.Hour:0.00}, cars {_session.Vehicles.Vehicles.Count}, tessa {_session.Story.IsTessa(Me)}, hero {_session.Wardrobe.HeroOf(Me)}");
        if (file.Length > 0) File.WriteAllText(file, _session.Simulation.Save().ToJsonString(new System.Text.Json.JsonSerializerOptions { WriteIndented = true }));
    }

    private readonly HashSet<long> _cleared = [];
    private Gde.Vehicles.Vehicle? _towed;

    private Gde.Vehicles.Vehicle? TestTyreCar() => MyVehicle
        ?? _session.Vehicles.Vehicles.Where(v => Gde.Vehicles.Tyres.Has(v.Spec)).MinBy(v => Math.Pow(v.X - FocusX, 2) + Math.Pow(v.Y - FocusY, 2));
    private Gde.Interiors.InteriorPlan? _burgled;

    private void GoInside(string name)
    {
        var buildings = _session.InteriorSurroundings.Buildings;
        var turn = name.Split('~');
        var yaw = turn.Length > 1 ? double.Parse(turn[1], CultureInfo.InvariantCulture) * Math.PI / 180 : 0;
        if (turn[0].StartsWith("hall/", StringComparison.Ordinal) || turn[0] == "halls")
        {
            if (buildings.Halls.All.FirstOrDefault(h => "hall/" + h.Id == turn[0]) is { } hall)
            {
                _cameraYaw = yaw;
                Relocate(hall.Rooms.Length > 0 ? new Gde.Core.WorldPos(hall.Rooms[0].X, hall.Rooms[0].Y) : new Gde.Core.WorldPos(hall.X, hall.Y));
            }
            else GD.Print("halls: " + string.Join(' ', buildings.Halls.All.Select(h => h.Id)));
            return;
        }
        var found = buildings.All.Select(b => buildings.Plan(b.Id)).Where(p => p is not null)
            .Select(p => p!).OrderBy(p => p.Door.DistanceTo(Focus)).ToList();
        if (found.FirstOrDefault(p => p.Key == turn[0]) is not { } plan)
        {
            GD.Print("inside: " + string.Join(' ', found.GroupBy(p => p.Key).Select(g => $"{g.Key}={g.Count()}")));
            return;
        }
        // for a picture of the same building from the street: where its door is and which way it faces
        GD.Print(string.Create(CultureInfo.InvariantCulture,
            $"inside: {plan.Key} door {plan.Door.X:0.0},{plan.Door.Y:0.0} faces {plan.Frame.Nx:0.00},{plan.Frame.Ny:0.00}"));
        var at = plan.Frame.ToWorld(0, 1.4);
        Relocate(new Gde.Core.WorldPos(at.X, at.Y));
        // the simulation hears of going in a tick later: the ground may be in before that, and would put the walker out
        (_land, _walkZ) = (false, _session.World.GroundHeight(at.X, at.Y));
        _cameraYaw = Math.Atan2(-plan.Frame.Nx, -plan.Frame.Ny) + yaw;
        // there before the door is asked for, or it is out of reach still
        Send(new Gde.Core.MoveCommand(Me, new Gde.Core.WorldPos(at.X, at.Y), 0));
        Send(new Gde.Interiors.SetDoorAccess(Me, true, true));
        Send(new Gde.Interiors.EnterBuilding(Me, plan.Building));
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
