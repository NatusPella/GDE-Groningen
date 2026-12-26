using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game.Craft;

/// <summary>Wires the craft systems into a simulation. The vehicle system must already be added and use <see cref="World"/>.</summary>
public sealed class CraftModule
{
    private CraftModule(CraftData data, VehicleSystem vehicles, AirfieldWorld world, IWallet? wallet)
    {
        (Data, Vehicles, World) = (data, vehicles, world);
        Berths = new BerthSystem(data.Berths, vehicles, world);
        School = new FlightSchoolSystem(data, vehicles, world, wallet);
        Balloons = new BalloonSystem(data.BalloonSites, world.GroundHeight, wallet);
    }

    public CraftData Data { get; }
    public VehicleSystem Vehicles { get; }
    public AirfieldWorld World { get; }
    public BerthSystem Berths { get; }
    public FlightSchoolSystem School { get; }
    public BalloonSystem Balloons { get; }

    public static CraftModule AddTo(Simulation simulation, CraftData data, VehicleSystem vehicles, AirfieldWorld world, IWallet? wallet = null)
    {
        var module = new CraftModule(data, vehicles, world, wallet);
        simulation.Add(module.Berths);
        simulation.Add(module.School);
        simulation.Add(module.Balloons);
        return module;
    }
}
