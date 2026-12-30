using Gde.Aviation;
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
        // where the airliner is towed back to (#1988)
        if (data.Berths.FirstOrDefault(b => vehicles.Catalog[b.Vehicle].Heavy) is { } apron) vehicles.AirlinerStand = new(apron.X, apron.Y, apron.Heading);
        School = new FlightSchoolSystem(data, vehicles, world, wallet);
        Aviation = new AviationSystem([.. data.Strips.Select(s => new AirStrip(s.Id, s.X, s.Y, s.Heading, s.Length, s.Width)), Airfield.Runway], vehicles, world, wallet)
        {
            Excluded = School.Flies,
        };
        Duty = new FlightDutySystem(data.Strips, vehicles, wallet) { Busy = player => School.LessonOf(player) is not null, Aviation = Aviation };
        Balloons = new BalloonSystem(data.BalloonSites, world.GroundHeight, wallet);
        var field = data.Strips[0];
        // the winch at the start of the strip, the tower beside it
        Gliders = new GliderSystem(field.X - field.Length / 2, field.Y, world.GroundHeight, wallet);
        Pigeons = new PigeonSystem();
        Atc = new AtcSystem(field.X, field.Y - 40, wallet);
    }

    public CraftData Data { get; }
    public VehicleSystem Vehicles { get; }
    public AirfieldWorld World { get; }
    public BerthSystem Berths { get; }
    public FlightSchoolSystem School { get; }
    public BalloonSystem Balloons { get; }
    public FlightDutySystem Duty { get; }
    public AviationSystem Aviation { get; }
    public GliderSystem Gliders { get; }
    public PigeonSystem Pigeons { get; }
    public AtcSystem Atc { get; }

    public static CraftModule AddTo(Simulation simulation, CraftData data, VehicleSystem vehicles, AirfieldWorld world, IWallet? wallet = null)
    {
        var module = new CraftModule(data, vehicles, world, wallet);
        simulation.Add(module.Berths);
        simulation.Add(module.School);
        simulation.Add(module.Duty);
        simulation.Add(module.Balloons);
        simulation.Add(module.Gliders);
        simulation.Add(module.Pigeons);
        simulation.Add(module.Atc);
        simulation.Add(module.Aviation);
        return module;
    }
}
