using Gde.Traffic;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>The vehicles as people on foot see them.</summary>
public sealed partial class GameSession
{
    int Gde.Pedestrians.IPedestrianObstacles.CopyTo(Span<Gde.Pedestrians.Obstacle> buffer)
    {
        var count = 0;
        var own = Vehicles.Vehicles;
        for (var i = 0; i < own.Count && count < buffer.Length; i++)
        {
            var v = own[i];
            if (v.Spec.Family == VehicleFamily.Boat || !v.OnGround) continue;
            buffer[count++] = new(v.X, v.Y, v.Heading, v.Speed, v.Spec.Length / 2, v.Spec.Radius, v.Input.Horn, false, Hits: true);
        }
        foreach (var car in Traffic.Vehicles)
            if (car.Kind == VehicleKind.Car && count < buffer.Length)
                buffer[count++] = new(car.Position.X, car.Position.Y, car.Heading, car.Speed, 2.1, 0.9, false, false);
        return count;
    }
}
