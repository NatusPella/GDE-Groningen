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
    public SailingJobSystem Sailing { get; private set; } = null!;

    /// <summary>The day of play that the books and daily limits run on; sleeping does not move it.</summary>
    public int PlayedDay => Gde.Economy.EconomyMath.PlayedDay(Simulation.TickCount);

    private void AddWork()
    {
        Simulation.Add(CashVans = new CashVanSystem(Vehicles, Economy.Wallet, Police) { Exempt = StoryWorld.IsMissionVehicle });
        Simulation.Add(new TunedMopedSystem(Vehicles));
        Simulation.Add(new StoryOutfitSystem(Story, Wardrobe));
        Simulation.Add(Kade = new KadeSystem(Vehicles, Economy.Wallet, KadeRoute.Load(Path.Combine(GameDirectory, "vaarnet.json")),
            [.. CraftData.Berths.Where(b => b.OnWater).Select(b => (b.X, b.Y)), .. SailingJobSystem.Quays.Concat(SailingJobSystem.Ports).Select(p => (p.X, p.Y))],
            (x, y) => World.Terrain!.IsWater(x, y), Economy.Career));
        Simulation.Add(new Gde.Business.ContestSystem(Economy.Wallet));
        Simulation.Add(new Gde.Transit.PleasureBoatSystem(Vehicles, new Gde.Transit.PleasureRoutes(File.ReadAllText(Path.Combine(GameDirectory, "vaarnet.json")))));
        Simulation.Add(Sailing = new SailingJobSystem(Vehicles, Economy.Wallet, () => Clock.Day, Economy.Career));
    }

    bool IPoliceSurroundings.IsWater(WorldPos where) => World.Terrain!.IsWater(where.X, where.Y);
    double IPoliceSurroundings.WaterLevel(WorldPos where) => World.WaterLevel(where.X, where.Y);
}
