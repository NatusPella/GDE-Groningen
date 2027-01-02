using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Police;
using Gde.Vehicles;

namespace Gde.Story;

/// <summary>The story with everything it needs to be played, wired in one call.</summary>
public sealed record StoryModule(StorySystem Story, StoryWorld World, StoryContent Content)
{
    public required StoryGroups Groups { get; init; }
    public SideSightings Sightings { get; init; } = null!;
    public SideFollowUps FollowUps { get; init; } = null!;
    public StoryFacts Facts { get; init; } = null!;

    /// <summary>Add after the economy, the clock, the vehicles and the police.</summary>
    /// <param name="dataDirectory">The data-src directory.</param>
    public static StoryModule AddTo(Simulation simulation, string dataDirectory, EconomyModule economy, PoliceSystem police, VehicleSystem vehicles)
    {
        var content = StoryContent.Load(Path.Combine(dataDirectory, "story"));
        var clock = simulation.Clock ?? throw new InvalidOperationException("the story needs the clock");
        var facts = new StoryFacts(economy.Catalog, economy.Garage, clock, police, vehicles);
        var story = new StorySystem(content, economy.Wallet, facts);
        var groups = new StoryGroups(story);
        story.Together = groups.Together;
        story.StageClock = (hour, onlyIfDay, run, context) =>
        {
            var night = clock.Hour >= StoryFacts.NightFrom || clock.Hour < StoryFacts.NightUntil;
            if (run.Members.Count == 0) return;
            // the clock is everybody's: it only moves when the whole session is on this mission (ADR 0069, no host
            // rights); otherwise the group of the mission sees that hour and the others do not
            var players = context.Players;
            for (var i = 0; i < players.Count; i++)
                if (players[i].Connected && !run.Members.Contains(players[i].Id))
                {
                    if (!onlyIfDay || !night) groups.ShowHour(run.Members[0], hour, clock.Hour);
                    return;
                }
            groups.ShowWorldHour(run.Members[0]);
            if (!onlyIfDay || !night) (clock as ClockSystem)?.StageHour(hour);
        };
        var world = new StoryWorld(story, StoryWorldData.Load(dataDirectory), vehicles) { Sides = SideStories.Load(dataDirectory) };
        // first: a newcomer has a group before the story asks who may be invited
        simulation.Add(groups);
        simulation.Add(story);
        simulation.Add(new PaceSystem(economy.Wallet));
        simulation.Add(world);
        world.Wire();
        world.Heist = new HeistSystem(story, vehicles);
        simulation.Add(world.Heist);
        vehicles.Reserved = (player, vehicle) => world.Reserved(vehicle.Id, player);
        // the first drive of the story may be skipped (#2015): to the market it goes, and nowhere else
        vehicles.SkipTarget = player => story.ActivityOf(player) is { Step.Id: "h1-vismarkt", Stage: 0, Current.At: { } at } ? new WorldPos(at.X, at.Y) : null;
        // the stage must not ask money of somebody who has none: that story could never go on
        economy.Garage.PaintFree = story.WaitsForRespray;
        var sightings = new SideSightings(world.Sides, content);
        simulation.Add(sightings);
        var followUps = new SideFollowUps(world.Sides, content);
        simulation.Add(followUps);
        return new StoryModule(story, world, content) { Groups = groups, Sightings = sightings, FollowUps = followUps, Facts = facts };
    }
}
