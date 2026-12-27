using Gde.Core;
using Gde.Game.Atmosphere;
using Gde.Game.Characters;
using Gde.Game.Countryside;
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
    private const long OwnVehicles = 1L << 40, PoliceFleet = 1L << 41, PoliceFoot = 1L << 42, RoadblockTwin = 1L << 30;
    private const double HelicopterHeight = 40;
    private static readonly Color OwnPaint = new("d8231f"), PolicePaint = new("eceae4");

    private readonly PedestrianView[] _walkers = new PedestrianView[512];
    private int _walkerCount, _sirenCount;
    private readonly WorldPos[] _sirens = new WorldPos[64];
    private AtmosphereDirector _atmosphere = null!;
    private VehicleFleet _fleet = null!;
    private CharacterRenderer _people = null!;
    private CountrysideView _countrysideView = null!;
    private TransitScene? _transit;
    private double _thunderIn = -1, _thunderDistance;

    private void SetupScene(Dictionary<string, string> args)
    {
        var quality = Enum.TryParse<QualityName>(args.GetValueOrDefault("--quality"), true, out var chosen) ? chosen : QualityName.Hoog;
        // before anything loads a shader that reads the weather
        _atmosphere = new AtmosphereDirector(quality);
        AddChild(_atmosphere);
        _atmosphere.Thunder += seconds => (_thunderIn, _thunderDistance) = (seconds, seconds * 343);
        _camera = new Camera3D { Far = FarPlane, Fov = 70 };
        AddChild(_camera);
        _camera.MakeCurrent();
    }

    private void SetupWorldViews()
    {
        _fleet = new VehicleFleet(this, _session.VehicleCatalog);
        _people = CharacterRenderer.Create();
        AddChild(_people);
        _countrysideView = new CountrysideView(_session.Countryside, _session.CountrysideData,
            GamePaths.Asset("models", "dieren"), (x, y) => (float)_session.World.Terrain!.TerrainHeight(x, y));
        AddChild(_countrysideView);
        if (_session is { Transit: { } data, Bridges: { } bridges }) _transit = new TransitScene(this, data, bridges);
    }

    // what moves by itself knows no height: it stands on the terrain
    private WorldPos Grounded(WorldPos at) =>
        at.Height != 0 ? at : new WorldPos(at.X, at.Y, _session.World.Terrain!.TerrainHeight(at.X, at.Y));

    /// <summary>Takes over the positions of this tick; drawing smooths between two of them.</summary>
    private void FillActors()
    {
        _fleet.Begin();
        _people.Begin();
        foreach (var v in _session.Traffic.Vehicles)
        {
            var bike = v.Kind == VehicleKind.Bike;
            var (model, paint) = Models.Traffic(bike, v.Variant);
            _fleet.Set(v.Id, model, Grounded(v.Position), v.Heading, paint, v.Speed, rider: bike);
        }
        _sirenCount = 0;
        for (var i = 0; i < _session.Police.UnitSlots; i++)
        {
            if (!_session.Police.TryGetUnit(i, out var unit)) continue;
            if (unit.Kind == PoliceUnitKind.Foot)
            {
                _people.Set(PoliceFoot + unit.Id, Grounded(unit.Position), unit.Heading, 3, unit.Id);
                continue;
            }
            DrawPoliceUnit(unit);
            if (_sirenCount < _sirens.Length) _sirens[_sirenCount++] = unit.Position;
        }
        foreach (var v in _session.Vehicles.Vehicles)
        {
            var two = v.Spec.Family is Gde.Vehicles.VehicleFamily.Bicycle or Gde.Vehicles.VehicleFamily.Motorcycle or Gde.Vehicles.VehicleFamily.Scooter;
            _fleet.Set(OwnVehicles + v.Id.Value, v.Spec.Id, v.Position, v.Heading, v.Spec.Id == "mug" ? OwnPaint : Models.DefaultPaint(v.Spec), v.Speed,
                (float)v.Steer, v.Driver is null ? VehicleLights.Off : VehicleLights.None, two && v.Driver is not null);
        }
        _walkerCount = _session.Pedestrians.CopyTo(_walkers, _session.Simulation.TickCount);
        for (var i = 0; i < _walkerCount; i++)
        {
            var w = _walkers[i];
            _people.Set(w.Id.Value, Grounded(new WorldPos(w.X, w.Y)), w.Heading, w.Speed, w.LookSeed, w.Age, CharacterRenderer.ActionOf(w));
        }
        _servicesView?.OnTick();
        if (_transit is not null) _transit.Tick(_session.Clock, _session.Trains!, _session.Buses!, FocusX, FocusY);
    }

    private void DrawPoliceUnit(in PoliceUnitView unit)
    {
        var id = PoliceFleet + unit.Id;
        var at = Grounded(unit.Position);
        switch (unit.Kind)
        {
            case PoliceUnitKind.Helicopter:
                var above = new WorldPos(at.X, at.Y, at.Height + HelicopterHeight);
                _fleet.Set(id, "wiekenwubbo", above, unit.Heading, PolicePaint, 30, lights: VehicleLights.Siren);
                break;
            case PoliceUnitKind.Motor:
                _fleet.Set(id, "dwarsligger", at, unit.Heading, PolicePaint, unit.Speed, lights: VehicleLights.Siren, rider: true);
                break;
            case PoliceUnitKind.Roadblock:
                // two cars across the road
                double sx = -Math.Sin(unit.Heading) * 2.4, sy = Math.Cos(unit.Heading) * 2.4;
                _fleet.Set(id, "politie", Grounded(new WorldPos(unit.Position.X + sx, unit.Position.Y + sy)), unit.Heading + Math.PI / 2, PolicePaint, lights: VehicleLights.Siren);
                _fleet.Set(id + RoadblockTwin, "politie", Grounded(new WorldPos(unit.Position.X - sx, unit.Position.Y - sy)), unit.Heading - Math.PI / 2, PolicePaint, lights: VehicleLights.Siren);
                break;
            default:
                _fleet.Set(id, "politie", at, unit.Heading, PolicePaint, 12, lights: VehicleLights.Siren);
                break;
        }
    }

    private void Draw(double delta)
    {
        var blend = (float)(_accumulator / Simulation.TickSeconds);
        PlaceCamera(delta);
        var weather = _session.Weather.At(FocusX, FocusY);
        _atmosphere.Update(_session.Clock, weather, GetViewport().GetCamera3D(), _originX, _originY, delta);
        Models.SetNight((float)_session.Clock.Night);
        if (Guest) DrawGuest();
        _fleet.Draw(Guest ? 1 : blend, delta, _originX, _originY, _camera.Position);

        var downed = _combat?.Downed ?? false;
        if (_driving || (_activities?.HidesPlayer ?? false)) _people.Hide(Me);
        else
        {
            var facing = Math.PI / 2 - _walker.Rotation.Y;
            var action = downed ? CharacterAction.Down : OnTrain || OnBus ? CharacterAction.Sit : CharacterAction.Move;
            _people.Show(Me, new WorldPos(_walkX, _walkY, _walkZ), facing, _walkSpeed, 7, action);
        }
        _people.Draw(Guest ? 1 : blend, _originX, _originY, GetViewport().GetCamera3D(), delta);

        _countrysideView.Day = _session.Clock.Day;
        _countrysideView.Update(_originX, _originY, FocusX, FocusY, delta);
        _transit?.Draw(delta, blend, FocusX, FocusY, _originX, _originY, weather.Rain > 0.05);
        DrawModules(delta, blend);

        if (_thunderIn >= 0 && (_thunderIn -= delta) < 0) _audio?.Thunder(_thunderDistance);
    }
}
