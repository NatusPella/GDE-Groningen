namespace Gde.Game.Map;

/// <summary>
/// Headings on the map. The map has x to the right and y (south) down, and the arrow points right at angle 0, so
/// a heading of the simulation (0 is east, towards positive y) is the screen angle itself. The camera and the
/// models of the game count the other way: 0 looks along positive y.
/// </summary>
public static class MapHeading
{
    public static float Screen(double heading, float mapRotation) => (float)heading + mapRotation;

    /// <summary>A model or camera angle (0 is along positive y) as a heading of the simulation.</summary>
    public static double OfModel(double angle) => Math.PI / 2 - angle;
}
