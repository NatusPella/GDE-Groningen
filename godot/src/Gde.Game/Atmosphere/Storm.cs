namespace Gde.Game.Atmosphere;

/// <summary>Lightning strikes and their flicker (game/js/weatherlook.js). Only picture and sound, so local.</summary>
public sealed class Storm(int seed = 1)
{
    private readonly Random _random = new(seed);
    private double _next = 3, _age = 10;
    private int _flashes;

    /// <summary>Steps the storm; returns the thunder delay in seconds when lightning strikes now.</summary>
    public double? Step(double delta, double rain)
    {
        _age += delta;
        if (rain < 0.75)
        {
            _next = Math.Max(_next, 3);
            return null;
        }
        if ((_next -= delta) > 0) return null;
        var distance = 250 + _random.NextDouble() * 3000;
        (_age, _flashes) = (0, 1 + _random.Next(3));
        _next = 6 + _random.NextDouble() * 18 * (1.4 - rain);
        return Math.Clamp(distance / 343, 0.3, 7);
    }

    /// <summary>Flash brightness 0..1 right now.</summary>
    public float Flash
    {
        get
        {
            const double step = 0.16;
            var i = (int)(_age / step);
            if (i >= _flashes) return 0;
            var a = (_age - i * step) / step;
            return a < 0.3 ? 1 : (float)(Math.Max(0, 1 - (a - 0.3) / 0.7) * 0.6);
        }
    }
}
