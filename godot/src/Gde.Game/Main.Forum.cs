using Gde.Core;
using Gde.Vehicles;
using Gde.Game.Driving;
using Gde.Forum;
using Gde.Game.Forum;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game;

/// <summary>
/// The local player in Forum Groningen: walking the floors and escalators, the lifts, the camera. Position and height go
/// to the others like any step; the building itself is the same for everyone (ForumPlan) and needs nothing on the wire.
/// </summary>
public partial class Main
{
    private ForumView? _forum;
    private readonly Label _forumPrompt = new()
    {
        AnchorLeft = 0, AnchorRight = 1, AnchorTop = 1, AnchorBottom = 1, OffsetTop = -250, OffsetBottom = -220,
        HorizontalAlignment = HorizontalAlignment.Center, ThemeTypeVariation = "WorldLabel",
    };

    private void SetupForum()
    {
        AddChild(_forum = new ForumView(_texts, _session.World.GroundHeight));
        var layer = new CanvasLayer();
        AddChild(layer);
        layer.AddChild(_forumPrompt);
        UiZones.Adopt(_forumPrompt, UiZone.Bottom);
    }

    private double ForumFoot => _session.World.GroundHeight(ForumPlan.CentreX, ForumPlan.CentreY);

    /// <summary>Whether somebody at this spot and height is in or on the Forum.</summary>
    private bool InForum(double x, double y, double z)
    {
        var height = z - ForumFoot;
        if (Math.Abs(x - ForumPlan.CentreX) > 60 || Math.Abs(y - ForumPlan.CentreY) > 45) return false;
        var at = ForumPlan.ToLocal(x, y);
        return height > 1.2 || ForumPlan.Inside(at.U, at.V, height, 0);
    }

    private void UpdateForum(double delta)
    {
        if (_forum is null) return;
        var clock = _session.Clock;
        // one game hour is a minute: the crowd moves in real seconds and is the same for host and guests
        _forum.Update(delta, FocusX, FocusY, _originX, _originY, (clock.Day * 24 + clock.Hour) * 60);
        var prompt = "";
        if (!_driving && InForum(_walkX, _walkY, _walkZ))
        {
            var at = ForumPlan.ToLocal(_walkX, _walkY);
            if (ForumPlan.LiftAt(at.U, at.V) >= 0)
                prompt = string.Format(T("forum.lift.prompt"), ForumPlan.LevelAt(_walkZ - ForumFoot));
        }
        else if (!_driving && _hall is null && Gde.Parking.ParkingSystem.GarageNear(_walkX, _walkY) is not null) prompt = T("parking.hall.prompt");
        _forumPrompt.Text = prompt;
    }

    /// <summary>One frame of walking where the Forum decides; false leaves it to the other rules.</summary>
    private bool ForumWalk(double delta, double dx, double dy, bool jump, bool crouch, double angle, double pace)
    {
        var foot = ForumFoot;
        var z = _walkZ - foot;
        var carry = ForumPlan.Carry(_walkX, _walkY, z, delta);
        if (ForumPlan.Step(_walkX, _walkY, z, dx + carry.Dx, dy + carry.Dy) is not { } step) return false;
        (_walkX, _walkY, _walkZ) = (step.X, step.Y, foot + step.Z);
        if (jump) _stance.Jump();
        _stance.Step(delta, crouch);
        if (pace > 0) Face(angle, pace);
        _bodyStale = true;
        return true;
    }

    // interact takes the lift up, use takes it down
    private bool ForumPress(InputEvent happened)
    {
        var up = _input.Pressed(happened, "foot_interact");
        if (!up && !_input.Pressed(happened, "foot_use")) return false;
        if (!InForum(_walkX, _walkY, _walkZ)) return false;
        var at = ForumPlan.ToLocal(_walkX, _walkY);
        var lift = ForumPlan.LiftAt(at.U, at.V);
        if (lift < 0) return false;
        var level = ForumPlan.LevelAt(_walkZ - ForumFoot);
        ForumGo(lift, (level + (up ? 1 : ForumPlan.Roof)) % (ForumPlan.Roof + 1));
        return true;
    }

    private void ForumGo(int lift, int level)
    {
        var spot = ForumPlan.LiftStep(lift);
        (_walkX, _walkY) = ForumPlan.ToWorld(spot.U, spot.V);
        _walkZ = ForumFoot + ForumPlan.Levels[level];
        _bodyStale = true;
        _hud?.SayText(T($"forum.floor.{level}"));
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, Math.PI / 2 - _heading));
    }

    // --open=forum:u;v;level@s stands the player on a floor of the Forum, for tests and pictures
    private void ForumStand(string spot)
    {
        var parts = spot.Split(';');
        var (u, v) = (double.Parse(parts[0], System.Globalization.CultureInfo.InvariantCulture), double.Parse(parts[1], System.Globalization.CultureInfo.InvariantCulture));
        var level = int.Parse(parts[2], System.Globalization.CultureInfo.InvariantCulture);
        (_walkX, _walkY) = ForumPlan.ToWorld(u, v);
        (_walkZ, _driving, _bodyStale) = (ForumFoot + ForumPlan.Levels[level], false, true);
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, Math.PI / 2 - _heading));
    }

    // behind the walker inside the Forum: never through a floor, the shell or a lift shaft
    private bool ForumCamera()
    {
        if (_driving || !InForum(_walkX, _walkY, _walkZ)) return false;
        var foot = ForumFoot;
        var z = _walkZ - foot;
        var onRoof = z > ForumPlan.Top - 0.5;
        var pivot = new ForumPoint(ForumPlan.ToLocal(_walkX, _walkY), z + 1.6);
        var arm = (onRoof ? 6.5 : 5.0) * _options.CameraDistance;
        var yaw = ViewYaw;
        var pitch = _manual ? _cameraPitch : FollowRig.DefaultPitch;
        double bx = -Math.Sin(yaw) * Math.Cos(pitch), by = -Math.Cos(yaw) * Math.Cos(pitch), up = Math.Sin(pitch);
        var best = pivot;
        for (var d = 0.25; d <= arm; d += 0.25)
        {
            var at = ForumPlan.ToLocal(_walkX + bx * d, _walkY + by * d);
            var p = new ForumPoint(at, z + 1.6 + up * d);
            if (p.H < z + 0.3 || !onRoof && (!ForumPlan.Inside(at.U, at.V, p.H, 0.4) || ThroughFloor(pivot.H, p))) break;
            if (ForumPlan.Lifts.Any(t => Math.Abs(at.U - t.U) < ForumPlan.LiftHalfU + 0.2 && Math.Abs(at.V - t.V) < ForumPlan.LiftHalfV + 0.2)) break;
            best = p;
        }
        var (cx, cy) = ForumPlan.ToWorld(best.At.U, best.At.V);
        _camera.Position = Scene(cx, cy, foot + best.H);
        var look = Scene(_walkX, _walkY, foot + pivot.H + _stance.Height);
        if (look.DistanceSquaredTo(_camera.Position) > 0.05f) _camera.LookAt(look);
        _camera.Fov = _fov;
        return true;
    }

    private readonly record struct ForumPoint(Spot At, double H);

    private static bool ThroughFloor(double from, ForumPoint p)
    {
        for (var l = 1; l <= ForumPlan.Roof; l++)
            if ((ForumPlan.Levels[l] - 0.4 - from) * (ForumPlan.Levels[l] - 0.4 - p.H) < 0 && ForumPlan.Floor(l, p.At.U, p.At.V)) return true;
        return false;
    }
}
