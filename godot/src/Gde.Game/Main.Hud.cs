using Gde.Core;
using Gde.Game.Audio;
using Gde.Story;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>Status, goal and prompt on screen, and what the player hears.</summary>
public partial class Main
{
    private const double PasserbyReach = 25, TrainHearing = 300;

    private readonly TrafficSound[] _nearTraffic = new TrafficSound[16];
    private readonly Passerby[] _passersby = new Passerby[32];
    private readonly TrainSound[] _nearTrains = new TrainSound[4];
    private readonly WorldPos[] _allSirens = new WorldPos[64];
    private MeshInstance3D? _beacon;
    private double _hudTimer;

    private StageDef? Stage => (_session.Story.MissionOf(Me) ?? _session.Story.ActivityOf(Me))?.Current;

    private bool Startable => _session.Story.MissionOf(Me) is null && _session.Story.CurrentStep(Me) is { Kind: StepKind.Mission, Start: { } start } && start.Contains(Focus);

    private void ShowHud(double delta)
    {
        if (Guest)
        {
            ShowGuestHud();
            return;
        }
        var step = _session.Story.CurrentStep(Me);
        var stage = Stage;
        var startable = Startable;
        var target = stage?.At ?? (stage is null ? step?.Start : null);
        WorldPos? goalAt = target is null ? null : new WorldPos(target.X, target.Y);
        Beacon(goalAt);
        if (_nav is not null) _nav.Objective = goalAt;
        if (_hud is null) return;
        _hud.Target(goalAt, Focus, _cameraYaw);

        var flying = _craft?.Active ?? false;
        _hud.Show(startable ? "ui.start_mission" : null, flying ? null : _driving ? "ui.help_drive" : "ui.help_foot",
            _driving && !flying ? (int)Math.Round(Math.Abs(_speed) * 3.6) : null);
        if (!startable) _hud.Prompt((_director?.Filming ?? false) ? "" : Prompts());
        if ((_hudTimer -= delta) > 0) return;
        _hudTimer = 0.2;
        _hud.Status(_session.Economy.Wallet.Balance(Me), _session.Police.Status(Me).Stars, TimeSpan.FromHours(_session.Clock.Hour));
        var goal = step is null ? "" : T(step.Title);
        if (stage?.Label is { } label) goal += "\n" + T(label);
        if ((_session.Story.MissionOf(Me) ?? _session.Story.ActivityOf(Me)) is { } run && Progress(run) is { Length: > 0 } progress) goal += "\n" + progress;
        if (stage is { Kind: StageKind.Choice, Question: { } question })
            goal += "\n" + T(question) + string.Concat(stage.Options.Select((o, i) => $"\n{i + 1}. {T(o.Label)}"));
        if (target is not null) goal += $"\n{Math.Sqrt(Math.Pow(target.X - FocusX, 2) + Math.Pow(target.Y - FocusY, 2)):0} m";
        _hud.Goal(goal);
    }

    // what a mission counts: how far, how long still and what the damage costs
    private string Progress(StoryRun run)
    {
        var stage = run.Current;
        var parts = new List<string>(3);
        var total = stage.Kind switch { StageKind.Route => stage.Points.Length, StageKind.Signal => stage.Count, _ => 0 };
        if (total > 1) parts.Add(string.Format(T("ui.goal.count"), Math.Min(run.Count, total), total));
        if (stage.Kind != StageKind.Scene && run.SecondsLeft is { } left)
        {
            var seconds = (int)Math.Ceiling(Math.Max(0, left));
            parts.Add(string.Format(T("ui.goal.time"), $"{seconds / 60}:{seconds % 60:00}"));
        }
        if (run.Step.DamageFine > 0 && run.Damage >= 1) parts.Add(string.Format(T("ui.goal.damage"), (int)Math.Round(run.Damage * run.Step.DamageFine)));
        return string.Join("   ", parts);
    }

    private string Prompts()
    {
        var first = Action()?.Prompt;
        if (SecondAction()?.Prompt is not { } second) return first ?? "";
        return first is null ? second : first + "   " + second;
    }

    private void Beacon(WorldPos? at)
    {
        if (_beacon is null)
        {
            _beacon = new MeshInstance3D
            {
                Mesh = new CylinderMesh { TopRadius = 2, BottomRadius = 2, Height = 60, RadialSegments = 12 },
                MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(1f, 0.75f, 0.1f, 0.35f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
            };
            AddChild(_beacon);
        }
        _beacon.Visible = at is not null;
        if (at is { } target) _beacon.Position = Scene(target.X, target.Y, 30);
    }

    private void Sound(double delta)
    {
        var stars = !Guest && _session.Police.Status(Me).Stars > 0;
        if (_nav is not null)
        {
            _nav.Enabled = !_hud!.MenuOpen && !(_sheet?.Visible ?? false);
            AvoidClosures();
            _nav.Refresh(Me, _session.Simulation.Players, FocusX, FocusY, Math.PI / 2 - (_driving ? _heading : _walker.Rotation.Y), _cameraYaw,
                _driving ? _speed : 0, _driving ? Gde.World.TravelMode.Car : Gde.World.TravelMode.Foot, stars, delta);
        }
        if (_audio is null) return;
        _audio.SetListener(new WorldPos(_originX + _camera.Position.X, _originY + _camera.Position.Z, _camera.Position.Y), _cameraYaw);
        _audio.SetMuffled(_hud!.MenuOpen);
        _audio.RadioOn = _driving;
        var craft = _craft?.Craft;
        _audio.SetVehicle(_driving && craft?.Spec.Family is not (VehicleFamily.Plane or VehicleFamily.Helicopter)
            ? MyEngine(MyVehicle)
            : null);
        _audio.SetAircraft(craft?.Spec.Family is VehicleFamily.Plane or VehicleFamily.Helicopter
            ? new AircraftSound(craft.Spec.Family == VehicleFamily.Helicopter, Driving().Throttle > 0 ? 1 : 0.5, craft.Speed, !craft.OnGround)
            : null);
        var weather = _session.Weather.At(FocusX, FocusY);
        var indoors = !Guest && _session.Interiors.InsideOf(Me) != 0;
        // what is on nearby is heard: the fair has its own noise, the rest sounds as a crowd
        var on = Gde.Services.AgendaRules.SoundAt(_session.Services.Catalog, Focus, _session.Clock.Day, _session.Clock.Hour, out var gain);
        var fair = on?.Kind.Sound == "kermis";
        ListenAround(delta);
        _audio.SetEnvironment(new EnvironmentState(_session.Clock.Hour, weather.Rain, _around.Density, _around.Green, _around.Rural,
            _around.Open, _around.Water, Indoors: indoors, ClosedCabin: _driving,
            Crowd: fair ? 0 : gain, Fair: fair ? gain : 0));
        var near = 0;
        foreach (var car in _session.Traffic.Vehicles)
            if (near < _nearTraffic.Length && car.Kind != VehicleKind.Bike && Math.Abs(car.Position.X - FocusX) < 40 && Math.Abs(car.Position.Y - FocusY) < 40)
                _nearTraffic[near++] = new TrafficSound(car.Position, car.Speed, EngineKind.Petrol);
        _audio.SetTraffic(_nearTraffic.AsSpan(0, near));
        _sirens.AsSpan(0, _sirenCount).CopyTo(_allSirens);
        var sirens = _sirenCount + (_servicesView?.CopySirens(_allSirens.AsSpan(_sirenCount)) ?? 0);
        _audio.SetSirens(_allSirens.AsSpan(0, sirens));

        var trains = 0;
        if (_session.Trains is { } system)
            foreach (var train in system.Trains)
                if (trains < _nearTrains.Length && train.Position.DistanceTo(Focus) < TrainHearing)
                    _nearTrains[trains++] = new TrainSound(train.Position, train.Speed);
        _audio.SetTrains(_nearTrains.AsSpan(0, trains));

        if (_driving) return;
        _audio.SetFeet(Focus, indoors ? "binnen" : GroundSound.Feet(_session.World.Terrain!.KindAt(FocusX, FocusY)), Held("foot_sneak"));
        var people = 0;
        for (var i = 0; i < _walkerCount && people < _passersby.Length; i++)
        {
            var w = _walkers[i];
            if (Math.Abs(w.X - FocusX) < PasserbyReach && Math.Abs(w.Y - FocusY) < PasserbyReach)
                _passersby[people++] = new Passerby(w.Id.Value, new WorldPos(w.X, w.Y));
        }
        _audio.SetPassersby(_passersby.AsSpan(0, people));
    }

    private static EngineKind EngineOf(VehicleFamily? family) => family switch
    {
        VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor => EngineKind.Diesel,
        VehicleFamily.Motorcycle => EngineKind.SportBike,
        VehicleFamily.Scooter => EngineKind.Moped,
        VehicleFamily.Boat => EngineKind.Outboard,
        _ => EngineKind.Petrol,
    };

    // the route planner goes around streets an event closed (#203)
    private void AvoidClosures()
    {
        var (catalog, day, hour) = (_session.Services.Catalog, _session.Clock.Day, _session.Clock.Hour);
        var key = 0L;
        for (var i = 0; i < catalog.Events.Count; i++)
            if (Gde.Services.AgendaRules.IsActive(catalog.Events[i], day, hour)) key |= 1L << (i % 64);
        _nav!.Avoid(key == 0 ? "" : key.ToString(), key == 0 ? null : (x, y) => Gde.Services.AgendaRules.RoutePenalty(catalog, new WorldPos(x, y), _session.Clock.Day, _session.Clock.Hour));
    }
}
