using Gde.Core;
using Gde.Game.Atmosphere;
using Gde.Game.Characters;
using Gde.Game.City;
using Gde.Game.Countryside;
using Gde.Game.Effects;
using Gde.Game.Police;
using Gde.Game.Transit;
using Gde.Game.VehicleModels;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Traffic;
using Godot;

namespace Gde.Game;

/// <summary>Sky and weather, and everything that moves in the world.</summary>
public partial class Main
{
    private static bool GearUp(Gde.Vehicles.Vehicle v) => v.Spec.Family == Gde.Vehicles.VehicleFamily.Plane && !v.OnGround && !v.Input.GearDown;

    private readonly TrafficRigDraw _rigs = new();
    private const long OwnVehicles = 1L << 40, PoliceFleet = 1L << 41, PoliceFoot = Gde.Police.PoliceIds.First, RoadblockTwin = 1L << 30, AngryDrivers = 1L << 43, Wardens = 1L << 44, Hitchhikers = 1L << 47;
    private static readonly Color OwnPaint = new("d8231f"), PolicePaint = new("eceae4");
    private static readonly Color UniformShirt = new("1d3461"), UniformTrousers = new("131a2b");
    private static readonly Color WardenShirt = new("c9d23a");

    private readonly PedestrianView[] _walkers = new PedestrianView[512];
    private int _walkerCount, _sirenCount;
    private readonly WorldPos[] _sirens = new WorldPos[64];
    private AtmosphereDirector _atmosphere = null!;
    private VehicleFleet _fleet = null!;
    private VehicleModels.TrafficInsides? _singles;
    private WorldEffects _effects = null!;
    private PoliceView _policeView = null!;
    private ClosureView _closureView = null!;
    private CityView? _cityView;
    private CharacterRenderer _people = null!;
    private CountrysideView _countrysideView = null!;
    private TransitScene? _transit;
    private Leisure.OutdoorView? _outdoor;
    private double OutdoorSeconds => Gde.Leisure.OutdoorLife.Seconds(_session.Clock.Day, _session.Clock.DaySeconds);

    private bool OutdoorHidden(WorldPos at, double reach) => _noOutdoor || InFilm(at, reach) || _session.InHall(at.X, at.Y);
    private double _thunderIn = -1, _thunderDistance;
    private bool _fixedEdges;

    private void SetupScene(Dictionary<string, string> args)
    {
        Gde.Settings.GameSettings.Phone = Device.Phone;
        // a phone is a small screen held close: larger text, and buttons a thumb can hit
        if (Gde.Settings.GameSettings.Phone) Gde.Settings.GameSettings.DefaultTextSize = Gde.Settings.TextSize.Large;
        Gde.Settings.GameSettings.DefaultGraphics = (Gde.Settings.GraphicsLevel)(int)QualityLevel.Recommended();
        var quality = Enum.TryParse<QualityName>(args.GetValueOrDefault("--quality"), true, out var chosen) ? chosen : QualityLevel.Recommended();
        // Steam sets this for a game on the Steam Deck: a small screen at arm's length needs larger text
        if (System.Environment.GetEnvironmentVariable("SteamDeck") == "1") Gde.Settings.GameSettings.DefaultTextSize = Gde.Settings.TextSize.Large;
        Gde.Settings.GameSettings.DefaultEdges = EdgeSmoothing.Recommended();
        // 8x costs too much where the samples are resolved on a small chip or memory is short; OpenGL is the fallback for
        // old cards and drivers
        Gde.Settings.EightSamples.Machine = Device.Phone || OS.HasFeature("android") ? "ui.why.eight_phone"
            : RenderingServer.GetCurrentRenderingMethod() != "forward_plus" ? "ui.why.eight_opengl"
            : MemoryGuard.Less ? "ui.why.eight_memory" : null;
        _fixedEdges = Enum.TryParse<Gde.Settings.EdgeMode>(args.GetValueOrDefault("--edges"), true, out var edges);
        EdgeSmoothing.Use(_fixedEdges ? edges : Gde.Settings.GameSettings.DefaultEdges, GetViewport());
        GetTree().NodeAdded += EdgeSmoothing.Prepare;
        // before anything loads a shader that reads the weather
        _atmosphere = new AtmosphereDirector(quality);
        _effectsOnly = args.GetValueOrDefault("--effects")?.Split(',');
        if (_effectsOnly is { } only)
            _atmosphere.Picture = new PictureChoice(Particles: only.Contains("particles"), Mist: only.Contains("mist"), Reflections: only.Contains("reflections"),
                Upscaling: only.Contains("fsr2") ? Gde.Settings.Upscaler.Fsr2 : Gde.Settings.Upscaler.Off, Taa: only.Contains("taa"));
        _atmosphere.GroundHeight = (x, y) => _session?.World.Terrain?.TerrainHeight(x, y) ?? 0;
        AddChild(_atmosphere);
        _atmosphere.Thunder += seconds => (_thunderIn, _thunderDistance) = (seconds, seconds * 343);
        _camera = new Camera3D { Far = FarPlane, Fov = 70 };
        AddChild(_camera);
        _camera.MakeCurrent();
    }

    private void SetupWorldViews()
    {
        Models.Prepare(_session.VehicleCatalog);
        _fleet = new VehicleFleet(this, _session.VehicleCatalog) { IdleBusText = _texts[new TextKey("economy.bus.idle")] };
        AddChild(_effects = new WorldEffects(_session.World, _session.CoreRoads, _atmosphere));
        AddChild(_policeView = new PoliceView());
        AddChild(_closureView = new ClosureView(_session.Closures));
        _people = CharacterRenderer.Create();
        _people.Surface = SurfaceUnder;
        _people.Stepped = _effects.Footfall;
        _people.Dresser = player => PersonStyle.Of(_session.Wardrobe, new PlayerId(player));
        _fleet.Riders = _people;
        _fleet.Stand = (at, heading, length, width) => _session.World.Terrain is { } terrain && terrain.Ready(at.X, at.Y) ? terrain.Stand(at, heading, length, width) : null;
        _policeView.Riders = _people;
        AddChild(_people);
        SetupStreet();
        _countrysideView = new CountrysideView(_session.Countryside, _session.CountrysideData,
            GamePaths.Asset("models", "dieren"), (x, y) => (float)_session.World.Terrain!.TerrainHeight(x, y));
        _countrysideView.Bought = _session.ParcelBought;
        _countrysideView.Dust = _effects.FarmDust;
        _countrysideView.Ploughing = (x, y) => _explore?.Plough(x, y);
        AddChild(_countrysideView);
        AddChild(new Gde.Game.Countryside.CountryBeyond(_session.Edge.Edge, () => (FocusX, FocusY), () => (_originX, _originY), _streamer.Covers));
        if (_session.Outdoor is { } outdoor)
            AddChild(_outdoor = new Leisure.OutdoorView(outdoor, _session.SkyAt, (x, y) => _session.World.Terrain!.TerrainHeight(x, y),
                (x, y) => _session.World.Terrain!.WaterLevel(x, y), _countrysideView.Meshes, T("leisure.icecart"))
                { Taken = key => _session.Breakables.Broken.ContainsKey(key) });
        if (_session is { Transit: { } data, Bridges: { } bridges }) _transit = new TransitScene(this, data, bridges, (x, y) => _session.World.Terrain!.TerrainHeight(x, y)) { Surface = (x, y) => _session.World.GroundHeight(x, y), Hidden = at => InFilm(at, 7), TrainHidden = (tx, ty) => _director?.Near(tx, ty, 140) ?? false, Locks = _session.Locks, Dries = T("vervoer.dries"), Cab = (_people, _session.VehicleCatalog["streekbus"]) };
    }

    // police cars know the height of whom they chase, which tells the viaduct from the street below it
    private WorldPos OnRoad(WorldPos at, double heading) =>
        _session.World.Terrain!.RoadHeight(at.X, at.Y, heading, at.Height != 0 ? at.Height : null) is { } height ? at with { Height = height } : Grounded(at);

    // what moves by itself knows no height: it stands on the terrain
    private WorldPos Grounded(WorldPos at) =>
        at.Height != 0 ? at : new WorldPos(at.X, at.Y, _interiors?.FloorAt(at.X, at.Y) is { } floor && _session.InHall(at.X, at.Y)
            ? floor : _session.World.Terrain!.TerrainHeight(at.X, at.Y));

    /// <summary>A coach cycles along the bank beside a rowing eight (game/js/roeicoach.js).</summary>
    private void RowingCoaches()
    {
        foreach (var player in _session.Simulation.Players)
        {
            if (!player.Connected || _session.Vehicles.VehicleOf(player.Id) is not { Spec.Id: "boot-acht" } boat) continue;
            var at = new WorldPos(boat.X, boat.Y);
            if (at.DistanceTo(Focus) > 160) continue;
            var heading = boat.Heading;
            if (Bank(at.X + Math.Cos(heading) * 18, at.Y + Math.Sin(heading) * 18, heading) is { } bank && !InFilm(bank, 4))
                _rigs.Set(_fleet, -4000 - player.Id.Value, true, player.Id.Value, Grounded(bank), heading, Math.Abs(boat.Speed));
        }
    }

    // the nearest paved or unpaved way beside the water: 22 metres, else 45
    private WorldPos? Bank(double x, double y, double heading)
    {
        var terrain = _session.World.Terrain!;
        for (var away = 6.0; away <= 45; away += 2)
            foreach (var side in (ReadOnlySpan<int>)[1, -1])
            {
                double px = x - Math.Sin(heading) * away * side, py = y + Math.Cos(heading) * away * side;
                if (terrain.KindAt(px, py) is Gde.Terrain.GroundKind.Paving or Gde.Terrain.GroundKind.Unpaved or Gde.Terrain.GroundKind.Asphalt
                    && terrain.SurfaceAt(px, py) is not (Gde.Vehicles.Surface.Water or Gde.Vehicles.Surface.OpenWater)) return new WorldPos(px, py);
            }
        return null;
    }

    // the driver of this car of the traffic got out to have words
    private bool RagedOut(long car)
    {
        foreach (var rage in _session.Rage.Rages)
            if (rage.Car == car) return true;
        return false;
    }

    private bool InFilm(WorldPos at, double reach) => (_director?.Blocks(at, reach) ?? false) || (_storyRoom?.Blocks(at) ?? false);

    /// <summary>Takes over the positions of this tick; drawing smooths between two of them.</summary>
    private void FillActors()
    {
        _policeView.Begin();
        _fleet.Begin();
        _people.Begin();
        _rigs.Begin();
        // passing traffic and passers-by stay out of a film's picture
        foreach (var v in _session.Traffic.Vehicles)
            if (!InFilm(v.Position, 4) && !_session.InHall(v.Position.X, v.Position.Y))
                _rigs.Set(_fleet, v.Id, v.Kind == VehicleKind.Bike, v.Variant, Grounded(v.Position), v.Heading, v.Speed, driverOut: RagedOut(v.Id));
        _audio?.BikeSpeakers(_session.Traffic.Vehicles);
        RowingCoaches();
        _sirenCount = 0;
        CrewCars();
        for (var i = 0; i < _session.Police.UnitSlots; i++)
        {
            if (!_session.Police.TryGetUnit(i, out var unit)) continue;
            if (unit.Kind == PoliceUnitKind.Foot)
            {
                if (CrewOut(PoliceFoot + unit.Id, 0, unit.Position, out var stepping)) CrewFigure(PoliceFoot + unit.Id, stepping, unit.Id);
                else { _people.Channel = Characters.StreetChannel.Police; _people.Set(PoliceFoot + unit.Id, Grounded(unit.Position), unit.Heading, unit.Down ? 0 : 3, unit.Id,
                    action: unit.Down ? CharacterAction.Down : CharacterAction.Move); _people.Channel = Characters.StreetChannel.None; }
                _people.Police(PoliceFoot + unit.Id);
                continue;
            }
            var ground = unit.Kind is PoliceUnitKind.Helicopter or PoliceUnitKind.Boat ? Grounded(new WorldPos(unit.Position.X, unit.Position.Y)) : OnRoad(unit.Position, unit.Heading);
            if (!_policeView.Set(unit, PoliceFleet + unit.Id, _fleet, ground, _session.Simulation.Find(unit.Target)?.Position))
                _fleet.Set(PoliceFleet + unit.Id, Models.PoliceModel(unit.Id), ground, unit.Heading, PolicePaint, unit.Down ? 0 : 12, lights: unit.Down ? VehicleLights.Wrecked | VehicleLights.Off : VehicleLights.Siren,
                    who: new RiderWho(unit.Id, Police: true), crewed: !unit.Down);
            if (unit.Kind != PoliceUnitKind.Helicopter && !unit.Down && _sirenCount < _sirens.Length) _sirens[_sirenCount++] = unit.Position;
        }
        foreach (var warden in _session.Parking.Walking)
        {
            _people.Dress(Wardens + warden.Vehicle, WardenShirt, UniformTrousers);
            var writing = !warden.Leaving && warden.Writing > 0;
            { _people.Channel = Characters.StreetChannel.Street; _people.Set(Wardens + warden.Vehicle, Grounded(new WorldPos(warden.Position.X, warden.Position.Y)), warden.Heading,
                writing ? 0 : 1.5, (int)warden.Vehicle, AgeGroup.Adult, writing ? CharacterAction.Talk : CharacterAction.Move); _people.Channel = Characters.StreetChannel.None; }
        }
        if (_session.Hitchhiker is { Waiting: { } thumb } hitch)
            { _people.Channel = Characters.StreetChannel.Street; _people.Set(Hitchhikers, Grounded(thumb), 0, 0, hitch.Seed, AgeGroup.Adult, CharacterAction.Talk); _people.Channel = Characters.StreetChannel.None; }
        foreach (var rage in _session.Rage.Rages)
        {
            if (CrewOut(AngryDrivers + rage.Player.Value, rage.Car, rage.Position, out var stepping)) CrewFigure(AngryDrivers + rage.Player.Value, stepping, (int)rage.Car);
            else { _people.Channel = Characters.StreetChannel.Street; _people.Set(AngryDrivers + rage.Player.Value, Grounded(rage.Position), rage.Heading, rage.Shouting ? 0 : 3, (int)rage.Car,
                AgeGroup.Adult, rage.Shouting ? CharacterAction.Talk : CharacterAction.Move); _people.Channel = Characters.StreetChannel.None; }
        }
        CrewLeaving();
        var quake = _session.Services.Incidents.Quake;
        foreach (var v in _session.Vehicles.Vehicles)
        {
            if (Hidden(v) || v.Driver != Me && _session.InHall(v.Position.X, v.Position.Y)) continue;
            // seen from within, the bus has an inside of its own
            if (HiddenBus == v.Id.Value && HiddenBus != 0) continue;
            // whatever is parked there is not in the room of a step
            if (v.Driver is null && (_storyRoom?.Blocks(v.Position) ?? false)) continue;
            var panels = Gde.Vehicles.VehiclePanels.Code(v, _session.Simulation.Players);
            _parts.See(v.Id.Value, v.Dents.Loose(v.Spec), v.Position, v.Heading, v.Spec, Models.PaintOf(v));
            // parked bikes rattle on their stands in a quake
            var rattle = quake.Active && v.Driver is null && v.Spec.Family == Gde.Vehicles.VehicleFamily.Bicycle
                ? Gde.Services.IncidentRules.BikeWobble(_session.Simulation.TickCount * Simulation.TickSeconds, quake.Amplitude, v.Position.X + v.Position.Y) : 0;
            var two = v.Spec.Family is Gde.Vehicles.VehicleFamily.Bicycle or Gde.Vehicles.VehicleFamily.Motorcycle or Gde.Vehicles.VehicleFamily.Scooter;
            // the look belongs to the car of whoever drives it, not to a stolen one of the same model
            var dress = v.StolenBy is null && !v.Passing ? _session.Looks.Of(v.Driver ?? Me, v.Spec.Id) : null;
            var paint = v.Spec.Id == "mug" && v.Paint == 0 ? OwnPaint : v.Passing && v.Spec.Id == Gde.Transit.RealBusSystem.Model ? Transit.TransitScene.Livery : Models.PaintOf(v);
            if (dress is not null) paint = VehicleModels.LookKit.Finished(paint, dress);
            _parts.Panels(v.Id.Value, panels, v.Position, v.Heading, v.Spec, paint);
            _fleet.Set(OwnVehicles + v.Id.Value, v.Spec.Id, v.Position, v.Heading + rattle, paint, v.Speed != 0 ? v.Speed : v.Rolling,
                (float)v.Steer, (v.Driver is null && !v.Passing ? VehicleLights.Off : VehicleLights.None) | Models.With(Models.Damage(v) | LampsOf(v), v.FlatWheel) | (v.TowedBy is null && !GearUp(v) ? VehicleLights.None : VehicleLights.Coupled),
                two && (v.Driver is not null || v.Passing), v.Tuning, Models.ArmCode(v.ArmLift, v.BucketTilt),
                v.Street && v.Tuning == Gde.Vehicles.TuningParts.None ? Gde.Vehicles.VehicleWear.Code(v.Id.Value, v.Spec) : 0,
                tilt: (float)v.Bike.Pitch, who: new RiderWho((int)v.Id.Value, v.Driver?.Value ?? 0),
                panels: panels, loose: (int)v.Dents.Loose(v.Spec), doors: v.DoorsOpen || v.Driver is { } at && _session.SideJobs.BusDoorsOpen(at),
                look: dress is { Count: > 0 } ? VehicleModels.LookKit.Key(dress) : null, plate: dress?.GetValueOrDefault("plate"),
                // somebody drives a passing car and a ridden one; one that rolls on by itself is empty
                crewed: v.Passing || v.Driver is not null, aboard: v.Occupants);
        }
        _walkerCount = _session.Pedestrians.CopyTo(_walkers, _session.Simulation.TickCount);
        for (var i = 0; i < _walkerCount; i++)
        {
            var w = Cheering(Idle(_walkers[i]));
            if (InFilm(new WorldPos(w.X, w.Y), 0.6)) continue;
            _people.Set(w.Id.Value, Grounded(new WorldPos(w.X, w.Y)), w.Heading, w.Speed, w.LookSeed, w.Age, CharacterRenderer.ActionOf(w));
            _people.Casual(w.Id.Value, w.Role);
            _people.Attire(w.Id.Value, w.Gear);
            MatchDay(w);
        }
        Travellers();
        Farmhands();
        _explore?.Wildlife.Walkers(_walkers.AsSpan(0, _walkerCount));
        _cityView?.AddActors(_people, Grounded);
        _province?.AddActors(_people);
        _outdoor?.AddActors(_people, _fleet, OutdoorSeconds, FocusX, FocusY, OutdoorHidden);
        _street.FillActors(_people);
        if (_sideJobs?.Controller is { Working: true } harvest)
            Gde.Game.SideJobs.HarvestCrowd.Fill(_people, harvest.View, (x, y) => _session.World.Terrain!.TerrainHeight(x, y));
        HarvestBeside();
        _decor?.Actors();
        _baskets?.Actors();
        _servicesView?.OnTick();
        StoryTick();
        TrailerActors();
        if (_transit is not null) _transit.Tick(_session.Clock, _session.Trains!, _session.Buses!, FocusX, FocusY);
    }

    private Gde.Game.SideJobs.HarvestYard? _harvestYard;

    // the weighbridge and the tipping trailer of the beet shift, built when the shift starts and gone with it
    private void HarvestBeside()
    {
        if (_sideJobs?.Controller.BeetHeap is not { } heap)
        {
            _harvestYard?.QueueFree();
            _harvestYard = null;
            return;
        }
        var terrain = _session.World.Terrain!;
        if (_harvestYard is null)
        {
            AddChild(_harvestYard = new Gde.Game.SideJobs.HarvestYard());
            // the way in is where the player comes from at the start of the shift
            _harvestYard.Build(heap, Math.Atan2(FocusY - heap.Y, FocusX - heap.X), (x, y) => !terrain.InBuilding(x, y) && !terrain.IsWater(x, y),
                terrain.TerrainHeight, T("sidejobs.harvest.weighbridge"));
        }
        _harvestYard.Position = new Vector3((float)(heap.X - _originX), 0, (float)(heap.Y - _originY));
        _harvestYard.Tip(Math.Sqrt((FocusX - heap.X) * (FocusX - heap.X) + (FocusY - heap.Y) * (FocusY - heap.Y)), GetProcessDeltaTime());
    }

    // around the stadium on a home match day some passers-by wear the club shirt; chosen when they appear
    private void MatchDay(in Gde.Pedestrians.PedestrianView w)
    {
        if (!_people.Newcomer(w.Id.Value)) return;
        var share = Characters.RoleOutfits.SupporterShare(_session.Clock.Day, _session.Clock.Hour, w.X, w.Y);
        if (Characters.RoleOutfits.IsSupporter(w.LookSeed, share)) _people.Clothe(w.Id.Value, Characters.RoleOutfits.Supporter);
    }

    private Effects.SkyTrafficView? _sky;

    private void DrawSky(Camera3D eye, double delta)
    {
        if (_session.World.Terrain is not { } terrain) return;
        if (_sky is null) AddChild(_sky = new Effects.SkyTrafficView { Riders = _people });
        _sky.Update(_session.Simulation.TickCount * Simulation.TickSeconds, _session.VehicleCatalog, _originX, _originY, eye, delta,
            _groundAt ??= (x, y) => terrain.TerrainHeight(x, y));
    }

    private Func<double, double, double>? _groundAt;

    private void Draw(double delta)
    {
        var blend = (float)(_accumulator / Simulation.TickSeconds);
        PlaceCamera(delta);
        SetNearPlane();
        LeanCamera(delta);
        LogCamera(delta);
        ShowCarDebug(delta);
        FrameProbe.Mark(FramePart.Camera);
        var (clock, weather) = PictureSky(_session.Weather.At(FocusX, FocusY));
        _atmosphere.Film = _director?.Light;
        _atmosphere.Filming = _director?.Playing ?? false;
        _atmosphere.Indoors = _inRoom || (!_driving && _interiors is { Indoors: true });
        if (_session.World.Terrain is { } under && GetViewport().GetCamera3D() is { } lens)
            _atmosphere.CameraHeight = (float)(lens.GlobalPosition.Y - under.TerrainHeight(_originX + lens.GlobalPosition.X, _originY + lens.GlobalPosition.Z));
        _atmosphere.Update(clock, weather, GetViewport().GetCamera3D(), _originX, _originY, delta);
        // lamps also burn in heavy rain and mist
        Models.SetNight((float)Gde.Environment.Looks.Headlights(clock.Night, weather.Rain, weather.Mist));
        FrameProbe.Mark(FramePart.Sky);
        if (Guest)
        {
            DrawGuest();
            _cityView?.AddActors(_people, Grounded);
            _province?.AddActors(_people);
        }
        var eye = GetViewport().GetCamera3D();
        DrawSky(eye, delta);
        _outdoor?.Frame(_people, OutdoorSeconds, FocusX, FocusY, _originX, _originY, OutdoorHidden);
        // through your own eyes your own head would be in the way
        _people.HiddenRider = FirstPerson ? Me.Value : 0;
        if (_combat is not null) _combat.ThroughOwnEyes = FirstPerson;
        _fleet.Waves(_atmosphere.WaveTime, weather.Rain);
        _fleet.Wakes.Clear();
        foreach (var boat in _session.Vehicles.Vehicles)
        {
            if (_fleet.Wakes.Count == Gde.Ui.WakeField.Most) break;
            if (boat.Spec.Family != Gde.Vehicles.VehicleFamily.Boat || Math.Abs(boat.Speed) < Gde.Ui.WakeField.MinSpeed || Math.Abs(boat.X - FocusX) + Math.Abs(boat.Y - FocusY) > 150) continue;
            _fleet.Wakes.Add(new(boat.X, boat.Y, Math.Cos(boat.Heading), Math.Sin(boat.Heading), Gde.Ui.WakeField.Strength(Math.Abs(boat.Speed), boat.Spec.Length)));
        }
        var (windX, windY) = _session.Weather.WindVelocity(FocusX, FocusY);
        _fleet.Wind = Math.Clamp(Math.Sqrt(windX * windX + windY * windY) / Gde.Environment.WeatherSystem.MaxWind, 0, 1);
        _fleet.Cleared = _activities?.StagedAt;
        _fleet.Draw(Guest ? 1 : blend, delta, _originX, _originY, eye.GlobalPosition, -eye.GlobalBasis.Z, _atmosphere.ShadowReach);
        _effects.Update(_fleet, Guest ? 1 : blend, delta, _originX, _originY, FocusX, FocusY, _camera, weather, (float)_session.Clock.Night,
            !Guest && InCabin && MyVehicle is { } mine && Hidden(mine) ? (mine.Spec, mine.X, mine.Y, mine.Z, mine.Heading, LampsOf(mine)) : null);
        DrawSummer(weather.Rain);

        var downed = _combat?.Downed ?? false;
        // knocked out half way: they go down where they are, the door falls shut
        if (downed) Boarders.Watch.Forget(Me.Value);
        var boarding = downed ? null : OwnBoarding();
        // whoever is still at the door is drawn there, not in the seat as well
        if (boarding is not null) _people.Boarding.Add(Me.Value);
        else _people.Boarding.Remove(Me.Value);
        // a guest gets its seat after the first frames, and gives it back on leaving: no figure stays under the old number
        if (_ownFigure != Me)
        {
            if (_ownFigure.Value != 0) _people.Hide(_ownFigure);
            _ownFigure = Me;
        }
        // during a film the player is one of its figures
        if (boarding is { } pose && !FirstPerson && !(_director?.Filming ?? false))
        {
            var (act, pace) = VehicleDoorView.ActionOf(pose);
            _people.Show(Me, pose.At, pose.Heading, pace, OwnStyle(), act);
            _people.Limbs(Me, pose.Body);
        }
        // behind the wheel the vehicle draws who sits in it
        else if (_driving || _trailer is not null || FirstPerson || (_lookout?.Active ?? false) || (_director?.Filming ?? false) || (_activities?.HidesPlayer ?? false) || (_transport?.Carries ?? false)) _people.Hide(Me);
        else
        {
            var facing = Math.PI / 2 - _walker.Rotation.Y;
            var waving = _cityView is { Waving: true } && _walkSpeed < 0.3;
            var use = !_driving && !Capturing && _walkSpeed < 0.3 && Held("foot_interact");
            SharePosture((_stance.Crouching ? Gde.Anim.Posture.Crouch : 0) | (waving ? Gde.Anim.Posture.Wave : 0) | (use ? Gde.Anim.Posture.Use : 0) | (_sitting ? Gde.Anim.Posture.Sit : 0));
            var action = downed ? CharacterAction.Down : OnTrain || OnBus || OnJourney ? CharacterAction.Sit
                : _sitting ? CharacterAction.Sit
                : _stance.Crouching || (_explore?.Wildlife.Stroking ?? false) && _walkSpeed < 0.3 ? CharacterAction.Crouch
                : waving ? CharacterAction.Wave
                // with a line in the water both hands are on the rod
                : _activities is { Fishing: true } ? CharacterAction.Interact : CharacterAction.Move;
            _people.Show(Me, new WorldPos(_walkX, _walkY, _walkZ + _stance.Height - _dive.Depth + SeatLift()), facing, _walkSpeed, OwnStyle(), action);
        }
        Boarders.Draw(Me.Value, boarding, boarding is { } door ? MyVehicle is { } own ? Models.PaintOf(own) : Models.DefaultPaint(door.Vehicle.Spec) : default, _originX, _originY);
        // before the people: these put drivers into them
        _transit?.Draw(delta, blend, FocusX, FocusY, _originX, _originY, weather.Rain > 0.05);
        DrawMovement(delta);
        BusStanders();
        _singles ??= new VehicleModels.TrafficInsides(this);
        _singles.Begin();
        VehicleModels.RollingVehicle.Drivers(_people, _singles, eye.GlobalPosition);
        _singles.End();
        _people.Hour = _session.Clock.Hour;
        _people.Rain = weather.Rain;
        if (!(_director?.Filming ?? false)) _stage?.Seated(_people, Guest ? 1 : blend, _originX, _originY);
        _people.Draw(Guest ? 1 : blend, _originX, _originY, GetViewport().GetCamera3D(), delta);
        FrameProbe.Mark(FramePart.Actors);

        _closureView.Update(Focus, _originX, _originY, (x, y) => _session.World.Terrain!.TerrainHeight(x, y));
        _policeView.Spikes(_session.Vehicles.Spikes, at => _session.World.Terrain!.TerrainHeight(at.X, at.Y), _originX, _originY);
        _policeView.Draw(Guest ? 1 : blend, _originX, _originY, _session.Clock.Night, _camera.Position, _session.Simulation.TickCount * Simulation.TickSeconds);
        _cityView?.Draw(_walkers.AsSpan(0, _walkerCount), Focus, _originX, _originY, Grounded, delta);
        _countrysideView.Day = _session.Clock.Day;
        (_countrysideView.Hour, _countrysideView.Wetness) = (_session.Clock.Hour, weather.Wet);
        _countrysideView.Staged.Clear();
        _director?.FieldWork(_countrysideView.Staged);
        // a film looks elsewhere than where the player stands: its machines and their implements are there
        var (countryX, countryY) = _director?.Elsewhere ?? (FocusX, FocusY);
        _countrysideView.Update(_originX, _originY, countryX, countryY, delta);
        DrawStreet();
        _province?.Draw(FocusX, FocusY, _originX, _originY, delta);
        DrawMoves(delta);
        DrawRest(delta);
        FrameProbe.Mark(FramePart.Views);
        DrawModules(delta, blend);
        FrameProbe.Mark(FramePart.Modules);

        if (_thunderIn >= 0 && (_thunderIn -= delta) < 0) _audio?.Thunder(_thunderDistance);
    }

    private Gde.Anim.Posture _posture;
    private PlayerId _ownFigure;

    // the only thing about a figure that others cannot tell from where it is
    private void SharePosture(Gde.Anim.Posture posture)
    {
        if (posture != _posture) Send(new Gde.Anim.SetPosture(Me, _posture = posture));
    }

    private (double Ground, bool Water) SurfaceUnder(WorldPos at)
    {
        var terrain = _session.World.Terrain!;
        var water = terrain.IsWater(at.X, at.Y) && !terrain.CanStand(at.X, at.Y, at.Height);
        return (terrain.GroundHeight(at.X, at.Y, at.Height), water);
    }
}
