using Gde.Core;

namespace Gde.Story;

/// <summary>
/// What a step can point at. <see cref="Nearest"/> answers for "egg", "padel", "garage", "station" and "kermis";
/// <see cref="SideJob"/> gives the start of a side job.
/// </summary>
public sealed record StepPlaces(
    IReadOnlyDictionary<string, TaskDef> Tasks,
    IReadOnlyDictionary<string, PointDef[]> Shops,
    IReadOnlyList<(string Id, double X, double Y)> Landmarks,
    Func<string, WorldPos?> SideJob,
    Func<string, WorldPos, WorldPos?> Nearest);

/// <summary>
/// Where the current stage of a step is to be done, so every step has a beacon, a route and a distance. Pure: the game
/// passes what moves (a chased vehicle, the mission vehicle) as <c>live</c>.
/// </summary>
public static class StepGoal
{
    public static WorldPos? Of(StepDef step, int stage, WorldPos from, StepPlaces places, int count = 0,
        Func<string, bool>? seen = null, WorldPos? live = null)
    {
        if ((uint)stage >= (uint)step.Stages.Length) return null;
        var current = step.Stages[stage];
        var at = At(current.At);
        switch (current.Kind)
        {
            case StageKind.Route:
                if (current.Points.Length == 0) return at;
                var point = current.Points[Math.Clamp(count, 0, current.Points.Length - 1)];
                return new WorldPos(point.X, point.Y);
            case StageKind.Pay:
                return at ?? Before(step, stage, places);
            case StageKind.Signal:
                break;
            default:
                return at;
        }
        var signal = current.Signal ?? "";
        if (signal.StartsWith("sidejob:", StringComparison.Ordinal)) return places.SideJob(signal["sidejob:".Length..]) ?? at;
        switch (signal)
        {
            case "landmark": return Unfound(current.At, from, places, seen) ?? at;
            case "egg": return places.Nearest("egg", from) ?? at;
            case "padel": return places.Nearest("padel", from) ?? at;
            case "garage:resprayed": return places.Nearest("garage", from) ?? at;
            case "telling:trein": return live ?? places.Nearest("station", from) ?? at;
            case "kermis:ride": return places.Nearest("kermis", from) ?? at;
            case "race:podium": return Before(step, stage, places) ?? at;
        }
        if (live is not null) return live;
        if (signal.StartsWith("arrive:shop:", StringComparison.Ordinal))
            return Nearest(places.Shops.GetValueOrDefault(signal["arrive:shop:".Length..]), from) ?? at;
        return at ?? Task(places.Tasks.GetValueOrDefault($"{step.Id}:{stage}"), from, seen) ?? Before(step, stage, places)
            ?? At(step.Start);
    }

    private static WorldPos? At(AreaDef? area) => area is null ? null : new WorldPos(area.X, area.Y);

    private static WorldPos? Task(TaskDef? task, WorldPos from, Func<string, bool>? seen)
    {
        if (task is null) return null;
        TaskSpot? best = null;
        var near = double.PositiveInfinity;
        foreach (var spot in task.Spots)
            if ((spot.Id is null || seen?.Invoke(spot.Id) != true) && from.DistanceTo(new WorldPos(spot.X, spot.Y)) is var d && d < near)
                (best, near) = (spot, d);
        if (best is not null) return new WorldPos(best.X, best.Y);
        if (task.Vehicle is { X: { } x, Y: { } y }) return new WorldPos(x, y);
        return task.Path.Length > 0 ? new WorldPos(task.Path[0].X, task.Path[0].Y) : null;
    }

    // where the stage before left the player: the last checkpoint, its spot or the end of the chase
    private static WorldPos? Before(StepDef step, int stage, StepPlaces places)
    {
        for (var i = stage - 1; i >= 0; i--)
        {
            var earlier = step.Stages[i];
            if (earlier.Points.Length > 0) return new WorldPos(earlier.Points[^1].X, earlier.Points[^1].Y);
            if (places.Tasks.GetValueOrDefault($"{step.Id}:{i}") is { } task)
            {
                if (task.Path.Length > 0) return new WorldPos(task.Path[^1].X, task.Path[^1].Y);
                if (task.Spots.Length > 0) return new WorldPos(task.Spots[^1].X, task.Spots[^1].Y);
                if (task.Vehicle is { X: { } x, Y: { } y }) return new WorldPos(x, y);
            }
            if (At(earlier.At) is { } at) return at;
        }
        return At(step.Start);
    }

    private static WorldPos? Unfound(AreaDef? area, WorldPos from, StepPlaces places, Func<string, bool>? seen)
    {
        WorldPos? best = null;
        var near = double.PositiveInfinity;
        foreach (var (id, x, y) in places.Landmarks)
        {
            var spot = new WorldPos(x, y);
            if (seen?.Invoke(id) == true || area?.Contains(spot) == false) continue;
            if (from.DistanceTo(spot) is var d && d < near) (best, near) = (spot, d);
        }
        return best;
    }

    private static WorldPos? Nearest(PointDef[]? points, WorldPos from)
    {
        WorldPos? best = null;
        var near = double.PositiveInfinity;
        foreach (var p in points ?? [])
            if (from.DistanceTo(new WorldPos(p.X, p.Y)) is var d && d < near) (best, near) = (new WorldPos(p.X, p.Y), d);
        return best;
    }
}
