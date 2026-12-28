using Gde.Core;
using Gde.Progress;

namespace Gde.Game;

/// <summary>The story gate over worlds and vehicles (game/js/unlockgate.js) wired to the systems it closes.</summary>
public sealed partial class GameSession
{
    public StoryGate Gate { get; private set; } = null!;

    private void AddStoryGate(string dataDirectory)
    {
        var data = UnlockData.Parse(File.ReadAllText(Path.Combine(dataDirectory, "progress", "unlock.json")));
        Gate = new StoryGate(data, step => StoryContent.Steps[StoryContent.IndexOf(step)].Order)
        {
            Reached = ReachedInStory,
            Begun = BegunWorld,
            AllOpen = () => Cheating.AllOpen,
            EarlyFrom = StoryContent.Steps[StoryContent.IndexOf("M03")].Order,
            // or a story step that asks for a shift in a world that opens later could never be done
            Trial = (player, job) => Story.StepAsks(player, "sidejob:" + job),
        };
        Economy.Career.EarlyScale = (player, trade) => trade == "landbouw" && !Gate.Naturally(player, "landbouw") ? 0.75 : 1;
        Simulation.Add(Gate);
        Economy.Jobs.Locked = Gate.Job;
        SideJobs.Locked = Gate.Job;
        Activities.Locked = Gate.Activity;
        Football.Locked = player => Gate.Locked(player, "voetbal");
        Business.Premises.Locked = player => Gate.Locked(player, "bezit");
        Business.Wagons.Locked = player => Gate.Locked(player, "snackwagen");
        var heli = Heli = new Gde.Aviation.HeliRunSystem(Vehicles, World.GroundHeight)
        {
            Step = player => Story.CurrentStep(player)?.Id,
            // the balloon hunt is free for whoever finds the pad; the aerial work is a job of the trade
            Locked = player => Gde.Aviation.HeliPlan.VariantOf(Story.CurrentStep(player)?.Id) == Gde.Aviation.HeliPlan.Tour
                ? null : Gate.Locked(player, "lucht"),
        };
        Simulation.Add(heli);
    }

    public Gde.Aviation.HeliRunSystem Heli { get; private set; } = null!;

    // the furthest step passed or in hand; side stories do not move the story on
    private int ReachedInStory(PlayerId player)
    {
        var reached = Story.CurrentStep(player)?.Order ?? 0;
        var steps = StoryContent.Steps;
        for (var i = 0; i < steps.Length; i++)
            // Beppe's soup and the polder round her house moved behind 'Even pinnen' (#1597): an older save played them
            // before it, and that says nothing about how far it got
            if (steps[i] is { Side: false, Id: not ("N3" or "h1x-verken") } step && step.Order > reached && Story.IsDone(player, step.Id)) reached = step.Order;
        return reached;
    }

    private bool BegunWorld(PlayerId player, string world)
    {
        if (Economy.Career.Xp(player, world) > 0) return true;
        foreach (var (activity, of) in Gate.Data.Activities)
            if (of == world && Activities.Record(player, activity) is { Runs: > 0 }) return true;
        return false;
    }
}
