using System.Globalization;
using System.Text.Json;
using Gde.Core;
using Gde.Game.Ui;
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
    private readonly Simulation _simulation = new();
    private readonly PlayerId _me = new(1);
    private double _accumulator, _walkX, _walkY, _cameraYaw, _cameraPitch = 0.35;
    private bool _driving;
    private Camera3D _camera = null!;
    private FrameStats? _stats;
    private double _x, _y, _heading, _speed, _originX, _originY;
    private double _bench, _travelled, _elapsed, _autoSpeed = 25, _loadSeconds;
    private string? _report, _shots;
    private int _shot;
    private bool _ready, _manual;

    public override void _Ready()
    {
        var args = OS.GetCmdlineUserArgs().Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a.Length > 1 ? a[1] : "");
        var data = args.GetValueOrDefault("--data") ?? ProjectSettings.GlobalizePath("res://../../data/city");
        _bench = double.Parse(args.GetValueOrDefault("--bench") ?? "0", CultureInfo.InvariantCulture);
        _autoSpeed = double.Parse(args.GetValueOrDefault("--speed") ?? "25", CultureInfo.InvariantCulture);
        _report = args.GetValueOrDefault("--report");
        _shots = args.GetValueOrDefault("--shots");
        _manual = _bench == 0 && _shots is null;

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
        _simulation.Join(_me, "speler");
        _driving = !_manual;
        (_walkX, _walkY) = (_x + 2.5, _y);
        // --hud shows the HUD in a screenshot run, to check it on screen
        if (_manual || args.ContainsKey("--hud"))
        {
            _hud = new Hud();
            AddChild(_hud);
            _hud.SaveChosen += SaveGame;
            _hud.LoadChosen += LoadGame;
            _hud.QuitChosen += Quit;
            _hud.Say("ui.loading");
            var next = _route.At(8);
            _heading = _cameraYaw = Math.Atan2(next.X - _x, next.Y - _y);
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
        AddChild(new WorldEnvironment { Environment = environment });
        AddChild(new DirectionalLight3D { RotationDegrees = new Vector3(-48, -35, 0), ShadowEnabled = true, DirectionalShadowMaxDistance = 250, LightEnergy = 1.2f });
        _walker = new Node3D { Visible = false };
        var skin = new StandardMaterial3D { AlbedoColor = new Color(0.85f, 0.62f, 0.48f) };
        var shirt = new StandardMaterial3D { AlbedoColor = new Color(0.1f, 0.35f, 0.6f) };
        _walker.AddChild(new MeshInstance3D { Mesh = new CapsuleMesh { Radius = 0.3f, Height = 1.4f }, Position = new Vector3(0, 0.7f, 0), MaterialOverride = shirt });
        _walker.AddChild(new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.18f, Height = 0.36f }, Position = new Vector3(0, 1.6f, 0), MaterialOverride = skin });
        AddChild(_walker);
        _car = new Node3D();
        _car.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(1.8f, 1.2f, 4.2f) }, Position = new Vector3(0, 0.8f, 0), MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.7f, 0.05f, 0.05f), Metallic = 0.5f, Roughness = 0.3f } });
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
            else if (_driving) Drive(delta);
            else Walk(delta);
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

        ShowHud();
        _elapsed += delta;
        _stats?.Sample();
        if (_shots is not null && _elapsed > 3 + _shot * 8)
        {
            if (_shot == 3) _hud?.SetMenu(true);
            if (_shot != 3 || _elapsed > 4 + _shot * 8) Screenshot();
        }
        if (_bench > 0 && _elapsed >= _bench) Finish();
    }

    private void Simulate(double delta)
    {
        _accumulator = Math.Min(_accumulator + delta, 0.25);
        while (_accumulator >= Simulation.TickSeconds)
        {
            _accumulator -= Simulation.TickSeconds;
            _simulation.Enqueue(new MoveCommand(_me, new WorldPos(FocusX, FocusY), _heading));
            _simulation.Step();
        }
    }

    private bool NearCar => Math.Abs(_walkX - _x) < 3.5 && Math.Abs(_walkY - _y) < 3.5;

    private void ShowHud()
    {
        if (_hud is null) return;
        _hud.Show(_driving ? (Math.Abs(_speed) < 1.5 ? "ui.exit" : null) : NearCar ? "ui.enter" : null,
            _driving ? "ui.help_drive" : "ui.help_foot", _driving ? (int)Math.Round(Math.Abs(_speed) * 3.6) : null);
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
            case InputEventKey { Pressed: true, Echo: false, PhysicalKeycode: Key.Escape }:
                _hud.SetMenu(!_hud.MenuOpen);
                break;
            case InputEventKey { Pressed: true, Echo: false, PhysicalKeycode: Key.E } when !_hud.MenuOpen:
                Toggle();
                break;
        }
    }

    private void Toggle()
    {
        if (_driving && Math.Abs(_speed) < 1.5)
        {
            _driving = false;
            _speed = 0;
            (_walkX, _walkY) = (_x + Math.Cos(_heading) * 1.8, _y - Math.Sin(_heading) * 1.8);
        }
        else if (!_driving && NearCar) _driving = true;
    }

    private void Walk(double delta)
    {
        var forward = (Input.IsPhysicalKeyPressed(Key.W) ? 1 : 0) - (Input.IsPhysicalKeyPressed(Key.S) ? 1 : 0);
        var side = (Input.IsPhysicalKeyPressed(Key.A) ? 1 : 0) - (Input.IsPhysicalKeyPressed(Key.D) ? 1 : 0);
        if (forward == 0 && side == 0) return;
        var angle = _cameraYaw + Math.Atan2(side, forward);
        var pace = (Input.IsPhysicalKeyPressed(Key.Shift) ? 5.5 : 2.4) * delta;
        double dx = Math.Sin(angle) * pace, dy = Math.Cos(angle) * pace;
        _walker.Rotation = new Vector3(0, (float)angle, 0);
        if (Blocked(_walker.Position + Vector3.Up, new Vector3((float)dx, 0, (float)dy), 0.4f)) return;
        _walkX += dx;
        _walkY += dy;
    }

    private bool Blocked(Vector3 from, Vector3 step, float margin)
    {
        if (step.LengthSquared() == 0) return false;
        var query = PhysicsRayQueryParameters3D.Create(from, from + step + step.Normalized() * margin);
        return GetWorld3D().DirectSpaceState.IntersectRay(query).Count > 0;
    }

    private void SaveGame()
    {
        var save = _simulation.Save();
        save["scene"] = new System.Text.Json.Nodes.JsonObject { ["x"] = _x, ["y"] = _y, ["heading"] = _heading, ["walkX"] = _walkX, ["walkY"] = _walkY, ["driving"] = _driving };
        var path = ProjectSettings.GlobalizePath("user://save.json");
        File.WriteAllText(path + ".tmp", save.ToJsonString());
        File.Move(path + ".tmp", path, true);
        _hud!.Say("ui.saved");
    }

    private void LoadGame()
    {
        var path = ProjectSettings.GlobalizePath("user://save.json");
        if (!File.Exists(path))
        {
            _hud!.Say("ui.no_save");
            return;
        }
        var save = System.Text.Json.Nodes.JsonNode.Parse(File.ReadAllText(path))!.AsObject();
        _simulation.Load(save);
        _simulation.Join(_me, "speler");
        var scene = save["scene"]!;
        (_x, _y, _heading) = (scene["x"]!.GetValue<double>(), scene["y"]!.GetValue<double>(), scene["heading"]!.GetValue<double>());
        (_walkX, _walkY, _driving) = (scene["walkX"]!.GetValue<double>(), scene["walkY"]!.GetValue<double>(), scene["driving"]!.GetValue<bool>());
        _speed = 0;
        _cameraYaw = _heading;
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

    private void Drive(double delta)
    {
        var throttle = (Input.IsPhysicalKeyPressed(Key.W) ? 1 : 0) - (Input.IsPhysicalKeyPressed(Key.S) ? 1 : 0);
        var steer = (Input.IsPhysicalKeyPressed(Key.A) ? 1 : 0) - (Input.IsPhysicalKeyPressed(Key.D) ? 1 : 0);
        var brake = Input.IsPhysicalKeyPressed(Key.Space) ? 3.5 : 0.35;
        _speed = Math.Clamp(_speed + throttle * 12 * delta - _speed * brake * delta, -8, 35);
        _heading += steer * delta * 1.8 * Math.Clamp(_speed / 8, -1, 1);
        double dx = Math.Sin(_heading) * _speed * delta, dy = Math.Cos(_heading) * _speed * delta;
        if (Blocked(_car.Position + Vector3.Up * 0.8f, new Vector3((float)dx, 0, (float)dy), 2.2f))
        {
            _speed = 0;
            return;
        }
        _x += dx;
        _y += dy;
        // the camera swings back behind the car while it moves
        _cameraYaw += Math.IEEERemainder(_heading - _cameraYaw, Math.Tau) * Math.Min(1, delta * Math.Abs(_speed) * 0.15);
    }

    private void Place(double delta)
    {
        _car.Position = new Vector3((float)(_x - _originX), 0, (float)(_y - _originY));
        _car.Rotation = new Vector3(0, (float)_heading, 0);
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
