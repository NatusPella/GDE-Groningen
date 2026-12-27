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
    private double _clock;
    private bool _arriving;
    private Input.MouseModeEnum _mouse;

    public event Action<ICommand>? Command;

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

    /// <summary>The route to the waypoint of the local player, for a beacon or a line in the world.</summary>
    public RouteTracker? Route => _state.Tracker;
    /// <summary>The named places of the map, once it is loaded.</summary>
    public IReadOnlyList<Place>? Places => _state.Map?.Places;

    public List<(WorldPos Where, string Label)> Markers => _state.Markers;

    /// <summary>The next corner of the route, while driving.</summary>
    public (double Metres, int Way)? Turn => _state.Mode == TravelMode.Car && _state.TurnCount > 0 && _state.Turns[0] is { Metres: <= 600 } turn
        ? (turn.Metres, turn.Kind is TurnKind.Left or TurnKind.SharpLeft ? -1 : 1) : null;

    /// <summary>The neighbourhood the player is in, "" until the map is read.</summary>
    public string AreaName => _minimap.AreaName;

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
        _map = new MapScreen(_state, _texts);
        _phone = new PhoneScreen(_messages, _texts);
        var safe = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.AddChild(safe);
        SafeArea.Keep(safe, Inset.Edge);
        safe.AddChild(_minimap);
        safe.AddChild(_card);
        root.AddChild(_map);
        root.AddChild(_phone);
        _map.WaypointChosen += (x, y) => Command?.Invoke(new SetWaypoint(_state.Me, x, y));
        _map.WaypointCleared += () => Command?.Invoke(new ClearWaypoint(_state.Me));
        _map.TravelProposed += topic => Command?.Invoke(new StartParticipationCommand(_state.Me, topic));
        _phone.Command += command => Command?.Invoke(command);
        _minimap.Tapped += () =>
        {
            if (Enabled && !Capturing) Toggle(_map);
        };
        _map.Closed += Release;
        _phone.Closed += Release;
        _phone.MapAsked += OpenMap;
    }

    /// <summary>Loads the map in the background from a built world (the directory with index.json).</summary>
    public void LoadWorld(string worldDirectory, NavGraph? roads = null) => _loading = MapData.LoadAsync(worldDirectory, roads);

    public void Refresh(PlayerId me, IReadOnlyList<Player> players, double x, double y, double heading, double cameraYaw, double speed, TravelMode mode, bool wanted, double delta)
    {
        _clock += delta;
        if (_loading is { IsCompleted: true })
        {
            if (_loading.IsFaulted) GD.PushError($"map not loaded: {_loading.Exception!.InnerException}");
            else
            {
                (_state.Map, _state.Tracker) = (_loading.Result, new RouteTracker(_loading.Result.Router));
                _state.Images = new ProvinceImages(_state.Map.Province);
                _waypoints.Destinations = _state.Map.Province.Destinations;
                Loaded?.Invoke(_state.Map);
            }
            _loading = null;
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
    public MapScreen Map => _map;

    /// <summary>The places to show and where the legend switches are kept.</summary>
    public void Show(Gde.Places.SiteIndex sites, MapLayers layers)
    {
        (_state.Sites, _state.Layers) = (sites, layers);
        _map.BuildLegend();
    }

    /// <summary>The map as a page of the menu, on the same state: a new one each time.</summary>
    public MapScreen EmbeddedMap()
    {
        var map = new MapScreen(_state, _texts, true) { Rides = _map.Rides };
        map.WaypointChosen += (x, y) => Command?.Invoke(new SetWaypoint(_state.Me, x, y));
        map.WaypointCleared += () => Command?.Invoke(new ClearWaypoint(_state.Me));
        map.TravelProposed += topic => Command?.Invoke(new StartParticipationCommand(_state.Me, topic));
        if (_state.Sites is not null) map.BuildLegend();
        map.Open();
        return map;
    }

    /// <summary>Opens the map, for the menu.</summary>
    public void OpenMap()
    {
        if (!_map.Visible) Toggle(_map);
    }

    public void CloseAll()
    {
        _map.Close();
        _phone.Close();
    }

    private void Release() => Input.MouseMode = _mouse;

    private void Toggle(Control screen)
    {
        var open = !screen.Visible;
        var mouse = Capturing ? _mouse : Input.MouseMode;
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
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }

    public override void _Process(double delta)
    {
        _minimap.Visible = ShowMinimap && Enabled && !Capturing;
        _card.Modulate = new Color(1, 1, 1, Enabled && !Capturing ? 1 : 0);
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (!Enabled || !Capturing && (Taken?.Invoke(happened) ?? false)) return;
        if (happened is InputEventKey && GetViewport().GuiGetFocusOwner() is LineEdit) return;
        var input = GameInput.Shared;
        if (input.Pressed(happened, "map_toggle")) Toggle(_map);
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
