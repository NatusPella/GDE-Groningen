namespace Gde.Game.Nature;

/// <summary>The few walkers closest to the camera: those the grass has a slot to bend for.</summary>
public static class NearWalkers
{
    public const double Reach = 30;

    /// <summary>Puts a walker in the list when it is near enough, nearest first.</summary>
    /// <returns>How many the list holds now.</returns>
    public static int Add(Span<(double X, double Y, double Far)> list, int count, double x, double y, double focusX, double focusY)
    {
        var far = (x - focusX) * (x - focusX) + (y - focusY) * (y - focusY);
        if (far > Reach * Reach) return count;
        var i = count;
        while (i > 0 && list[i - 1].Far > far) i--;
        if (i >= list.Length) return count;
        var kept = Math.Min(count + 1, list.Length);
        for (var k = kept - 1; k > i; k--) list[k] = list[k - 1];
        list[i] = (x, y, far);
        return kept;
    }
}
