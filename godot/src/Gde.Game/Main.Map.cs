using Gde.Core;
using Gde.Economy;
using Gde.Game.Activities;
using Gde.Game.Map;
using Gde.Police;
using Gde.Story;
using Gde.Ui;
using Godot;

namespace Gde.Game;

/// <summary>What the game knows that the baked map does not: pins, the police and the running mission.</summary>
public partial class Main
{
    private const double PinSeconds = 2, LiveSeconds = 0.25;

    private double _pinTimer, _liveTimer;
    private List<ActivitySpot>? _spots;
    private Godot.Color ColourOfPlayer(PlayerId id) => Gde.Game.Multiplayer.PlayerShapes.Colour(_session.Colours, id);
    private StageDef? _mapStage;
    private PointDef[]? _garages;

    private void MapPins(double delta)
    {
        if (_nav is null) return;
        // M, the minimap and everything that asks for the map open the same tab of the menu
        if (_nav.ShowInMenu is null && _hud is { } hud)
        {
            _nav.ShowInMenu = () => hud.OpenMenu("kaart");
            _nav.CloseMenu = () => hud.SetMenu(false);
        }
        PlaceArrows(_nav.Overlay);
        if ((_liveTimer -= delta) <= 0)
        {
            _liveTimer = LiveSeconds;
            LiveOverlay(_nav.Overlay);
            Guidance(_nav.Overlay);
        }
        if ((_pinTimer -= delta) > 0) return;
        _pinTimer = PinSeconds;
        var map = _nav.Overlay;
        map.Pins.Clear();
        SpotPins(map.Pins);
        BoatPins(map.Pins);
        OwnPins(map.Pins);
        TownPins(map.Pins);
        LayerData(map);
        _session.CopyParcelOutlines(Me, map.Parcels);
        map.Version++;
    }

    // the extra map layers, only worked out while they are on
    private void LayerData(MapState map)
    {
        if (map.KartTrack.Length == 0 && _session.Activities.Data.Courses.Routes.GetValueOrDefault("kartbaan") is { } kart)
        {
            map.KartWidth = kart.Radius;
            map.KartTrack = [.. kart.Points.Select(p => (p.X, p.Y))];
            map.KartLine = Gde.Ui.RacingLine.Of(map.KartTrack, kart.Radius / 2);
        }
        map.Territory.Clear();
        map.Fields.Clear();
        if (map.Layers.On("gebieden_stand"))
        {
            var exploration = _session.Exploration;
            foreach (var area in _session.PlaceCatalog.AreasOf(Gde.Places.AreaLevel.Neighbourhood))
            {
                var total = exploration.TasksOf(area.Id).Count;
                if (total == 0) continue;
                var done = exploration.DoneIn(Me, area.Id);
                var state = Gde.Ui.TerritoryRules.Of(exploration.Conquered(Me, area.Id), done, map.Fog?.IsRevealed(area.X, area.Y) ?? true);
                map.Territory.Add(new(area, state, (double)done / total));
            }
        }
        if (!map.Layers.On("land")) return;
        var partners = _session.Economy.Partnership.Members(Me);
        foreach (var parcel in _session.PlaceCatalog.Parcels)
        {
            var own = _session.Economy.Property.OwnsParcel(Me, parcel.Id);
            var shared = !own && partners.Any(p => p != Me && _session.Economy.Property.OwnsParcel(p, parcel.Id));
            if (!own && !shared) continue;
            var side = Math.Sqrt(Math.Max(0.2, parcel.Ha) * 10000);
            var ripe = _session.Economy.Farm.Phase(Me, parcel.Id, _session.Simulation.TickCount) == Gde.Economy.FieldPhase.Ripe;
            map.Fields.Add(new(parcel.X, parcel.Y, side, own, ripe));
        }
    }

    // the police and the mission move while you look
    private void LiveOverlay(MapState map)
    {
        var changed = map.Areas.Count + map.Units.Count + map.MissionPoints.Count + map.Mission.Marks.Count + map.Mission.Danger.Count;
        map.Areas.Clear();
        map.Units.Clear();
        map.MissionPoints.Clear();
        // police files and story runs come with the shared save; only the units are the host's own
        var police = _session.Police.Status(Me);
        map.Searching = police.Stars > 0 && police.Phase == PolicePhase.Search;
        map.PoliceAt = police.Stars > 0 && police.LastSeen != default ? (police.LastSeen.X, police.LastSeen.Y) : null;
        if (police.Phase == PolicePhase.Search) map.Areas.Add(new MapArea(police.SearchCenter.X, police.SearchCenter.Y, police.SearchRadius, true));
        if (police.Stars > 0)
        {
            if (Guest) _lan!.Guest?.CopyPursuit(Me, map.Units);
            else
                for (var i = 0; i < _session.Police.UnitSlots; i++)
                    if (_session.Police.TryGetUnit(i, out var unit) && unit.Target == Me)
                        map.Units.Add(new MapUnit(unit.Position.X, unit.Position.Y, unit.Heading, unit.Kind,
                            unit.Down ? 0 : SightRange(unit.Kind), unit.SeesTarget));
        }
        PoliceCones.Nearest(map.Units, police.Phase, Focus.X, Focus.Y, map.Cones);
        map.SailWind = _activities?.WindFrom
            ?? (_driving && MyVehicle?.Spec.Id == Gde.Vehicles.VehicleSystem.Sailboat ? Gde.Activities.Wind.At(_session.Clock.Day, _session.Clock.Hour).From : null);
        var run = _session.Story.MissionOf(Me) ?? _session.Story.ActivityOf(Me);
        if (run?.Current is { } stage)
        {
            if (stage.At is { } at && stage.Kind != StageKind.Route) map.Areas.Add(new MapArea(at.X, at.Y, at.Radius, false));
            if (stage.Kind == StageKind.Route)
            {
                foreach (var p in stage.Points) map.MissionPoints.Add(new Gde.World.Point(p.X, p.Y));
                map.MissionFrom = Math.Min(run.Count, stage.Points.Length);
            }
        }
        if (!ReferenceEquals(run?.Current, _mapStage))
        {
            (_mapStage, _pinTimer) = (run?.Current, 0);
            // a step far off: say that the map takes you there (game/js/reispanel.js)
            if (run?.Current?.At is { } far && new WorldPos(far.X, far.Y).DistanceTo(Focus) is > 1500 and var metres)
                _hud?.SayText(Fill("map.travel.far", Math.Round(metres / 100) / 10));
        }
        if (_garages is not { Length: > 0 }) _garages = [.. map.Map?.Places.Where(p => p.Kind == PlaceKind.Garage).Select(p => new PointDef(p.X, p.Y)) ?? []];
        map.Mission.Build(run?.Current, _guide?.Guide, run is null ? null : _session.StoryWorld.RoadOf(run), _garages, FocusX, FocusY);
        changed += map.Mission.Marks.Count + map.Mission.Danger.Count;
        if (changed + map.Areas.Count + map.Units.Count + map.MissionPoints.Count > 0) map.Version++;
    }

    internal static double SightRange(PoliceUnitKind kind) => kind switch
    {
        PoliceUnitKind.Foot => PoliceRules.SeeRangeFoot,
        PoliceUnitKind.Helicopter => PoliceCones.Of(kind).Range,
        _ => PoliceRules.SeeRangeCar,
    };

    // on the water: the movable bridges ahead within reach, with how they stand now (boatahead.js)
    private void BoatPins(List<MapPin> pins)
    {
        if (!_driving || MyVehicle?.Spec.Family != Gde.Vehicles.VehicleFamily.Boat || _session.Bridges is not { } bridges) return;
        var last = new List<(double X, double Y)>();
        for (var i = 0; i < bridges.Count; i++)
        {
            var view = bridges.View(i);
            double x = (view.Span.Ax + view.Span.Bx) / 2, y = (view.Span.Ay + view.Span.By) / 2, dx = x - _x, dy = y - _y;
            // behind you or too far does not count; twin bridges side by side are one sign
            if (dx * dx + dy * dy > 600 * 600 || dx * Math.Cos(_heading) + dy * Math.Sin(_heading) < 0) continue;
            if (last.Any(o => (o.X - x) * (o.X - x) + (o.Y - y) * (o.Y - y) < 30 * 30)) continue;
            last.Add((x, y));
            var open = view.State is Gde.Transit.BridgeState.Open or Gde.Transit.BridgeState.Up;
            var key = open ? "map.pin.bridge_open" : view.State == Gde.Transit.BridgeState.Closed ? "map.pin.bridge_closed" : "map.pin.bridge_moving";
            pins.Add(new MapPin("water", x, y, T(key), open ? PinTone.Ready : PinTone.Plain));
        }
    }

    // places that stand still: minigames, viewpoints, stops, cameras, things for sale
    private void SpotPins(List<MapPin> pins)
    {
        _cityLife?.Pins(pins);
        _spots ??= ActivitySpots.All(_session.Activities.Data);
        foreach (var spot in _spots.Where(s => !s.Definition.AfterStory || _session.StoryCompleted(Me))) pins.Add(new MapPin("padel", spot.X, spot.Y, T($"activities.{spot.Definition.Id}.title")));
        if (_session.Activities.Data.Collections.TryGetValue("uitkijkpunten", out var viewpoints))
            foreach (var item in viewpoints.Items)
                if (item is { X: { } x, Y: { } y }) pins.Add(new MapPin("uitkijkpunt", x, y));
        LookoutPins(pins);
        foreach (var (x, y) in _session.Map.HighPlaces(Me)) pins.Add(new MapPin("uitkijkpunt", x, y, T("map.pin.high")));
        foreach (var (key, x, y) in SportPlaces()) pins.Add(new MapPin("padel", x, y, T(key)));
        foreach (var (x, y) in Craft.PigeonSystem.Spots) pins.Add(new MapPin("duif", x, y, T("map.pin.pigeon")));
        foreach (var camera in _session.Police.Cameras)
            pins.Add(new MapPin("flitspaal", camera.Position.X, camera.Position.Y, Fill("map.pin.camera", Math.Round(camera.LimitKmh))));
        if (_session.Buses is { } buses)
            {
            foreach (var stop in buses.Stops) pins.Add(new MapPin("halte", stop.Position.X, stop.Position.Y, Fill("map.pin.stop", stop.Place)));
            if (_session.Simulation.Find(Me) is { } here)
            {
                var count = buses.Near(here.Position, 5000, _busesNear);
                for (var i = 0; i < count; i++)
                    if (_busesNear[i] is { Live: true } bus) pins.Add(new MapPin("buslive", bus.Position.X, bus.Position.Y, Fill("map.pin.livebus", bus.Line.Ref)));
            }
        }
        foreach (var spot in _session.Business.Catalog.Wagon.Spots)
        {
            if (!_session.Gate.Open(Me, "snackwagen") && _session.Business.Wagons.Of(Me) is null) break;
            var at = Gde.Terrain.FuelStations.ToWorld(spot.Lat, spot.Lon);
            var wagons = _session.Business.Wagons;
            var (tone, label) = SpotHeld(spot.Id, out var holder) switch
            {
                true => (PinTone.Own, Fill("map.pin.spot_own", spot.Name)),
                false => (PinTone.Taken, Fill("map.pin.spot_taken", spot.Name, holder)),
                null when wagons.RivalHolds(Me, spot.Id) => (PinTone.Taken, Fill("map.pin.spot_rival", spot.Name)),
                null => (PinTone.Sale, Fill("map.pin.spot_free", spot.Name, wagons.PermitPrice(Me, spot.Id), Math.Round(spot.Foot * 100))),
            };
            pins.Add(new MapPin("standplaats", at.X, at.Y, label, tone));
        }
    }

    // true: held by this player, false: by another one, null: free
    private bool? SpotHeld(string spot, out string holder)
    {
        holder = "";
        foreach (var player in _session.Simulation.Players)
            if (player.Connected && _session.Business.Wagons.Of(player.Id) is { } wagon && wagon.Spots.TryGetValue(spot, out var permit) && permit.Until >= wagon.Day)
            {
                holder = player.Name;
                return player.Id == Me;
            }
        return null;
    }

    private (string Key, double X, double Y)[]? _sportPlaces;

    // the real courts, courses and tracks of the province (data-src/sportplekken.json, from OpenStreetMap)
    private (string Key, double X, double Y)[] SportPlaces()
    {
        if (_sportPlaces is not null) return _sportPlaces;
        using var data = System.Text.Json.JsonDocument.Parse(System.IO.File.ReadAllBytes(GamePaths.DataSource("sportplekken.json")));
        return _sportPlaces = new[] { ("padel", "map.pin.padel"), ("golf", "map.pin.golf"), ("circuits", "map.pin.circuit") }
            .SelectMany(kind => data.RootElement.GetProperty(kind.Item1).EnumerateArray()
                .Select(at => (kind.Item2, at.GetProperty("x").GetDouble(), at.GetProperty("y").GetDouble()))).ToArray();
    }

    private void OwnPins(List<MapPin> pins)
    {
        var economy = _session.Economy;
        foreach (var (vehicle, def) in economy.Catalog.Vehicles)
            if (economy.Garage.Find(Me, vehicle)?.Parked is { } parked)
                pins.Add(new MapPin("car", parked.X, parked.Y, T(def.Name), PinTone.Own));
        // what the story has not opened yet is not on the map either (featurereveal.js)
        bool farm = _session.Gate.Open(Me, "farm"), homes = _session.Gate.Open(Me, "bezit");
        foreach (var parcel in _session.PlaceCatalog.Parcels)
        {
            if (economy.Property.OwnsParcel(Me, parcel.Id))
            {
                var ripe = economy.Farm.Phase(Me, parcel.Id, _session.Simulation.TickCount) == FieldPhase.Ripe;
                var mine = economy.Property.RentOf(Me, parcel.Id) > 0 ? "map.pin.parcel_rented" : economy.Property.Field(Me, parcel.Id) is null ? "map.pin.parcel_leased" : "map.pin.parcel_own";
                pins.Add(new MapPin("percelen", parcel.X, parcel.Y, Fill(ripe ? "map.pin.parcel_ripe" : mine, T(parcel.Name.Id)),
                    ripe ? PinTone.Ready : PinTone.Own));
            }
            else if (farm && economy.Property.ParcelPrice(Me, parcel.Id) is var price and > 0)
                pins.Add(new MapPin("tekoop", parcel.X, parcel.Y, Fill("map.pin.sale", T(parcel.Name.Id), UiFormat.Money(price)), PinTone.Sale));
            else if (economy.Property.RentPrice(parcel.Id) is var rent and > 0)
                pins.Add(new MapPin("tekoop", parcel.X, parcel.Y, Fill("map.pin.rent", T(parcel.Name.Id), UiFormat.Money(rent)), PinTone.Sale));
        }
        foreach (var house in _session.PlaceCatalog.Safehouses)
        {
            if (economy.Property.OwnsHouse(Me, house.Area)) pins.Add(new MapPin("woningen", house.X, house.Y, T(house.Name.Id), PinTone.Own));
            else if (homes && economy.Property.HousePrice(Me, house.Area) is var price and > 0)
                pins.Add(new MapPin("woningen", house.X, house.Y, Fill("map.pin.sale", T(house.Name.Id), UiFormat.Money(price)), PinTone.Sale));
        }
        // the homes of your own from the housing market; the main home is marked as such
        foreach (var (key, home) in _session.Housing.Of(Me))
            pins.Add(new MapPin("woningen", home.X, home.Y,
                T(key == _session.Housing.MainHome(Me) ? "nudges.pin.main" : home.Rented ? "nudges.pin.rented" : "nudges.pin.owned"), PinTone.Own));
        foreach (var area in _session.Exploration.ConqueredBy(Me))
            if (_session.PlaceCatalog.Area(area) is { } conquered) pins.Add(new MapPin("veroverd", conquered.X, conquered.Y, T(conquered.Name.Id), PinTone.Own));
        foreach (var step in _session.StoryContent.Steps)
            if (step is { Kind: StepKind.Mission, Start: { } start } && _session.Story.IsDone(Me, step.Id))
                pins.Add(new MapPin(MapIcons.MissionLayer(step.Id) ?? "klussen", start.X, start.Y, T(step.Title)));
        // where the next one begins, with its own sign
        if (_session.Story.MissionOf(Me) is null && _session.Story.CurrentStep(Me) is { Kind: StepKind.Mission, Start: { } next } open
            && !_session.Story.IsDone(Me, open.Id) && MapIcons.MissionLayer(open.Id) is { } sign)
            pins.Add(new MapPin(sign, next.X, next.Y, T(open.Title), PinTone.Ready));
        if (_stage.Mate is { } mate) pins.Add(new MapPin("companion", mate.X, mate.Y, T(_stage.CompanionName.Id)));
    }

    private readonly MeshInstance3D[] _arrows = new MeshInstance3D[2];

    // the next turns, the street under your feet and, once, the borders
    private void Guidance(MapState map)
    {
        map.TurnCount = map.Tracker?.Route is { } route
            ? TurnGuide.Find(FocusX, FocusY, route.Points, map.Tracker.Segment + 1, 400, map.Turns) : 0;
        map.Street = map.Map?.StreetAt(FocusX, FocusY) ?? "";
        if (map.Borders.Count > 0 || map.Map is null) return;
        foreach (var area in _session.PlaceCatalog.AreasOf(Gde.Places.AreaLevel.Neighbourhood)) AddBorders(map, area);
    }

    private static void AddBorders(MapState map, Gde.Places.Area area)
    {
        foreach (var outline in area.Outlines)
        {
            if (outline.Count < 6) continue;
            var ring = new Gde.World.Point[outline.Count / 2];
            for (var i = 0; i < ring.Length; i++) ring[i] = new Gde.World.Point(outline[i * 2], outline[i * 2 + 1]);
            map.Borders.Add(new MapBorder(ring, ring.Min(p => p.X), ring.Min(p => p.Y), ring.Max(p => p.X), ring.Max(p => p.Y)));
        }
    }

    // arrows that hang over the corner you have to take (turnarrows.js): up to 160 m ahead, gone just before it
    private void PlaceArrows(MapState map)
    {
        for (var i = 0; i < _arrows.Length; i++)
        {
            var show = _options.RouteArrows && i < map.TurnCount && map.Turns[i].Metres is > 4 and < 160 && map.Tracker?.Route is not null;
            if (!show)
            {
                if (_arrows[i] is { } hidden) hidden.Visible = false;
                continue;
            }
            var turn = map.Turns[i];
            var arrow = _arrows[i] ?? NewArrow();
            if (_arrows[i] is null) AddChild(_arrows[i] = arrow);
            var (x, y) = (turn.X + Math.Cos(turn.Heading) * 4, turn.Y + Math.Sin(turn.Heading) * 4);
            arrow.Visible = true;
            arrow.Position = Scene(x, y, _session.World.GroundHeight(x, y) + 1.7);
            // the mesh points along +X; world y is the scene's z
            arrow.Rotation = new Vector3(0, (float)-turn.Heading, 0);
        }
    }

    private Mesh? _arrowMesh;

    // a flat triangle that points along +X
    private MeshInstance3D NewArrow()
    {
        if (_arrowMesh is null)
        {
            var tool = new SurfaceTool();
            tool.Begin(Mesh.PrimitiveType.Triangles);
            foreach (var v in (ReadOnlySpan<Vector3>)[new(1, 0, 0), new(-0.7f, 0, 0.8f), new(-0.7f, 0, -0.8f)]) tool.AddVertex(v);
            _arrowMesh = tool.Commit();
        }
        return new MeshInstance3D
        {
            Mesh = _arrowMesh,
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            MaterialOverride = new StandardMaterial3D
            {
                AlbedoColor = new Color(1f, 0.78f, 0.1f), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
                CullMode = BaseMaterial3D.CullModeEnum.Disabled,
            },
        };
    }

    private string Fill(string key, params object[] args) => string.Format(T(key), args);
}
