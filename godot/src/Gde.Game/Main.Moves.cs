using Gde.Combat;
using Gde.Core;
using Gde.Game.Combat;
using Gde.Game.Driving;
using Gde.Game.VehicleModels;
using Gde.Moves;
using Gde.Parking;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>Jumping, the first person and cabin cameras, and the extra controls of a vehicle.</summary>
public partial class Main
{
    private readonly Stance _stance = new();
    private readonly SpeedHold _hold = new();
    private CockpitView _cockpit = null!;
    private bool _firstPerson, _cabinCamera;

    private CyclistView _cyclists = null!;
    private LoosePartsView _parts = null!;
    private TractorGearView _gear = null!;
    private Gde.Game.Interiors.BrokenWindowsView _windows = null!;
    private readonly List<Gde.Interiors.ShopPane> _panes = [];
    private bool _goreShown;

    private void SetupMoves()
    {
        AddChild(_cockpit = new CockpitView());
        AddChild(_parts = new LoosePartsView());
        AddChild(_gear = new TractorGearView { Pouring = (x, y) => _countrysideView?.PourAt(x, y) ?? 0 });
        AddChild(_windows = new Gde.Game.Interiors.BrokenWindowsView());
        AddChild(_cyclists = CyclistView.Create(_session.VehicleCatalog, at => _session.World.Terrain!.TerrainHeight(at.X, at.Y), _people));
    }

    // game/js/cinematics.js CAM_MODES: outside views of the own vehicle
    private static readonly string[] FilmCameras = ["off", "bumper", "side", "heli", "tele"];
    private int _filmCamera;

    /// <summary>A ride one does not steer: a taxi or train, seen as the setting "Ritcamera" says.</summary>
    private bool Riding => OnTrain || OnBus || OnJourney;

    /// <summary>Where the film camera or the ride camera stands, false for the ordinary camera.</summary>
    private bool DirectorCamera()
    {
        var yaw = (float)ViewYaw;
        var forward = new Vector3(Mathf.Sin(yaw), 0, Mathf.Cos(yaw));
        var side = new Vector3(forward.Z, 0, -forward.X);
        Vector3 eye, target;
        if (_driving && _filmCamera > 0 && MyVehicle is { } mine)
        {
            var at = _car.Position;
            var nose = new Vector3((float)Math.Sin(_heading), 0, (float)Math.Cos(_heading));
            var across = new Vector3(nose.Z, 0, -nose.X);
            var half = (float)mine.Spec.Length / 2;
            (eye, target) = FilmCameras[_filmCamera] switch
            {
                "bumper" => (at + nose * (half + 0.3f) + Vector3.Up * 0.6f, at + nose * 20 + Vector3.Up * 0.6f),
                "side" => (at + across * 7 + Vector3.Up * 1.6f, at + Vector3.Up),
                "heli" => (at - nose * 18 + Vector3.Up * 28, at + nose * 6),
                _ => (at - nose * 45 + across * 12 + Vector3.Up * 7, at + Vector3.Up),
            };
        }
        else if (!_driving && Riding && _options.RideCamera != Gde.Settings.RideCamera.Behind)
        {
            var at = _walker.Position;
            (eye, target) = _options.RideCamera switch
            {
                Gde.Settings.RideCamera.Cab => (at + Vector3.Up * 1.5f, at + Vector3.Up * 1.5f + forward * 10),
                Gde.Settings.RideCamera.Side => (at + side * 14 + Vector3.Up * 3, at + Vector3.Up * 1.2f),
                _ => (at - forward * 6 + Vector3.Up * 40, at),
            };
        }
        else return false;
        _camera.Position = eye;
        _camera.LookAt(target);
        return true;
    }

    private bool FirstPerson => !_driving && !Carried && _firstPerson && !(_craft?.Active ?? false);
    // a boat or aircraft has a cabin too; only the balloon and the flying school's menu keep the camera outside
    private bool InCabin => _driving && _cabinCamera && MyVehicle is { } v
        && (!(_craft?.Active ?? false) || _craft.Craft is not null && CockpitView.HasCabin(v.Spec));

    private double MinPitch => FirstPerson || InCabin ? -1.0 : -0.1;

    /// <summary>The pedals with speed hold on top.</summary>
    // on your own field the key keeps the pace of the job (game/js/werkcruise.js)
    private void ToggleHold(Gde.Vehicles.Vehicle mine)
    {
        var work = mine.Spec.Family == Gde.Vehicles.VehicleFamily.Tractor && _session.FarmDrive.Of(Me) is not null;
        const double pace = (Gde.Economy.FarmDriveSystem.MinSpeed + Gde.Economy.FarmDriveSystem.GoodSpeed) / 2;
        if (work ? !_hold.ToggleWork(mine.Speed, pace) : !_hold.Toggle(mine.Speed)) _hud?.Say("vehicle.msg.hold_slow");
        else _hud?.Say(!_hold.On ? "vehicle.msg.hold_off" : work ? "vehicle.msg.cruise_on" : "vehicle.msg.hold_on");
    }

    private double HeldThrottle(double throttle, double brake) => _hold.Throttle(throttle, brake, MyVehicle?.Speed ?? 0);

    private bool PressMoves(InputEvent happened)
    {
        bool Is(string action) => _input.Pressed(happened, action);
        if (_driving && _craft?.Craft is not null && Is("vehicle_camera"))
        {
            _cabinCamera = !_cabinCamera;
            return true;
        }
        if (_driving && MyVehicle is { } mine && !(_craft?.Active ?? false))
        {
            if (Is("vehicle_camera")) (_cabinCamera, _filmCamera) = (!_cabinCamera, 0);
            // the film camera has the siren's key: a vehicle with a siren keeps that
            else if (Is("vehicle_siren") && !_session.Services.Surroundings.SirenVehicle(Me))
            {
                (_filmCamera, _cabinCamera) = ((_filmCamera + 1) % FilmCameras.Length, false);
                _hud?.Say("vehicle.filmcam." + FilmCameras[_filmCamera]);
            }
            else if (Is("vehicle_hold"))
            {
                ToggleHold(mine);
            }
            else if (Is("vehicle_highbeam")) Send(new ToggleHighBeam(Me));
            else if (Is("vehicle_hazards")) Send(new ToggleHazards(Me));
            else if (Is("vehicle_indicator_left")) Send(new ToggleIndicator(Me, -1));
            else if (Is("vehicle_indicator_right")) Send(new ToggleIndicator(Me, 1));
            // with a clutch the gearbox key is the pedal: a shift needs it held
            else if (_options.Gears == Gde.Settings.GearMode.Clutch && mine.Manual && (Is("vehicle_gear_up") || Is("vehicle_gear_down")) && !Held("vehicle_gearbox"))
                _hud?.Say("vehicle.msg.clutch");
            else if (Is("vehicle_gearbox") && Gearbox.Tops(mine.Spec) is not null)
            {
                if (_options.Gears == Gde.Settings.GearMode.Clutch && mine.Manual) return true;
                Send(new SetGearbox(Me, !mine.Manual));
                _hud?.Say(mine.Manual ? "vehicle.msg.gear_auto" : "vehicle.msg.gear_manual");
            }
            else if (Is("vehicle_gear_up")) Send(new ShiftGear(Me, 1));
            else if (Is("vehicle_gear_down")) Send(new ShiftGear(Me, -1));
            else return false;
            return true;
        }
        if (Carried && !_driving && Riding && (Is("foot_camera") || Is("vehicle_camera")))
        {
            var next = (Gde.Settings.RideCamera)(((int)_options.RideCamera + 1) % 4);
            _hud?.Change(s => s with { RideCamera = next });
            _hud?.Say("vehicle.ridecam." + next.ToString().ToLowerInvariant());
            return true;
        }
        if (!_driving && Is("foot_mute"))
        {
            var muted = !_options.Muted;
            _hud?.Change(s => s with { Muted = muted });
            _hud?.Say(muted ? "vehicle.msg.sound_off" : "vehicle.msg.sound_on");
            return true;
        }
        if (_driving || Carried) return false;
        if (Is("foot_jump") && !Capturing && !(_combat?.Downed ?? false)) _jumpPressed = true;
        else if (Is("foot_camera")) ToggleFirstPerson();
        else return false;
        return true;
    }

    private Vector3 CabinEye(Vehicle mine)
    {
        var (ahead, left, up) = CockpitView.Eye(mine.Spec);
        var forward = new Vector3((float)Math.Sin(_heading), 0, (float)Math.Cos(_heading));
        // +Z is south, so the driver's left of a heading is (cos, -sin)
        var side = new Vector3((float)Math.Cos(_heading), 0, (float)-Math.Sin(_heading));
        return _car.Position + forward * ahead + side * left + Vector3.Up * up;
    }

    // from inside, the own vehicle is replaced by its cabin
    // a boat stays visible around its helm
    private bool Hidden(Vehicle v) => InCabin && v == MyVehicle && CockpitView.HasCabin(v.Spec) && v.Spec.Family != VehicleFamily.Boat;

    /// <summary>Through the eyes, on foot or behind the wheel. False when the camera outside is wanted.</summary>
    private bool EyeCamera()
    {
        var pitch = -(_cameraPitch - 0.2);
        Vector3 eye;
        var yaw = ViewYaw;
        if (InCabin && MyVehicle is { } mine)
        {
            eye = CabinEye(mine);
        }
        else if (FirstPerson) eye = _walker.Position + Vector3.Up * (float)(_stance.Eye - _stance.Height);
        else return false;
        _camera.Position = eye;
        var look = new Vector3((float)(Math.Sin(yaw) * Math.Cos(pitch)), (float)Math.Sin(pitch), (float)(Math.Cos(yaw) * Math.Cos(pitch)));
        _camera.LookAt(eye + look);
        return true;
    }

    private void HandleMoves(IEvent happened)
    {
        switch (happened)
        {
            case ParkingNotice notice when notice.Player == Me:
                _hud?.SayText(string.Format(T(notice.Text), notice.Amount, notice.Minutes));
                break;
            case Gde.Vehicles.VehicleNotice word when word.Player == Me:
                _hud?.SayText(string.Format(T(word.Text), word.Number));
                break;
            case RageStarted rage when rage.Player == Me:
                _hud?.Say(rage.Armed is null ? "rage.start" : "rage.start_armed");
                break;
            case RageSaid said when said.Player == Me:
                _hud?.SayText(T(said.Line));
                break;
            case RageEnded ended when ended.Player == Me && ended.Paid > 0:
                _hud?.SayText(string.Format(T("rage.money"), ended.Paid));
                break;
        }
        if (happened is CyclistDown down && down.Where.DistanceTo(Focus) < 200)
            _cyclists.Handle(down, _combat?.ShowGore ?? false, _originX, _originY);
    }

    private (string Prompt, Action Do)? GarageStore() =>
        MyVehicle is { } mine && mine.Driver == Me && _session.Parking.Owns(mine) && _session.Parking.GarageAt(_x, _y, _z) is { } garage
            // the car park under the Forum is driven for real, the others have their hall
            ? garage.Id == ParkingSystem.Garages[0].Id
                ? (T("parking.store"), () => Send(new StoreInGarage(Me)))
                : (T("parking.hall.in"), () => DriveIn(garage, mine.Spec, mine.Paint)) : null;

    private (string Prompt, Action Do)? ParkingAction(WorldPos at)
    {
        if (_session.Parking.GarageAt(at.X, at.Y, at.Height) is { } garage && _session.Parking.StoredAt(Me, garage.Id) > 0)
            return (T("parking.fetch"), () => Send(new FetchFromGarage(Me)));
        return _session.Parking.Offer(Me, at, ParkingSystem.Now(_session.Clock)) is var (euros, minutes)
            ? (string.Format(T("parking.buy"), euros, minutes), () => Send(new BuyParking(Me))) : null;
    }

    private void DrawMoves(double delta)
    {
        var gore = _combat?.ShowGore ?? false;
        if (_goreShown && !gore) _cyclists.ClearBlood();
        _goreShown = gore;
        _cyclists.Advance(delta, _originX, _originY);
        _parts.Advance(delta, _originX, _originY);
        if (Guest) _lan!.Guest!.Windows(_panes);
        else
        {
            _panes.Clear();
            for (var i = 0; i < _session.ShopWindows.Count; i++) _panes.Add(_session.ShopWindows[i]);
        }
        _windows.Show(_panes, _session.World.Terrain!.GroundHeight, _originX, _originY);
        _parts.Markers(_session.PartsCar.Mask(Me), Focus.X, Focus.Y, _originX, _originY, _session.World.Terrain!.GroundHeight);
        if (Guest) (_lan!.Guest!.Parts, _lan.Guest.Gear, _lan.Guest.Panels) = (_parts.See, _gear.See, _parts.Panels);
        else
        {
            var tractors = _session.Vehicles.Vehicles;
            for (var i = 0; i < tractors.Count; i++)
                if (tractors[i] is { Spec.HasImplements: true } t) _gear.See(t.Id.Value, t.Spec.Length, t.Position, t.Heading, t.Lowered, t.Pto,
                    Gde.Vehicles.VehicleWear.ImplementCode(t.Work, t.Load, t.ImplementBroken), Gde.Economy.FarmDriveSystem.IsHarvester(t.Spec.Id), t.Manned);
        }
        _gear.Advance(delta, _originX, _originY, Focus.X, Focus.Y);
        if (_hud is null) return;
        var mine = _driving && !(_craft?.Active ?? false) ? MyVehicle : null;
        var filming = _director?.Filming ?? false;
        var seat = InCabin ? MyVehicle : null;
        _cockpit.Cabin(!filming && seat is not null && CockpitView.HasCabin(seat.Spec)
            ? (CabinEye(seat), _heading, seat.Spec, seat.Spec.Id == "mug" && seat.Paint == 0 ? OwnPaint : Models.PaintOf(seat), seat.Steer) : null);
        var lamps = mine is { Wrecked: false } && mine.Spec.Family is not (VehicleFamily.Bicycle or VehicleFamily.Boat or VehicleFamily.Trailer);
        if (seat is not null) _cockpit.Upholster(seat.Id.Value);
        const LampParts headlamps = LampParts.HeadLeft | LampParts.HeadRight;
        _cockpit.Beam(lamps && (mine!.Lamps & headlamps) != headlamps && (_session.Clock.Night > 0.3 || mine.HighBeam), mine?.HighBeam ?? false,
            // from the nose, not from inside: it would light the cabin
            _car.Position + HeadlampsOf(mine, (float)_heading), _heading);
        var lines = new List<string>();
        if (mine is not null && !filming && !_hud.MenuOpen)
        {
            if (mine.Manual) lines.Add(string.Format(T("vehicle.hud.gear"), mine.Gear == 0 ? "N" : mine.Gear.ToString()));
            if (mine.Spec.Family == VehicleFamily.Car && mine.Nitro >= 1)
                lines.Add(string.Format(T(mine.Boosting ? "vehicle.hud.boost_on" : "vehicle.hud.boost"), Gde.Ui.HudText.BlockText(mine.Nitro / VehicleSystem.NitroMax)));
            if (mine.HighBeam) lines.Add(T("vehicle.hud.high"));
            if (mine.Hazards) lines.Add(T("vehicle.hud.hazards"));
            if (_hold.On) lines.Add(string.Format(T("vehicle.hud.hold"), (int)Math.Round(_hold.Target * 3.6)));
        }
        _cockpit.Readout(string.Join("\n", lines));
    }

    private VehicleLights LampsOf(Vehicle v) =>
        (v.HighBeam ? VehicleLights.HighBeam : VehicleLights.None) | (v.Hazards ? VehicleLights.Left | VehicleLights.Right : VehicleLights.None)
        | (v.Indicator < 0 ? VehicleLights.Left : v.Indicator > 0 ? VehicleLights.Right : VehicleLights.None)
        | (v.Driver is not null && v.Input.Throttle < 0 && v.Speed > 0.5 ? VehicleLights.Braking : VehicleLights.None)
        | (v.Driver is not null && v.Speed < -0.3 ? VehicleLights.Reversing : VehicleLights.None)
        // the broken lamps travel above the other bits
        | VehicleModels.Models.With(VehicleLights.None, v.Lamps);

    // where the beam starts: just ahead of the whole headlamps of the model, so that it does not light the cabin
    private static Vector3 HeadlampsOf(Vehicle? v, float heading)
    {
        if (v is null) return Vector3.Zero;
        var at = VehicleModels.LampLayout.Whole(VehicleModels.Models.Lamps(v.Spec).Heads, v.Lamps, LampParts.HeadLeft, LampParts.HeadRight) ?? Vector3.Zero;
        // the nose is +Z of the model, and the heading of the picture turns it
        return new Basis(Vector3.Up, heading) * new Vector3(at.X, 0, at.Z + 0.1f);
    }
}
