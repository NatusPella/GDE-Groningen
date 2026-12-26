namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>
    /// What <see cref="Step"/> does beside stepping the simulation: the networks, walls and terrain follow
    /// the players. A host session steps the simulation itself, so it needs this after every step.
    /// </summary>
    public void Follow()
    {
        Stream();
        StreamTerrain();
    }
}
