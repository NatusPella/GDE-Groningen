using Gde.Game.Controls;
using Gde.Core;
using Gde.Game.Phone;
using Gde.Game.Ui;
using Gde.Net;
using Gde.Ui;
using Gde.World;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// Minimap, map, route and phone together, for the local player. Add it as a child, call <see cref="Refresh"/>
/// every frame and pass <see cref="Command"/> on to the simulation. Keys: M map, T phone, Esc closes.
/// </summary>
public partial class NavigationUi : CanvasLayer
{
    private readonly MapSystem _waypoints;
    private readonly PhoneSystem _messages;
    private readonly Texts _texts;
    private readonly MapState _state = new();
    private Minimap _minimap = null!;
    private MapScreen _map = null!;
    private PhoneScreen _phone = null!;
    private PhoneCard _card = null!;
    private Task<MapData>? _loading;
    private double _clock, _rush;
    private MapRoutes? _routes;
    private MapScreen? _embedded;
    private Func<Task<ProvinceRouter>>? _province;
    private readonly List<MapData.Tile> _ahead = [];
    private bool _arriving;
    private bool _mouse;

    public event Action<ICommand>? Command;

    /// <summary>A card of the step that was just skipped goes with it.</summary>
    public void DropCard() => _card?.Drop();

    /// <summary>The map data is read and on screen; a chance to add names to it.</summary>
    public event Action<MapData>? Loaded;

    /// <summary>Set to false while another menu is open; M and T then do nothing.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>True for a key that means something else right now: M and T then leave it alone.</summary>
    public Func<InputEvent, bool>? Taken { get; set; }
    /// <summary>The setting "Minikaart".</summary>
    public bool ShowMinimap { get; set; } = true;

    private Gde.Settings.NorthUp _north = Gde.Settings.NorthUp.InTheAir;
    private bool _wholeMap;

    /// <summary>The player flies: "noord boven in de lucht" looks at this.</summary>
    public bool Airborne { get; set; }

    public void Look(Gde.Settings.GameSettings settings)
    {
        (_state.MiniZoom, _state.MiniRoute) = ((float)settings.MinimapZoom, settings.MinimapRoute);
        (_north, _wholeMap) = (settings.MinimapNorth, settings.WholeMap);
    }

    /// <summary>True while the map or the phone is open: the game must not read movement keys then.</summary>
    public bool Capturing => _map.Visible || _phone.Visible;

    /// <summary>Opens the map tab of the menu, so that M and the tab show the same; without it the map stands alone.</summary>
    public Action? ShowInMenu { get; set; }

    /// <summary>Closes the menu again when M is pressed on its map.</summary>
    public Action? CloseMenu { get; set; }

    private bool OnMenuMap => _embedded is { } map && IsInstanceValid(map) && map.IsVisibleInTree();

    /// <summary>The route to the waypoint of the local player, for a beacon or a line in the world.</summary>
    public RouteTracker? Route => _state.Tracker;
    /// <summary>The named places of the map, once it is loaded.</summary>
    public IReadOnlyList<Place>? Places => _state.Map?.Places;

    public List<(WorldPos Where, string Label)> Markers => _state.Markers;

    public List<(WorldPos Where, string Label)> Missions => _state.Missions;

    public List<(WorldPos Where, string Label)> Calls => _state.Calls;

    /// <summary>The next corner of the route, while driving.</summary>
    public (double Metres, int Way)? Turn => _state.Mode == TravelMode.Car && _state.TurnCount > 0 && _state.Turns[0] is { Metres: <= 600 } turn
        ? (turn.Metres, turn.Kind is TurnKind.Left or TurnKind.SharpLeft ? -1 : 1) : null;

    /// <summary>The goal bar already shows the next corner.</summary>
    /// <summary>A game with a camera of its own has the picture.</summary>
    public bool Staged { private get; set; }

    public bool TurnShownAbove { set => _state.TurnShownAbove = value; }
    /// <summary>The running game, when there is one.</summary>
    public Gde.Activities.SceneFrame? Field { set => _state.Field = value; }

    /// <summary>The level of the car park the player is on (-1: the bicycle store, 0: above ground).</summary>
    public int Underground { set => _state.Underground = value; }

    /// <summary>The neighbourhood the player is in, "" until the map is read.</summary>
    public string AreaName => _minimap.AreaName;
    public void Quarters(Func<double, double, string?> quarter) => _minimap.Quarter = quarter;

    /// <summary>The minimap is on screen, and says the neighbourhood itself.</summary>
    public bool MinimapShown => _minimap.Visible;

    /// <summary>The story's goal: on both maps, with the route to it while no own waypoint is set.</summary>
    public WorldPos? Objective { set => _state.Objective = value; }

    public WorldPos? Home { set => _state.Home = value; }

    public NavigationUi() : this(new MapSystem(), new PhoneSystem(), Texts.Load()) { }

    public NavigationUi(MapSystem waypoints, PhoneSystem messages, Texts texts) => (_waypoints, _messages, _texts) = (waypoints, messages, texts);

    public override void _Ready()
    {
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        _minimap = new Minimap(_state, _texts);
        _card = new PhoneCard(_messages, _texts);
        _card.Answered += sender => Command?.Invoke(new ReadThread(_state.Me, sender));
        _map = new MapScreen(_state, _texts);
        _phone = new PhoneScreen(_messages, _texts);
        var safe = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.AddChild(safe);
        SafeArea.Keep(safe, Inset.Edge);
        // the minimap keeps its own 48 from the screen edge, as the design has it
        var corner = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.AddChild(corner);
        SafeArea.Keep(corner, Inset.Hud);
        corner.AddChild(_minimap);
        safe.AddChild(_card);
        root.AddChild(_map);
        root.AddChild(_phone);
        _map.WaypointChosen += (x, y) => Command?.Invoke(new SetWaypoint(_state.Me, x, y));
        _map.WaypointCleared += () => Command?.Invoke(new ClearWaypoint(_state.Me));
        _map.TeleportChosen += (x, y) =>
        {
            // the simulation refuses the jump for whoever does not have the streek
            Command?.Invoke(new SetWaypoint(_state.Me, x, y));
            Command?.Invoke(new CheatCommand(_state.Me, Cheats.Teleport));
        };
        _map.JumpAsked += JumpTo;
        _map.TravelProposed += topic => Command?.Invoke(new StartParticipationCommand(_state.Me, topic));
        _map.ShareAsked += () => Command?.Invoke(new ShareMap(_state.Me));
        _phone.Command += command => Command?.Invoke(command);
        _minimap.Tapped += () =>
        {
            if (Enabled && !Capturing) OpenMap();
        };
        _map.Closed += Release;
        _phone.Closed += Release;
        _phone.MapAsked += OpenMap;
    }

    /// <summary>Loads the map in the background from a built world (the directory with index.json).</summary>
    /// <param name="province">The router of the session: a second one of its own was the whole province in memory again.</param>
    public void LoadWorld(string worldDirectory, Func<Task<ProvinceRouter>> province, NavGraph? roads = null) =>
        (_province, _loading) = (province, MapData.LoadAsync(worldDirectory, roads));

    /// <summary>The spec id of the boat this player sails, or null.</summary>
    public Func<string?>? Boat { get; set; }

    private Task<VaarNet>? _water;

    /// <summary>Reads the waterway network (game/vaarnet.json) in the background.</summary>
    public void LoadWater(string path)
    {
        if (File.Exists(path)) _water = Task.Run(() => VaarNet.Load(path));
    }

    public void Refresh(PlayerId me, IReadOnlyList<Player> players, double x, double y, double heading, double cameraYaw, double speed, TravelMode mode, bool wanted, double delta)
    {
        _clock += delta;
        if (_loading is { IsCompleted: true })
        {
            if (_loading.IsFaulted) GD.PushError($"map not loaded: {_loading.Exception!.InnerException}");
            else
            {
                // outside the city the roads of the whole province, read only when they are needed
                var province = _province!;
                _routes = new MapRoutes(_loading.Result.Router, () => province().GetAwaiter().GetResult());
                (_state.Map, _state.Tracker, _state.Routes) = (_loading.Result, new RouteTracker(_routes), _routes);
                _rush = 3;
                _state.Images = new ProvinceImages(_state.Map.Province);
                _waypoints.Destinations = _state.Map.Province.Destinations;
                Loaded?.Invoke(_state.Map);
            }
            _loading = null;
        }
        // a jump through the world (travel, loading): fetch the surroundings at once
        if (Router.Distance(_state.At, new Gde.World.Point(x, y)) > 300) _rush = 3;
        _state.Rush = (_rush -= delta) > 0;
        if (_state.Rush && _state.Map is { } around)
        {
            _ahead.Clear();
            around.Countryside(x, y, 300, _ahead);
        }
        (_state.Me, _state.Players, _state.At, _state.Heading, _state.CameraYaw) = (me, players, new Gde.World.Point(x, y), heading, cameraYaw);
        (_state.Speed, _state.Mode, _state.Wanted, _state.Waypoint) = (speed, mode, wanted, _waypoints.Waypoint(me));
        _state.Fog = _wholeMap ? null : _waypoints.Fog(me);
        _state.NorthUp = _north == Gde.Settings.NorthUp.Always || _north == Gde.Settings.NorthUp.InTheAir && Airborne;
        _phone.Me = _card.Me = me;

        if ((_state.Waypoint ?? _state.Objective) is not { } goal)
        {
            _state.Tracker?.Clear();
            _arriving = false;
            return;
        }
        if (_state.Tracker is not { } tracker || _arriving) return;
        // getting into or out of a boat plans the way again
        var boat = Boat?.Invoke();
        if (_routes is not null && (_routes.Boat != boat || _routes.Water != _water))
        {
            (_routes.Boat, _routes.Water) = (boat, _water);
            tracker.Clear();
        }
        tracker.Head(new Gde.World.Point(goal.X, goal.Y));
        // arriving at the story's goal is the story's business
        if (!tracker.Update(_state.At, _map.Visible ? _map.PreferredMode ?? mode : mode, _clock) || _state.Waypoint is null) return;
        _arriving = true;
        Command?.Invoke(new ArriveAtWaypoint(me));
    }

    private Func<double, double, double>? _closure;
    private string _closureKey = "";

    /// <summary>Closed streets to route around; a new key means other streets, so the route is planned again.</summary>
    public void Avoid(string key, Func<double, double, double>? closure)
    {
        if (key == _closureKey && (_state.Map is null || _state.Map.Router.Closure == _closure)) return;
        if (key != _closureKey) (_closureKey, _closure) = (key, closure);
        if (_state.Map is null) return;
        _state.Map.Router.Closure = _closure;
        _state.Tracker?.Clear();
    }

    /// <summary>Call after loading a save, so old messages do not pop up again.</summary>
    public void AfterLoad()
    {
        _state.Tracker?.Clear();
        _card.Forget();
    }

    /// <summary>What the game adds to the maps: pins, areas, police units and the mission.</summary>
    public MapState Overlay => _state;

    public PhoneScreen Phone => _phone;
    /// <summary>The map that is on screen: the one in the menu, or the one on its own.</summary>
    public MapScreen Map => _embedded is { } map && IsInstanceValid(map) && !_map.Visible ? map : _map;

    /// <summary>The places to show and where the legend switches are kept.</summary>
    public void Show(Gde.Places.SiteIndex sites, MapLayers layers)
    {
        (_state.Sites, _state.Layers) = (sites, layers);
    }

    /// <summary>The setting "Nieuws in beeld".</summary>
    public bool NewsCards { set => _card.News = value; }

    /// <summary>The setting "Kaartsprong".</summary>
    public bool ShiftJumps { set => _map.ShiftJumps = value; }

    /// <summary>What a travel proposal on the map costs and where its lines run.</summary>
    public void Travel(MapSystem map) => (_map.Rides, _map.RideLines) = (map.Rides, map.RideLines);

    private void JumpTo(double x, double y)
    {
        _map.Close();
        Command?.Invoke(new JumpToPointCommand(_state.Me, x, y));
    }

    /// <summary>The map as a page of the menu, on the same state: a new one each time.</summary>
    public MapScreen EmbeddedMap()
    {
        var map = new MapScreen(_state, _texts, true) { Rides = _map.Rides, RideLines = _map.RideLines, ShiftJumps = _map.ShiftJumps };
        map.JumpAsked += JumpTo;
        map.WaypointChosen += (x, y) => Command?.Invoke(new SetWaypoint(_state.Me, x, y));
        map.WaypointCleared += () => Command?.Invoke(new ClearWaypoint(_state.Me));
        map.TravelProposed += topic => Command?.Invoke(new StartParticipationCommand(_state.Me, topic));
        map.ShareAsked += () => Command?.Invoke(new ShareMap(_state.Me));
        map.Open();
        _embedded = map;
        return map;
    }

    /// <summary>Opens the map, for the menu.</summary>
    public void OpenMap()
    {
        if (ShowInMenu is { } menu)
        {
            CloseAll();
            menu();
        }
        else if (!_map.Visible) Toggle(_map);
    }

    public void CloseAll()
    {
        _map.Close();
        _phone.Close();
    }

    private void Release() => MouseGrab.Set(_mouse);

    private void Toggle(Control screen)
    {
        var open = !screen.Visible;
        var mouse = Capturing ? _mouse : MouseGrab.Wanted;
        CloseAll();
        if (!open) return;
        _mouse = mouse;
        if (screen == _map) _map.Open();
        else
        {
            _phone.Open(_messages.Unread(_state.Me) > 0);
            // a fine when an officer sees it in your hand while you ride or drive
            Command?.Invoke(new Gde.Police.PhoneRaised(_state.Me));
        }
        MouseGrab.Release();
    }

    public override void _Process(double delta)
    {
        _minimap.Visible = ShowMinimap && Enabled && !Capturing && !Staged;
        _card.Modulate = new Color(1, 1, 1, Enabled && !Capturing ? 1 : 0);
    }

    // a longer press of the map button on a pad opens the command wheel instead (Main.Extras)
    private const ulong TapMs = 350;
    private (JoyButton Button, ulong At) _tap = (JoyButton.Invalid, 0);

    public override void _UnhandledInput(InputEvent happened)
    {
        // M on the map of the menu closes it again
        if (OnMenuMap && GetViewport().GuiGetFocusOwner() is not LineEdit && GameInput.Shared.Pressed(happened, "map_toggle"))
        {
            CloseMenu?.Invoke();
            GetViewport().SetInputAsHandled();
            return;
        }
        if (!Enabled || !Capturing && (Taken?.Invoke(happened) ?? false)) return;
        if (happened is InputEventKey && GetViewport().GuiGetFocusOwner() is LineEdit) return;
        var input = GameInput.Shared;
        // on a pad the map button is also the wheel when held, so a tap opens the map on the way up
        if (happened is InputEventJoypadButton { Pressed: false } up && up.ButtonIndex == _tap.Button)
        {
            if (Time.GetTicksMsec() - _tap.At < TapMs) OpenMap();
            _tap = (JoyButton.Invalid, 0);
        }
        else if (happened is InputEventJoypadButton down && input.Pressed(happened, "map_toggle") && !_map.Visible)
            _tap = (down.ButtonIndex, Time.GetTicksMsec());
        else if (input.Pressed(happened, "map_toggle") && !_map.Visible) OpenMap();
        else if (input.Pressed(happened, "map_toggle")) Toggle(_map);
        else if (input.Pressed(happened, "phone_toggle")) Toggle(_phone);
        else if (Capturing && input.Pressed(happened, "menu_cancel"))
        {
            if (_map.Visible) _map.Back();
            else _phone.Close();
        }
        // the game underneath does not react while a screen is open
        else if (!Capturing || happened is not (InputEventKey or InputEventMouseMotion or InputEventJoypadButton)) return;
        GetViewport().SetInputAsHandled();
    }
}
