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
using Godot;

namespace Gde.Game;

/// <summary>The presentation of the other systems, and the screens.</summary>
public partial class Main
{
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
    private CombatView? _combat;
    private ServicesView? _servicesView;
    private ActivitiesView? _activities;
    private InteriorController? _interiors;
    private SideJobsView? _sideJobs;
    private CraftController? _craft;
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
    }

    private string Translate(TextKey key) => _texts[key];
    private string T(string key) => _texts[new TextKey(key)];
    private string T(TextKey key) => _texts[key];

    /// <summary>Everything that is on the screen of the local player or heard by them.</summary>
    private void SetupScreen(string world)
    {
        (_world, _screenPlayer) = (world, Me);
        var before = GetChildCount();
        _hud = new Hud(_texts);
        AddChild(_hud);
        _audio = new AudioDirector();
        AddChild(_audio);
        _audio.Attach(Me, new AudioPlaces(_session));
        _nav = new NavigationUi(_session.Map, _session.Phone, _texts);
        _nav.Command += Send;
        _nav.Taken = MapKeysTaken;
        _nav.Home = new WorldPos(HomeStart.DoorX, HomeStart.DoorY);
        _nav.Loaded += map => PlaceLabels.AddTo(map, _session.PlaceCatalog, _texts);
        AddChild(_nav);
        _nav.LoadWorld(world, _session.CityGraph);
        _dialogue = new Dialogue();
        _dialogue.Setup(_texts, _hud, _audio);
        AddChild(_dialogue);
        AddChild(_release = new Release.ReleaseNode(_texts, _hud.SayText));
        SetupCutscenes();

        _combat = new CombatView(_session.Combat, _session.CombatCatalog, _session.CombatSurroundings, _texts, Me, _walker, _camera);
        _combat.Command += Send;
        _combat.Relocate += Relocate;
        AddChild(_combat);
        _servicesView = ServicesView.Create(_session.Simulation, _session.Services, _texts, Me);
        AddChild(_servicesView);
        _activities = ActivitiesView.Create(_session.Simulation, _session.Activities, _texts, Me, _input, Send);
        AddChild(_activities);
        _activities.Ground = (x, y) => _session.World.Terrain!.TerrainHeight(x, y);
        _activities.Remote = frame => _lan?.Guest?.TryReadScene(frame) ?? false;
        _interiors = new InteriorController(_session.Simulation, _session.Interiors, _session.InteriorSurroundings, _session.InteriorContent, _texts, Me);
        _interiors.Yields = door => NearVehicle is { } near && Math.Sqrt(Math.Pow(near.X - _walkX, 2) + Math.Pow(near.Y - _walkY, 2)) < door.DistanceTo(Focus);
        AddChild(_interiors);
        _cityView = new CityView(Me, _session.PlaceCatalog, _hud, Translate, (x, y) => _session.World.Terrain!.CanStand(x, y, _session.World.GroundHeight(x, y)));
        _cityView.Relocate += Relocate;
        _cityView.Compliment = Compliment;
        AddChild(_cityView);
        _sideJobs = new SideJobsView(new SideJobController(_session.Simulation, _session.SideJobs, _session.Economy.Jobs, _session.Economy.Catalog, Me, Translate), Translate);
        AddChild(_sideJobs);
        _craft = new CraftController(_session.Craft, Me, Send, _texts);
        AddChild(_craft);
        SetupSheets();
        AddChild(_guide = new StoryGuideView(_session, Me));
        SetupStory();
        // no requests to the outside world from test and screenshot runs
        AddChild(_transport = new Transit.TransportHub(_session, _texts, _transit,
            _manual && _shots is null && !_demo && _presses.Count == 0 ? new Transit.HttpLiveSource() : null,
            _nav, _audio, () => Me, Send, _hud.SayText));
        _counter = new ShopScreen(new ShopBook(_session.Simulation, _session.Economy, _session.Vehicles, _session.Owned.CanPawn), Me, Translate, Send);
        _counter.Closed += () => Input.MouseMode = Input.MouseModeEnum.Captured;
        _sheets.AddChild(_counter);

        ConnectHud();
        SetupActions();
        _hud.Say("ui.loading");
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
            ClockMinutes = () => _session.Clock.Hour * 60,
            ExtraSettings = () => Joined(_combat!.Settings(), _release.Settings()),
            Rebind = Rebind,
            MapOpen = () => _nav?.Capturing ?? false,
            Looks = _session.Wardrobe.Catalog, ChooseDifficulty = d => _combat!.Choose(d),
            Audio = s => { _audio!.SetVolumes(s.Volume, s.Music, s.Sfx, s.Voice); _audio.Muted = s.Muted; },
            Owned = Owned,
            // searching is not a session yet: the page that searches is the one with Stop on it
            InSession = () => _lan!.Role is LanRole.Hosting or LanRole.Guest or LanRole.Leaving,
            Guest = () => Guest,
        };
        Part(ui, "kaart", "ui.open.map", () => _nav!.OpenMap());
        Part(ui, "album", "progressui.album.title", () => Open(_collectionPages));
        Part(ui, "sport", "football.ui.title", () => Open(_careerPages));
        Part(ui, "tekoop", "businessui.title", () => Open(_businessPages));
        Part(ui, "overzicht", "businessui.title", () => Open(_businessPages));
        Part(ui, "boerderij", "businessui.farm.title", () => Open(_farmPages));
        Part(ui, "horeca", "businessui.title", () => Open(_businessPages));
        Part(ui, "winkels", "businessui.title", () => Open(_businessPages));
        Part(ui, "woningen", "businessui.title", () => Open(_businessPages));
        Part(ui, "kleding", "wardrobeui.closet.title", () => Open(_closetPages));
        Part(ui, "club", "football.ui.title", () => Open(_careerPages));
        Part(ui, "garage", "shops.garage.title", () => OpenCounter(null));
        MenuPages(ui);
        MultiplayerPages.Register(ui.Pages, _lan!, _texts);
        hud.AddMenu("ui.story.errands", ShowErrands);
        SetupEconomy(hud);
        hud.AddMenu("city.pet.menu", () => Open(_petPages));
        StoryMenu(hud);
        hud.AddMenu("ui.wait_night", WaitForNight);
        hud.AddMenu("photo.menu", TakePhoto);
        hud.Connect(ui);
        SetupOptions(hud);
        hud.GameLoaded += AfterLoad;
        hud.CommandIssued += Send;
        hud.QuitChosen += Quit;
    }

    private void Part(UiSystems ui, string part, string label, Action open) => ui.Pages[part] = () =>
    {
        var page = UiTheme.Column();
        page.AddChild(UiTheme.Button(T(label), () => { _hud!.SetMenu(false); open(); }, true));
        return page;
    };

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
            Input.MouseMode = Input.MouseModeEnum.Captured;
        };
        layer.AddChild(screen);
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }

    private void OpenCounter(string? shop)
    {
        if (shop is null) _counter.OpenGarage();
        else _counter.OpenShop(shop);
        _audio?.PlaySfx("shop_door_chime_0");
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }

    // clothes in the style of the neighbourhood get a word now and then (#1671)
    private string? Compliment(WorldPos at)
    {
        var area = _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Neighbourhood, at.X, at.Y)
            ?? _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.District, at.X, at.Y);
        var known = _session.Wardrobe.Catalog.Data.Neighbourhoods;
        while (area is not null && !known.ContainsKey(T(area.Name))) area = area.Parent is { } up ? _session.PlaceCatalog.Area(up) : null;
        return area is not null && Gde.Wardrobe.ClothingRules.Compliment(_session.Wardrobe.Catalog, _session.Wardrobe.EffectiveWorn(Me), T(area.Name), Random.Shared.NextDouble()) is { } praise
            ? _texts[praise] : null;
    }

    private void SetupCutscenes()
    {
        var data = GamePaths.DataSource("cutscenes");
        _director = new CutsceneDirector
        {
            // a film waits until the world around its place is on screen
            Paused = () => !_ready || (_lan?.InLobby ?? false) || !Online && (_hud?.MenuOpen ?? false)
                || _director!.Elsewhere is { } there && !_streamer.Settled(there.X, there.Y),
            Clear = _session.World.Clear,
            Inside = _session.World.Terrain!.InBuilding,
        };
        _director.Setup(CutsceneLibrary.Load(data), _texts, _hud!, _dialogue, _session.GameDirectory,
            () => new CutsceneSpot(FocusX, FocusY, Math.PI / 2 - _heading), () => (_originX, _originY));
        _director.Finished += scene => Send(new SceneFinished(Me, scene));
        _director.SoundRequested += sound => _audio?.PlaySfx(AudioCues.Staging(sound));
        _director.FilmingChanged += filming =>
        {
            if (!filming) _camera.MakeCurrent();
            // a film has the screen to itself
            _hud!.Dashboard(!filming);
            if (_nav is not null) _nav.Visible = !filming;
        };
        AddChild(_director);
    }

    private string? AreaTitle(string id) => _session.PlaceCatalog.Area(id) is { } area
        ? string.Format(T("progressui.areas.title." + area.Level.ToString().ToLowerInvariant()), T(area.Name)) : null;

    private void SetupSheets()
    {
        _businessPages = new BusinessPages(_session.Business, _session.Economy.Wallet, Translate) { Me = Me };
        _farmPages = new FarmPages(_session.Economy, _session.Economy.Catalog, _session.Business, () => _session.Simulation.TickCount, Translate) { Me = Me };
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
        _clothesPages = new ClothesShopPages(_session.Wardrobe, _session.Economy.Wallet, () => _session.Simulation.TickCount, Translate) { Me = Me };
        _errandPages = new ErrandPages(_session.Story, _session.StoryContent, Translate, () => _sheet?.Close()) { Me = Me };
        _notices = new Notices(_session.ProgressCatalog, Translate, AreaTitle, () => _stage.CompanionName) { Me = Me };
        AddChild(new NoticeView(_notices));
        AddChild(_explore = new ExploreView(_session, Me, () => _stage.Mate, () => !_driving && !Carried && !(_hud?.MenuOpen ?? true) && !(_sheet?.Visible ?? false)));
        _explore.Command += Send;
        _collectionPages = new CollectionPages(_session, Translate, () => _hud!.Say("menu.marked"), () => Open(_achievementPages)) { Me = Me };
    }

    private void Open(Pages pages)
    {
        _sheet?.QueueFree();
        // what stands where the player is, to buy or to work on
        _businessPages.Building = _session.PremisesAt(Focus.X, Focus.Y);
        _businessPages.Bar = _session.SnackBarAt(Focus.X, Focus.Y);
        _farmPages.Parcel = _session.ParcelAt(Focus.X, Focus.Y);
        _sheet = new SheetScreen(pages, _texts);
        _sheet.Command += Send;
        _sheet.Closed += () => Input.MouseMode = Input.MouseModeEnum.Captured;
        _sheets.AddChild(_sheet);
        Wardrobe.FigurePreview.Attach(_sheet, pages);
        _sheet.Open();
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }

    private void DrawModules(double delta, float blend)
    {
        if (_hud is null) return;
        var onFoot = !_driving && !Carried;
        TellRoadRage();
        _input.Suppressed = _hud.MenuOpen || _photo.Active || (_lan?.InLobby ?? false);
        Tremble(delta);
        var (lookYaw, lookPitch) = _input.Look(delta);
        _cameraYaw += lookYaw;
        _cameraPitch = Math.Clamp(_cameraPitch + lookPitch, MinPitch, 1.2);
        var blocked = !_ready || Capturing || _hud.MenuOpen || (_director?.Filming ?? false);
        if (_notices is not null) _notices.ShowRefusals = (_sheet?.Visible ?? false);
        _servicesView!.UpdateFrame(delta, blend, _originX, _originY, FocusX, FocusY, _camera);
        _activities!.UpdateFrame(delta, _originX, _originY, FocusX, FocusY);
        _interiors!.ShowViolence = _combat!.ShowGore;
        _interiors.Update(delta, _walkX, _walkY, _originX, _originY, onFoot);
        _guide.Update(Focus, _originX, _originY);
        _transport!.Update(Focus, onFoot, blocked, _hud.Settings.LiveTransit && !Guest, _originX, _originY, delta);
        _stage.Draw(_originX, _originY);
        _sideJobs!.UpdateFrame(delta, _originX, _originY, FocusX, FocusY);
        if (_nav is not null)
        {
            _sideJobs.CopyMapMarkers(_nav.Markers);
            _social?.CopyMarkers(_nav.Markers);
        }
        _craft!.Refresh(Focus, _originX, _originY);
        _explore!.UpdateFrame(delta, _originX, _originY, Focus);
        _combat!.SlotKeys = Choices == 0;
        var screen = (_sheet?.Visible ?? false) || _room is { Open: true } || _counter.IsOpen || _rebind is not null;
        _hud.Cover(screen || (_nav?.Capturing ?? false));
        // the minimap would stick out from under a screen
        if (_nav is not null && !(_director?.Filming ?? false)) _nav.Visible = !screen && !_photo.Active;
        _combat.Refresh(_session.Simulation.Players, Focus, _originX, _originY, _cameraYaw, _driving, blocked, _hud.MenuOpen, delta);
    }

    /// <summary>Where the sounds of events come from.</summary>
    private sealed class AudioPlaces(GameSession session) : IAudioPlaces
    {
        public WorldPos? Player(PlayerId player) => session.Simulation.Find(player)?.Position;
        public string? VehicleFamily(EntityId vehicle) => session.Vehicles.Find(vehicle)?.Spec.Family.ToString().ToLowerInvariant();
        public WorldPos? Station(int station) => session.Trains?.Plan.Stations is { } stations && station >= 0 && station < stations.Count
            && stations[station].InWorld ? new WorldPos(stations[station].Position.X, stations[station].Position.Y) : null;

        public WorldPos? Lock(long id)
        {
            for (var i = 0; i < (session.Locks?.Count ?? 0); i++)
                if (session.Locks!.View(i).Lock is var found && found.Id == id) return new WorldPos(found.X, found.Y);
            return null;
        }

        public WorldPos? Crossing(int crossing) => session.Trains?.Crossing(crossing).Site is { } site ? new WorldPos(site.X, site.Y) : null;

        public WorldPos? Bridge(long bridge)
        {
            foreach (var span in session.Transit?.Bridges ?? [])
                if (span.Id == bridge) return new WorldPos((span.Ax + span.Bx) / 2, (span.Ay + span.By) / 2);
            return null;
        }

        public WorldPos? Aircraft(EntityId vehicle) => session.Vehicles.Find(vehicle)?.Position;
    }
}
