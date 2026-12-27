namespace Gde.CityLife;

/// <summary>
/// How much of the street is simulated on a graphics level (game/js/qualityladder.js ACTOR_CAPS: Laag 22 cars and
/// 26 walkers against 35 and 40). Level 0 is Laag. Only the computer that simulates uses it for the traffic and
/// the walkers, so a guest sees the same street whatever their own level is.
/// </summary>
public static class SimulationLoad
{
    public static double Share(int level) => level switch { <= 0 => 0.64, 1 => 0.85, _ => 1 };
}
