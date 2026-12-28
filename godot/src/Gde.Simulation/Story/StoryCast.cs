using Gde.Core;

namespace Gde.Story;

public enum StoryPropKind { Bird, Safe, Cabinet, Crate, Oven, Lasers, Ball, Net, Egg, Flag, Ring, Container, ShortContainer }

/// <summary>Somebody of the story standing at a place; <see cref="Speaker"/> is the text key of the name.</summary>
public readonly record struct StoryFigure(string Speaker, double X, double Y, int Place, string? Action = null);

public readonly record struct StoryProp(StoryPropKind Kind, double X, double Y, int Level = 0, double Lift = 0);

/// <summary>A vehicle that only the story draws: the one being chased, or an opponent. Heading 0 east, towards positive Y.</summary>
public readonly record struct StoryMount(string Model, double X, double Y, double Heading, double Speed, int Index);

/// <summary>Who and what stands around for one player's story right now.</summary>
public sealed class StoryCast
{
    public List<StoryFigure> Figures { get; } = [];
    public List<StoryProp> Props { get; } = [];
    public List<StoryMount> Mounts { get; } = [];
    public string[] Convoy { get; internal set; } = [];
    /// <summary>The mission plane that tows the banner.</summary>
    public EntityId? Banner { get; internal set; }

    internal void Clear()
    {
        Figures.Clear();
        Props.Clear();
        Mounts.Clear();
        Convoy = [];
        Banner = null;
    }
}

public sealed partial class StoryWorld
{
    private const string Tammo = "speaker.tammo", Tessa = "speaker.tessa";
    private const int MaxFigures = 3;
    private const double RacerSpeed = 5.5;

    /// <summary>Fills the cast for the player's running stage, or for the mission that waits at its start.</summary>
    public void Cast(PlayerId player, StoryContent content, StoryCast cast)
    {
        cast.Clear();
        foreach (var block in Blocks)
            cast.Props.Add(new StoryProp(block.Length > 9 ? StoryPropKind.Container : StoryPropKind.ShortContainer, block.X, block.Y, block.Level));
        var mission = story.MissionOf(player);
        var run = mission ?? story.ActivityOf(player);
        if (run is null)
        {
            // somebody waits where the next mission starts
            if (story.CurrentStep(player) is not { Kind: StepKind.Mission, Start: { } start } next) return;
            if (content.Layers.Figures.TryGetValue(next.Id, out var figures))
                foreach (var f in figures) cast.Figures.Add(new StoryFigure(f.Speaker, start.X + f.Along, start.Y + f.Side, 0, f.Action));
            else if (next.LeadSpeaker is { } lead && lead is not (Tammo or Tessa))
                cast.Figures.Add(new StoryFigure(lead, start.X, start.Y, 0));
            return;
        }
        Partners(run.Step, run.Stage, content, cast);
        var task = data.Tasks.GetValueOrDefault($"{run.Step.Id}:{run.Stage}");
        cast.Convoy = data.Tasks.GetValueOrDefault(run.Step.Id)?.Convoy ?? [];
        var stage = run.Current;
        if (stage.Kind == StageKind.Route)
        {
            for (var i = run.Count; i < stage.Points.Length; i++) cast.Props.Add(new StoryProp(StoryPropKind.Flag, stage.Points[i].X, stage.Points[i].Y));
            if (run.Step.Stages.ElementAtOrDefault(run.Stage + 1)?.Signal == "race:podium") Racers(run, stage, cast);
        }
        if (task is null) return;
        if (PropFor(stage.Signal) is { } kind && task.Type is TaskKind.Act or TaskKind.Touch)
            foreach (var spot in task.Spots)
                if (spot.Id is null || !run.HasSeen(spot.Id))
                    cast.Props.Add(new StoryProp(kind, spot.X, spot.Y, Lift: spot.High > 0 ? (spot.Low + spot.High) / 2 : 0));
        // the banner hangs behind the plane from the first gate on (planestage.js)
        if (run.Step.Id == "M15" && stage.Kind == StageKind.Signal && run.HasSeen("0") && _states.TryGetValue(run.Id, out var flying))
            cast.Banner = flying.Vehicle;
        if (task.Type == TaskKind.Follow && task.Look is { } look && _states.TryGetValue(run.Id, out var state) && state.Stage == run.Stage)
        {
            var (x, y, heading) = Along(task.Path, state.Along);
            cast.Mounts.Add(new StoryMount(look, x, y, heading, state.Engaged ? task.Speed : 0, 0));
        }
    }

    /// <summary>The road that is being chased along in this stage, for the map.</summary>
    public IReadOnlyList<PointDef>? RoadOf(StoryRun run) =>
        data.Tasks.GetValueOrDefault($"{run.Step.Id}:{run.Stage}") is { Type: TaskKind.Follow, Height: <= 0 } task ? task.Path : null;

    // two others ride the course, off a bike length from each other
    private static void Racers(StoryRun run, StageDef stage, StoryCast cast)
    {
        var path = stage.Points;
        for (var i = 0; i < 2; i++)
        {
            var (x, y, heading) = Along(path, Math.Max(0, run.StageAge - 1 - i) * (RacerSpeed - i * 0.4));
            cast.Mounts.Add(new StoryMount("stadsfiets", x + i * 1.2, y, heading, RacerSpeed, i + 1));
        }
    }

    /// <summary>A point a distance along a path, with the direction there.</summary>
    private static (double X, double Y, double Heading) Along(PointDef[] path, double distance)
    {
        var heading = 0.0;
        for (var i = 1; i < path.Length; i++)
        {
            double dx = path[i].X - path[i - 1].X, dy = path[i].Y - path[i - 1].Y, length = Math.Sqrt(dx * dx + dy * dy);
            if (length <= 0) continue;
            heading = Math.Atan2(dy, dx);
            if (distance < length) return (path[i - 1].X + dx * distance / length, path[i - 1].Y + dy * distance / length, heading);
            distance -= length;
        }
        return (path[^1].X, path[^1].Y, heading);
    }

    // the one being visited: whoever else speaks in the first scene at or after this stage stands where it sends you
    private static void Partners(StepDef step, int at, StoryContent content, StoryCast cast)
    {
        AreaDef? area = null;
        for (var i = at; i >= 0 && area is null; i--) area = step.Stages[i].At;
        area ??= step.Start;
        if (area is null) return;
        for (var i = at; i < step.Stages.Length; i++)
        {
            var stage = step.Stages[i];
            // another place comes first: that scene belongs there
            if (i > at && stage.At is not null) return;
            if (stage.Scenes.Length == 0) continue;
            foreach (var id in stage.Scenes)
                foreach (var line in content.Scene(id)?.Lines ?? [])
                {
                    if (line.Channel != "stem" || line.Speaker is Tammo or Tessa || cast.Figures.Count >= MaxFigures
                        || cast.Figures.Any(f => f.Speaker == line.Speaker)) continue;
                    cast.Figures.Add(new StoryFigure(line.Speaker, area.X, area.Y, cast.Figures.Count));
                }
            return;
        }
    }

    private static StoryPropKind? PropFor(string? signal) => signal?.Split(':')[0] switch
    {
        "pigeon" => StoryPropKind.Bird,
        "vault" => StoryPropKind.Safe,
        "panel" => StoryPropKind.Cabinet,
        "timing" => StoryPropKind.Crate,
        "bake" => StoryPropKind.Oven,
        "heist" => StoryPropKind.Lasers,
        "telling" => StoryPropKind.Ball,
        "padel" => StoryPropKind.Net,
        "egg" => StoryPropKind.Egg,
        "airgate" => StoryPropKind.Ring,
        _ => null,
    };
}
