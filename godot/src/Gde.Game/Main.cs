using System.Globalization;
using System.Text.Json;
using Gde.Core;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// The game scene. User arguments (after --): --data=dir, --world=dir, --bench=seconds, --vsync (with --bench),
/// --stand (stay at --at instead of driving the route), --occlusion=on|off (skip what buildings hide or draw it, to compare), --report=file, --speed=m/s,
/// --car-debug (handling readout),
/// --quality=laag|middel|hoog|ultra, --effects=particles,mist,reflections,taa,fsr1,fsr2|none, --cheats, --import=file (a JavaScript save), --host, --online, --public=name, --join=code,
/// --address=ip, --name=text, --trailer=shots.json (Main.Trailer.cs). With --server it is the dedicated server (Server/ServerNode.cs).
/// Test arguments are in Main.Test.cs. Without --bench or --shots: the playable game. The parts are in the Main.*.cs files.
/// </summary>
public partial class Main : Node3D
{
    private const float FarPlane = 32000;

    private TileStreamer _streamer = null!;
    private Nature.GroundCoverWindow? _ground;
    private RoutePath _route = null!;
    private GameSession _session = null!;
    private Camera3D _camera = null!;
    private FrameStats? _stats;
    private double _accumulator, _originX, _originY, _bench, _elapsed, _loadSeconds, _loadFrom;
    private string? _report;
    private bool _ready, _manual, _benchVsync, _started, _stand;
    // null: by the graphics level
    private bool? _occlusion;

    public override async void _Ready()
    {
        ErrorLog.Install();
        // before anything is drawn: it keeps the shaders of everything that comes into the tree
        AddChild(new Rendering.ShaderVariants());
        LoadClock.Step("start");
        // full collections run beside the game: a blocking one costs a frame 100 to 250 ms on a heap this size
        // the runtime on a phone (Mono) has no latency modes and throws, which would end the start right here
        if (!OS.HasFeature("android")) System.Runtime.GCSettings.LatencyMode = System.Runtime.GCLatencyMode.SustainedLowLatency;
        var raw = OS.GetCmdlineUserArgs();
        // started by an invitation link: nothing else on the command line counts
        if (Gde.Game.Release.InviteLink.Started(raw, out var invitation)) (raw, _invitation) = ([], invitation);
        var args = raw.Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a.Length > 1 ? a[1] : "");
        if (Device.Phone) Gde.Game.Ui.FingerButtons.Watch(GetTree());
        _ = Gde.World.Prejit.Start(typeof(Main).Assembly, typeof(Gde.Core.Simulation).Assembly, typeof(Gde.World.NavGraph).Assembly,
            typeof(Gde.Vehicles.VehicleSystem).Assembly, typeof(Gde.Net.ProposeGroupVoteCommand).Assembly);
        // the dedicated server: the same game, without anything of the scene
        if (args.ContainsKey("--server"))
        {
            SetProcess(false);
            SetProcessInput(false);
            SetProcessUnhandledInput(false);
            AddChild(new Server.ServerNode(args));
            return;
        }
        MouseGrab.Install(this);
        // a video driver too old for the shaders: another run, on OpenGL, takes over (#2047)
        if (Rendering.RendererSwitch.HandOver(this, args))
        {
            SetProcess(false);
            SetPhysicsProcess(false);
            SetProcessInput(false);
            SetProcessUnhandledInput(false);
            return;
        }
        // before the first picture: the whole screen, and a phone that does not lock itself while it waits
        HoldScreen();
        if (!GameData(args))
        {
            SetProcess(false);
            SetPhysicsProcess(false);
            SetProcessInput(false);
            SetProcessUnhandledInput(false);
            return;
        }
        // after the server and a missing data folder: crash reports and statistics, only with consent
        Privacy.GameTelemetry.Install(this, raw);
        // the one world folder of the bake (ADR 0111): the world itself and its baked tiles
        var data = args.GetValueOrDefault("--data") ?? GamePaths.Data("wereld");
        _bench = Number(args, "--bench", 0);
        _report = args.GetValueOrDefault("--report");
        _benchVsync = args.ContainsKey("--vsync");
        ReadTestArguments(args);
        SetupTrailer(args);
        AddChild(new Ui.Accessibility { Report = args.GetValueOrDefault("--a11y") });
        AskVr(args);
        if (args.TryGetValue("--audit-sheets", out var recording) && AuditAllowed)
        {
            SetProcess(false);
            SetPhysicsProcess(false);
            SetProcessInput(false);
            SetProcessUnhandledInput(false);
            MakeSheets(recording);
            return;
        }
        // the figure catalogue and the scale check need no world
        if (args.TryGetValue("--catalogue", out var catalogue))
        {
            SetProcess(false);
            SetPhysicsProcess(false);
            SetProcessInput(false);
            SetProcessUnhandledInput(false);
            AddChild(new Catalogue(catalogue, args.GetValueOrDefault("--only") ?? ""));
            return;
        }
        if (args.TryGetValue("--creator", out var creatorDir))
        {
            SetProcess(false);
            SetPhysicsProcess(false);
            SetProcessInput(false);
            SetProcessUnhandledInput(false);
            AddChild(new Wardrobe.CreatorSheets(creatorDir));
            return;
        }
        if (args.TryGetValue("--voertuigen", out var sheets))
        {
            SetProcess(false);
            SetPhysicsProcess(false);
            SetProcessInput(false);
            SetProcessUnhandledInput(false);
            AddChild(new VehicleSheet(sheets, args.GetValueOrDefault("--only") ?? ""));
            return;
        }
        if (args.TryGetValue("--lineup", out var lineup))
        {
            SetProcess(false);
            SetPhysicsProcess(false);
            SetProcessInput(false);
            SetProcessUnhandledInput(false);
            AddChild(new LineUp(lineup));
            return;
        }
        _manual = _trailer is null && (_vrAsked || Gde.Ui.ShotArguments.Played(_bench > 0, _shots is not null, _demo, _opens.Count > 0, args.ContainsKey("--at"), _presses.Count > 0, args.ContainsKey("--title")));

        var world = GamePaths.World(args.GetValueOrDefault("--world"), data);
        if (!WorldPresent(data, world)) return;
        // the own picture first: setting up the game takes seconds and nothing is drawn meanwhile
        if (_manual && !_vrAsked && DisplayServer.GetName() != "headless")
        {
            // The scale of the settings before the first picture: a change while setting up throws away the letters of
            // what stands on screen, and nothing draws them again while the thread is busy (black and white blocks).
            Settings.SettingsApplier.Apply(new Gde.Settings.SettingsStore(ProjectSettings.GlobalizePath("user://settings.json")).Current, GetTree().Root);
            AddChild(_loading = new Ui.LoadingScreen(Ui.Texts.Load(), () => GetTree().Quit())
                { Boot = true, Warning = MemoryGuard.Room == MemoryRoom.Scarce ? "ui.load.low_memory" : null });
            await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            GD.Print($"first own picture after {Time.GetTicksMsec() / 1000.0:0.00} s");
            LoadClock.Step("first picture");
        }
        // a world that cannot be read says so: without this the loading screen stays up for ever
        try
        {
            Setup(args, data, world);
        }
        catch (Exception e)
        {
            GD.PushError(e.ToString());
            LoadFailed("ui.load.broken", world);
        }
    }

    private void Setup(Dictionary<string, string> args, string data, string world)
    {
        var manifest = JsonSerializer.Deserialize<BakedManifest>(File.ReadAllText(Path.Combine(data, "manifest.json")))!;
        _route = new RoutePath(manifest.Route);
        var (x, y) = _route.At(0);
        // whoever plays starts at home; benchmark and screenshot runs keep the start of the measured route
        var atHome = !args.ContainsKey("--at") && (_title || _bench == 0 && _shots is null && !_demo);
        if (atHome) (x, y) = (HomeStart.WalkX, HomeStart.WalkY);
        if (ArgumentPosition(args, "--at") is { } at) (x, y) = (at.X, at.Y);
        (_originX, _originY) = (x, y);
        _fixedQuality = args.ContainsKey("--quality");
        SetupScene(args);
        LoadClock.Step("scene");
        _streamer = new TileStreamer(GetWorld3D(), data, manifest) { Lamps = _atmosphere };
        _streamer.Rebase(_originX, _originY);
        if (args.TryGetValue("--occlusion", out var occlusion)) _occlusion = occlusion != "off";
        _stand = args.ContainsKey("--stand");
        _streamer.PrepareProps();
        LoadClock.Step("street-models");
        _ground = new Nature.GroundCoverWindow(data, manifest);
        if (_bench > 0) DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
        RenderingServer.ViewportSetMeasureRenderTime(GetViewport().GetViewportRid(), true);
        Stamp(0.1f);
        // the launcher gives an older version a copy of the saves of its own (ADR 0115); the playbot keeps its own
        var saves = args.TryGetValue("--playbot", out var botDirectory) ? Path.Combine(Path.GetFullPath(botDirectory), "saves")
            : System.Environment.GetEnvironmentVariable("GDE_SAVES") is { Length: > 0 } own ? own : ProjectSettings.GlobalizePath("user://saves");
        // the long part of setting up: a line in the load log and a stamp further for each piece
        _session = new GameSession(world, GamePaths.DataSource(), saves, GamePaths.SharedData, (part, share) =>
        {
            LoadClock.Step(part);
            Stamp(0.1f + 0.15f * share);
        });
        _session.Saves.Log = reason => GD.PushError(reason);
        LoadClock.Step("session");
        GuardSystems();
        Stamp(0.25f);
        _session.UseProps(data);
        _streamer.Hollows = [.. _session.InteriorSurroundings.Buildings.Halls.All.SelectMany(h => h.Rooms)
            .Select(r => new Gde.World.Occluders.Hollow((float)r.X, (float)r.Y, (float)r.Ux, (float)r.Uy, (float)r.HalfLength, (float)r.HalfWidth))];
        _session.Simulation.Join(Me, "speler");
        _session.Cheating.AllOpen = args.ContainsKey("--cheats");
        _carDebugOn = args.ContainsKey("--car-debug");
        SetupPlayer(x, y, args, atHome);
        SetupModules();
        LoadClock.Step("modules");
        Stamp(0.4f);
        SetupMoves();
        SetupExtras();
        SetupMovement(data, world);
        if (!_vrAsked) SetupTouch(args);
        SetupLan(world);
        // --hud shows the HUD in a screenshot run, to check it on screen
        // a film needs the screen as well
        // in VR there is no flat screen: the wrist panel stands in for the HUD
        if (!_vrAsked && (_manual || args.ContainsKey("--hud") || args.ContainsKey("--film") || _trailer is not null)) SetupScreen(world);
        LoadClock.Step("screens");
        SetupVr();
        Stamp(0.5f);
        // the other half of the stamps fills while the world streams in
        if (_loading is not null) _loading.From = 0.5f;
        SetupMultiplayer(args);
        SetupStart(args);
        SetupBot(args);
        SetupPad(args);
        if (_trailer is not null) PlaceTrailerPlayer();
        if (_bench > 0)
        {
            FrameProbe.Wrap(_session.Simulation);
        }
        _session.Stepped = () =>
        {
            if (_bench > 0) FrameProbe.Mark(FramePart.Tick);
            WatchTrips(_session.Simulation.LastEvents);
        };
        _auditData = data;
        SetupAudit(args);
        SetupPlayBot(args);
        // before the tiles come in, the peak of a start
        Compact();
        _started = true;
        LoadClock.Step("set up");
    }

    // What a building hides is not drawn. Not on Ultra, where the test on the processor cost more than the graphics
    // card saved. Off where the camera may look at a wall from a side that is not drawn, so
    // that the wall would hide what shows through it: cut away rooms, and the free cameras of films and photos.
    private void CullHidden()
    {
        var cull = (_occlusion ?? _atmosphere.Quality != Atmosphere.QualityName.Ultra) && !_streamer.CutNear(_camera.Position, 5) && !_photo.Active && !(_lookout?.Active ?? false) && !(_director?.Filming ?? false);
        var viewport = GetViewport();
        if (viewport.UseOcclusionCulling != cull) viewport.UseOcclusionCulling = cull;
    }

    // one stamp further while setting up; drawn at once, the engine does not get a turn in between
    private void Stamp(float progress)
    {
        if (_loading is null) return;
        _loading.Show(progress);
        RenderingServer.ForceDraw();
    }

    private static double Number(Dictionary<string, string> args, string name, double fallback) =>
        args.TryGetValue(name, out var text) ? double.Parse(text, CultureInfo.InvariantCulture) : fallback;

    private static WorldPos? ArgumentPosition(Dictionary<string, string> args, string name)
    {
        if (!args.TryGetValue(name, out var text)) return null;
        var parts = text.Split(',');
        return new WorldPos(double.Parse(parts[0], CultureInfo.InvariantCulture), double.Parse(parts[1], CultureInfo.InvariantCulture));
    }

    public override void _Process(double delta)
    {
        if (!_started) return;
        // first in the frame: what was drawn last, the laid out texts and the state then belong together
        AuditFrame(delta);
        PlayBotFrame(delta);
        if (_botFinished) return;
        FrameProbe.Begin();
        UpdateMultiplayer(delta);
        FrameProbe.Mark(FramePart.Net);
        UpdateExtras(delta);
        FrameProbe.Mark(FramePart.Extras);
        if (_ready && Gde.Cutscenes.FilmRules.WorldRuns(Online, _hud?.MenuOpen ?? false, _photo.Active, _director?.Filming ?? false))
        {
            // a trailer stands its player at the shot and lets the world wait for its tiles
            if (_trailer is not null || _stand) { }
            else if (!_manual) FollowRoute(delta);
            else
            {
                if (_vr is not null) VrInput(delta);
                Walk(delta);
            }
            if (Guest)
            {
                SimulateGuest(delta);
                if (SeatOf(Me) is { Seat: 0 } car) _streetSolids?.TellHost(Me, car.Vehicle.Position.X, car.Vehicle.Position.Y, Send);
                if (SeatOf(Me) is { Seat: 0 } own)
                    _session.Bystanders.Detect(Me, own.Vehicle.Spec, own.Vehicle.Position.X, own.Vehicle.Position.Y, own.Vehicle.Heading, own.Vehicle.Speed, Send);
                WatchTrips(_guestEvents);
            }
            else if (!_trailerHeld && !PointsHold) Simulate(delta);
        }
        _choices.Run(_ready && !Online && ((_hud?.MenuOpen ?? false) || (_director?.Filming ?? false)), StepBehindMenu);
        var (focusX, focusY) = _director?.Elsewhere ?? TitleView() ?? (FocusX, FocusY);
        if (Math.Abs(focusX - _originX) > 500 || Math.Abs(focusY - _originY) > 500)
        {
            var shift = new Vector3((float)(_originX - focusX), 0, (float)(_originY - focusY));
            (_originX, _originY) = (focusX, focusY);
            _streamer.Rebase(_originX, _originY);
            _camera.Position += shift;
            ShiftCameraBlend(shift);
        }
        // after a jump nothing looks at the new place before its ground is in: every question would wait for a tile
        if (!_ready && _land && !_session.TerrainReady(focusX, focusY))
        {
            UpdateLoading(focusX, focusY);
            LoadClock.Frame();
            return;
        }
        CullHidden();
        PushGrass();
        WakeWater();
        _streamer.Ahead = _director?.Coming;
        _streamer.Rush = _director?.Waiting ?? false;
        _streamer.Tidy = _director?.Filming ?? false;
        _streamer.Home = Device.Phone ? null : _director?.Home;
        _streamer.Course = _nav?.Route is { Route: { } course } way ? (course.Points, way.Segment) : default;
        _streamer.Eye = (_originX + _camera.Position.X, _originY + _camera.Position.Z);
        _streamer.Update(focusX, focusY, !_ready);
        _ground!.Update(focusX, focusY, !_ready);
        FrameProbe.Mark(FramePart.Tiles);
        Draw(delta);
        FilmRenderCutscene();
        TitleCamera(delta);
        DrawLookout(delta);
        UpdateLoading(focusX, focusY);

        if (!_ready)
        {
            if (_loadFrom < 0) _loadFrom = Time.GetTicksMsec() / 1000.0;
            LoadClock.Frame();
            if (!_streamer.Settled(focusX, focusY) || !_session.TerrainReady(focusX, focusY)) return;
            _ready = true;
            if (!_warmed) Compact();
            if (_land) Land();
            _land = false;
            _loadSeconds = Time.GetTicksMsec() / 1000.0;
            if (_bench > 0)
            {
                // the settings of the player have applied themselves by now
                DisplayServer.WindowSetVsyncMode(_benchVsync ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled);
            }
            _warm = WarmFrames;
            if (_manual && !_vrAsked && !(_hud?.MenuOpen ?? false)) MouseGrab.Capture();
            // the first load counts from the start of the engine, a later one from when it began
            GD.Print($"ready after {_loadSeconds - _loadFrom:0.00} s ({_loadSeconds:0.00} s since the start), {_streamer.LoadedTiles} tiles");
            _loadFrom = -1;
            LoadClock.Step("tiles");
            return;
        }

        if (_warm > SettleFrames) return;
        HoldRide(delta);
        DeliverMail(delta);
        ShowHud(delta);
        UpdateInteraction(delta);
        FrameProbe.Mark(FramePart.Hud);
        Sound(delta);
        FrameProbe.Mark(FramePart.Sound);
        FrameProbe.EndFrame(GetViewport().GetViewportRid());
        _elapsed += delta;
        _stats?.Sample();
        if (Device.Phone) LoadClock.Play(delta, GetViewport(), $"{_atmosphere.Quality}, {_streamer.LoadedTiles} tiles");
        // the settings of the player turn vsync on again; with a sleeping screen that holds a test run at 4 to 8 fps
        if (TestRun && !_benchVsync && DisplayServer.WindowGetVsyncMode() != DisplayServer.VSyncMode.Disabled)
            DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
        RunTest();
        RunBot();
        RunTrailer(focusX, focusY);
        if (_bench > 0 && _elapsed >= _bench) Finish();
    }

    private void Finish()
    {
        var json = JsonSerializer.Serialize(_stats!.Report(_loadSeconds, _streamer.WorstUploadMs, _streamer.LoadedTiles), new JsonSerializerOptions { WriteIndented = true });
        GD.Print(json);
        GD.Print(FrameProbe.Report());
        var bikes = 0;
        foreach (var vehicle in _session.Traffic.Vehicles)
            if (vehicle.Kind == Gde.Traffic.VehicleKind.Bike) bikes++;
        GD.Print($"crowd: {_walkerCount} walkers, {bikes} bikes");
        // once: a report that cannot be written must not be tried (and complained about) every frame
        _bench = 0;
        try
        {
            if (_report is not null) File.WriteAllText(_report, json);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or NotSupportedException)
        {
            GD.PushError($"cannot write the report {_report}: {e.Message}");
        }
        Quit();
    }

    // however the game is left: no thread may still be building tiles when the engine lets go
    public override void _ExitTree() => _streamer?.Halt();

    public override void _Notification(int what)
    {
        if (what == NotificationWMCloseRequest) LeaveAndSave();
        else if (what == NotificationWMGoBackRequest) GoBack();
        // Android may end an app in the background without asking
        else if (what == NotificationApplicationPaused)
        {
            if (!Guest) SaveNow();
        }
        // minimising takes the focus away; the window mode has changed a moment later
        else if (what == NotificationApplicationFocusOut || what == NotificationApplicationFocusIn)
        {
            Callable.From(CapFrames).CallDeferred();
            if (what == NotificationApplicationFocusIn) HoldScreen();
        }
    }

    private bool _saver;

    private void CapFrames() => Engine.MaxFps = _vrAsked ? 0 : Gde.Cutscenes.FilmRules.FrameCap(_saver, DisplayServer.WindowGetMode() == DisplayServer.WindowMode.Minimized);

    // test and benchmark runs never touch the saves of the player
    private bool TestRun => _bench != 0 || _trailer is not null || _shots is not null || _demo || _presses.Count > 0 || _findings is not null;

    private void SaveNow()
    {
        if (_ready && !TestRun) _hud?.SaveOnExit();
    }

    private bool _leftForGood;

    // a host saves the world as it is before handing it on; a guest saves the own game
    private void LeaveAndSave()
    {
        FinishAudit();
        if (_leftForGood) return;
        _leftForGood = true;
        var guest = Guest;
        Gde.Ui.SaveMenu.LeaveWithSave(guest, guest && _lan!.OwnWithEarnings() is not null, SaveNow, () => _lan?.LeaveAndWait(), () => _hud?.PlayAs(Me));
    }

    private void Quit()
    {
        SetProcess(false);
        LeaveAndSave();
        _streamer.Clear();
        GetTree().Quit();
    }
}
