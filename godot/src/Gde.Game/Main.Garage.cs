using Gde.Parking;
using Gde.Core;
using Gde.Ui;
using Godot;

namespace Gde.Game;

/// <summary>
/// The local player on foot in a parking garage (parkeergarage.js): the hall under the street, with the own stored
/// cars in the bays. Position and height go to the others like any step.
/// </summary>
public partial class Main
{
    private GarageSite? _hall;
    private Node3D? _hallView;
    private int _hallCars = -1;

    private double HallFloor => _session.World.GroundHeight(_hall!.Value.X, _hall!.Value.Y) - GaragePlan.Depth;
    private (double U, double V) HallLocal(double x, double y) => (x - _hall!.Value.X + GaragePlan.Length / 2, y - _hall!.Value.Y);
    private (double X, double Y) HallWorld(double u, double v) => (_hall!.Value.X - GaragePlan.Length / 2 + u, _hall!.Value.Y + v);

    // use, at a garage, takes the stairs down
    private bool GaragePress(InputEvent happened)
    {
        if (_hall is not null || !_input.Pressed(happened, "foot_use")) return false;
        if (ParkingSystem.GarageNear(_walkX, _walkY) is not { } site) return false;
        _hall = site;
        (_walkX, _walkY) = HallWorld(GaragePlan.Arrive.U, GaragePlan.Arrive.V);
        HallMove();
        _hud?.SayText(T("parking.hall.enter"));
        return true;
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
        if (_hall is null) return false;
        var (u, v) = HallLocal(_walkX, _walkY);
        // travelled, loaded or carried off meanwhile
        if (u < -1 || u > GaragePlan.Length + 1 || Math.Abs(v) > GaragePlan.Width / 2 + 1 || Math.Abs(_walkZ - HallFloor) > 1)
        {
            CloseHall();
            return false;
        }
        var cars = _session.Parking.StoredAt(Me, _hall.Value.Id);
        if (GaragePlan.Free(u + dx, v, cars)) u += dx;
        if (GaragePlan.Free(u, v + dy, cars)) v += dy;
        (_walkX, _walkY) = HallWorld(u, v);
        _walkZ = HallFloor;
        if (jump) _stance.Jump();
        _stance.Step(delta, crouch);
        if (pace > 0) Face(angle, pace);
        _bodyStale = true;
        if (!GaragePlan.Exit(u, v)) return true;
        (_walkX, _walkY) = (_hall.Value.X, _hall.Value.Y);
        _session.World.Terrain!.OpenSpot(_walkX, _walkY, 2.5, out _, out var up);
        (_walkX, _walkY, _walkZ) = (up.X, up.Y, _session.World.GroundHeight(up.X, up.Y));
        CloseHall();
        return true;
    }

    private void CloseHall()
    {
        _hall = null;
        _hallView?.QueueFree();
        (_hallView, _hallCars) = (null, -1);
    }

    private void DrawHall()
    {
        if (_hall is null) return;
        var cars = Math.Min(GaragePlan.Bays, _session.Parking.StoredAt(Me, _hall.Value.Id));
        if (cars != _hallCars)
        {
            _hallView?.QueueFree();
            AddChild(_hallView = BuildHall(_hallCars = cars));
        }
        var (x, y) = HallWorld(0, 0);
        _hallView!.Position = Scene(x, y, HallFloor);
    }

    // local x is u, local z is v
    private static Node3D BuildHall(int cars)
    {
        var root = new Node3D();
        StandardMaterial3D Paint(string colour) => new() { AlbedoColor = new Color(colour), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        Material floor = Paint("55585c"), wall = Paint("9a968c"), roof = Paint("77746c"), line = Paint("e8e4d8"), column = Paint("b8b4a8"),
            lamp = Paint("fff2c8"), exit = Paint("2f9e5a"), car = Paint("3a5a8a"), glass = Paint("23303c"), wheel = Paint("1c1e22");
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
            if (i >= cars) continue;
            Box(1.8, 0.6, 4.2, u, 0.65, v, car);
            Box(1.6, 0.5, 2.2, u, 1.2, v, glass);
            foreach (var su in (ReadOnlySpan<int>)[-1, 1])
                foreach (var sv in (ReadOnlySpan<int>)[-1, 1]) Box(0.25, 0.6, 0.6, u + su * 0.85, 0.3, v + sv * 1.4, wheel);
        }
        for (var u = 4.0; u < l - 2; u += 6)
            foreach (var v in (ReadOnlySpan<double>)[-8, 8]) Box(3.2, 0.08, 0.3, u, c - 0.05, v, lamp);
        return root;
    }

    // behind the walker, never through a wall or the ceiling
    private bool GarageCamera()
    {
        if (_hall is null || _driving) return false;
        var yaw = ViewYaw;
        var (u, v) = HallLocal(_walkX, _walkY);
        var arm = 4.0 * _options.CameraDistance;
        var cu = Math.Clamp(u - Math.Sin(yaw) * arm, 0.3, GaragePlan.Length - 0.3);
        var cv = Math.Clamp(v - Math.Cos(yaw) * arm, -GaragePlan.Width / 2 + 0.3, GaragePlan.Width / 2 - 0.3);
        var (cx, cy) = HallWorld(cu, cv);
        _camera.Position = Scene(cx, cy, HallFloor + 2.6);
        var look = Scene(_walkX, _walkY, HallFloor + 1.4 + _stance.Height);
        if (look.DistanceSquaredTo(_camera.Position) > 0.05f) _camera.LookAt(look);
        _camera.Fov = _fov;
        return true;
    }
}
