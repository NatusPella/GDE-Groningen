using System.Globalization;
using System.Text.Json;
using Gde.Core;
using Gde.Game.Audio;
using Gde.Game.Map;
using Gde.Game.Ui;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Phase 0 drive test. User arguments (after --): --data=dir, --bench=seconds, --report=file, --shots=dir, --speed=m/s.
/// Without --bench or --shots: the playable game (walk, get in the car, drive, save).
/// </summary>
public partial class Main : Node3D
{
    private TileStreamer _streamer = null!;
    private RoutePath _route = null!;
    private Node3D _car = null!, _walker = null!;
    private Hud? _hud;
    private GameSession _session = null!;
    private Actors _carActors = null!, _bikeActors = null!, _policeActors = null!, _vehicleActors = null!, _adultActors = null!, _childActors = null!;
    private readonly Gde.Pedestrians.PedestrianView[] _walkers = new Gde.Pedestrians.PedestrianView[400];
    private DirectionalLight3D _sun = null!;
    private Godot.Environment _sky = null!;
    private GpuParticles3D _rain = null!;
    private Dialogue _dialogue = null!;
    private AudioDirector? _audio;
    private NavigationUi? _nav;
    private readonly WorldPos[] _sirens = new WorldPos[64];
    private readonly TrafficSound[] _nearTraffic = new TrafficSound[16];
    private int _sirenCount;
    private Texts _texts = null!;
    private MeshInstance3D _beacon = null!;
    private double _hudTimer;
    private readonly PlayerId _me = new(1);
    private double _accumulator, _walkX, _walkY, _cameraYaw, _cameraPitch = 0.35;
    private bool _driving;
    private Camera3D _camera = null!;
    private FrameStats? _stats;
    private double _x, _y, _heading, _speed, _originX, _originY, _previousX, _previousY, _previousHeading;
    private double _bench, _travelled, _elapsed, _autoSpeed = 25, _loadSeconds;
    private string? _report, _shots;
    private int _shot;
    private bool _ready, _manual, _demo;

    public override void _Ready()
    {
        var args = OS.GetCmdlineUserArgs().Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a.Length > 1 ? a[1] : "");
        var data = args.GetValueOrDefault("--data") ?? ProjectSettings.GlobalizePath("res://../../data/city");
        _bench = double.Parse(args.GetValueOrDefault("--bench") ?? "0", CultureInfo.InvariantCulture);
        _autoSpeed = double.Parse(args.GetValueOrDefault("--speed") ?? "25", CultureInfo.InvariantCulture);
        _report = args.GetValueOrDefault("--report");
        _shots = args.GetValueOrDefault("--shots");
        // --demo plays as if the throttle is held, to check the real game path in a screenshot run
        _demo = args.ContainsKey("--demo");
        _manual = (_bench == 0 && _shots is null) || _demo;

        var manifest = JsonSerializer.Deserialize<BakedManifest>(File.ReadAllText(Path.Combine(data, "manifest.json")))!;
        _route = new RoutePath(manifest.Route);
        (_x, _y) = _route.At(0);
        _originX = _x;
        _originY = _y;
        Scenery();
        _streamer = new TileStreamer(GetWorld3D(), data, manifest);
        _streamer.Rebase(_originX, _originY);
        if (_bench > 0) DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
        RenderingServer.ViewportSetMeasureRenderTime(GetViewport().GetViewportRid(), true);
        var world = args.GetValueOrDefault("--world") ?? ProjectSettings.GlobalizePath("res://../../data/world");
        _session = new GameSession(world, ProjectSettings.GlobalizePath("res://../../data-src"), ProjectSettings.GlobalizePath("user://saves"));
        _session.Simulation.Join(_me, "speler");
        _driving = !_manual;
        (_walkX, _walkY) = (_x + 2.5, _y);
        var next = _route.At(8);
        _heading = _cameraYaw = Math.Atan2(next.X - _x, next.Y - _y);
        _carActors = new Actors(this, 260, (new Vector3(1.8f, 0.7f, 4.1f), new Vector3(0, 0.65f, 0), null), (new Vector3(1.6f, 0.55f, 2.1f), new Vector3(0, 1.25f, -0.2f), new Color(0.08f, 0.1f, 0.13f)));
        _bikeActors = new Actors(this, 140, (new Vector3(0.12f, 0.6f, 1.6f), new Vector3(0, 0.5f, 0), new Color(0.05f, 0.05f, 0.05f)), (new Vector3(0.45f, 0.9f, 0.3f), new Vector3(0, 1.25f, -0.1f), null));
        _policeActors = new Actors(this, 70, (new Vector3(1.9f, 0.75f, 4.4f), new Vector3(0, 0.7f, 0), null), (new Vector3(1.7f, 0.55f, 2.2f), new Vector3(0, 1.3f, -0.2f), Colors.White), (new Vector3(1.2f, 0.18f, 0.35f), new Vector3(0, 1.66f, -0.2f), new Color(0.05f, 0.2f, 1f)));
        _vehicleActors = new Actors(this, 16, (new Vector3(1.75f, 0.7f, 4.0f), new Vector3(0, 0.65f, 0), null), (new Vector3(1.55f, 0.55f, 2.0f), new Vector3(0, 1.25f, -0.2f), new Color(0.08f, 0.1f, 0.13f)));
        var skin = new Color(0.85f, 0.62f, 0.48f);
        _adultActors = new Actors(this, 400, (new Vector3(0.5f, 0.75f, 0.28f), new Vector3(0, 1.15f, 0), null), (new Vector3(0.36f, 0.8f, 0.24f), new Vector3(0, 0.4f, 0), new Color(0.08f, 0.09f, 0.14f)), (new Vector3(0.28f, 0.3f, 0.28f), new Vector3(0, 1.7f, 0), skin));
        _childActors = new Actors(this, 120, (new Vector3(0.36f, 0.5f, 0.22f), new Vector3(0, 0.75f, 0), null), (new Vector3(0.26f, 0.5f, 0.18f), new Vector3(0, 0.25f, 0), new Color(0.08f, 0.09f, 0.14f)), (new Vector3(0.24f, 0.25f, 0.24f), new Vector3(0, 1.13f, 0), skin));
        var own = _session.Vehicles.Spawn("mug", _x, _y, Math.PI / 2 - _heading);
        if (_manual)
        {
            // you have to be at the car to get in
            _session.Simulation.Enqueue(new MoveCommand(_me, new WorldPos(_x, _y), Math.PI / 2 - _heading));
            _session.Simulation.Enqueue(new EnterVehicle(_me, own.Id));
        }
        _driving = true;
        (_previousX, _previousY, _previousHeading) = (_x, _y, _heading);
        _beacon = new MeshInstance3D
        {
            Mesh = new CylinderMesh { TopRadius = 2, BottomRadius = 2, Height = 60, RadialSegments = 12 },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(1f, 0.75f, 0.1f, 0.35f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
            Visible = false,
        };
        AddChild(_beacon);
        // --hud shows the HUD in a screenshot run, to check it on screen
        if (_manual || args.ContainsKey("--hud"))
        {
            _texts = Texts.Load();
            _hud = new Hud(_texts);
            AddChild(_hud);
            _audio = new AudioDirector();
            AddChild(_audio);
            _nav = new NavigationUi(_session.Map, _session.Phone, _texts);
            _nav.Command += _session.Simulation.Enqueue;
            AddChild(_nav);
            _nav.LoadWorld(world);
            _dialogue = new Dialogue();
            _dialogue.Setup(_texts, _hud, _audio);
            _dialogue.Finished += scene => _session.Simulation.Enqueue(new SceneFinished(_me, scene));
            AddChild(_dialogue);
            _hud.SaveChosen += SaveGame;
            _hud.LoadChosen += LoadGame;
            _hud.QuitChosen += Quit;
            _hud.Say("ui.loading");
        }
    }

    private void Scenery()
    {
        var environment = new Godot.Environment
        {
            BackgroundMode = Godot.Environment.BGMode.Sky,
            Sky = new Sky { SkyMaterial = new ProceduralSkyMaterial() },
            TonemapMode = Godot.Environment.ToneMapper.Aces,
            FogEnabled = true,
            FogDensity = 0.0004f,
            FogLightColor = new Color(0.7f, 0.78f, 0.86f),
        };
        _sky = environment;
        AddChild(new WorldEnvironment { Environment = environment });
        _sun = new DirectionalLight3D { RotationDegrees = new Vector3(-48, -35, 0), ShadowEnabled = true, DirectionalShadowMaxDistance = 250, LightEnergy = 1.2f };
        AddChild(_sun);
        _rain = new GpuParticles3D
        {
            Amount = 4000,
            Lifetime = 1.0,
            Emitting = false,
            VisibilityAabb = new Aabb(new Vector3(-30, -30, -30), new Vector3(60, 60, 60)),
            ProcessMaterial = new ParticleProcessMaterial { EmissionShape = ParticleProcessMaterial.EmissionShapeEnum.Box, EmissionBoxExtents = new Vector3(20, 1, 20), Direction = Vector3.Down, Spread = 2, InitialVelocityMin = 18, InitialVelocityMax = 22 },
            DrawPass1 = new BoxMesh { Size = new Vector3(0.012f, 0.5f, 0.012f), Material = new StandardMaterial3D { AlbedoColor = new Color(0.75f, 0.8f, 0.9f, 0.5f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded } },
        };
        AddChild(_rain);
        _walker = new Node3D { Visible = false };
        var skin = new StandardMaterial3D { AlbedoColor = new Color(0.85f, 0.62f, 0.48f) };
        var shirt = new StandardMaterial3D { AlbedoColor = new Color(0.1f, 0.35f, 0.6f) };
        _walker.AddChild(new MeshInstance3D { Mesh = new CapsuleMesh { Radius = 0.3f, Height = 1.4f }, Position = new Vector3(0, 0.7f, 0), MaterialOverride = shirt });
        _walker.AddChild(new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.18f, Height = 0.36f }, Position = new Vector3(0, 1.6f, 0), MaterialOverride = skin });
        AddChild(_walker);
        _car = new Node3D();
        // in a benchmark run the route drives this car instead of the simulation
        if (!_manual) _car.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(1.8f, 1.2f, 4.2f) }, Position = new Vector3(0, 0.8f, 0), MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.7f, 0.05f, 0.05f) } });
        AddChild(_car);
        _camera = new Camera3D { Far = 3000, Fov = 70 };
        AddChild(_camera);
        _camera.MakeCurrent();
    }

    private double FocusX => _driving ? _x : _walkX;
    private double FocusY => _driving ? _y : _walkY;

    public override void _Process(double delta)
    {
        if (_ready && !(_hud?.MenuOpen ?? false))
        {
            if (!_manual) FollowRoute(delta);
            else if (!_driving && !(_nav?.Capturing ?? false)) Walk(delta);
            Simulate(delta);
        }
        if (Math.Abs(FocusX - _originX) > 500 || Math.Abs(FocusY - _originY) > 500)
        {
            var shift = new Vector3((float)(_originX - FocusX), 0, (float)(_originY - FocusY));
            (_originX, _originY) = (FocusX, FocusY);
            _streamer.Rebase(_originX, _originY);
            _camera.Position += shift;
        }
        _streamer.Update(FocusX, FocusY, !_ready);
        Place(delta);

        if (!_ready)
        {
            if (!_streamer.Settled(FocusX, FocusY)) return;
            _ready = true;
            _loadSeconds = Time.GetTicksMsec() / 1000.0;
            if (_bench > 0) _stats = new FrameStats(GetViewport().GetViewportRid());
            if (_manual) Input.MouseMode = Input.MouseModeEnum.Captured;
            GD.Print($"ready after {_loadSeconds:0.00} s, {_streamer.LoadedTiles} tiles");
            return;
        }

        ShowHud(delta);
        Sound(delta);
        _elapsed += delta;
        _stats?.Sample();
        if (_shots is not null && _elapsed > 3 + _shot * 8)
        {
            if (_shot == 3) _hud?.SetMenu(true);
            if (_shot != 3 || _elapsed > 4 + _shot * 8) Screenshot();
        }
        if (_bench > 0 && _elapsed >= _bench) Finish();
    }

    private static readonly Color[] Paint = [new("b21e1e"), new("1f4e9c"), new("e8e8e8"), new("202225"), new("2e7d4f"), new("c9a227"), new("7a7f86")];

    private bool Held(Key key) => _manual && !(_nav?.Capturing ?? false) && (Input.IsPhysicalKeyPressed(key) || (_demo && key == Key.W));

    private void Simulate(double delta)
    {
        _accumulator = Math.Min(_accumulator + delta, 0.25);
        while (_accumulator >= Simulation.TickSeconds)
        {
            _accumulator -= Simulation.TickSeconds;
            if (_session.Vehicles.VehicleOf(_me) is not null)
                _session.Simulation.Enqueue(new DriveCommand(_me,
                    (Held(Key.W) ? 1 : 0) - (Held(Key.S) ? 1 : 0),
                    (Held(Key.D) ? 1 : 0) - (Held(Key.A) ? 1 : 0),
                    Held(Key.Space) ? 1 : 0));
            else _session.Simulation.Enqueue(new MoveCommand(_me, new WorldPos(FocusX, FocusY), Math.PI / 2 - _heading));
            _session.Step();
            AfterTick();
        }
        if (_manual && _driving && _session.Vehicles.VehicleOf(_me) is { } mine)
        {
            var blend = _accumulator / Simulation.TickSeconds;
            var heading = Math.PI / 2 - mine.Heading;
            _x = _previousX + (mine.X - _previousX) * blend;
            _y = _previousY + (mine.Y - _previousY) * blend;
            _heading = _previousHeading + Math.IEEERemainder(heading - _previousHeading, Math.Tau) * blend;
            _speed = mine.Speed;
            _cameraYaw += Math.IEEERemainder(_heading - _cameraYaw, Math.Tau) * Math.Min(1, delta * Math.Abs(_speed) * 0.15);
        }
    }

    private void AfterTick()
    {
        if (_session.Vehicles.VehicleOf(_me) is { } mine)
        {
            (_previousX, _previousY, _previousHeading) = (_x, _y, _heading);
            _driving = true;
        }
        _carActors.Begin();
        _bikeActors.Begin();
        foreach (var v in _session.Traffic.Vehicles)
            (v.Kind == Gde.Traffic.VehicleKind.Bike ? _bikeActors : _carActors).Set(v.Id, v.Position, v.Heading, Paint[(v.Variant & 0x7fffffff) % Paint.Length]);
        _sirenCount = 0;
        _policeActors.Begin();
        for (var i = 0; i < _session.Police.UnitSlots; i++)
            if (_session.Police.TryGetUnit(i, out var unit))
            {
                _policeActors.Set(unit.Id, unit.Position, unit.Heading, new Color("12306b"));
                if (unit.Kind != PoliceUnitKind.Foot && _sirenCount < _sirens.Length) _sirens[_sirenCount++] = unit.Position;
            }
        _adultActors.Begin();
        _childActors.Begin();
        var walkers = _session.Pedestrians.CopyTo(_walkers, _session.Simulation.TickCount);
        for (var i = 0; i < walkers; i++)
        {
            var w = _walkers[i];
            (w.Age == Gde.Pedestrians.AgeGroup.Child ? _childActors : _adultActors).Set(w.Id.Value, new WorldPos(w.X, w.Y), w.Heading, Paint[(w.LookSeed & 0x7fffffff) % Paint.Length]);
        }
        _vehicleActors.Begin();
        foreach (var v in _session.Vehicles.Vehicles)
            _vehicleActors.Set(v.Id.Value, v.Position, v.Heading, new Color("d8231f"));

        foreach (var happened in _session.Simulation.LastEvents) Handle(happened);
    }

    private void Handle(IEvent happened)
    {
        switch (happened)
        {
            case VehicleImpact hit when hit.Strength > 0.35 && _session.Vehicles.Find(hit.Vehicle)?.Driver == _me:
                _session.Simulation.Publish(new CrimeCommitted(_me, CrimeKind.Collision, hit.Where));
                break;
            case PoliceNotice notice when notice.Player == _me:
                _hud?.Say(notice.Text.Id);
                break;
            case SceneCued cued when cued.Player == _me && _hud is not null:
                if (_session.StoryContent.Scene(cued.Scene) is { } scene) _dialogue.Cue(scene);
                break;
            case StoryMessage message when message.Player == _me:
                _hud?.Say(message.Text.Id);
                break;
            case StepCompleted done when done.Player == _me:
                _hud?.Say("ui.step_done");
                break;
        }
    }

    /// <summary>Sun, fog and rain follow the simulation's clock and weather.</summary>
    private void Daylight()
    {
        var elevation = _session.Clock.SunElevation;
        var night = (float)_session.Clock.Night;
        var weather = _session.Weather.At(FocusX, FocusY);
        _sun.RotationDegrees = new Vector3((float)-Math.Max(elevation, 4), (float)((_session.Clock.Hour - 13) * -15), 0);
        _sun.LightEnergy = 1.2f * (1 - night) * (float)(1 - weather.Overcast * 0.6) + 0.05f;
        _sky.BackgroundEnergyMultiplier = Math.Max(0.08f, 1 - night);
        _sky.AmbientLightSource = Godot.Environment.AmbientSource.Color;
        _sky.AmbientLightColor = new Color(0.62f, 0.68f, 0.78f).Lerp(new Color(0.12f, 0.15f, 0.26f), night);
        _sky.FogDensity = 0.0004f + (float)weather.Mist * 0.006f;
        _rain.Emitting = weather.Rain > 0.05;
        _rain.AmountRatio = (float)Math.Clamp(weather.Rain, 0.1, 1);
        _rain.Position = _camera.Position + Vector3.Up * 9;
    }

    private void Sound(double delta)
    {
        if (_nav is not null)
        {
            _nav.Enabled = !_hud!.MenuOpen;
            _nav.Refresh(_me, _session.Simulation.Players, FocusX, FocusY, Math.PI / 2 - (_driving ? _heading : _walker.Rotation.Y), _cameraYaw,
                _driving ? _speed : 0, _driving ? Gde.World.TravelMode.Car : Gde.World.TravelMode.Foot, _session.Police.Status(_me).Stars > 0, delta);
        }
        if (_audio is null) return;
        _audio.SetListener(new WorldPos(_originX + _camera.Position.X, _originY + _camera.Position.Z, _camera.Position.Y), _cameraYaw);
        _audio.SetMuffled(_hud!.MenuOpen);
        _audio.RadioOn = _driving;
        _audio.SetVehicle(_driving ? new VehicleSound(EngineKind.Petrol, _speed, 40, Held(Key.W) ? 1 : Held(Key.S) ? -1 : 0, Horn: Held(Key.H)) : null);
        var weather = _session.Weather.At(FocusX, FocusY);
        _audio.SetEnvironment(new EnvironmentState(_session.Clock.Hour, weather.Rain, ClosedCabin: _driving));
        var near = 0;
        foreach (var car in _session.Traffic.Vehicles)
            if (near < _nearTraffic.Length && car.Kind != Gde.Traffic.VehicleKind.Bike && Math.Abs(car.Position.X - FocusX) < 40 && Math.Abs(car.Position.Y - FocusY) < 40)
                _nearTraffic[near++] = new TrafficSound(car.Position, car.Speed, EngineKind.Petrol);
        _audio.SetTraffic(_nearTraffic.AsSpan(0, near));
        _audio.SetSirens(_sirens.AsSpan(0, _sirenCount));
    }

    private bool NearCar => _session.Vehicles.Vehicles.Any(v => Math.Abs(_walkX - v.X) < 3.5 && Math.Abs(_walkY - v.Y) < 3.5);

    private Gde.Story.StageDef? Stage => (_session.Story.MissionOf(_me) ?? _session.Story.ActivityOf(_me))?.Current;

    private void ShowHud(double delta)
    {
        var step = _session.Story.CurrentStep(_me);
        var stage = Stage;
        var startable = _session.Story.MissionOf(_me) is null && step is { Kind: StepKind.Mission, Start: { } start } && start.Contains(new WorldPos(FocusX, FocusY));
        var target = stage?.At ?? (stage is null ? step?.Start : null);
        _beacon.Visible = target is not null;
        if (target is not null) _beacon.Position = new Vector3((float)(target.X - _originX), 30, (float)(target.Y - _originY));
        if (_hud is null) return;

        _hud.Show(startable ? "ui.start_mission" : _driving ? (Math.Abs(_speed) < 1.5 ? "ui.exit" : null) : NearCar ? "ui.enter" : null,
            _driving ? "ui.help_drive" : "ui.help_foot", _driving ? (int)Math.Round(Math.Abs(_speed) * 3.6) : null);
        if ((_hudTimer -= delta) > 0) return;
        _hudTimer = 0.2;
        _hud.Status(_session.Economy.Wallet.Balance(_me), _session.Police.Status(_me).Stars, TimeSpan.FromHours(_session.Clock.Hour));
        var goal = step is null ? "" : _texts[new TextKey(step.Title)];
        if (stage?.Label is { } label) goal += "\n" + _texts[new TextKey(label)];
        if (stage is { Kind: StageKind.Choice, Question: { } question })
            goal += "\n" + _texts[new TextKey(question)] + string.Concat(stage.Options.Select((o, i) => $"\n{i + 1}. {_texts[new TextKey(o.Label)]}"));
        if (target is not null) goal += $"\n{Math.Sqrt(Math.Pow(target.X - FocusX, 2) + Math.Pow(target.Y - FocusY, 2)):0} m";
        _hud.Goal(goal);
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (_hud is null || !_ready) return;
        switch (happened)
        {
            case InputEventMouseMotion motion when Input.MouseMode == Input.MouseModeEnum.Captured:
                _cameraYaw -= motion.Relative.X * 0.003;
                _cameraPitch = Math.Clamp(_cameraPitch + motion.Relative.Y * 0.003, -0.1, 1.2);
                break;
            case InputEventKey { Pressed: true, Echo: false } key:
                // the map and the phone handle their own keys while open
                if (_nav?.Capturing ?? false) break;
                if (key.PhysicalKeycode == Key.Escape) _hud.SetMenu(!_hud.MenuOpen);
                else if (!_hud.MenuOpen) Press(key.PhysicalKeycode);
                break;
        }
    }

    private void Press(Key key)
    {
        if (key == Key.E) Toggle();
        else if (key == Key.Enter) _dialogue.Skip();
        else if (key == Key.Q && _driving) _audio?.StepChannel(-1);
        else if (key == Key.R && _driving) _audio?.StepChannel(1);
        else if (key == Key.F && _session.Story.CurrentStep(_me) is { } step) _session.Simulation.Enqueue(new StartMission(_me, step.Id));
        else if (key is >= Key.Key1 and <= Key.Key4) _session.Simulation.Enqueue(new ChooseOption(_me, (int)(key - Key.Key1)));
    }

    private void Toggle()
    {
        if (_session.Vehicles.VehicleOf(_me) is { } mine)
        {
            _session.Simulation.Enqueue(new ExitVehicle(_me));
            if (Math.Abs(mine.Speed) >= 1.5) return;
            _audio?.PlayCarDoor(mine.Position);
            _driving = false;
            _speed = 0;
            (_walkX, _walkY) = (_x + Math.Cos(_heading) * 1.8, _y - Math.Sin(_heading) * 1.8);
        }
        else if (_session.Vehicles.Vehicles.FirstOrDefault(v => Math.Abs(_walkX - v.X) < 3.5 && Math.Abs(_walkY - v.Y) < 3.5) is { } near)
        {
            _session.Simulation.Enqueue(new EnterVehicle(_me, near.Id));
            _audio?.PlayCarDoor(near.Position);
            (_x, _y, _heading) = (near.X, near.Y, Math.PI / 2 - near.Heading);
            (_previousX, _previousY, _previousHeading) = (_x, _y, _heading);
            _driving = true;
        }
    }

    private void Walk(double delta)
    {
        var forward = (Held(Key.W) ? 1 : 0) - (Held(Key.S) ? 1 : 0);
        var side = (Held(Key.A) ? 1 : 0) - (Held(Key.D) ? 1 : 0);
        if (forward == 0 && side == 0) return;
        var angle = _cameraYaw + Math.Atan2(side, forward);
        var pace = (Held(Key.Shift) ? 5.5 : 2.4) * delta;
        double dx = Math.Sin(angle) * pace, dy = Math.Cos(angle) * pace;
        _walker.Rotation = new Vector3(0, (float)angle, 0);
        var reach = 1 + 0.4 / Math.Max(pace, 1e-3);
        if (!_session.World.Clear(_walkX, _walkY, _walkX + dx * reach, _walkY + dy * reach)) return;
        _walkX += dx;
        _walkY += dy;
    }

    private void SaveGame() => _hud!.Say(_session.Saves.Write(1, _session.Simulation, "speler") == WriteStatus.Ok ? "ui.saved" : "ui.save_failed");

    private void LoadGame()
    {
        var result = _session.Saves.Load(1);
        if (result.Document is null || !SaveStore.TryApply(_session.Simulation, result.Document))
        {
            _hud!.Say("ui.no_save");
            return;
        }
        var player = _session.Simulation.Join(_me, "speler");
        _driving = _session.Vehicles.VehicleOf(_me) is { };
        if (_session.Vehicles.VehicleOf(_me) is { } mine) (_x, _y, _heading) = (mine.X, mine.Y, Math.PI / 2 - mine.Heading);
        else
        {
            (_walkX, _walkY) = (player.Position.X, player.Position.Y);
            if (_session.Vehicles.Vehicles is [var car, ..]) (_x, _y, _heading) = (car.X, car.Y, Math.PI / 2 - car.Heading);
        }
        (_previousX, _previousY, _previousHeading) = (_x, _y, _heading);
        _speed = 0;
        _cameraYaw = _heading;
        _nav?.AfterLoad();
        // the world around the new place loads behind the loading message
        _ready = false;
        _hud!.SetMenu(false);
        _hud.Say("ui.loaded");
    }

    private void FollowRoute(double delta)
    {
        _travelled += _autoSpeed * Math.Min(delta, 0.05);
        (_x, _y) = _route.At(_travelled);
        var ahead = _route.At(_travelled + 6);
        var target = Math.Atan2(ahead.X - _x, ahead.Y - _y);
        _heading += Math.IEEERemainder(target - _heading, Math.Tau) * Math.Min(1, delta * 6);
    }

    private void Place(double delta)
    {
        _car.Position = new Vector3((float)(_x - _originX), 0, (float)(_y - _originY));
        var blend = (float)(_accumulator / Simulation.TickSeconds);
        _carActors.Draw(blend, _originX, _originY);
        _bikeActors.Draw(blend, _originX, _originY);
        _policeActors.Draw(blend, _originX, _originY);
        _vehicleActors.Draw(blend, _originX, _originY);
        _adultActors.Draw(blend, _originX, _originY);
        _childActors.Draw(blend, _originX, _originY);
        Daylight();
        _walker.Visible = !_driving;
        var yaw = _manual ? _cameraYaw : _heading;
        if (!_driving) _walker.Position = new Vector3((float)(_walkX - _originX), 0, (float)(_walkY - _originY));
        var body = _driving ? _car.Position : _walker.Position;
        var distance = _driving ? 14f : 6f;
        var pitch = _manual ? _cameraPitch : 0.46;
        var back = new Vector3((float)(-Math.Sin(yaw) * Math.Cos(pitch)), (float)Math.Sin(pitch), (float)(-Math.Cos(yaw) * Math.Cos(pitch)));
        var wanted = body + Vector3.Up * 1.2f + back * distance;
        _camera.Position = _ready ? _camera.Position.Lerp(wanted, (float)Math.Min(1, delta * 8)) : wanted;
        _camera.LookAt(body + Vector3.Up * 1.5f);
    }

    private void Screenshot()
    {
        Directory.CreateDirectory(_shots!);
        GetViewport().GetTexture().GetImage().SavePng(Path.Combine(_shots!, $"shot-{_shot++}.png"));
        if (_shot >= 5) Quit();
    }

    private void Finish()
    {
        var json = JsonSerializer.Serialize(_stats!.Report(_loadSeconds, _streamer.WorstUploadMs, _streamer.LoadedTiles), new JsonSerializerOptions { WriteIndented = true });
        GD.Print(json);
        if (_report is not null) File.WriteAllText(_report, json);
        Quit();
    }

    private void Quit()
    {
        SetProcess(false);
        _streamer.Clear();
        GetTree().Quit();
    }
}
