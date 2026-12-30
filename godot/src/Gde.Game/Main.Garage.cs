using Gde.Core;
using Gde.Game.VehicleModels;
using Gde.Parking;
using Gde.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// The local player in a parking garage (parkeergarage.js): the hall under the street, on foot or at the wheel, with the
/// own stored cars in the bays. The car of the simulation waits braked at the entrance while this one drives the hall.
/// Position and height go to the others like any step.
/// </summary>
public partial class Main
{
    private const double HallTopSpeed = 5, HallCarRadius = 1.1;
    private GarageSite? _hall;
    private Node3D? _hallView;
    private string _hallCars = "";
    private bool _hallDrive, _hallParking;
    private double _hallU, _hallV, _hallTurn, _hallSpeed, _fetching;
    private Node3D? _hallCar;
    private GarageSite _fetchSite;

    private double HallFloor => _session.World.GroundHeight(_hall!.Value.X, _hall!.Value.Y) - GaragePlan.Depth;
    private (double U, double V) HallLocal(double x, double y) => (x - _hall!.Value.X + GaragePlan.Length / 2, y - _hall!.Value.Y);
    private (double X, double Y) HallWorld(double u, double v) => (_hall!.Value.X - GaragePlan.Length / 2 + u, _hall!.Value.Y + v);
    private IReadOnlyList<(string Spec, int Paint)> HallStock => _session.Parking.StoredCars(Me, _hall!.Value.Id);

    // use, at a garage, takes the stairs down
    private bool GaragePress(InputEvent happened)
    {
        if (_hall is not null || !_input.Pressed(happened, "foot_use")) return false;
        // the car park under the Forum is real: no hall there
        if (ParkingSystem.GarageNear(_walkX, _walkY) is not { } site || site.Id == ParkingSystem.Garages[0].Id) return false;
        _hall = site;
        (_walkX, _walkY) = HallWorld(GaragePlan.Arrive.U, GaragePlan.Arrive.V);
        HallMove();
        _hud?.SayText(T("parking.hall.enter"));
        return true;
    }

    // at the wheel of an own car: down the ramp
    private void DriveIn(GarageSite site, VehicleSpec spec, int paint)
    {
        _hall = site;
        (_hallDrive, _hallParking, _hallSpeed) = (true, false, 0);
        (_hallU, _hallV, _hallTurn) = (GaragePlan.Arrive.U, GaragePlan.Arrive.V, Math.PI / 2);
        _hallCar?.QueueFree();
        AddChild(_hallCar = HallModel(spec.Id, paint));
        _hud?.SayText(T("parking.hall.drive"));
    }

    private (string Prompt, Action Do)? HallAction()
    {
        var stock = HallStock;
        if (_hallDrive)
        {
            var (u, v) = GaragePlan.Bay(stock.Count);
            return Math.Abs(_hallSpeed) < 0.5 && Math.Abs(_hallU - u) < 2 && Math.Abs(_hallV - v) < 3
                ? (T("parking.hall.park"), () =>
                {
                    _hallParking = true;
                    Send(new StoreInGarage(Me));
                }) : null;
        }
        var (wu, wv) = HallLocal(_walkX, _walkY);
        for (var i = 0; i < Math.Min(stock.Count, GaragePlan.Bays); i++)
        {
            var (u, v) = GaragePlan.Bay(i);
            if (Math.Abs(wu - u) > 2.2 || Math.Abs(wv - v) > 3.2) continue;
            var index = i;
            return (T("parking.hall.take"), () => TakeOut(index));
        }
        return null;
    }

    // up to the street, the car is brought round, and in it goes back down to drive out
    private void TakeOut(int index)
    {
        _fetchSite = _hall!.Value;
        Upstairs();
        Send(new FetchFromGarage(Me, index));
        _fetching = 5;
    }

    private void Upstairs()
    {
        _session.World.Terrain!.OpenSpot(_hall!.Value.X, _hall!.Value.Y, 2.5, out _, out var up);
        (_walkX, _walkY, _walkZ) = (up.X, up.Y, _session.World.GroundHeight(up.X, up.Y));
        _bodyStale = true;
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, Math.PI / 2 - _heading));
        CloseHall();
    }

    private void HallMove()
    {
        _walkZ = HallFloor;
        _bodyStale = true;
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, Math.PI / 2 - _heading));
    }

    /// <summary>One frame of walking in the hall; false outside it.</summary>
    private bool GarageWalk(double delta, double dx, double dy, bool jump, bool crouch, double angle, double pace)
    {
        if (_hall is null || _hallDrive) return false;
        var (u, v) = HallLocal(_walkX, _walkY);
        // travelled, loaded or carried off meanwhile
        if (u < -1 || u > GaragePlan.Length + 1 || Math.Abs(v) > GaragePlan.Width / 2 + 1 || Math.Abs(_walkZ - HallFloor) > 1)
        {
            CloseHall();
            return false;
        }
        var cars = HallStock.Count;
        if (GaragePlan.Free(u + dx, v, cars)) u += dx;
        if (GaragePlan.Free(u, v + dy, cars)) v += dy;
        (_walkX, _walkY) = HallWorld(u, v);
        _walkZ = HallFloor;
        if (jump) _stance.Jump();
        _stance.Step(delta, crouch);
        if (pace > 0) Face(angle, pace);
        _bodyStale = true;
        if (GaragePlan.Exit(u, v)) Upstairs();
        return true;
    }

    private void CloseHall()
    {
        _hall = null;
        _hallView?.QueueFree();
        _hallCar?.QueueFree();
        (_hallView, _hallCar, _hallCars, _hallDrive, _hallParking) = (null, null, "", false, false);
    }

    private void DriveHall(double delta)
    {
        if (MyVehicle is null)
        {
            // parked: the figure stands beside its car; otherwise the car was lost or left
            if (!_hallParking)
            {
                CloseHall();
                return;
            }
            var (bu, bv) = GaragePlan.Bay(Math.Max(0, HallStock.Count - 1));
            (_walkX, _walkY) = HallWorld(bu + 1.6, bv);
            _hallCar?.QueueFree();
            (_hallCar, _hallDrive, _hallParking) = (null, false, false);
            HallMove();
            return;
        }
        var (throttle, steer, brake) = Capturing || _hallParking ? (0, 0, 1) : _input.Drive();
        _hallSpeed = Math.Clamp(_hallSpeed + throttle * 4 * delta, -HallTopSpeed / 2, HallTopSpeed);
        _hallSpeed *= Math.Exp(-delta * (brake > 0 ? 6 : throttle == 0 ? 1.5 : 0.2));
        // forward is (sin, cos) of the way it points; right turns it down
        var turn = _hallTurn - steer * _hallSpeed * 0.3 * delta;
        double u = _hallU + Math.Sin(turn) * _hallSpeed * delta, v = _hallV + Math.Cos(turn) * _hallSpeed * delta;
        var cars = HallStock.Count;
        var (ahead, side) = (1.2 * Math.Sign(_hallSpeed), HallCarRadius);
        if (GaragePlan.Exit(u, v))
        {
            CloseHall();
            return;
        }
        if (GaragePlan.Free(u + Math.Sin(turn) * ahead, v + Math.Cos(turn) * ahead, cars) && GaragePlan.Free(u, v, cars, side)) (_hallU, _hallV, _hallTurn) = (u, v, turn);
        else _hallSpeed = 0;
    }

    private void DrawHall(double delta)
    {
        if (_hall is null)
        {
            BringRound(delta);
            return;
        }
        if (_hallDrive) DriveHall(delta);
        if (_hall is null) return;
        var stock = HallStock;
        var key = string.Join(',', stock.Select(c => $"{c.Spec}:{c.Paint}")) + _hallDrive;
        if (_hallView is null || key != _hallCars)
        {
            _hallView?.QueueFree();
            _hallCars = key;
            AddChild(_hallView = BuildHall(stock, _hallDrive));
        }
        var (x, y) = HallWorld(0, 0);
        _hallView.Position = Scene(x, y, HallFloor);
        if (_hallCar is null) return;
        var (cx, cy) = HallWorld(_hallU, _hallV);
        _hallCar.Position = Scene(cx, cy, HallFloor);
        _hallCar.Rotation = new Vector3(0, (float)_hallTurn, 0);
    }

    // a fetched car is got into as soon as it stands there, and then driven out from the hall
    private void BringRound(double delta)
    {
        if (_fetching <= 0) return;
        _fetching -= delta;
        if (MyVehicle is { } mine)
        {
            _fetching = 0;
            DriveIn(_fetchSite, mine.Spec, mine.Paint);
            return;
        }
        foreach (var v in _session.Vehicles.Vehicles)
            if (v.Driver is null && _session.Parking.Owns(v) && Math.Abs(v.X - _walkX) < 4 && Math.Abs(v.Y - _walkY) < 4)
            {
                Send(new EnterVehicle(Me, v.Id));
                return;
            }
    }

    private Node3D HallModel(string id, int paint)
    {
        var root = new Node3D();
        if (_session.VehicleCatalog.All.FirstOrDefault(s => s.Id == id) is not { } spec) return root;
        var colour = paint > 0 ? Models.PaintColor(paint) : Models.DefaultPaint(spec);
        // the vehicle shader reads the paint from the instance, so a single model is a multimesh of one
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours, Mesh = Models.Mesh(spec), InstanceCount = 1 };
        multi.SetInstanceTransform(0, Transform3D.Identity);
        multi.SetInstanceCustomData(0, Models.Pack(colour));
        Instancing.Whiten(multi);
        root.AddChild(new MultiMeshInstance3D { Multimesh = multi });
        return root;
    }

    // local x is u, local z is v
    private Node3D BuildHall(IReadOnlyList<(string Spec, int Paint)> stock, bool driving)
    {
        var root = new Node3D();
        StandardMaterial3D Paint(string colour) => new() { AlbedoColor = new Color(colour), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        Material floor = Paint("55585c"), wall = Paint("9a968c"), roof = Paint("77746c"), line = Paint("e8e4d8"), column = Paint("b8b4a8"),
            lamp = Paint("fff2c8"), exit = Paint("2f9e5a");
        void Box(double du, double h, double dv, double u, double y, double v, Material material) => root.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3((float)du, (float)h, (float)dv) }, Position = new Vector3((float)u, (float)y, (float)v), MaterialOverride = material,
        });
        const double l = GaragePlan.Length, w = GaragePlan.Width, c = GaragePlan.Ceiling;
        Box(l, 0.1, w, l / 2, -0.05, 0, floor);
        Box(l, 0.1, w, l / 2, c + 0.05, 0, roof);
        Box(l, c, 0.5, l / 2, c / 2, -w / 2 - 0.25, wall);
        Box(l, c, 0.5, l / 2, c / 2, w / 2 + 0.25, wall);
        Box(0.5, c, w, l + 0.25, c / 2, 0, wall);
        // the exit wall with its opening
        Box(0.5, c, w / 2 - 3.5, -0.25, c / 2, -(w / 2 + 3.5) / 2, wall);
        Box(0.5, c, w / 2 - 3.5, -0.25, c / 2, (w / 2 + 3.5) / 2, wall);
        Box(0.1, 0.4, 7, -0.4, c - 0.3, 0, exit);
        foreach (var (u, v) in GaragePlan.Columns()) Box(GaragePlan.Column, c, GaragePlan.Column, u, c / 2, v, column);
        for (var i = 0; i < GaragePlan.Bays; i++)
        {
            var (u, v) = GaragePlan.Bay(i);
            Box(0.1, 0.01, GaragePlan.BayDepth, u - GaragePlan.BayWidth / 2, 0.01, v, line);
            // the free bay for the car that drives in
            if (driving && i == stock.Count) Box(1.2, 0.01, 1.2, u, 0.01, v, exit);
            if (i >= stock.Count) continue;
            var car = HallModel(stock[i].Spec, stock[i].Paint);
            car.Position = new Vector3((float)u, 0, (float)v);
            root.AddChild(car);
        }
        for (var u = 4.0; u < l - 2; u += 6)
            foreach (var v in (ReadOnlySpan<double>)[-8, 8]) Box(3.2, 0.08, 0.3, u, c - 0.05, v, lamp);
        return root;
    }

    // behind the walker or the car, never through a wall or the ceiling
    private bool GarageCamera()
    {
        if (_hall is null || _driving && !_hallDrive) return false;
        var yaw = _hallDrive ? _hallTurn : ViewYaw;
        var (u, v) = _hallDrive ? (_hallU, _hallV) : HallLocal(_walkX, _walkY);
        var arm = (_hallDrive ? 6.5 : 4.0) * _options.CameraDistance;
        var cu = Math.Clamp(u - Math.Sin(yaw) * arm, 0.3, GaragePlan.Length - 0.3);
        var cv = Math.Clamp(v - Math.Cos(yaw) * arm, -GaragePlan.Width / 2 + 0.3, GaragePlan.Width / 2 - 0.3);
        var (cx, cy) = HallWorld(cu, cv);
        _camera.Position = Scene(cx, cy, HallFloor + 2.9);
        var (tx, ty) = HallWorld(u, v);
        var look = Scene(tx, ty, HallFloor + 1.2 + (_hallDrive ? 0 : _stance.Height));
        if (look.DistanceSquaredTo(_camera.Position) > 0.05f) _camera.LookAt(look);
        _camera.Fov = _fov;
        return true;
    }
}
