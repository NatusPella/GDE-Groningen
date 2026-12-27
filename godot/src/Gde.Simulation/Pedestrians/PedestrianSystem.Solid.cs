using Gde.Moves;

namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private readonly Solid[] _solids = new Solid[320];

    /// <summary>Nobody stands in a vehicle, moving or parked. Seated scenes and people on the ground stay put.</summary>
    private void LeaveVehicles()
    {
        var count = 0;
        for (var v = 0; v < _vehicleCount; v++)
        {
            ref readonly var car = ref _vehicles[v];
            if (car.Hits && Math.Abs(car.Speed) >= HitMinSpeed) continue;
            _solids[count++] = new Solid(car.X, car.Y, car.Heading, car.HalfLength, car.HalfWidth, double.MinValue, double.MaxValue);
        }
        var solids = _solids.AsSpan(0, count);
        for (var i = 0; i < _high; i++)
            if (_alive[i] && !Fixed(i))
                OnFoot.PushOut(ref _x[i], ref _y[i], 0, solids, around: 0.08);
    }
}
