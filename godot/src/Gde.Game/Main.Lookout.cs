using Gde.Core;
using Gde.Game.Lookout;
using Gde.Places;
using Godot;

namespace Gde.Game;

/// <summary>Viewpoints: the prompt right at the spot, the view, and the markers on the map.</summary>
public partial class Main
{
    private LookoutView? _lookout;
    // --look-out=id[,yaw[,pitch]] stands at a viewpoint and opens its view without the sweep, for tests and pictures
    private string? _lookoutArgument;

    private void SetupLookout()
    {
        AddChild(_lookout = LookoutView.Create(this, T));
        _lookout.Marks = _session.Lookouts.Data.Landmarks;
        _lookout.Leaving += LeaveLookout;
    }

    // never in the way of a job: not while wanted, in a game or on a mission
    private (string Prompt, Action Do)? LookoutAction()
    {
        if (_lookout is null || _driving || Carried || _session.Police.Status(Me).Stars > 0 || _session.Activities.RunOf(Me) is { Done: false }
            || _session.Story.MissionOf(Me) is not null || (_sideJobs?.Controller.Busy ?? false)) return null;
        var over = _walkZ - _session.World.Terrain!.TerrainHeight(_walkX, _walkY);
        if (_session.Lookouts.Data.At(_walkX, _walkY, over, _session.Lookouts.Data.Reach) is not { } view) return null;
        return (T("lookout.prompt"), () => Look(view));
    }

    private void Look(Viewpoint view)
    {
        _wheel.Cancel();
        MouseGrab.Capture();
        _lookout!.Enter(view);
        Send(new LookOut(Me, view.Id));
    }

    private void LeaveLookout()
    {
        _lookout?.Leave(_camera);
        MouseGrab.Capture();
    }

    private void DrawLookout(double delta)
    {
        StageLookout();
        if (_lookout?.At is not { } at) return;
        // whatever happens to the player meanwhile ends the view
        var gone = at.Spots.All(s => Math.Abs(s[0] - FocusX) > 25 || Math.Abs(s[1] - FocusY) > 25);
        if (_driving || Carried || gone || (_director?.Filming ?? false) || _vote is not null || _session.Police.Status(Me).Stars > 0)
        {
            LeaveLookout();
            return;
        }
        _lookout.Frame(delta, _originX, _originY, _session.World.Terrain!.TerrainHeight(at.X, at.Y), _streamer.HorizonRadius);
    }

    private void StageLookout()
    {
        if (_lookoutArgument is not { } argument || _elapsed < 3) return;
        _lookoutArgument = null;
        var parts = argument.Split(',');
        if (_session.Lookouts.Data.Find(parts[0]) is not { } view) return;
        (_walkX, _walkY) = (view.Spots[0][0], view.Spots[0][1]);
        var ground = _session.World.Terrain!.TerrainHeight(_walkX, _walkY);
        // the roof terrace of the Forum is a floor of its own
        _walkZ = view.Above > 0 ? ForumFoot + Gde.Forum.ForumPlan.Top : _session.World.GroundHeight(_walkX, _walkY);
        (_driving, _bodyStale) = (false, true);
        Send(new MoveCommand(Me, Focus, Math.PI / 2 - _heading));
        Look(view);
        double Value(int i) => double.Parse(parts[i], System.Globalization.CultureInfo.InvariantCulture);
        if (parts.Length > 1) _lookout!.Aim(Value(1), parts.Length > 2 ? Value(2) : null);
    }

    private void LookoutHappened(IEvent happened)
    {
        if (happened is Gde.Combat.PlayerHurt hurt && hurt.Player == Me) LeaveLookout();
        if (happened is not ViewpointDiscovered found || found.Player != Me) return;
        // the guest keeps its own list for its own map
        _session.Lookouts.Remember(Me, found.Viewpoint);
        if (Guest && _session.Lookouts.Data.Find(found.Viewpoint) is { } spot) _session.Map.Reveal(Me, spot.X, spot.Y);
        _lookout?.Say(string.Format(T("lookout.found"), found.Found, found.Total, found.Reward));
    }

    private void LookoutPins(List<Map.MapPin> pins)
    {
        var lookouts = _session.Lookouts;
        foreach (var view in lookouts.Data.Viewpoints)
        {
            var seen = lookouts.Found(Me, view.Id);
            pins.Add(new Map.MapPin("uitkijkpunt", view.Spots[0][0], view.Spots[0][1],
                string.Format(T(seen ? "lookout.pin.seen" : "lookout.pin"), T("lookout.view." + view.Id))));
        }
    }
}
