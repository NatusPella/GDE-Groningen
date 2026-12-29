namespace Gde.Game.Craft;

public static class Compass
{
    /// <summary>Compass degrees (0 north, 90 east) of a world heading (0 east, y towards the south).</summary>
    public static int Degrees(double heading)
    {
        var d = (heading * 180 / Math.PI + 90) % 360;
        return (int)Math.Round(d < 0 ? d + 360 : d) % 360;
    }
}
