using Gde.Core;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// The short gameplay of the opening (#2015): while the move into the flat is on, Tammo can carry three boxes from the
/// pavement to the door, with a piece of talk for every box. Walking in without them is fine. Everything here is this
/// player's own picture: nothing is saved and nothing crosses the network.
/// </summary>
public partial class Main
{
    private const int Boxes = 3;
    private int _boxesIn;
    private Node3D? _boxInArms;
    private bool _carryingBox;
    private double _boxFromX, _boxFromY, _boxHeading, _driveHold;
    private ulong _drivePressed;

    private static (double X, double Y) BoxPile => (
        HomeStart.LobbyX + HomeStart.LobbyNy * 2.6 + HomeStart.LobbyNx * 0.75,
        HomeStart.LobbyY - HomeStart.LobbyNx * 2.6 + HomeStart.LobbyNy * 0.75);

    private (string Prompt, Action Do)? BoxAction()
    {
        if (!_stage.MovingIn || _driving || Carried) return null;
        if (!_carryingBox && _boxesIn < Boxes && Focus.DistanceTo(new WorldPos(BoxPile.X, BoxPile.Y)) < 3)
            return (T("cutscenes.boxes.take"), () => _carryingBox = true);
        if (_carryingBox && Focus.DistanceTo(new WorldPos(HomeStart.DoorX, HomeStart.DoorY)) < 3.5) return (T("cutscenes.boxes.drop"), DropBox);
        return null;
    }

    private void DropBox()
    {
        _carryingBox = false;
        if (_session.StoryContent.Scene($"h1x-doos{++_boxesIn}") is { } talk) _director?.Cue(talk);
    }

    // the box in front of whoever carries it, the way they walk
    private void CarryBox()
    {
        if (!_stage.MovingIn) (_carryingBox, _boxesIn) = (false, 0);
        if (_boxInArms is null)
        {
            if (!_carryingBox) return;
            AddChild(_boxInArms = Gde.Cutscenes.Shapes.Prop("doos", null));
        }
        _boxInArms.Visible = _carryingBox && !_driving && !(_director?.Filming ?? false);
        var (dx, dy) = (_walkX - _boxFromX, _walkY - _boxFromY);
        if (dx * dx + dy * dy > 0.01) (_boxHeading, _boxFromX, _boxFromY) = (Math.Atan2(dx, dy), _walkX, _walkY);
        var (east, north) = Math.SinCos(_boxHeading);
        _boxInArms.Position = new Vector3((float)(_walkX + east * 0.42 - _originX), (float)_walkZ + 0.85f, (float)(_walkY + north * 0.42 - _originY));
        _boxInArms.Rotation = new Vector3(0, (float)_boxHeading, 0);
    }

    // the first drive may be skipped (owner 31-12): held, not tapped, like any other ride
    private (string Prompt, Action Do)? DriveSkip()
    {
        if (!_driving || _session.Story.ActivityOf(Me) is not { Step.Id: "h1-vismarkt", Stage: 0 } run || run.Current.At is not { } goal) return null;
        var filled = (int)(_driveHold * 10);
        var bar = filled == 0 ? "" : " " + new string('▮', filled) + new string('▯', 10 - filled);
        return (T("cutscenes.drive.skip") + bar, () =>
        {
            // every press while held adds; letting go for a moment starts over
            var now = Time.GetTicksMsec();
            _driveHold = now - _drivePressed > 1500 ? 0.34 : _driveHold + 0.34;
            _drivePressed = now;
            if (_driveHold < 1) return;
            _driveHold = 0;
            Send(new SkipDrive(Me));
            (_x, _y, _speed, _ready) = (goal.X, goal.Y, 0, false);
            _ownPose.Reset();
        });
    }
}
