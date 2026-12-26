using Gde.Core;

namespace Gde.SideJobs;

public static class SideJobsModule
{
    /// <summary>
    /// Register after the economy, so a shift exists before this system reads its events. Wiring in the game:
    /// SideJobData.Load(data-src/sidejobs); world = GraphSideJobWorld(graph, clock hour, rain, economy job level);
    /// payMultiplier = catalog.Rules.Jobs.PayMultiplier. E at SpotAt() sends StartJobCommand unless Closed();
    /// J/N sends AnswerJobCommand; in a shift Describe() feeds markers and HUD, E sends SideJobAct (SideJobHelp for a
    /// helper), up/down SideJobAdjust. SideJobVehicleRequested/Released spawn and remove the vehicle. When a mission
    /// (not a story errand, which counts these jobs) starts, send StopJobCommand for its players.
    /// </summary>
    public static SideJobSystem AddTo(Simulation simulation, SideJobData data, ISideJobWorld world, double payMultiplier)
    {
        var system = new SideJobSystem(data, world, payMultiplier, simulation.Enqueue);
        simulation.Add(system);
        return system;
    }
}
