using Gde.Game.City;
using Gde.Core;
using Gde.Game.Audio;
using Gde.Game.Ui;
using Gde.Places;
using Gde.Traffic;
using Godot;
using Gde.Terrain;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>What the game tells the local player's ears. Everything here reads the session, or for a guest the host's picture.</summary>
public partial class Main
{
    private readonly TrafficSound[] _guestTraffic = new TrafficSound[16];
    private EnvironmentState _surroundings = new();
    private double _surroundingsTimer;

    private SponsorSigns? _sponsorSigns;
    private Transit.TaxiCabinView? _cabin;

    /// <summary>The cab around the camera while this player rides a taxi.</summary>
    private void CabinFrame()
    {
        if (_sponsorSigns is null) AddChild(_sponsorSigns = new SponsorSigns(_session, Me, key => _texts[key]));
        _sponsorSigns.Update(GetProcessDeltaTime(), _originX, _originY);
        if (_cabin is null) _camera.AddChild(_cabin = new Transit.TaxiCabinView());
        _cabin.Show(_transport?.Journey == Gde.Transit.RideMode.Taxi && !(_director?.Filming ?? false), FocusX, FocusY);
    }

    private long _wiperStroke = -1;

    /// <summary>The wipers of the own vehicle, heard once each time the blades set off again.</summary>
    private void WiperSound()
    {
        var stroke = _atmosphere.WiperStroke;
        if (stroke == _wiperStroke) return;
        _wiperStroke = stroke;
        if (stroke >= 0 && _driving && !(_director?.Filming ?? false) && MySpec() is { } spec && VehicleModels.WiperShapes.Carries(spec))
            _audio!.PlaySfx("synth_wiper");
    }

    private AdTaxi? _adTaxi;
    private AdTaxiView? _adView;
    private readonly List<(long Id, WorldPos Position, double Heading)> _adCars = [];
    private readonly List<(long Id, double Distance)> _adNear = [];

    /// <summary>The advertising taxi: one of the passing cars carries the sign and the tune for a while.</summary>
    private void AdTaxiFrame(double delta, bool quiet)
    {
        _adTaxi ??= new AdTaxi(Random.Shared.NextDouble);
        if (_adView is null) AddChild(_adView = new AdTaxiView());
        _adCars.Clear();
        _adNear.Clear();
        if (Guest) _lan!.Guest!.CopyCars(_adCars);
        else foreach (var car in _session.Traffic.Vehicles)
            if (car.Kind != VehicleKind.Bike) _adCars.Add((car.Id, car.Position, car.Heading));
        foreach (var car in _adCars) _adNear.Add((car.Id, car.Position.DistanceTo(Focus)));
        _adTaxi.Update(delta, _adNear, quiet);
        _adView.Visible = false;
        foreach (var (id, position, heading) in _adCars)
        {
            if (id != _adTaxi.Car) continue;
            var at = new Vector3((float)(position.X - _originX), (float)Grounded(position).Height, (float)(position.Y - _originY));
            _adView.Show(at, heading, T("adtaxi.band"), _adTaxi.Slogan < 0 ? "" : T("adtaxi.slogan." + _adTaxi.Slogan), delta);
            _audio!.PlaySfx("synth_jingle", position);
            break;
        }
    }

    /// <summary>The police helicopter and the burners of balloons are heard from below (game/js/sfx/sky.js).</summary>
    private void SkySounds()
    {
        foreach (var (spot, ground) in _policeView.HeliSpots) _audio!.PlaySfx("synth_heli", spot with { Height = ground + 30 });
        var balloons = _session.Craft.Balloons.Balloons;
        for (var i = 0; i < balloons.Count; i++)
            if (balloons[i] is { Burning: true } balloon) _audio!.PlaySfx("synth_burner", new WorldPos(balloon.X, balloon.Y, balloon.Altitude));
    }

    /// <summary>Where the sounds of events come from.</summary>
    private sealed class AudioPlaces(Main main) : IAudioPlaces
    {
        private GameSession Session => main._session;

        public WorldPos? Player(PlayerId player) => player == main.Me ? main.Focus : Session.Simulation.Find(player)?.Position;

        public string? VehicleFamily(EntityId vehicle) =>
            (Session.Vehicles.Find(vehicle)?.Spec ?? (main.Guest && main._lan!.Guest!.TryGetMyVehicle(out var mine) && mine.Id == vehicle
                ? Session.VehicleCatalog[mine.Spec] : null))?.Family.ToString().ToLowerInvariant();

        public WorldPos? Station(int station) => Session.Trains?.Plan.Stations is { } all && station >= 0 && station < all.Count && all[station].InWorld
            ? new WorldPos(all[station].Position.X, all[station].Position.Y) : null;

        public WorldPos? Lock(long id)
        {
            for (var i = 0; i < (Session.Locks?.Count ?? 0); i++)
                if (Session.Locks!.View(i).Lock is var found && found.Id == id) return new WorldPos(found.X, found.Y);
            return null;
        }

        public WorldPos? Crossing(int crossing) => Session.Trains?.Crossing(crossing).Site is { } site ? new WorldPos(site.X, site.Y) : null;

        public WorldPos? Bridge(long bridge)
        {
            foreach (var span in Session.Transit?.Bridges ?? [])
                if (span.Id == bridge) return new WorldPos((span.Ax + span.Bx) / 2, (span.Ay + span.By) / 2);
            return null;
        }

        public WorldPos? Aircraft(EntityId vehicle) => Session.Vehicles.Find(vehicle)?.Position;

        public bool Tessa(PlayerId player) => Session.Story.IsTessa(player);
        public int Day => Session.Clock.Day;
        public bool AtHome(PlayerId player) => player == main.Me
            && Session.PlaceCatalog.Safehouses.Any(h => main.Focus.DistanceTo(new WorldPos(h.X, h.Y)) < 25);
        public string? AreaName(string area) => Session.PlaceCatalog.Area(area) is { } named ? main.T(named.Name) : null;
    }

    /// <summary>The engine of a vehicle model (audio.js engineKind).</summary>
    private static EngineKind EngineOf(VehicleSpec? spec)
    {
        if (spec is null) return EngineKind.Petrol;
        return spec.Id switch
        {
            "stormvogel" => EngineKind.SportBike,
            "knetter" or "dwarsligger" => EngineKind.NakedBike,
            "klassieker" or "landloper" => EngineKind.Single,
            "brommer" or "deelstep" => EngineKind.EStep,
            "snorscooter" or "pruttelaar" or "quad" => EngineKind.Moped,
            "escapade" => EngineKind.Hero,
            "politie" => EngineKind.V8,
            "klusbus" or "klusbus-ladders" or "bezorgbus" or "wendbus" => EngineKind.Van,
            _ => spec.Family switch
            {
                VehicleFamily.Boat => EngineKind.Outboard,
                VehicleFamily.Bus or VehicleFamily.Truck or VehicleFamily.Tractor => EngineKind.Diesel,
                _ => spec.Electric ? EngineKind.Electric : EngineKind.Petrol,
            },
        };
    }

    private VehicleSpec? MySpec() => MyVehicle?.Spec
        ?? (Guest && _driving && _lan!.Guest!.TryGetMyVehicle(out var mine) ? _session.VehicleCatalog[mine.Spec] : null);

    private VehicleSound? DrivingSound()
    {
        var spec = MySpec();
        if (!_driving || spec?.Family is VehicleFamily.Plane or VehicleFamily.Helicopter) return null;
        var drive = Driving();
        var slip = MyVehicle is { } own ? Math.Clamp(Math.Sqrt(own.DriftX * own.DriftX + own.DriftY * own.DriftY) / 8, 0, 1) : 0;
        var surface = _session.World.Terrain?.KindAt(_x, _y) switch
        {
            GroundKind.Paving => RoadSurface.Cobbles,
            GroundKind.Unpaved => RoadSurface.Path,
            GroundKind.Grass => RoadSurface.Grass,
            _ => RoadSurface.Asphalt,
        };
        return new VehicleSound(EngineOf(spec), _speed, spec?.TopSpeed is > 0 and var top ? top : 40, drive.Throttle, slip, surface,
            Held("vehicle_horn"), spec?.Family != VehicleFamily.Bicycle,
            MyVehicle is { } body && spec?.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor ? body.Health : 100,
            MyFlat() is { Flat: not Gde.Vehicles.FlatWheel.None });
    }

    // what is around the ears, sampled a few times a second: how built up, how green, how close the water is
    private EnvironmentState Surroundings(double delta)
    {
        if ((_surroundingsTimer -= delta) > 0 || _session.World.Terrain is not { } terrain) return _surroundings;
        _surroundingsTimer = 0.5;
        int built = 0, grass = 0, samples = 0;
        var water = 1000.0;
        var sea = 1000.0;
        for (var ring = 1; ring <= 4; ring++)
        for (var i = 0; i < 8; i++)
        {
            var (sin, cos) = Math.SinCos(i * Math.PI / 4 + ring * 0.3);
            var radius = ring * 14.0;
            double x = FocusX + cos * radius, y = FocusY + sin * radius;
            samples++;
            if (terrain.InBuilding(x, y)) built++;
            var surface = terrain.SurfaceAt(x, y);
            if (surface == Gde.Vehicles.Surface.Grass) grass++;
            if (surface == Gde.Vehicles.Surface.OpenWater) sea = Math.Min(sea, radius);
            else if (surface is Gde.Vehicles.Surface.Water or Gde.Vehicles.Surface.OpenWater) water = Math.Min(water, radius);
        }
        var town = _session.PlaceCatalog.AreaAt(AreaLevel.Town, FocusX, FocusY) is not null
            || _session.PlaceCatalog.AreaAt(AreaLevel.Neighbourhood, FocusX, FocusY) is not null;
        var density = Math.Clamp((double)built / samples * 3.5, 0, 1);
        var green = Math.Clamp((double)grass / samples * 1.4, 0, 1);
        var rural = town ? 0 : 1 - density;
        var noise = _audio?.Noise?.At(FocusX, FocusY, _session.Clock.Hour) ?? default;
        _surroundings = new EnvironmentState(Density: town ? Math.Max(density, 0.3) : density, Green: green, Rural: rural,
            Open: Math.Clamp(1 - (double)built / samples * 4 - (town ? 0.5 : 0), 0, 1), WaterDistance: water,
            Traffic: Math.Max(noise.Road, noise.Rail * 0.8), Industry: noise.Industry, Coast: Math.Clamp(1 - sea / 60, 0, 1),
            Space: Space(terrain));
        return _surroundings;
    }

    private readonly double[] _walls = new double[8];

    // tunnel, gateway, room, street or square: for the reverb
    private ReverbSpace Space(Gde.Terrain.TerrainWorld terrain)
    {
        var indoors = !Guest && _session.Interiors.InsideOf(Me) != 0 || _inRoom;
        for (var i = 0; i < 8; i++)
        {
            var (sin, cos) = Math.SinCos(i * Math.PI / 4);
            _walls[i] = double.PositiveInfinity;
            foreach (var step in Acoustics.Steps)
                if (terrain.InBuilding(FocusX + cos * step, FocusY + sin * step))
                {
                    _walls[i] = step;
                    break;
                }
        }
        var tunnel = Underground;
        foreach (var (ux, uy) in (ReadOnlySpan<(double, double)>)[(1, 0), (0, 1), (0.71, 0.71), (0.71, -0.71)])
            if (terrain.TunnelFloor(FocusX, FocusY, ux, uy) is { } floor && Math.Abs(FocusZ - floor) < 4 && floor < terrain.TerrainHeight(FocusX, FocusY) - 2)
                tunnel = true;
        return Acoustics.For(tunnel, terrain.InPassage(FocusX, FocusY), indoors, indoors ? _interiors?.RoomKind : null, _driving, _walls);
    }

    private void TellRideAndFlight(int stars)
    {
        var spec = MySpec();
        var craft = _craft?.Craft;
        var together = _driving && spec?.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Tractor or VehicleFamily.Bus;
        var quiet = stars == 0 && !(_director?.Playing ?? false) && !(_hud?.MenuOpen ?? false)
            && (Guest || _session.Story.MissionOf(Me) is null && _session.Activities.ActivityOf(Me) is null);
        var weather = _session.Weather.At(FocusX, FocusY);
        var helicopter = craft?.Spec.Family == VehicleFamily.Helicopter;
        _audio!.SetRide(new RideState(together, quiet, _speed, Focus, stars, _session.Clock.Hour, weather.Rain, helicopter, craft is { OnGround: false }));

        var kind = craft?.Spec.Family switch
        {
            VehicleFamily.Plane => FlightKind.Plane,
            VehicleFamily.Helicopter => FlightKind.Helicopter,
            _ => _craft?.Balloon is not null ? FlightKind.Balloon : FlightKind.None,
        };
        var ground = _session.World.Terrain?.TerrainHeight(FocusX, FocusY) ?? 0;
        var height = Math.Max(0, FocusZ - ground);
        var climb = (height - _lastHeight) / Math.Max(1e-3, _sinceHeight);
        (_lastHeight, _sinceHeight) = (height, 0);
        _audio.SetFlight(new FlightState(kind, craft?.OnGround ?? height < 1, craft?.Speed ?? 0, height, climb,
            craft is null ? 0 : Math.Max(0, Driving().Throttle), Focus, weather.Rain));
    }

    private double _lastHeight, _sinceHeight;
    private double _bell;

    // the bell of a level crossing keeps ringing as long as its lamps flash
    private void RingCrossings(double delta)
    {
        if ((_bell -= delta) > 0 || _session.Trains is not { } trains) return;
        _bell = 0.8;
        for (var i = 0; i < trains.CrossingCount; i++)
        {
            var view = trains.Crossing(i);
            if (!view.Warning) continue;
            var at = new WorldPos(view.Site.X, view.Site.Y);
            if (at.DistanceTo(Focus) < 150) _audio!.PlaySfx("synth_bell", at, 0.7);
        }
    }

    // standing on a car roof or a bale counts as ground: the stance only knows it is off the street
    private FootMode FeetMode()
    {
        var body = _bodyStale ? null : _body;
        if (body?.Water == Gde.Moves.WaterState.Swimming) return FootMode.Swim;
        if (body is not null && (body.Climbing || body.Vaulting)) return FootMode.Climb;
        if (body is not null && (body.OnRoof || body.OnLedge)) return FootMode.Ground;
        return body?.Water == Gde.Moves.WaterState.Falling || _stance.Airborne ? FootMode.Air : FootMode.Ground;
    }

    // what the feet come down on (steps.js): the ground outdoors, the floor of the building inside
    private string StepSurface(bool indoors, double rain)
    {
        if (indoors) return (_session.Interiors.InsideOf(Me) % 3) switch { 0 => "tile", 1 => "parquet", _ => "carpet" };
        if (_session.World.Terrain?.KindAt(_walkX, _walkY) is not { } kind) return "asfalt";
        // on a bridge the water is far below; with the feet in it, it is wading
        if (kind == GroundKind.Water)
            return _walkZ > _session.World.Terrain.WaterLevel(_walkX, _walkY) + 0.3 ? "klinkers" : "water";
        // the street still splashes after the shower, and in a full puddle it sounds like wading
        var weather = _session.Weather.At(_walkX, _walkY);
        if (kind != GroundKind.Grass && weather.Pool > 0.35 && Random.Shared.NextDouble() < weather.Pool * 0.25) return "water";
        if (kind != GroundKind.Grass && Math.Max(rain, weather.Wet) > 0.25) return "wet";
        return GroundSound.Feet(kind);
    }

    private void ShowNowPlaying(TextKey channel, string title)
    {
        if (_radioCard?.NowPlaying(title) != true) _hud?.SayText($"{T(channel)} · {title}");
    }

    private RadioCardView? _radioCard;

    private void ShowRadioCard()
    {
        if (_hud is null || _audio is not { } audio) return;
        if (_radioCard is null || !IsInstanceValid(_radioCard)) _hud.AddChild(_radioCard = new RadioCardView());
        var on = audio.RadioWanted ? audio.Channel : null;
        var open = audio.Channels.ToList();
        var model = RadioCards.Model(on, open.Select(c => (c.Id, c.Frequency)));
        var hint = _hud.Settings.SeenLessons.Contains(WheelLesson, StringComparison.Ordinal) ? "" : _texts.Raw(new TextKey("audio.card.hint"));
        var eyebrow = T(_driving ? "audio.card.radio" : "audio.card.later");
        if (on is null) _radioCard.Show(model, eyebrow, T("audio.card.off"), hint, _texts.Word);
        else
        {
            var station = open.First(c => c.Id == on);
            _radioCard.Show(model, $"{station.Frequency} FM", T(station.Name), hint, _texts.Word);
        }
    }

    private const string WheelLesson = "radio.wheel;";
}
