using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Police;
using Gde.Vehicles;

namespace Gde.Story;

/// <summary>The story with everything it needs to be played, wired in one call.</summary>
public sealed record StoryModule(StorySystem Story, StoryWorld World, StoryContent Content)
{
    public SideSightings Sightings { get; init; } = null!;

    /// <summary>Add after the economy, the clock, the vehicles and the police.</summary>
    /// <param name="dataDirectory">The data-src directory.</param>
    public static StoryModule AddTo(Simulation simulation, string dataDirectory, EconomyModule economy, PoliceSystem police, VehicleSystem vehicles)
    {
        var content = StoryContent.Load(Path.Combine(dataDirectory, "story"));
        var clock = simulation.Clock ?? throw new InvalidOperationException("the story needs the clock");
        var story = new StorySystem(content, economy.Wallet, new StoryFacts(economy.Catalog, economy.Garage, clock, police, vehicles));
        story.StageClock = (hour, onlyIfDay, run, context) =>
        {
            // the clock is everybody's: it only moves when the whole session is on this mission (ADR 0069, no host rights)
            var players = context.Players;
            for (var i = 0; i < players.Count; i++)
                if (players[i].Connected && !run.Members.Contains(players[i].Id)) return;
            var night = clock.Hour >= StoryFacts.NightFrom || clock.Hour < StoryFacts.NightUntil;
            if (!onlyIfDay || !night) (clock as ClockSystem)?.StageHour(hour);
        };
        var world = new StoryWorld(story, StoryWorldData.Load(dataDirectory), vehicles) { Sides = SideStories.Load(dataDirectory) };
        simulation.Add(story);
        simulation.Add(world);
        world.Wire();
        world.Heist = new HeistSystem(story, vehicles);
        simulation.Add(world.Heist);
        var sightings = new SideSightings(world.Sides, content);
        simulation.Add(sightings);
        return new StoryModule(story, world, content) { Sightings = sightings };
    }
}
