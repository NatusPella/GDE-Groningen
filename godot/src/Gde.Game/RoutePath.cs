namespace Gde.Game;

/// <summary>Distance along the baked route to a world position, in double precision.</summary>
public sealed class RoutePath
{
    private readonly List<double[]> _points;
    private readonly double[] _lengths;

    public RoutePath(List<double[]> points)
    {
        _points = points;
        _lengths = new double[points.Count];
        for (var i = 1; i < points.Count; i++)
            _lengths[i] = _lengths[i - 1] + Math.Sqrt(Math.Pow(points[i][0] - points[i - 1][0], 2) + Math.Pow(points[i][1] - points[i - 1][1], 2));
    }

    public double Length => _lengths[^1];

    public (double X, double Y) At(double distance)
    {
        distance = Math.Clamp(distance % Length, 0, Length);
        var i = Array.BinarySearch(_lengths, distance);
        if (i < 0) i = ~i;
        i = Math.Clamp(i, 1, _points.Count - 1);
        var span = Math.Max(_lengths[i] - _lengths[i - 1], 1e-6);
        var t = (distance - _lengths[i - 1]) / span;
        return (_points[i - 1][0] + (_points[i][0] - _points[i - 1][0]) * t, _points[i - 1][1] + (_points[i][1] - _points[i - 1][1]) * t);
    }
}
