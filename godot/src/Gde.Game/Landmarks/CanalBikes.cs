using Gde.Game.VehicleModels;

namespace Gde.Game.Landmarks;

/// <summary>The bicycles left along the canal across from the museum.</summary>
internal static class CanalBikes
{
    private const double Line = 762.15, Step = 0.75;

    public static ParkedBikes.Parked[] All(Func<double, double, double, double> ground) =>
    [
        .. new[] { (38.0, 52.0), (69.0, 84.0) }.SelectMany(span => Enumerable.Range(0, (int)Math.Ceiling((span.Item2 - span.Item1) / Step))
            .Select(i => span.Item1 + i * Step))
            .Select(x => ParkedBikes.Parked.Standing(Gde.Breakables.Prop.KeyOf(Gde.World.InstanceKind.Bike, x, Line), x, Line, ground(x, Line, 1), Math.PI / 2)),
    ];
}
