using Gde.Core;

namespace Gde.Game.Interiors;

public sealed partial class InteriorController
{
    private bool _atDesk;
    private readonly List<long> _atGoal = [];

    /// <summary>The desk inside the building a goal points at, once this player is at its door; otherwise the goal itself.</summary>
    public WorldPos GoalFor(WorldPos goal, WorldPos me)
    {
        _surroundings.Buildings.Near(goal.X, goal.Y, _atGoal);
        foreach (var id in _atGoal)
        {
            if (_surroundings.Plan(id) is not { IsHome: false } plan || plan.Door.DistanceTo(goal) > 6) continue;
            var spot = plan.Layout.Use.FirstOrDefault(s => s.Id is "kopen" or "bestellen" or "balie" or "kappen");
            if (spot is null) continue;
            _atDesk = Gde.Ui.CounterGoal.AtDesk(plan.Door.DistanceTo(me), Inside?.Door.DistanceTo(plan.Door) < 0.5, _atDesk);
            return _atDesk ? plan.Frame.ToWorld(spot.U, spot.V) : goal;
        }
        _atDesk = false;
        return goal;
    }
}
