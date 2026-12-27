namespace Gde.Game;

/// <summary>
/// Where a new game begins (game/js/home.js): on foot just outside the lobby of the flat in Paddepoel, the Escapade in
/// front of it. World metres; angles are those of the simulation (0 is east, counter clockwise).
/// </summary>
internal static class HomeStart
{
    /// <summary>The front door of the flat.</summary>
    public const double DoorX = -1285.8, DoorY = -1067.5;

    public const double WalkX = -1286.46, WalkY = -1065.23, WalkAngle = 2.2;

    // before the garage door, nose away from it
    public const double CarX = -1288.2, CarY = -1061.84, CarAngle = -0.31;
}
