using Gde.Core;
using Gde.Economy;
using Gde.Police;
using Gde.Vehicles;

namespace Gde.Story;

/// <summary>The story with everything it needs to be played, wired in one call.</summary>
public sealed record StoryModule(StorySystem Story, StoryWorld World, StoryContent Content)
{
    /// <summary>Add after the economy, the clock, the vehicles and the police.</summary>
    /// <param name="dataDirectory">The data-src directory.</param>
    public static StoryModule AddTo(Simulation simulation, string dataDirectory, EconomyModule economy, PoliceSystem police, VehicleSystem vehicles)
    {
        var content = StoryContent.Load(Path.Combine(dataDirectory, "story"));
        var clock = simulation.Clock ?? throw new InvalidOperationException("the story needs the clock");
        var story = new StorySystem(content, economy.Wallet, new StoryFacts(economy.Catalog, economy.Garage, clock, police));
        var world = new StoryWorld(story, StoryWorldData.Load(dataDirectory), vehicles) { Sides = SideStories.Load(dataDirectory) };
        simulation.Add(story);
        simulation.Add(world);
        world.Heist = new HeistSystem(story, vehicles);
        simulation.Add(world.Heist);
        return new StoryModule(story, world, content);
    }
}
