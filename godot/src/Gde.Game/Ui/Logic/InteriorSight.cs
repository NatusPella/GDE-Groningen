namespace Gde.Ui;

/// <summary>
/// Looking in from the street (interiorsight.js): who is not seen through the door or a window is behind a wall and is not
/// drawn. Positions are in the frame of the door: u along the front, v into the building.
/// </summary>
public static class InteriorSight
{
    private const double Margin = 0.3;

    public static bool Through(IReadOnlyList<(double A, double B)> openings, double eyeU, double eyeV, double u, double v)
    {
        if (eyeV >= 0) return true;
        if (v <= eyeV) return false;
        var cross = eyeU + (u - eyeU) * ((0 - eyeV) / (v - eyeV));
        foreach (var (a, b) in openings)
            if (cross >= a - Margin && cross <= b + Margin) return true;
        return false;
    }
}
