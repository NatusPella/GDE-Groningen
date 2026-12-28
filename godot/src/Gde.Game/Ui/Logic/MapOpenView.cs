namespace Gde.Ui;

/// <summary>
/// Where the map opens (game/js/mapopenview.js): with yourself and your goal in view, inside the bands the search and the
/// keys cover. Pure; scale is pixels per metre.
/// </summary>
public static class MapOpenView
{
    private const double BandTop = 110, BandBottom = 90, Air = 56;

    public static (double X, double Y, double Scale) Fit(
        double meX, double meY, double goalX, double goalY, double width, double height, double scale, double minScale)
    {
        var free = height - BandTop - BandBottom;
        var across = Math.Max(Math.Abs(goalX - meX), 1);
        var along = Math.Max(Math.Abs(goalY - meY), 1);
        var fit = Math.Min(Math.Max(1, width - 2 * Air) / across, Math.Max(1, free - 2 * Air) / along);
        var chosen = Math.Max(minScale, Math.Min(scale, fit));
        // the middle of the free band sits below the middle of the screen; y grows downwards on the screen too
        return ((meX + goalX) / 2, (meY + goalY) / 2 - (BandTop - BandBottom) / 2 / chosen, chosen);
    }
}
