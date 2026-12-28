using Gde.Breakables;
using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>A walker who comes for a bite or a drink takes a free terrace chair (terraceseats.js).</summary>
public sealed partial class PedestrianSystem
{
    private const double ChairReach = 22;
    private readonly List<Prop> _chairs = [];
    // the chair somebody walks to or sits on; nobody else takes it meanwhile
    private (double X, double Y, double Heading)?[] _chair = [];

    private bool TakeChair(int i, SimContext context)
    {
        var hour = Rhythm.Normalise(_environment.Hour);
        if (Props is null || hour is < 11 or >= 23 || _environment.Wetness > 0.2) return false;
        _chairs.Clear();
        Props.Chairs(_x[i], _y[i], ChairReach, _chairs);
        var best = double.MaxValue;
        foreach (var chair in _chairs)
        {
            var d = Sq(chair.X - _x[i]) + Sq(chair.Y - _y[i]);
            if (d >= best || Taken(chair.X, chair.Y)) continue;
            // the sitter looks along the model's x axis, away from the back rest
            (best, _chair[i]) = (d, (chair.X, chair.Y, Math.Atan2(chair.Hy, chair.Hx)));
        }
        if (_chair[i] is null) return false;
        (_mood[i], _pose[i]) = (Mood.Walk, Pose.None);
        return true;
    }

    private bool Taken(double x, double y)
    {
        for (var j = 0; j < _high; j++)
            if (_alive[j] && _chair[j] is { } c && Sq(c.X - x) + Sq(c.Y - y) < 0.04) return true;
        return false;
    }

    // the last metres leave the route and ignore the furniture: the chair itself would push the sitter away
    private void ToChair(int i, double speed, double dt, SimContext context)
    {
        var chair = _chair[i]!.Value;
        double dx = chair.X - _x[i], dy = chair.Y - _y[i];
        var d = Math.Sqrt(dx * dx + dy * dy);
        var step = speed * dt;
        if (d <= step)
        {
            (_x[i], _y[i], _heading[i]) = (chair.X, chair.Y, chair.Heading);
            Stand(i, Pose.Sit, 40 + context.Random.NextDouble() * 80, context);
            return;
        }
        _x[i] += dx / d * step;
        _y[i] += dy / d * step;
        (_speed[i], _heading[i]) = (speed, Math.Atan2(dy, dx));
    }
}
