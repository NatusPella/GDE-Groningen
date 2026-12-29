using Gde.World;

namespace Gde.Atlas;

/// <summary>The cone on the minimap of where a police unit looks (police/zichtkegel.js).</summary>
public static class SightCones
{
    /// <summary>Half the angle of view: 40 degrees to each side.</summary>
    public const double Half = 40 * Math.PI / 180;
    private const int Steps = 5;
    /// <summary>The unit itself and the arc.</summary>
    public const int Points = Steps + 2;

    /// <summary>Writes the outline in world metres; heading in radians, 0 east. False for a unit that sees nothing.</summary>
    public static bool Outline(double x, double y, double heading, double range, Span<Point> into)
    {
        if (into.Length < Points || !(range > 0) || !double.IsFinite(x) || !double.IsFinite(y) || !double.IsFinite(heading)) return false;
        into[0] = new Point(x, y);
        for (var i = 0; i <= Steps; i++)
        {
            var angle = heading - Half + 2 * Half * i / Steps;
            into[i + 1] = new Point(x + Math.Cos(angle) * range, y + Math.Sin(angle) * range);
        }
        return true;
    }
}
