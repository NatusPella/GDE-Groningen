namespace Gde.Game;

/// <summary>
/// Where a new game begins (game/js/home.js): on foot just outside the lobby of the flat in Paddepoel, the Escapade in
/// the private garage. World metres; angles are those of the simulation (0 is east, counter clockwise).
/// </summary>
internal static class HomeStart
{
    /// <summary>The front door of the flat.</summary>
    public const double DoorX = -1285.8, DoorY = -1067.5;

    /// <summary>
    /// The lobby door itself, on the wall of the tower behind that spot (home.js lobby), and the direction it faces.
    /// </summary>
    public const double LobbyX = Gde.Economy.Tower.LobbyX, LobbyY = Gde.Economy.Tower.LobbyY, LobbyNx = 0.4902, LobbyNy = 0.8716;

    public const double WalkX = -1286.46, WalkY = -1065.23, WalkAngle = 2.2;

    // in its own bay of the private garage, straight behind the door (home.js)
    public static double CarX => Gde.Vehicles.HomeGaragePlan.HeroBay.X;
    public static double CarY => Gde.Vehicles.HomeGaragePlan.HeroBay.Y;
    public static double CarAngle => Gde.Vehicles.HomeGaragePlan.HeroBay.Heading;
}
