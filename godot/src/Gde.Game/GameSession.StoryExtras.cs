using Gde.Places;
using Gde.Story;

namespace Gde.Game;

/// <summary>The story's ride to Drachten, the edge of the world and Jelle's offers.</summary>
public sealed partial class GameSession
{
    public DrachtenRide Drachten { get; private set; } = null!;
    public JelleOffers Jelle { get; private set; } = null!;
    public EdgeSystem Edge { get; private set; } = null!;

    private void AddStoryExtras()
    {
        StoryWorld.Ground = World.Terrain!.TerrainHeight;
        StoryWorld.Water = World.Terrain!.IsWater;
        Drachten = new DrachtenRide(Vehicles, Economy.Wallet, player => Police.Status(player).Stars);
        var index = Path.Combine(WorldDirectory, "index.json");
        Edge = new EdgeSystem(File.Exists(index) ? WorldEdge.Parse(File.ReadAllText(index)) : new WorldEdge([], []), Vehicles);
        Simulation.Add(Drachten);
        Simulation.Add(Edge);
        Simulation.Add(Jelle = new JelleOffers(Story));
        Business.Wagons.Act = player => Story.CurrentStep(player)?.Act ?? 0;
    }
}
