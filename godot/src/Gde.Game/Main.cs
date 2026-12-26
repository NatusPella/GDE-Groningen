using System.Globalization;
using System.Text.Json;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Phase 0 drive test. User arguments (after --): --data=dir, --bench=seconds, --report=file, --shots=dir, --speed=m/s.
/// Without --bench or --shots: drive with W A S D.
/// </summary>
public partial class Main : Node3D
{
    private TileStreamer _streamer = null!;
    private RoutePath _route = null!;
    private Node3D _car = null!;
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
        _car = new Node3D();
        _car.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(1.8f, 1.2f, 4.2f) }, Position = new Vector3(0, 0.8f, 0), MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.7f, 0.05f, 0.05f), Metallic = 0.5f, Roughness = 0.3f } });
        AddChild(_car);
        _camera = new Camera3D { Far = 3000, Fov = 70 };
        AddChild(_camera);
        _camera.MakeCurrent();
    }

    public override void _Process(double delta)
    {
        if (_ready)
        {
            if (_manual) Drive(delta);
            else FollowRoute(delta);
        }
        if (Math.Abs(_x - _originX) > 500 || Math.Abs(_y - _originY) > 500)
        {
            var shift = new Vector3((float)(_originX - _x), 0, (float)(_originY - _y));
            (_originX, _originY) = (_x, _y);
            _streamer.Rebase(_x, _y);
            _camera.Position += shift;
        }
        _streamer.Update(_x, _y, !_ready);
        Place(delta);

        if (!_ready)
        {
            if (!_streamer.Settled(_x, _y)) return;
            _ready = true;
            _loadSeconds = Time.GetTicksMsec() / 1000.0;
            if (_bench > 0) _stats = new FrameStats(GetViewport().GetViewportRid());
            GD.Print($"ready after {_loadSeconds:0.00} s, {_streamer.LoadedTiles} tiles");
            return;
        }

        _elapsed += delta;
        _stats?.Sample();
        if (_shots is not null && _elapsed > 3 + _shot * 8) Screenshot();
        if (_bench > 0 && _elapsed >= _bench) Finish();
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
        _speed = Math.Clamp(_speed + throttle * 14 * delta - _speed * 0.6 * delta, -8, 35);
        _heading += steer * delta * 1.8 * Math.Clamp(_speed / 8, -1, 1);
        double dx = Math.Sin(_heading) * _speed * delta, dy = Math.Cos(_heading) * _speed * delta;
        var from = _car.Position + Vector3.Up * 0.8f;
        var reach = new Vector3((float)dx, 0, (float)dy);
        var query = PhysicsRayQueryParameters3D.Create(from, from + reach + reach.Normalized() * 2.2f);
        if (reach.LengthSquared() > 0 && GetWorld3D().DirectSpaceState.IntersectRay(query).Count > 0)
        {
            _speed = 0;
            return;
        }
        _x += dx;
        _y += dy;
    }

    private void Place(double delta)
    {
        _car.Position = new Vector3((float)(_x - _originX), 0, (float)(_y - _originY));
        _car.Rotation = new Vector3(0, (float)_heading, 0);
        var back = new Vector3((float)-Math.Sin(_heading), 0, (float)-Math.Cos(_heading));
        var wanted = _car.Position + back * 14 + Vector3.Up * 7;
        _camera.Position = _ready ? _camera.Position.Lerp(wanted, (float)Math.Min(1, delta * 6)) : wanted;
        _camera.LookAt(_car.Position + Vector3.Up * 1.5f);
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
