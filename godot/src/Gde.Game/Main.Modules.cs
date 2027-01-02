using Gde.Atlas;
using Gde.Core;
using Gde.Cutscenes;
using Gde.Game.Activities;
using Gde.Game.Audio;
using Gde.Game.Business;
using Gde.Game.City;
using Gde.Game.Combat;
using Gde.Game.Controls;
using Gde.Game.Craft;
using Gde.Game.Interiors;
using Gde.Game.Map;
using Gde.Game.Multiplayer;
using Gde.Game.Places;
using Gde.Game.Progress;
using Gde.Game.Services;
using Gde.Game.SideJobs;
using Gde.Game.Story;
using Gde.Game.Ui;
using Gde.Game.Ui.Shops;
using Gde.Game.Wardrobe;
using Gde.Story;
using Gde.Ui;
using Godot;

namespace Gde.Game;

/// <summary>The presentation of the other systems, and the screens.</summary>
public partial class Main
{
    private Province.ProvinceView? _province;

    private Texts _texts = null!;
    private readonly List<Node> _screenNodes = [];
    private string _world = "";
    private PlayerId _screenPlayer;
    private Hud? _hud;
    private GameInput _input = null!;
    private ShopScreen _counter = null!;
    private NavigationUi? _nav;
    private AudioDirector? _audio;
    private Dialogue _dialogue = null!;
    private CutsceneDirector? _director;
    private readonly FilmCurtain _curtain = new();
    private CombatView? _combat;
    private ServicesView? _servicesView;
    private CityLife.VignetteView? _vignettes;
    private ActivitiesView? _activities;
    private ArenaView? _arena;
    private Incidents.IncidentsView? _incidents;
    private InteriorController? _interiors;
    private SideJobsView? _sideJobs;
    private CraftController? _craft;
    private Kade.KadeController? _kade;
    private SheetScreen? _sheet;
    private RebindScreen? _rebind;
    private Control _sheets = null!;
    private ClothesShopPages _clothesPages = null!;
    private ErrandPages _errandPages = null!;
    private Release.ReleaseNode _release = null!;
    private StoryGuideView _guide = null!;
    private Transit.TransportHub? _transport;
    private Notices? _notices;
    private ExploreView? _explore;
    private BusinessPages _businessPages = null!;
    private FarmPages _farmPages = null!;
    private ClosetPages _closetPages = null!;
    private BarberPages _barberPages = null!;
    private AchievementPages _achievementPages = null!;
    private CollectionPages _collectionPages = null!;
    private CareerPages _careerPages = null!;

    private void SetupModules()
    {
        _texts = Texts.Load();
        AddChild(_input = new GameInput());
        _input.PadLost += () => _hud?.OpenMenu();
        SetupWorldViews();
        SetupDecor();
    }

    private string Translate(TextKey key) => _texts[key];
    private string T(string key) => _texts[new TextKey(key)];
    private string T(TextKey key) => _texts[key];

    /// <summary>Everything that is on the screen of the local player or heard by them.</summary>
    private void SetupScreen(string world)
    {
        (_world, _screenPlayer) = (world, Me);
        // everything added below goes again when the seat changes; who gets in and out is drawn by others too
        _ = Boarders;
        var before = GetChildCount();
        _hud = new Hud(_texts);
        AddChild(_hud);
        AddChild(new Ui.PadHints(T));
        _audio = new AudioDirector
        {
            Persist = _shots is null && !_demo && _presses.Count == 0,
            Noise = NoiseMap.Load(Path.Combine(_session.GameDirectory, "data", "geluid_lden.bin")),
        };
        AddChild(_audio);
        _audio.Attach(Me, new AudioPlaces(this));
        _audio.Raced = id => _session.Activities.Data.All.Any(a => a.Id == id && a.Rules == "race");
        _audio.NowPlaying += ShowNowPlaying;
        _audio.Tuned += ShowRadioCard;
        Ui.SettingsPage.Radio = new(() => _audio is { RadioWanted: true } on ? on.Channel : null, TuneTo);
        _nav = new NavigationUi(_session.Map, _session.Phone, _texts);
        _nav.Command += Choose;
        _nav.Taken = MapKeysTaken;
        _nav.Home = new WorldPos(HomeStart.DoorX, HomeStart.DoorY);
        _nav.Loaded += map => PlaceLabels.AddTo(map, _session.PlaceCatalog, _texts);
        AddChild(_nav);
        _nav.Travel(_session.Map);
        _nav.Quarters((x, y) => Gde.Game.Map.AreaLabel.Quarter(_session.PlaceCatalog, x, y) is { } quarter ? T(quarter) : null);
        _nav.LoadWorld(world, () => _session.ProvinceRoutes, _session.CoreRoads);
        _nav.LoadWater(Path.Combine(_session.GameDirectory, "vaarnet.json"));
        _nav.Boat = () => _craft?.Craft is { Spec.Family: Gde.Vehicles.VehicleFamily.Boat } sailed ? sailed.Spec.Id : null;
        _dialogue = new Dialogue();
        _dialogue.Setup(_texts, _hud, _audio);
        _dialogue.Held = () => _sheetPages is Town.BeppePages && _sheet is not null && Godot.GodotObject.IsInstanceValid(_sheet) && _sheet.IsInsideTree();
        AddChild(_dialogue);
        AddChild(_release = new Release.ReleaseNode(_texts, _hud.SayText));
        SetupPlayReport();
        SetupCutscenes();

        _combat = new CombatView(_session.Combat, _session.CombatCatalog, _session.CombatSurroundings, _texts, Me, _walker, _camera) { Watching = () => Guest };
        _combat.Command += Send;
        _combat.Relocate += Relocate;
        _combat.Cue += (key, gain) => _audio?.PlaySfx(key, gain: gain);
        AddChild(_combat);
        _servicesView = ServicesView.Create(_session.Simulation, _session.Services, _texts, Me);
        _servicesView.EventPropBuilt = StandEventProp;
        AddChild(_servicesView);
        AddChild(_vignettes = new CityLife.VignetteView(_session.Pedestrians, (x, y) => _session.World.Terrain!.TerrainHeight(x, y))
            { Scenery = _streamer.SetScenery });
        _activities = ActivitiesView.Create(_session.Simulation, _session.Activities, _texts, Me, _input, Send);
        AddChild(_activities);
        _activities.Ground = (x, y) => _session.World.Terrain!.TerrainHeight(x, y);
        _activities.FreeSpot = (x, y) => !_session.World.Terrain!.InBuilding(x, y) && !_session.World.Terrain!.IsWater(x, y);
        _activities.ShapeGhost(_session.VehicleCatalog, () => MyVehicle?.Spec);
        _activities.Chased = () => _session.Police.Status(Me).Stars > 0;
        _activities.Remote = frame => _lan?.Guest?.TryReadScene(frame) ?? false;
        AddChild(_incidents = new Incidents.IncidentsView(_session.Clock) { Ground = (x, y) => _session.World.Terrain!.TerrainHeight(x, y) });
        _arena = new ArenaView(_session.Arena, _session.Simulation, _texts, () => Me, _input, Send);
        AddChild(_arena);
        _interiors = new InteriorController(_session.Simulation, _session.Interiors, _session.InteriorSurroundings, _session.InteriorContent, _texts, Me);
        _interiors.Yields = door => NearVehicle is { } near && Math.Sqrt(Math.Pow(near.X - _walkX, 2) + Math.Pow(near.Y - _walkY, 2)) < door.DistanceTo(Focus);
        _interiors.Step = to => (_walkX, _walkY) = (to.X, to.Y);
        // a good day in your own shop shows: one figure per 150 euro of turnover, at most six
        _interiors.OwnCustomers = building =>
            _session.InteriorSurroundings.Buildings.Info(building) is { } info && _session.Business.Premises.Find(Me, info.PropertyId) is { } own
                ? (int)Math.Clamp(_session.Business.Premises.LastDay(Me).FirstOrDefault(d => d.Building == own.Id)?.Revenue / 150 + 1 ?? 1, 1, 6) : 0;
        _interiors.Ground = _session.World.GroundHeight;
        _interiors.Hour = () => _session.Clock.Hour;
        _interiors.Sfx = key => _audio?.PlaySfx(key);
        _interiors.Day = () => _session.Clock.Day;
        _interiors.Cut = _streamer.Cut;
        AddChild(_interiors);
        AddChild(new WindowRoomMap(_session, () => Focus) { Show = _streamer.SetWindowRooms });
        SetupForum();
        SetupMarkt();
        SetupLandmarks();
        _cityView = new CityView(Me, _session.PlaceCatalog, _hud, Translate, (x, y) => _session.World.Terrain!.CanStand(x, y, _session.World.GroundHeight(x, y)));
        _cityView.Relocate += Relocate;
        _cityView.Compliment = Compliment;
        AddChild(_cityView);
        AddChild(_province = new Province.ProvinceView(_session, Me, Translate, _hud.SayText));
        _province.Calm = () => _options.NoFlashes;
        _province.RoadState = (wrecks, slow) =>
        {
            if (Guest) { _lan!.Guest!.RoadState(wrecks, slow); return; }
            foreach (var car in _session.Traffic.Vehicles)
                if (car.Kind != Gde.Traffic.VehicleKind.Bike && Gde.Province.MsiNetwork.Crawls(car.Speed))
                    slow.Add((car.Position.X, car.Position.Y));
            var all = _session.Vehicles.Vehicles;
            for (var i = 0; i < all.Count; i++)
                if (all[i].Wrecked) wrecks.Add((all[i].X, all[i].Y));
                else if (Gde.Province.MsiNetwork.Crawls(all[i].Speed)) slow.Add((all[i].X, all[i].Y));
        };
        _sideJobs = new SideJobsView(new SideJobController(_session.Simulation, _session.SideJobs, _session.Economy.Jobs, _session.Economy.Catalog, Me, Translate), Translate) { Car = () => SeatOf(Me)?.Vehicle, VehicleAt = VehicleAt };
        AddChild(_sideJobs);
        _craft = new CraftController(_session.Craft, Me, Send, _texts)
        {
            Waypoint = () => _session.Map.Waypoint(Me), Night = () => _session.Clock.Night,
        };
        AddChild(_craft);
        _kade = new Kade.KadeController(_session.Kade, _session.Sailing, Me, Send,
            (key, value) => _hud.SayText(value is { } v ? string.Format(T(key), v) : T(key)), _hud.SayText, T);
        SetupSheets();
        AddChild(_guide = new StoryGuideView(_session, Me, T));
        SetupStory();
        // no requests to the outside world from test and screenshot runs
        AddChild(_transport = new Transit.TransportHub(_session, _texts, _transit,
            _manual && _shots is null && !_demo && _presses.Count == 0 ? new Transit.HttpLiveSource() : null,
            _nav, _audio, () => Me, Send, _hud.SayText));
        _counter = new ShopScreen(new ShopBook(_session.Simulation, _session.Economy, _session.Vehicles, _session.Owned.CanPawn) { Hour = () => _session.Clock.Hour, StoryNeed = p => Gde.Story.StoryShopNeed.For(_session.Story, p) }, Me, Translate, Send);
        _counter.Closed += () => MouseGrab.Capture();
        _sheets.AddChild(_counter);

        ConnectHud();
        SetupTitle(_hud);
        SetupActions();
        SetupInteraction();
        SetupFolk();
        SetupKlein(_hud);
        _audio.PlayTheme();
        // the title screen is for a player; a test run or a join goes straight into the world
        if (_title) _hud.ShowTitle();
        _title = false;
        for (var i = before; i < GetChildCount(); i++) _screenNodes.Add(GetChild(i));
    }

    /// <summary>The menu, the title screen and the save slots, with the screens of the other systems as parts of the menu.</summary>
    private void ConnectHud()
    {
        var hud = _hud!;
        var ui = new UiSystems
        {
            Simulation = _session.Simulation, Player = Me, PlayerName = "speler",
            Wallet = _session.Economy.Wallet, Police = _session.Police, Story = _session.Story, Vehicles = _session.Vehicles,
            Saves = _session.Saves,
            Health = () => _combat!.HealthPercent,
            Armor = () => _combat!.ArmorPercent,
            Weapon = () => _combat!.Held,
            StepCard = StepCard,
            DoneText = step => _session.StoryContent.IndexOf(step) is var i && i >= 0 && _session.StoryContent.Steps[i].Done is { } done ? new TextKey(done) : null,
            Identity = _session.Identity,
            Seated = seat => _lan!.PlayAs(seat),
            Here = () => (_session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Neighbourhood, Focus.X, Focus.Y)
                ?? _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Town, Focus.X, Focus.Y)) is { } area ? T(area.Name) : null,
            ClockMinutes = () => _session.Clock.Hour * 60,
            DayName = DayName,
            ExtraSettings = () => Joined(_combat!.Settings(), _release.Settings()),
            Rebind = Rebind,
            HintChoice = () => _session.Profile.Options(Me).Hints,
            Explaining = () => _explain?.Showing ?? false,
            MapOpen = () => _nav?.Capturing ?? false,
            Looks = _session.Wardrobe.Catalog, ChooseDifficulty = d => _combat!.Choose(d),
            ReloadChoices = () =>
            {
                _audio?.Reload();
                Map.MapLayers.Reload();
                ReloadHeard();
            },
            Audio = s => { _audio!.SetVolumes(s.Volume, s.Music, s.Sfx, s.Voice); _audio.Muted = s.Muted; },
            Owned = Owned,
            AreaName = id => _session.PlaceCatalog.Area(id) is { } area ? T(area.Name) : null,
            AchievementName = id => _session.ProgressCatalog.Find(id) is { } found ? T(found.Title) : null,
            // searching is not a session yet: the page that searches is the one with Stop on it
            InSession = () => _lan!.Role is LanRole.Hosting or LanRole.Guest or LanRole.Leaving,
            Guest = () => Guest,
            NoAutosave = () => TestRun,
            ProposeLoad = slot => _lan!.ProposeLoad(slot),
            GuestSave = () => Guest ? _lan?.OwnWithEarnings() : null,
        };
        MenuPages(ui);
        MultiplayerPages.Register(ui.Pages, _lan!, _texts);
        _lan!.LoadOwn = hud.LoadOwnGame;
        _lan.Reseated = hud.PlayAs;
        _lan.KeepVisit = hud.KeepVisit;
        _lan.BeforeGroupLoad = () => { if (!TestRun) hud.SaveOnExit(); };
        _lan.GroupLoaded = hud.GroupLoaded;
        hud.AddMenu("ui.story.errands", ShowErrands);
        SetupEconomy(hud);
        hud.AddMenu("city.pet.menu", () => Open(_petPages));
        StoryMenu(hud);
        hud.AddMenu("ui.wait_night", WaitForNight);
        hud.AddMenu("photo.menu", TakePhoto);
        hud.AddMenu("moves.unstuck", Unstuck);
        hud.Connect(ui);
        SetupOptions(hud);
        hud.GameLoaded += AfterLoad;
        hud.Continued += () => (_returnWait, _returnCalm) = (1e-6, 0);
        hud.Continued += () => _landing = true;
        hud.GameLoaded += () => Callable.From(ShowRecap).CallDeferred();
        hud.RecapSheet = () => RecapOfStory() is not null;
        hud.CommandIssued += Send;
        hud.QuitChosen += Quit;
        hud.ReportChosen += () => StartReport(true);
        _fresh ??= new FreshStart(_session.Simulation);
        hud.NewGameChosen += StartFreshGame;
        hud.CreatorsDue += StartOpeningCreators;
        hud.GameLoaded += () => Callable.From(ResumeOpening).CallDeferred();
        hud.NewGameChosen += () => _openingCreators.Forget();
        hud.Online = () => _lan!.Role != LanRole.Offline;
        hud.Unfit = () => !_ready || (_director?.Filming ?? false);
        hud.TitleRequested = ToTitle;
        // the button under the settings opens the download; the title screen offers the same
        hud.Update = _release.Download;
    }

    private static Control Joined(Control first, Control second)
    {
        var page = UiTheme.Column(10);
        page.AddChild(first);
        page.AddChild(second);
        return page;
    }

    private void Rebind()
    {
        var layer = new CanvasLayer { Layer = 9 };
        AddChild(layer);
        var screen = new RebindScreen(_input, _texts);
        _rebind = screen;
        screen.Closed += () =>
        {
            _rebind = null;
            layer.QueueFree();
            MouseGrab.Capture();
        };
        layer.AddChild(screen);
        MouseGrab.Release();
    }

    private void OpenCounter(string? shop)
    {
        if (shop is null) _counter.OpenGarage();
        else _counter.OpenShop(shop);
        if (shop is not null) FirstTime(Feedback.FirstTimes.ForShop(shop));
        _audio?.PlaySfx("shop_door_chime");
        MouseGrab.Release();
    }

    // clothes in the style of the neighbourhood get a word now and then (#1671)
    private string? Compliment(WorldPos at)
    {
        // a whole set or look gets a word of its own (outfitreact.js)
        if (Gde.Wardrobe.ClothingRules.OutfitLine(_session.OutfitOf(Me), Random.Shared.NextDouble(), Random.Shared.NextDouble()) is { } outfit)
            return T(new Gde.Core.TextKey(outfit));
        var area = _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Neighbourhood, at.X, at.Y)
            ?? _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.District, at.X, at.Y);
        var known = _session.Wardrobe.Catalog.Data.Neighbourhoods;
        while (area is not null && !known.ContainsKey(T(area.Name))) area = area.Parent is { } up ? _session.PlaceCatalog.Area(up) : null;
        return area is not null && Gde.Wardrobe.ClothingRules.Compliment(_session.Wardrobe.Catalog, _session.Wardrobe.EffectiveWorn(Me), T(area.Name), Random.Shared.NextDouble()) is { } praise
            ? _texts[praise] : null;
    }

    private readonly List<Gde.Breakables.Prop> _underFoot = [];

    // where a passer-by of a film would walk through water, a parked car, a fence or street furniture
    private bool Unwalkable(double x, double y)
    {
        var terrain = _session.World.Terrain!;
        if (terrain.IsWater(x, y) && terrain.GroundHeight(x, y) <= terrain.WaterLevel(x, y) + 0.3) return true;
        foreach (var v in _session.Vehicles.Vehicles)
            if (Math.Abs(v.Position.X - x) < 3 && Math.Abs(v.Position.Y - y) < 3) return true;
        var field = _session.Breakables.Field;
        // not read yet: rather no passer-by than one through a fence
        if (!field.Loaded(x, y, 6)) return true;
        _underFoot.Clear();
        field.Near(x, y, 1, _underFoot);
        foreach (var prop in _underFoot)
            if (Coverage.Hits(prop, x, y)) return true;
        return false;
    }

    private void SetupCutscenes()
    {
        var data = GamePaths.DataSource("cutscenes");
        // the other hero as whoever plays them made them; without such a player as my own closet has them
        Characters.CharacterRenderer.Leads = hero => Characters.PersonStyle.Of(_session.Wardrobe,
            Gde.Wardrobe.Heroes.PlayedBy(hero, Me, _session.Wardrobe.HeroOf, _session.Simulation.Players.Where(p => p.Connected).Select(p => p.Id)), hero);
        Characters.CharacterRenderer.OwnHero = () => _session.Wardrobe.HeroOf(Me);
        _director = new CutsceneDirector
        {
            // a film waits until the world around its place is on screen
            Paused = () => FilmRules.Holds(_ready, _lan?.InLobby ?? false, _hud?.MenuOpen ?? false, _sheet?.Visible ?? false)
                || Covered,
            Clear = _session.World.Clear,
            Ground = _session.World.Terrain!.GroundHeight,
            Inside = _session.World.Terrain!.InBuilding,
            Settled = () => _ready && _streamer.Settled(FocusX, FocusY),
            Unwalkable = Unwalkable,
        };
        _director.Loading = (x, y) => !_streamer.Settled(x, y);
        _director.ReadAhead = spots =>
        {
            var terrain = _session.World.Terrain!;
            terrain.TakeRequested();
            foreach (var (x, y) in spots) terrain.Ready(x, y);
        };
        _director.Choice = film => _openingCreators.Waiting(film);
        _director.RideHint = () => T("cutscenes.ride.hint");
        // "this shirt until Thursday" only from somebody who has one on
        _director.LeftOut = key => key == "story.scene.C00.1b.6" && !Gde.Wardrobe.ClothingRules.WearsShirt(_session.Wardrobe.Catalog,
            _session.Wardrobe.WornBy(Gde.Wardrobe.Heroes.PlayedBy(Gde.Wardrobe.Hero.Tammo, Me, _session.Wardrobe.HeroOf,
                _session.Simulation.Players.Where(p => p.Connected).Select(p => p.Id)), Gde.Wardrobe.Hero.Tammo));
        _director.PromptText = kind =>
        {
            var (action, word) = kind == "horn" ? ("vehicle_horn", "cutscenes.prompt.horn") : ("foot_interact", "cutscenes.prompt.answer");
            // a finger taps the words themselves: no name of a button that a film does not show
            var cap = !_input.Touching && _input.Glyphs.Of(action) is { } glyph ? Gde.Game.Controls.Glyphs.Word(glyph, T) : "";
            return cap.Length == 0 ? T(word) : cap + "  " + T(word);
        };
        _director.MusicRequested += file => _audio?.FilmCue(file);
        _director.RealSet = FilmBuilding;
        _director.Solids = _streamer.Solids;
        _director.RealSetDone = () => { if (_filmCut) { _filmCut = false; _streamer.Cut([], [], 0); _interiors!.Recut(); } };
        _director.Setup(CutsceneLibrary.Load(data, film => _director.Timed(film, _session.StoryContent.Scene)), _texts, _hud!, _dialogue, _audio!, _session.VehicleCatalog,
            () => new CutsceneSpot(FocusX, FocusY, Math.PI / 2 - _heading), () => (_originX, _originY));
        _director.WaitsForKey = () => _hud!.Untimed;
        _director.Skipped += scene => Privacy.GameTelemetry.Track("cutscene_skipped", ("scene", scene));
        _director.Finished += scene =>
        {
            if (!scene.StartsWith("return.", StringComparison.Ordinal)) Choose(new SceneFinished(Me, scene));
        };
        _director.SoundRequested += (sound, at, gain) => _audio?.PlayFx(sound, at, gain);
        _director.FilmingChanged += filming =>
        {
            if (filming) _room?.Abort();
            if (!filming)
            {
                _audio?.FilmCue("");
                _camera.MakeCurrent();
                // behind the player at once: easing from where the camera was left would fly across the map
                _snapCamera = true;
            }
            // a film has the screen to itself: only its own layer and the subtitles stay
            _hud!.Dashboard(!filming);
            _hud.FilmSubtitles(filming);
            // no start rings or name signs in the picture
            _activities!.Visible = _sideJobs!.Visible = !filming;
            _fleet.Filming = filming;
            _fleet.Actors = filming ? _director.Walked : [];
            // the world stands still in a film of one's own, so the trains by the spot go now
            _transit?.Tick(_session.Clock, _session.Trains!, _session.Buses!, FocusX, FocusY);
            // the other players are no extras in this one
            if (_remote is not null) _remote.Visible = !filming;
            if (_explore is not null) _explore.Visible = !filming;
            // nor what passers-by say
            if (_cityView is not null) _cityView.Visible = !filming;
            if (filming) _curtain.Close(this, _director.Overlay, _director.Veil, _hud);
            else _curtain.Open();
        };
        AddChild(_director);
    }

    private string? AreaTitle(string id) => _session.PlaceCatalog.Area(id) is { } area
        ? string.Format(T("progressui.areas.title." + area.Level.ToString().ToLowerInvariant()), T(area.Name)) : null;

    private readonly List<long> _filmNear = [];
    private bool _filmCut;

    // a film with a room of its own plays in a real building near where it happens: the city is cut away inside it
    private CutsceneSpot? FilmBuilding(CutsceneDef film, CutsceneSpot here)
    {
        var buildings = _session.InteriorSurroundings.Buildings;
        buildings.Near(here.X, here.Y, _filmNear);
        var near = _filmNear.Select(buildings.Info).OfType<Gde.Interiors.BuildingInfo>();
        if (Gde.Interiors.RealSets.Pick(here.X, here.Y, near, 6, 5, 2.8) is not { } set) return null;
        var ground = (float)_session.World.Terrain!.GroundHeight(set.X, set.Y);
        _streamer.Cut([new Vector4((float)(set.X - _originX), (float)(set.Y - _originY), (float)Math.Cos(set.Facing), (float)Math.Sin(set.Facing))],
            [new Vector4((float)set.Depth / 2, (float)set.Width / 2, ground + (float)set.Height + 0.3f, ground - 1)], 1);
        _filmCut = true;
        return new CutsceneSpot(set.X, set.Y, set.Facing, true);
    }

    private Business.BakeRound? _bake;

    private void StartBaking()
    {
        if (_bake is null)
        {
            AddChild(_bake = new Business.BakeRound { Line = (beat, of) => string.Format(T(new TextKey("business.bake.beat")), beat, of) });
            _bake.Finished += score => Send(new Gde.Business.BakeRoundCommand(Me, score));
        }
        _sheet?.Close();
        _bake.Start();
    }

    // with others in the session or the setting off the small card on the HUD says it (Ui/Hud.cs Recap)
    private Gde.Progress.Recap? RecapOfStory() => !Online && _options.ReturnScene
        ? Gde.Game.Progress.RecapPages.For(_session.Story, _session.StoryContent, _talk.Diary, Me, Translate) : null;

    private void ShowRecap()
    {
        // the card would lie over the landing
        if (Landing)
        {
            _recapWaits = true;
            return;
        }
        if (RecapOfStory() is { } card) Open(new Progress.RecapPages(card, Translate) { Me = Me });
    }

    private void SetupSheets()
    {
        _businessPages = new BusinessPages(_session.Business, _session.Economy.Wallet, Translate) { Me = Me, OtherOwner = OtherOwnerOf, StepDone = _session.Story.IsDone,
            Rivals = () => _session.Simulation.Players.Where(p => p.Connected).Select(p => (p.Id, p.Name)), Bake = StartBaking };
        _farmPages = new FarmPages(_session.Economy, _session.Economy.Catalog, _session.Business, () => _session.Simulation.TickCount, Translate) { Me = Me, Players = () => _session.Simulation.Players };
        _closetPages = new ClosetPages(_session.Wardrobe, Translate)
        {
            Me = Me, Send = Send, Copy = DisplayServer.ClipboardSet, Paste = () => DisplayServer.ClipboardGet().Trim(),
        };
        _barberPages = new BarberPages(_session.Wardrobe, _session.Economy.Wallet, () => _session.Simulation.TickCount, Translate) { Me = Me };
        _achievementPages = new AchievementPages(_session.Progress, _session.ProgressCatalog, Translate) { Me = Me };
        _careerPages = new CareerPages(_session.Football, Translate) { Me = Me };
        SetupHome();
        var layer = new CanvasLayer { Layer = 4 };
        AddChild(layer);
        layer.AddChild(_sheets = new Control { MouseFilter = Control.MouseFilterEnum.Ignore });
        _sheets.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        _clothesPages = new ClothesShopPages(_session.Wardrobe, _session.Economy.Wallet, () => _session.Simulation.TickCount, Translate)
        {
            Me = Me,
            StoryWantsBlack = () => _session.Story.Missing(Me) == Gde.Story.StoryFacts.HeistGearFact,
        };
        _errandPages = new ErrandPages(_session.Story, _session.StoryContent, Translate, () => _sheet?.Close(), () => Focus) { Me = Me };
        _notices = new Notices(_session.ProgressCatalog, Translate, AreaTitle, () => _stage.CompanionName) { Me = Me };
        _notices.ReadingFactor = () => _hud?.Settings is not { } set ? 1 : set.ReadingTime == Gde.Settings.ReadingTime.NoTimer ? 3 : set.ReadingFactor;
        AddChild(new NoticeView(_notices, () => _hud?.MenuOpen == true));
        AddChild(_explore = new ExploreView(_session, Me, () => _stage.Mate, () => !_driving && !Carried && !(_hud?.MenuOpen ?? true) && !(_sheet?.Visible ?? false),
            (key, at, gain) => _audio?.PlaySfx(key, at, gain)));
        _explore.Command += Send;
        _collectionPages = new CollectionPages(_session, Translate, () => _hud!.Say("menu.marked"), () => Open(_achievementPages)) { Me = Me };
    }

    // what stands where the player is, to buy or to work on
    private void WhereYouStand()
    {
        _businessPages.Building = _session.PremisesAt(Focus.X, Focus.Y);
        _businessPages.Bar = _session.SnackBarAt(Focus.X, Focus.Y);
        _farmPages.Parcel = _session.ParcelAt(Focus.X, Focus.Y);
    }

    private Pages? _sheetPages;

    private void Open(Pages pages)
    {
        _sheet?.QueueFree();
        WhereYouStand();
        _sheet = new SheetScreen(pages, _texts);
        _sheetPages = pages;
        _sheet.Command += Send;
        _sheet.Closed += () => MouseGrab.Capture();
        _sheets.AddChild(_sheet);
        Wardrobe.FigurePreview.Attach(_sheet, pages);
        _sheet.Open();
        MouseGrab.Release();
    }

    private void DrawModules(double delta, float blend)
    {
        if (_hud is null) return;
        var onFoot = !_driving && !Carried;
        TellRoadRage();
        FollowGears();
        FollowAccess();
        FollowPicture(delta);
        _input.Suppressed = _reporting || _hud.MenuOpen || _photo.Active || (_lookout?.Active ?? false) || (_lan?.InLobby ?? false);
        Tremble(delta);
        // the right stick points on an open wheel, it does not turn the view then
        var (lookYaw, lookPitch) = _ring is { Open: true } ? default : _input.Look(delta);
        if (lookYaw != 0 || lookPitch != 0) _horizon.Looked();
        _cameraYaw += lookYaw;
        _cameraPitch = Math.Clamp(_cameraPitch + lookPitch, MinPitch, 1.2);
        var blocked = !_ready || Capturing || _hud.MenuOpen || (_director?.Filming ?? false);
        if (_notices is not null) _notices.ShowRefusals = (_sheet?.Visible ?? false);
        _servicesView!.UpdateFrame(delta, blend, _originX, _originY, FocusX, FocusY, _camera);
        _vignettes!.Update(delta, _originX, _originY, FocusX, FocusY);
        _activities!.UpdateFrame(delta, _originX, _originY, FocusX, FocusY);
        _incidents!.UpdateFrame(_originX, _originY, FocusX, FocusY);
        _arena!.UpdateFrame(delta, _originX, _originY, FocusX, FocusY, _session.World.Terrain!.TerrainHeight, Online);
        _interiors!.ShowViolence = _combat!.ShowGore;
        _interiors.Update(delta, _walkX, _walkY, _originX, _originY, onFoot);
        UpdateForum(delta);
        UpdateMuseum();
        UpdateMarkt();
        // a film looks elsewhere than where the player stands: the landmark in its picture is drawn in full
        var (seenX, seenY) = _director?.Elsewhere ?? (FocusX, FocusY);
        _landmarks!.Update(seenX, seenY, _originX, _originY);
        DrawHall(delta);
        _guide.Update(Focus, _originX, _originY);
        ShowSideStories();
        _transport!.Update(Focus, onFoot, blocked, (_hud.Settings.LiveTransit && !Guest, _hud.Settings.LiveTrains && !Guest), _originX, _originY, delta, _accumulator / Gde.Core.Simulation.TickSeconds);
        _stage.Draw(_originX, _originY);
        CarryBox();
        _storyRoom.Draw(_originX, _originY);
        DrawDrachtenCones();
        _sideJobs!.UpdateFrame(delta, _originX, _originY, FocusX, FocusY);
        DrawFolk(delta, blocked);
        if (_director?.Filming ?? false) _homeMark.Visible = false;
        if (_nav is not null)
        {
            _sideJobs.CopyMapMarkers(_nav.Markers);
            _nav.Calls.Clear();
            _social?.CopyMarkers(_nav.Calls);
            _nav.Missions.Clear();
            _sideStories.CopyMarkers(_nav.Missions, Translate);
            _nav.Overlay.Working = _sideJobs.Working;
            _nav.Overlay.ColourOf ??= ColourOfPlayer;
        }
        MapPins(delta);
        _craft!.Assist = Gde.Game.Settings.Handling.FlightAssist(_options, _combat?.Difficulty ?? Gde.Combat.Difficulty.Standaard, _session.Craft.School.LessonOf(Me)?.Def.Id);
        _craft.Refresh(Focus, _originX, _originY);
        var (gustX, gustY) = _session.Weather.WindVelocity(FocusX, FocusY);
        _craft.Fields(Math.Atan2(gustY, gustX), Math.Clamp(Math.Sqrt(gustX * gustX + gustY * gustY) / Gde.Environment.WeatherSystem.MaxWind, 0, 1), _originX, _originY);
        _kade!.Day = _session.Clock.Day;
        _kade.Update();
        _explore!.Wildlife.Quality = _atmosphere.Quality;
        _explore!.Wildlife.Gore = _combat?.ShowGore ?? true;
        _explore!.UpdateFrame(delta, _originX, _originY, Focus);
        _combat!.SlotKeys = Choices == 0;
        var screen = (_sheet?.Visible ?? false) || _room is { Open: true } || _counter.IsOpen || _rebind is not null;
        _hud.Cover(screen && _room is not { Open: true } || (_sheet?.Visible ?? false) || (_nav?.Capturing ?? false) || _room is { Staging: true });
        // the minimap would stick out from under a screen
        if (_director?.Filming ?? false) _curtain.Hold();
        else if (_nav is not null) _nav.Visible = !screen && !_photo.Active && !(_lookout?.Active ?? false);
        if (_nav is not null) _nav.Airborne = _driving && MyVehicle?.Spec.Family is Gde.Vehicles.VehicleFamily.Plane or Gde.Vehicles.VehicleFamily.Helicopter;
        _combat.Targets(_walkers.AsSpan(0, _walkerCount));
        AimAtOfficers();
        _combat.Refresh(_session.Simulation.Players, Focus, _originX, _originY, _cameraYaw, _driving, blocked, _hud.MenuOpen, delta);
        _cameraYaw += _combat.CameraPull;
        if (_inRoom) _roomCurtain.Hold();
        KleinFrame();
        NudgeFrame(delta);
    }
}
