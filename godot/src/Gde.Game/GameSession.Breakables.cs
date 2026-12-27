using Gde.Breakables;

namespace Gde.Game;

/// <summary>Street furniture that falls when it is hit; the same for every player.</summary>
public sealed partial class GameSession
{
    public BreakableSystem Breakables { get; private set; } = null!;

    private void AddBreakables() => Simulation.Add(Breakables = new BreakableSystem(Vehicles, new PropField()));

    /// <summary>The baked tiles the furniture stands in; without them nothing can be knocked over.</summary>
    public void UseProps(string bakedDirectory) => Breakables.Field.Open(bakedDirectory);
}
