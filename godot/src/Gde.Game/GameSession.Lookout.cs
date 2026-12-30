using Gde.Places;

namespace Gde.Game;

/// <summary>The viewpoints.</summary>
public sealed partial class GameSession
{
    public LookoutSystem Lookouts { get; private set; } = null!;

    private void AddLookouts(string dataDirectory)
    {
        Lookouts = new LookoutSystem(ViewpointData.Parse(File.ReadAllText(Path.Combine(dataDirectory, "places", "viewpoints.json"))),
            (x, y) => World.Terrain!.TerrainHeight(x, y), Economy.Wallet);
        Simulation.Add(Lookouts);
    }
}
