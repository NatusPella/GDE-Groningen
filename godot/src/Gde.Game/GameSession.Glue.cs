using Gde.Core;
using Gde.Economy;
using Gde.SideJobs;
using Gde.Story;

namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>What one system asks of another and neither can do itself.</summary>
    private sealed class Glue(GameSession session) : ISystem
    {
        private readonly Dictionary<int, EntityId> _jobVehicles = [];

        public string Key => "game.glue";

        public void Tick(SimContext context) { }

        public void On(IEvent happened, SimContext context)
        {
            switch (happened)
            {
                case SideJobVehicleRequested request when session.VehicleCatalog.All.Any(v => v.Id == request.Model):
                    _jobVehicles[request.Shift] = session.Vehicles.Spawn(request.Model, request.Where.X, request.Where.Y, 0).Id;
                    break;
                case SideJobVehicleReleased released when _jobVehicles.Remove(released.Shift, out var vehicle):
                    session.Vehicles.Remove(vehicle);
                    break;
                // a mission ends a side job; a story errand counts them, so it does not
                case StageStarted stage when session.Story.MissionOf(stage.Player) is not null && session.Economy.Jobs.CurrentShift(stage.Player) is not null:
                    session.Simulation.Enqueue(new StopJobCommand(stage.Player));
                    break;
            }
        }
    }
}
