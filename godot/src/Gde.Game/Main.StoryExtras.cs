using Gde.Core;
using Gde.Game.Story;
using Gde.Places;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>
/// What the story adds for the player on this machine: the net under a stuck step, the scene at the edge of the world
/// and the cones of the ride to Drachten. In multiplayer everybody has their own.
/// </summary>
public partial class Main
{
    private readonly StallWatch _stall = new();
    private readonly EdgeWatch _edgeWatch = new();
    private StuckPages? _stuckPage;
    private Node3D? _edgeProps, _cones;
    private EdgeRule _edgeRule;

    private void StoryExtrasTick(double seconds)
    {
        if (_hud is null || !_ready) return;
        StallTick(seconds);
        EdgeTick(seconds);
    }

    // where the running step wants somebody; null when it has no place
    private (string Step, WorldPos? Goal) StoryGoal()
    {
        var run = _session.Story.MissionOf(Me) ?? _session.Story.ActivityOf(Me);
        if (run is not null)
            return ($"{run.Step.Id}:{run.Stage}:{run.Count}", _session.StepGoalFor(Me, Focus) ?? (run.Current.At is { } at ? new WorldPos(at.X, at.Y) : null));
        return _session.Story.CurrentStep(Me) is { } step
            ? (step.Id, step.Start is { } start ? new WorldPos(start.X, start.Y) : null) : ("", null);
    }

    private void StallTick(double seconds)
    {
        var (step, goal) = StoryGoal();
        var busy = (_director?.Playing ?? false) || _hud!.MenuOpen || (_sheet?.Visible ?? false) || (_craft?.Active ?? false)
            || (_sideJobs?.Controller.Busy ?? false) || _session.Activities.RunOf(Me) is { Done: false } || _session.Police.Status(Me).Stars > 0 || Carried;
        var action = _stall.Step(seconds, step, Focus.X, Focus.Y, busy, Input.IsAnythingPressed(),
            goal is { } g ? Focus.DistanceTo(g) : double.PositiveInfinity, _session.Story.CanSkip(Me));
        if (action == StallAction.Hint) _hud!.Say("story.stuck.hint");
        if (action is not (StallAction.Bring or StallAction.OfferSkip)) return;
        // never a page over the game by itself: the offer waits behind "Zet me vrij" in the menu
        _stuckOffer = (step, action);
        _hud!.Say("story.stuck.offer");
    }

    private (string Step, StallAction Action)? _stuckOffer;

    /// <summary>The offer that waits for this step, shown when the player asks for help.</summary>
    private bool ShowStuckOffer()
    {
        if (_stuckOffer is not { } offer || offer.Step != StoryGoal().Step) return false;
        _stuckOffer = null;
        _stuckPage ??= new StuckPages(Me, Translate, BringToGoal, FreeMe, _stall.Reset, () => _sheet?.Close()) { Me = Me };
        _stuckPage.Skip = offer.Action == StallAction.OfferSkip;
        Open(_stuckPage);
        return true;
    }

    private void BringToGoal()
    {
        if (StoryGoal().Goal is not { } goal) return;
        // the nearest road: a goal inside a building or on water has no place to stand
        Relocate(_session.World.Terrain!.NearestRoad(goal.X, goal.Y, out var spot, out _) && goal.DistanceTo(new WorldPos(spot.X, spot.Y)) < 60
            ? new WorldPos(spot.X, spot.Y) : goal);
    }

    private void EdgeTick(double seconds)
    {
        var edge = _session.Edge.Edge;
        if (edge.Empty || Carried || (_director?.Filming ?? false) || _hud!.MenuOpen) return;
        var vehicle = _driving ? MyVehicle : null;
        var travel = EdgeSystem.TravelOf(vehicle);
        var at = Focus;
        var onBridge = travel == EdgeTravel.Land && _session.World.GroundHeight(at.X, at.Y) > _session.World.Terrain!.TerrainHeight(at.X, at.Y) + 1;
        var rule = edge.At(at.X, at.Y, travel, onBridge);
        var happened = _edgeWatch.Step(seconds, rule, _input.Held("dialogue_skip"));
        if (rule is { } now) _edgeRule = now;
        switch (happened)
        {
            case EdgeEvent.Warn:
                _hud.Say($"story.edge.{_edgeRule.Edge}.warn");
                break;
            case EdgeEvent.Scene:
                _hud.Say($"story.edge.{_edgeRule.Edge}.back");
                AddChild(_edgeProps = EdgeProps.Build(_edgeRule.Edge));
                _edgeAt = new WorldPos(at.X - Math.Cos(_edgeRule.Face) * WorldEdge.Ahead, at.Y - Math.Sin(_edgeRule.Face) * WorldEdge.Ahead);
                break;
            case EdgeEvent.Back:
                if (vehicle is not null) Send(new TurnBackCommand(Me));
                else Relocate(edge.BackSpot(at.X, at.Y, _edgeRule, travel));
                break;
        }
        if (_edgeProps is null) return;
        if (!_edgeWatch.InScene)
        {
            _edgeProps.QueueFree();
            _edgeProps = null;
            return;
        }
        _edgeProps.Position = new Vector3((float)(_edgeAt.X - _originX), (float)_session.World.Terrain!.TerrainHeight(_edgeAt.X, _edgeAt.Y), (float)(_edgeAt.Y - _originY));
        _edgeProps.Rotation = new Vector3(0, -(float)_edgeRule.Face, 0);
    }

    private WorldPos _edgeAt;

    /// <summary>E in your own car at the café where the ride to Drachten starts.</summary>
    private (string Prompt, Action Do)? DrachtenAction() =>
        _driving && !_session.Drachten.Done(Me) && _session.Drachten.PhaseOf(Me) is null && Focus.DistanceTo(DrachtenRide.Start) <= DrachtenRide.StartReach
            && Math.Abs(_speed) < 1.5 ? (T("ui.drachten.start"), () => Send(new StartDrachtenRide(Me))) : null;

    private readonly Gde.Moves.Solid[] _coneHits = new Gde.Moves.Solid[16];

    private void TipCones()
    {
        var i = 0;
        foreach (var cone in DrachtenRide.Cones)
        {
            var mesh = _cones!.GetChild<MeshInstance3D>(i++);
            if (mesh.Rotation != Vector3.Zero) continue;
            var count = _fleet.CopySolids(_coneHits, cone.X, cone.Y, 8);
            for (var v = 0; v < count; v++)
            {
                var car = _coneHits[v];
                var (dx, dy) = (cone.X - car.X, cone.Y - car.Y);
                var along = dx * Math.Cos(car.Heading) + dy * Math.Sin(car.Heading);
                var side = -dx * Math.Sin(car.Heading) + dy * Math.Cos(car.Heading);
                if (Math.Abs(along) > car.HalfLength + 0.2 || Math.Abs(side) > car.HalfWidth + 0.2) continue;
                // flat on the road, pointing the way the car went
                mesh.Basis = new Basis(Vector3.Up, (float)(Math.PI / 2 - car.Heading)) * new Basis(Vector3.Right, Mathf.Pi / 2);
                mesh.Position += new Vector3(0, -0.15f, 0);
                break;
            }
        }
    }

    private void DrawDrachtenCones()
    {
        var near = Focus.DistanceTo(DrachtenRide.Slalom) < DrachtenRide.SlalomSight && !_session.Drachten.Done(Me);
        if (near && _cones is null)
        {
            AddChild(_cones = new Node3D());
            var mesh = new CylinderMesh { TopRadius = 0.04f, BottomRadius = 0.22f, Height = 0.7f, RadialSegments = 8, Rings = 1 };
            var paint = new StandardMaterial3D { AlbedoColor = new Color(0.95f, 0.4f, 0.1f) };
            foreach (var cone in DrachtenRide.Cones)
                _cones.AddChild(new MeshInstance3D
                {
                    Mesh = mesh, MaterialOverride = paint,
                    Position = new Vector3((float)(cone.X - DrachtenRide.Slalom.X), (float)_session.World.Terrain!.TerrainHeight(cone.X, cone.Y) + 0.35f, (float)(cone.Y - DrachtenRide.Slalom.Y)),
                });
        }
        if (_cones is null) return;
        // a car that drives into one knocks it over; the vehicles are the same on every screen, and so are the cones
        if (near) TipCones();
        else foreach (var child in _cones.GetChildren().OfType<MeshInstance3D>()) child.Rotation = Vector3.Zero;
        _cones.Visible = near;
        _cones.Position = new Vector3((float)(DrachtenRide.Slalom.X - _originX), 0, (float)(DrachtenRide.Slalom.Y - _originY));
    }
}
