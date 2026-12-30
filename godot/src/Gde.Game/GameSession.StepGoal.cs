using Gde.Core;
using Gde.Game.Activities;
using Gde.Places;
using Gde.Story;

namespace Gde.Game;

/// <summary>The goal of the running stage (<see cref="StepGoal"/>), the same for the host, a guest's mirror and the map.</summary>
public sealed partial class GameSession
{
    private StepPlaces? _stepPlaces;
    private readonly StoryGuide _goalGuide = new();
    private PlayerId _goalFor;

    /// <summary>Where this player's running stage is done; null without a run or for a stage that has no place.</summary>
    public WorldPos? StepGoalFor(PlayerId player, WorldPos from)
    {
        if ((Story.MissionOf(player) ?? Story.ActivityOf(player)) is not { } run) return null;
        WorldPos? live = null;
        if (run.Current.Kind == StageKind.Signal && StoryWorld.Describe(player, StoryWorld.Now(Simulation.TickCount), _goalGuide, from))
        {
            if (_goalGuide.Target is { } chased) live = chased;
            else if (_goalGuide.Vehicle is { } id && Vehicles.Find(id) is { } car && car.SeatOf(player) < 0) live = new WorldPos(car.X, car.Y);
            else
            {
                var near = double.PositiveInfinity;
                foreach (var spot in _goalGuide.Spots)
                    if (from.DistanceTo(new WorldPos(spot.X, spot.Y)) is var d && d < near) (live, near) = (new WorldPos(spot.X, spot.Y), d);
            }
        }
        _goalFor = player;
        return StepGoal.Of(run.Step, run.Stage, from, GoalPlaces(), run.Count, run.HasSeen, live);
    }

    private StepPlaces GoalPlaces() => _stepPlaces ??= new(StoryWorld.Data.Tasks, StoryWorld.Data.Shops, StoryWorld.Data.Landmarks,
        job => SideJobs.Data.Jobs.TryGetValue(job, out var def) ? def.Start : null,
        (kind, from) => kind switch
        {
            "egg" => Activities.NearestUnfound(_goalFor, "eierballen", from),
            "padel" => NearestSite(SiteKind.Padel, from),
            "garage" => NearestSite(SiteKind.Garage, from),
            "station" => NearestSite(SiteKind.Platform, from),
            "kermis" => ActivitySpots.All(Activities.Data).Find(s => s.Definition.Id == "kermis") is { } fair ? new WorldPos(fair.X, fair.Y) : null,
            _ => null,
        });

    private WorldPos? NearestSite(SiteKind kind, WorldPos from) =>
        PlaceCatalog.Sites.Nearest(SiteSet.Of(kind), from.X, from.Y) is var i && i >= 0 ? new WorldPos(PlaceCatalog.Sites[i].X, PlaceCatalog.Sites[i].Y) : null;
}
