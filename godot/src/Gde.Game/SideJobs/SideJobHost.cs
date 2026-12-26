using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.SideJobs;
using Gde.Vehicles;

namespace Gde.Game.SideJobs;

/// <summary>
/// The authoritative side of the job vehicles: places the vehicle a shift asks for, takes it away once everybody
/// got out, and ends the shift of who starts a mission. Runs in the simulation, not in the presentation.
/// </summary>
public sealed class SideJobHost(VehicleSystem vehicles, SideJobSystem jobs, Action<ICommand> enqueue, Func<PlayerId, bool> onMission) : ISystem
{
    private const double ParkOffset = 2.5;

    private readonly List<(int Shift, EntityId Vehicle)> _placed = [];
    private readonly List<EntityId> _leaving = [];

    public string Key => "sidejobs.host";

    /// <summary>Registers the job rules and this host; call after the economy and the vehicles are in the simulation.</summary>
    public static SideJobSystem AddTo(Simulation simulation, EconomyModule economy, VehicleSystem vehicles, string dataDirectory,
        ISideJobWorld world, Func<PlayerId, bool>? onMission = null)
    {
        var jobs = SideJobsModule.AddTo(simulation, SideJobData.Load(Path.Combine(dataDirectory, "sidejobs")), world, economy.Catalog.Rules.Jobs.PayMultiplier);
        simulation.Add(new SideJobHost(vehicles, jobs, simulation.Enqueue, onMission ?? (_ => false)));
        return jobs;
    }

    public EntityId? VehicleOf(int shift)
    {
        foreach (var (s, vehicle) in _placed)
            if (s == shift) return vehicle;
        return null;
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case SideJobVehicleRequested r:
                // beside the start spot, not on top of who stands there; a boat has to stay on its water
                var offset = vehicles.Catalog[r.Model].Family == VehicleFamily.Boat ? 0 : ParkOffset;
                _placed.Add((r.Shift, vehicles.Spawn(r.Model, r.Where.X + offset, r.Where.Y).Id));
                break;
            case SideJobVehicleReleased r:
                for (var i = _placed.Count - 1; i >= 0; i--)
                    if (_placed[i].Shift == r.Shift)
                    {
                        _leaving.Add(_placed[i].Vehicle);
                        _placed.RemoveAt(i);
                    }
                break;
        }
    }

    public void Tick(SimContext context)
    {
        for (var i = _leaving.Count - 1; i >= 0; i--)
        {
            if (vehicles.Find(_leaving[i]) is { } v && Occupied(v)) continue;
            vehicles.Remove(_leaving[i]);
            _leaving.RemoveAt(i);
        }
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (jobs.ContextOf(players[i].Id) is not null && onMission(players[i].Id)) enqueue(new StopJobCommand(players[i].Id));
    }

    private static bool Occupied(Vehicle v)
    {
        foreach (var seat in v.Occupants)
            if (seat is not null) return true;
        return false;
    }

    public JsonNode Save()
    {
        var list = new JsonArray();
        foreach (var (_, vehicle) in _placed) list.Add(vehicle.Value);
        foreach (var vehicle in _leaving) list.Add(vehicle.Value);
        return new JsonObject { ["vehicles"] = list };
    }

    // running shifts are not saved, so their vehicles go as soon as they are empty
    public void Load(JsonNode data)
    {
        _placed.Clear();
        _leaving.Clear();
        if (data["vehicles"] is not JsonArray list) return;
        foreach (var id in list)
            if (id is not null) _leaving.Add(new EntityId(id.GetValue<long>()));
    }
}
