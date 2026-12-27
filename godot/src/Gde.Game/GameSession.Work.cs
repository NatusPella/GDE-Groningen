using Gde.Core;
using Gde.Kade;
using Gde.Police;
using Gde.Wardrobe;

namespace Gde.Game;

/// <summary>The work and the crimes beside the story: cash van, tuned mopeds, story outfits and the Kadedienst.</summary>
public sealed partial class GameSession
{
    public CashVanSystem CashVans { get; private set; } = null!;
    public KadeSystem Kade { get; private set; } = null!;

    private void AddWork()
    {
        Simulation.Add(CashVans = new CashVanSystem(Vehicles, Economy.Wallet, Police, () => Clock.Day) { Exempt = StoryWorld.IsMissionVehicle });
        Simulation.Add(new TunedMopedSystem(Vehicles));
        Simulation.Add(new StoryOutfitSystem(Story, Wardrobe));
        Simulation.Add(Kade = new KadeSystem(Vehicles, Economy.Wallet, KadeRoute.Load(Path.Combine(GameDirectory, "vaarnet.json")),
            [.. CraftData.Berths.Where(b => b.OnWater).Select(b => (b.X, b.Y))],
            (x, y) => World.Terrain!.IsWater(x, y), Economy.Career));
    }

    bool IPoliceSurroundings.IsWater(WorldPos where) => World.Terrain!.IsWater(where.X, where.Y);
    double IPoliceSurroundings.WaterLevel(WorldPos where) => World.WaterLevel(where.X, where.Y);
}
