using Gde.Game.Audio;
using Gde.Terrain;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>What the ground and the surroundings tell the sound.</summary>
public partial class Main
{
    private const double AroundEvery = 1;

    private (double Density, double Green, double Rural, double Open, double Water) _around = (0.6, 0.2, 0, 0.2, 1000);
    private double _aroundIn;

    private void ListenAround(double delta)
    {
        if ((_aroundIn -= delta) > 0) return;
        _aroundIn = AroundEvery;
        _around = GroundSound.Around(_session.World.Terrain!, FocusX, FocusY);
    }

    private static RoadSurface Road(GroundKind kind) => kind switch
    {
        GroundKind.Paving => RoadSurface.Cobbles,
        GroundKind.Unpaved => RoadSurface.Path,
        GroundKind.Grass => RoadSurface.Grass,
        _ => RoadSurface.Asphalt,
    };

    private VehicleSound MyEngine(Vehicle? mine) => new(EngineOf(mine?.Spec.Family), _speed, mine?.Spec.TopSpeed ?? 40, Driving().Throttle,
        // sideways speed is the tyres sliding
        mine is null ? 0 : Math.Clamp(Math.Sqrt(mine.DriftX * mine.DriftX + mine.DriftY * mine.DriftY) / 4, 0, 1),
        Road(_session.World.Terrain!.KindAt(FocusX, FocusY)),
        Horn: Held("vehicle_horn"), EngineOn: mine?.Spec.Family != VehicleFamily.Bicycle);
}
