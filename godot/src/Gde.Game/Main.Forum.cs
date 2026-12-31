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
    private Label _forumPrompt = null!;

    private static Label NewForumPrompt() => new()
    {
        AnchorLeft = 0, AnchorRight = 1, AnchorTop = 1, AnchorBottom = 1, OffsetTop = -250, OffsetBottom = -220,
        HorizontalAlignment = HorizontalAlignment.Center, ThemeTypeVariation = "WorldLabel",
    };

    private void SetupForum()
    {
        AddChild(_forum = new ForumView(_texts, _session.World.GroundHeight)
        {
            Catalog = _session.VehicleCatalog, Scenery = _streamer.SetScenery, Taken = key => _session.Breakables.Broken.ContainsKey(key),
        });
        _streamer.SetScenery("museum", Landmarks.CanalBikes.All(_session.World.GroundHeight));
        var layer = new CanvasLayer();
        AddChild(layer);
        // a new one with every screen: the old one went with the zone it stood in
        layer.AddChild(_forumPrompt = NewForumPrompt());
        UiZones.Adopt(_forumPrompt, UiZone.Bottom);
    }

    // read once: the camera asks every frame, also from the other side of the province
    private double ForumFoot => _forumFoot ??= _session.World.GroundHeight(ForumPlan.CentreX, ForumPlan.CentreY);
    private double? _forumFoot;

    /// <summary>Whether somebody at this spot and height is in or on the Forum.</summary>
    private bool InForum(double x, double y, double z)
    {
        var height = z - ForumFoot;
        if (height <= ForumGarage.Under) return false;
        if (Math.Abs(x - ForumPlan.CentreX) > 60 || Math.Abs(y - ForumPlan.CentreY) > 45) return false;
        var at = ForumPlan.ToLocal(x, y);
        return height > 1.2 || ForumPlan.Inside(at.U, at.V, height, 0);
    }

    private string _forumOffer = "";

    private void UpdateForum(double delta)
    {
        if (_forum is null) return;
        var clock = _session.Clock;
        // one game hour is a minute: the crowd moves in real seconds and is the same for host and guests
        _forum.Update(delta, FocusX, FocusY, _originX, _originY, (clock.Day * 24 + clock.Hour) * 60);
        ForumCuts();
        var (fx, fy, fz) = _driving ? (_x, _y, _z) : (_walkX, _walkY, _walkZ);
        Underground = InGarage(fx, fy, fz);
        _atmosphere.Sheltered = Underground;
        if (_nav is not null) _nav.Underground = !Underground ? 0
            : InStall(fx, fy) ? BikeStallPlan : ForumGarage.LevelAt(fz - ForumFoot);
        var prompt = "";
        if (!_driving && (InForum(_walkX, _walkY, _walkZ) || InGarage(_walkX, _walkY, _walkZ)))
        {
            var at = ForumPlan.ToLocal(_walkX, _walkY);
            if (ForumPlan.LiftAt(at.U, at.V) >= 0)
                prompt = string.Format(T("forum.lift.prompt"), ForumStorey(_walkZ - ForumFoot));
        }
        else if (!_driving && _hall is null && Gde.Parking.ParkingSystem.GarageNear(_walkX, _walkY) is not null) prompt = T("parking.hall.prompt");
        _forumOffer = prompt;
        _forumPrompt.Text = Gde.Game.Interaction.PromptStyle.InWorld ? "" : prompt;
    }

    // the lifts stop at the garage levels (negative) and at the floors of the Forum
    private static int ForumStorey(double height) => height <= ForumGarage.Under ? -ForumGarage.LevelAt(height) : ForumPlan.LevelAt(height);

    private bool InGarage(double x, double y, double z) =>
        z - ForumFoot <= ForumGarage.Under && ForumGarage.Contains(x, y, z - ForumFoot);

    private static bool InStall(double x, double y)
    {
        var at = ForumPlan.ToLocal(x, y);
        return ForumGarage.Stall(at.U, at.V);
    }

    private (double X, double Y)? _cutFor;
    private const int BikeStallPlan = -1;

    private bool Underground { get; set; }

    // the ground is not drawn over the two ways down
    private void ForumCuts()
    {
        if (_streamer is null || _cutFor == (_originX, _originY)) return;
        _cutFor = (_originX, _originY);
        var foot = (float)ForumFoot;
        var (ax, ay) = ForumPlan.ToWorld(1, 0);
        var (ux, uy) = (ax - ForumPlan.CentreX, ay - ForumPlan.CentreY);
        (Vector4, Vector4) Box(double u0, double u1, double v, double half)
        {
            var (x, y) = ForumPlan.ToWorld((u0 + u1) / 2, v);
            return (new Vector4((float)(x - _originX), (float)(y - _originY), (float)ux, (float)uy),
                new Vector4((float)(u1 - u0) / 2, (float)half, foot + 1.5f, foot - 6));
        }
        _streamer.CutStanding(Box(ForumGarage.PitWest, ForumGarage.LaneTop, ForumGarage.LaneV, ForumGarage.LaneHalf),
            Box(BikeStall.PitWest, BikeStall.Top, (BikeStall.DownV + BikeStall.UpV) / 2, (BikeStall.UpV - BikeStall.DownV) / 2 + BikeStall.LaneHalf));
    }

    /// <summary>One frame of walking where the Forum decides; false leaves it to the other rules.</summary>
    private bool ForumWalk(double delta, double dx, double dy, bool jump, bool crouch, double angle, double pace)
    {
        var foot = ForumFoot;
        var z = _walkZ - foot;
        var belt = ForumGarage.Carry(_walkX, _walkY, z, delta);
        var carry = z <= ForumGarage.Under ? belt : ForumPlan.Carry(_walkX, _walkY, z, delta);
        if (z > ForumGarage.Under) carry = (carry.Dx + belt.Dx, carry.Dy + belt.Dy);
        if ((ForumGarage.Step(_walkX, _walkY, z, dx + carry.Dx, dy + carry.Dy)
                ?? (z > ForumGarage.Under ? ForumPlan.Step(_walkX, _walkY, z, dx + carry.Dx, dy + carry.Dy) : null)) is not { } step) return false;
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
        if (!InForum(_walkX, _walkY, _walkZ) && !InGarage(_walkX, _walkY, _walkZ)) return false;
        var at = ForumPlan.ToLocal(_walkX, _walkY);
        var lift = ForumPlan.LiftAt(at.U, at.V);
        if (lift < 0) return false;
        var level = ForumStorey(_walkZ - ForumFoot);
        const int stops = ForumGarage.Levels + ForumPlan.Roof + 1;
        ForumGo(lift, (level + ForumGarage.Levels + (up ? 1 : stops - 1)) % stops - ForumGarage.Levels);
        return true;
    }

    private void ForumGo(int lift, int level)
    {
        var spot = ForumPlan.LiftStep(lift);
        (_walkX, _walkY) = ForumPlan.ToWorld(spot.U, spot.V);
        _walkZ = ForumFoot + (level < 0 ? ForumGarage.Floor(-level) : ForumPlan.Levels[level]);
        _bodyStale = true;
        _hud?.SayText(T(level < 0 ? $"forum.floor.p{-level}" : $"forum.floor.{level}"));
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, Math.PI / 2 - _heading));
    }

    // --open=forum:u;v;level@s stands the player on a floor of the Forum, for tests and pictures
    private void ForumStand(string spot)
    {
        var parts = spot.Split(';');
        var (u, v) = (double.Parse(parts[0], System.Globalization.CultureInfo.InvariantCulture), double.Parse(parts[1], System.Globalization.CultureInfo.InvariantCulture));
        var level = int.Parse(parts[2], System.Globalization.CultureInfo.InvariantCulture);
        (_walkX, _walkY) = ForumPlan.ToWorld(u, v);
        (_walkZ, _driving, _bodyStale) = (ForumFoot + (level < 0 ? ForumGarage.Floor(-level) : ForumPlan.Levels[level]), false, true);
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, Math.PI / 2 - _heading));
    }

    // underground the camera follows low: under the ceiling and never through a wall, driving or on foot
    private bool UnderCamera(double delta)
    {
        var (x, y, z) = _driving ? (_x, _y, _z) : (_walkX, _walkY, _walkZ);
        var foot = ForumFoot;
        var height = z - foot;
        if (height > ForumGarage.Under || !ForumGarage.Contains(x, y, height)) return false;
        var ceiling = InStall(x, y) ? BikeStall.Floor + BikeStall.Ceiling
            : ForumGarage.Floor(ForumGarage.LevelAt(height)) + ForumGarage.Ceiling;
        var lift = _driving ? 1.3 : 1.5;
        var arm = (_driving ? 6.0 : 4.0) * _options.CameraDistance;
        var yaw = ViewYaw;
        double bx = -Math.Sin(yaw), by = -Math.Cos(yaw);
        var reach = 0.25;
        Span<Obstacle> found = stackalloc Obstacle[48];
        var count = ForumGarage.Obstacles(x, y, height, foot, arm + 1, found);
        for (var d = 0.25; d <= arm; d += 0.25)
        {
            double px = x + bx * d, py = y + by * d;
            var blocked = false;
            for (var i = 0; i < count && !blocked; i++)
            {
                var o = found[i];
                // walls stop the arm, parked cars are low enough to look over
                if (o.Radius > 0.5) continue;
                double du = o.Bx - o.Ax, dv = o.By - o.Ay, l2 = du * du + dv * dv;
                var t = l2 > 0 ? Math.Clamp(((px - o.Ax) * du + (py - o.Ay) * dv) / l2, 0, 1) : 0;
                double ex = px - o.Ax - du * t, ey = py - o.Ay - dv * t;
                blocked = ex * ex + ey * ey < (o.Radius + 0.25) * (o.Radius + 0.25);
            }
            if (blocked) break;
            reach = d;
        }
        // shorten at once, stretch slowly: a column passing by does not make it jump
        _underArm = reach < _underArm ? reach : Math.Min(reach, _underArm + delta * 6);
        var up = Math.Min(Math.Min(height + lift + 0.7, ceiling - 0.25), ceiling - 0.25);
        _camera.Position = Scene(x + bx * _underArm, y + by * _underArm, foot + up);
        var look = Scene(x, y, z + (_driving ? 1.0 : lift + _stance.Height));
        if (look.DistanceSquaredTo(_camera.Position) > 0.05f) _camera.LookAt(look);
        _camera.Fov = Math.Max(_fov, 70);
        return true;
    }

    private double _underArm = 4;

    // behind the walker inside the Forum: never through a floor, the shell or a lift shaft
    private bool ForumCamera(double delta)
    {
        if (_driving || !InForum(_walkX, _walkY, _walkZ)) return false;
        var foot = ForumFoot;
        var z = _walkZ - foot;
        var onRoof = z > ForumPlan.Top - 0.5;
        var pivot = new ForumPoint(ForumPlan.ToLocal(_walkX, _walkY), z + 1.6);
        var arm = (onRoof ? 6.5 : 5.0) * _options.CameraDistance;
        var yaw = ViewYaw;
        var pitch = _manual ? _cameraPitch : FollowRig.DefaultPitch;
        // up on the roof the town lies open: level out towards the horizon, as the follow camera does
        if (onRoof && !_options.ClassicCamera)
        {
            var horizon = Horizon(Scene(_walkX, _walkY, _walkZ), yaw, false, delta);
            pitch = Math.Max(pitch - FollowRig.ScenicDrop - horizon * Gde.Game.Driving.HorizonEase.MaxDrop, Math.Min(pitch, LowestHorizonPitch));
        }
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
