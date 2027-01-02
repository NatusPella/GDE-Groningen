using Gde.World;
using Gde.Core;
using Gde.Game.Atmosphere;
using Gde.Game.Menu;
using Gde.Game.Multiplayer;
using Gde.Game.Settings;
using Gde.Game.Ui;
using Gde.Settings;
using Gde.Ui;
using Godot;

namespace Gde.Game;

/// <summary>What the settings and the choices of a save change outside the menu, and the loading screen.</summary>
public partial class Main
{
    private float _fov = (float)GameSettings.DefaultFov, _shake = 1;
    private bool _fixedQuality;
    // --effects=particles,mist,reflections,taa,fsr2 (or none) for measuring and screenshots: it wins over the settings
    private string[]? _effectsOnly;
    private LoadingScreen? _loading, _joining;
    private readonly TripWatch _trips = new();
    private (double X, double Y) _stood;
    private GameSettings _options = new();
    private readonly AutoResolution _autoResolution = new();
    private (EntityId Vehicle, GearMode Mode)? _geared;

    private void SetupOptions(Hud hud)
    {
        hud.SettingsChanged += ApplyOptions;
        // blood switched off on the old combat page stays off
        if (!_combat!.ShowGore && hud.Settings.Gore) hud.Change(s => s with { Gore = false });
        ApplyOptions(hud.Settings);
        hud.GameLoaded += UseSavedDifficulty;
        hud.GameLoaded += () => _trips.Loaded(Now);
        hud.CommandIssued += OnDifficulty;
        // chosen on the settings page: that is the difficulty of this save too
        _combat!.Command += command =>
        {
            // a guest too: how hard it is belongs to each player
            if (command is Gde.Combat.CombatSettingsCommand s && _session.Profile.Chosen(Me) != s.Difficulty)
            {
                // the first time is only telling (a new seat, somebody who joins): that asks the group nothing
                var changed = _session.Profile.Chosen(Me) is not null;
                Send(new SetDifficultyCommand(Me, s.Difficulty));
                _activities?.UseDifficulty(s.Difficulty);
                if (changed) ProposeWorldDifficulty(s.Difficulty);
            }
        };
        _audio!.Sounded += (sound, at) =>
            hud.Heard(sound, at, new WorldPos(_originX + _camera.Position.X, _originY + _camera.Position.Z), _cameraYaw);
    }

    // police and traffic are everybody's: with others around that is a vote
    private void ProposeWorldDifficulty(Gde.Combat.Difficulty level)
    {
        if (_lan is { Online: true }) Send(new Gde.Net.ProposeGroupVoteCommand(Me, ProfileSystem.Topic(level)));
    }

    private (PlayerId Player, Multiplayer.LanRole Role, double Level) _rageTold;

    // how angry drivers may get is this player's own; told again after joining or a change of host, the game does not save it
    private void TellRoadRage()
    {
        if (_hud is null || Guest && !_guestEntered) return;
        var now = (Me, _lan?.Role ?? default, _hud.Settings.RageFactor);
        if (now == _rageTold) return;
        _rageTold = now;
        Send(new Gde.Traffic.SetRoadRage(Me, now.Item3));
    }

    private void UseSavedDifficulty()
    {
        if (_session.Profile.Chosen(Me) is not { } difficulty) return;
        _combat!.Choose(difficulty);
        _activities?.UseDifficulty(difficulty);
    }

    private void ApplyOptions(GameSettings settings)
    {
        var before = _options;
        _options = settings;
        _fov = (float)settings.Fov;
        _shake = (float)settings.ShakeFactor;
        // --quality is for measuring and screenshots: it wins
        if (!_fixedQuality) _atmosphere.SetQuality((QualityName)(int)settings.Graphics);
        // --edges, like --quality, is for measuring and screenshots
        EdgeSmoothing.Eight = settings.Msaa8;
        EdgeSmoothing.Use(_fixedEdges ? EdgeSmoothing.Mode : settings.Edges, GetViewport());
        _atmosphere.NoFlashes = settings.NoFlashes;
        if (_combat is not null) _combat.NoFlashes = settings.NoFlashes;
        _atmosphere.ColourBlind = settings.Colors != ColorMode.Off;
        var picture = new PictureChoice((float)settings.Brightness, settings.Shadows, settings.Bloom, (float)settings.Resolution,
            settings.Particles, settings.MorningMist, settings.Reflections, settings.Upscaling, settings.TemporalSmoothing);
        _atmosphere.Picture = _effectsOnly is { } only
            ? picture with
            {
                Particles = only.Contains("particles"), Mist = only.Contains("mist"), Reflections = only.Contains("reflections"),
                Upscaling = only.Contains("fsr2") ? Upscaler.Fsr2 : only.Contains("fsr1") ? Upscaler.Fsr1 : only.Contains("auto") ? Upscaler.Auto : Upscaler.Off, Taa = only.Contains("taa"),
            }
            : picture;
        _atmosphere.WorldColour = settings.WorldColour switch { WorldColourMode.Off => 0, WorldColourMode.Print => 1.8, _ => 1 };
        _saver = settings.Saver;
        CapFrames();
        _streamer.Skyline = settings.FarSkyline;
        if (_audio is not null) (_audio.Mono, _audio.Ambience, _audio.Tower) = (settings.Mono, settings.Ambience, settings.TowerRadio);
        _session.Pedestrians.LivingScenes = settings.LivingScenes;
        if (_nav is not null) (_nav.ShiftJumps, _nav.NewsCards) = (settings.MapTeleport, settings.NewsCards);
        if (_lan is not null) _lan.ListActivity = settings.ListActivity;
        if (_combat is not null) _combat.ShowGore = settings.Gore;
        _drunkShare = settings.DrunkFx switch { DrunkEffects.Mild => 0.45, DrunkEffects.Off => 0, _ => 1 };
        if (_interiors is not null) _interiors.Detail = settings.InteriorDetail;
        if (_activities is not null) _activities.ClassicFootball = settings.ClassicFootball;
        if (_nav is not null)
        {
            _nav.ShowMinimap = settings.Minimap;
            _nav.Look(settings);
        }
        // the key on foot sets it too; only a change of the setting moves the camera
        if (before.FirstPerson != settings.FirstPerson) _firstPerson = settings.FirstPerson;
        _streamer.Reach = ViewRange.Reach(settings.ViewDistance);
        _streamer.View = settings.ViewDistance;
        _atmosphere.HazeShare = ViewRange.Haze(settings.ViewDistance);
        if (_camera is not null && !_vrAsked) _camera.Far = (float)Math.Max(FarPlane, _streamer.HorizonRadius + 5000);
        if (_combat is not null) (_combat.Fov, _combat.Shake, _combat.AutoAim) = (_fov, _shake, settings.AutoAim);
        _session.Pedestrians.StreetDensity = _session.Traffic.StreetDensity = settings.StreetShare * Gde.CityLife.SimulationLoad.Share((int)settings.Graphics);
        Gde.Football.Director.Cuts = settings.FootballCuts;
    }

    private void ToggleFirstPerson()
    {
        _firstPerson = !_firstPerson;
        _hud?.Change(s => s with { FirstPerson = _firstPerson });
    }

    /// <summary>What goes to the vehicle, with this player's own handling and help.</summary>
    private Gde.Vehicles.DriveCommand Drive(Gde.Vehicles.VehicleFamily family, double throttle, double steer, double brake, double arm, double bucket) =>
        new(Me, throttle, Handling.Steer(steer, family, _options), brake, arm, bucket, Sprint: Held("vehicle_boost"),
            Assist: Handling.Assist(family, _options, _combat?.Difficulty ?? Gde.Combat.Difficulty.Standaard),
            Trick: Held("vehicle_trick"));

    private (Gde.Core.PlayerId Player, bool Shops, bool Doors, bool Paid, bool Realistic, bool Online)? _access;

    // "Winkels open", "Deuren open", "Parkeerbeleid" and "Echte rijtijden" are this player's own: told to the world once, and again after joining
    private void FollowAccess()
    {
        var wanted = (Me, _options.ShopsAlwaysOpen, _options.AllDoorsOpen, _options.PaidParking, _options.TruckRealistic, _lan is { Online: true });
        if (_access == wanted || _session.Simulation.Find(Me) is null) return;
        _access = wanted;
        // here as well, so that a guest's prompt at the door agrees with the host
        _session.Interiors.SetAccess(Me, wanted.ShopsAlwaysOpen, wanted.AllDoorsOpen);
        Send(new Gde.Interiors.SetDoorAccess(Me, wanted.ShopsAlwaysOpen, wanted.AllDoorsOpen));
        _session.Parking.SetRules(Me, wanted.PaidParking);
        Send(new Gde.Parking.SetParkingRules(Me, wanted.PaidParking));
        Send(new Gde.Economy.SetTruckRealism(Me, wanted.TruckRealistic));
    }

    // "Schakelen": told once per vehicle, so the gearbox key stays in charge after that
    private void FollowGears()
    {
        if (!_driving || MyVehicle is not { } mine)
        {
            _geared = null;
            return;
        }
        var wanted = (mine.Id, _options.Gears);
        if (_geared == wanted || Gde.Vehicles.Gearbox.Tops(mine.Spec) is null) return;
        var first = _geared?.Vehicle != mine.Id;
        _geared = wanted;
        var manual = _options.Gears != GearMode.Automatic;
        // a vehicle that was left in manual stays so when the setting is the default
        if (mine.Manual != manual && (manual || !first)) Send(new Gde.Vehicles.SetGearbox(Me, manual));
    }

    private void FollowPicture(double delta)
    {
        _atmosphere.AutoScale = (float)_autoResolution.Update(delta, 1.0 / (_options.Saver ? 30 : 60), _options.AutoResolution && !_fixedQuality);
        WatchSlow(delta);
        WatchHitches();
    }

    private readonly SlowWatch _slow = new();
    private bool _slowSaid;

    // a machine that cannot keep up (#2068): once a session
    private void WatchSlow(double delta)
    {
        // loading and warming up say nothing about play
        if (_slowSaid || !_ready || _warm > 0 || _fixedQuality || _vrAsked || _options.Saver || _hud is null || !_slow.Update(delta)) return;
        _slowSaid = true;
        if (_options.Graphics == GraphicsLevel.Laag) return;
        // a level that differs from what the card gets was picked too, also in a file from before the flag
        // Hoog on a weak card is what the game itself used to choose there
        var now = _hud.Settings;
        var own = _hud.Settings.GraphicsChosen || now.Graphics != GameSettings.DefaultGraphics
            && !(now.Graphics == GraphicsLevel.Hoog && WeakGpu.Is(RenderingServer.GetVideoAdapterName()));
        if (!own) _hud.Change(s => s with { Graphics = s.Graphics - 1 });
        _hud.SayText(_texts[new TextKey(own ? "ui.advice.slow" : "ui.advice.slow.lowered")]);
    }

    /// <summary>Without a built world there is nothing to play; say so instead of stopping on a black screen.</summary>
    private bool WorldPresent(string data, string world)
    {
        var missing = WorldData.Missing(world, pictures: false) is { } part ? Path.Combine(world, part)
            : WorldData.Missing(data) is { } baked ? Path.Combine(data, baked)
            : null;
        if (missing is null) return true;
        GD.PushError($"incomplete world: {missing}");
        var present = File.Exists(Path.Combine(data, "manifest.json")) || File.Exists(Path.Combine(world, "index.json"));
        LoadFailed(present ? "ui.load.incomplete_world" : "ui.load.no_world", Path.GetDirectoryName(missing)!);
        return false;
    }

    private void LoadFailed(string reason, string folder)
    {
        var texts = Texts.Load();
        folder = Path.GetFullPath(folder.Length > 0 ? folder : ".");
        var searched = string.Format(texts[new TextKey("ui.load.searched")], folder);
        // the launcher reads this marker in the log (CrashAdvice)
        GD.PrintErr($"world data {reason}: {texts[new TextKey(reason)]} {searched}");
        SetProcess(false);
        SetPhysicsProcess(false);
        SetProcessInput(false);
        SetProcessUnhandledInput(false);
        // nothing half set up may keep running behind the message
        foreach (var child in GetChildren()) child.QueueFree();
        _loading = null;
        // a run without a screen has nobody to read it
        if (DisplayServer.GetName() == "headless") GetTree().Quit(1);
        else AddChild(new LoadingScreen(texts, () => GetTree().Quit()) { Error = reason, Detail = searched });
    }

    private static double Now => Time.GetTicksMsec() / 1000.0;

    /// <summary>What just happened to this player, for the picture of the next wait.</summary>
    private void WatchTrips(IReadOnlyList<IEvent> events)
    {
        _trips.Observe(events, Me, Now);
        // dropped at the hospital or the station: the camera comes down there once the screens are gone
        foreach (var happened in events)
            if (happened is PlayerArrested a && a.Player == Me || happened is Gde.Combat.PlayerRevived { Move: true } r && r.Player == Me)
                _arrivalAt = Now + 3.8;
    }

    private bool _startedOut;

    /// <summary>Whoever starts at the own front door starts inside, upstairs (game/js/spawnbinnen.js).</summary>
    private void StartIndoors(double x, double y)
    {
        // after the landing, not under it
        if (_arrival is { Open: true } || !double.IsPositiveInfinity(_arrivalAt)) return;
        if (_startedOut || _noFilms || _hud is null || _hud.Title is not null || _hud.MenuOpen || (_director?.Playing ?? false) || _room is null) return;
        _startedOut = true;
        // in the opening, carrying the boxes in is the player's own first step (a joiner too)
        if (OpeningAtDoor) return;
        var flat = Gde.Game.Street.HomePages.Flat;
        if (!_driving && Math.Abs(x - flat.X) < 6 && Math.Abs(y - flat.Y) < 6 && _session.Police.Status(Me).Stars == 0) _room.Show(Me);
    }

    private City.ArrivalShot? _arrival;
    private double _arrivalAt = double.PositiveInfinity;

    // "Doorgaan": the same short landing, once the world around the saved place stands
    private bool _landing, _recapWaits;

    private bool Landing => _landing || !double.IsPositiveInfinity(_arrivalAt) || _arrival is { Open: true };

    private void Arrive(double x, double y)
    {
        if (_recapWaits && !Landing)
        {
            _recapWaits = false;
            ShowRecap();
        }
        if (_landing && _hud is { MenuOpen: false, Title: null })
        {
            _landing = false;
            // no camera from the air over somebody who saved indoors or over a film
            if (!_noFilms && !_inRoom && _interiors is not { Indoors: true } && !(_director?.Playing ?? false)) _arrivalAt = Now + 0.5;
        }
        if (Now < _arrivalAt || _hud is null || _hud.MenuOpen) return;
        _arrivalAt = double.PositiveInfinity;
        if (_arrival is null) AddChild(_arrival = new City.ArrivalShot());
        _arrival.Start(new Vector3((float)(x - _originX), (float)_session.World.Terrain!.GroundHeight(x, y), (float)(y - _originY)), (float)_heading);
    }

    // the loading screen of a start still lies over the picture: no film runs behind it and nothing is heard
    private LoadingScreen? _cover;

    private bool Covered => _cover is not null && IsInstanceValid(_cover) && !_cover.IsQueuedForDeletion();

    private void UpdateLoading(double x, double y)
    {
        // the screen of the start of the app as much as that of a new or other game
        if (_loading is { } up && (up.Boot || up.Trip.Kind == LoadKind.Game || (_director?.Playing ?? false) || OpeningAhead)) _cover = up;
        if (_audio is not null) _audio.Curtained = Covered || (_director?.Veiled ?? false);
        UpdateJoining();
        var slept = _trips.TakeSleep();
        // a night loads nothing, and still has its picture
        if (slept is not null && _ready && _hud is { MenuOpen: false }) AddChild(new LoadingScreen(_texts, Quit) { Trip = slept, Runs = 2.4, Ends = true });
        if (_ready)
        {
            var warming = Warming();
            if (warming && _warm > SettleFrames) return;
            _stood = (x, y);
            _booted = true;
            if (!warming)
            {
                _loading?.Leave();
                _loading = null;
                if (JoinWhenReady()) return;
            }
            Arrive(x, y);
            StartIndoors(x, y);
            return;
        }
        // the title screen has its own picture, once everything is warm
        var title = _hud?.Title is not null;
        if (title && _warmed)
        {
            _loading?.Leave();
            _loading = null;
        }
        // a screenshot run looks at the world, not at this
        if (_hud is null || _hud.MenuOpen && !(title && _loading is not null)) return;
        if (_loading is null)
        {
            AddChild(_loading = NewLoading(x, y));
        }
        _loading.Holds = !_warmed;
        _loading.Show(_streamer.Progress(x, y) * (_warmed ? 1 : TilesShare));
    }

    private bool OpeningAhead => !_noFilms && _session.Story.CurrentStep(Me) is { Id: "M00" } && _session.Story.MissionOf(Me)?.Stage is null or 0;

    private LoadingScreen NewLoading(double x, double y)
    {
        var area = _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Neighbourhood, x, y) ?? _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.District, x, y);
        var metres = Math.Sqrt((x - _stood.X) * (x - _stood.X) + (y - _stood.Y) * (y - _stood.Y));
        var trip = _booted ? _trips.Take(metres, Now) : new LoadTrip(LoadKind.Game);
        var mission = trip.Kind == LoadKind.Mission && _session.Story.CurrentStep(Me) is { } step
            ? new MissionBand(T(new TextKey(step.Title)), _session.Story.MissionOf(Me)?.Stage ?? 0, step.Stages.Length, step.Reward)
            : null;
        return new LoadingScreen(_texts, Quit)
        {
            // a new story starts in the plane, far from where the player will stand
            Place = OpeningAhead ? T("ui.load.place.air") : area is null ? TownName(x, y) : T(area.Name),
            Boot = !_booted,
            Trip = trip,
            Mission = mission,
            // a part was filled by the screen of the hospital or the station
            From = trip.Kind is LoadKind.Hospital or LoadKind.Police ? 0.7f : 0,
            ToTitle = Online ? null : LeaveForTitle,
        };
    }

    // out of a wait that does not end: the loading screen goes, the title screen comes
    private void LeaveForTitle()
    {
        _loading?.QueueFree();
        _loading = null;
        ToTitle();
    }

    // looking for and connecting to the game of somebody else: over the menu it was asked from
    private void UpdateJoining()
    {
        var waiting = _hud is not null && _lan is { Role: LanRole.Searching or LanRole.Joining };
        if (waiting && _joining is null) AddChild(_joining = new LoadingScreen(_texts, Quit) { Cancel = _lan!.Leave });
        else if (!waiting && _joining is not null)
        {
            _joining.QueueFree();
            _joining = null;
        }
    }
}
