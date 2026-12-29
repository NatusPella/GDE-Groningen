using Gde.Core;
using Gde.Countryside;
using Gde.Services;
using Gde.Traffic;
using Gde.Transit;
using Gde.Vehicles;
using Gde.Wardrobe;

namespace Gde.Progress;

// What other systems announce anyway, and what is watched in the surroundings.
public sealed partial class ProgressSystem
{
    private static readonly WorldPos Martini = new(213.81, 9.9);
    /// <summary>The front door side of the UMCG; a landing around it is on its deck.</summary>
    private static readonly WorldPos Hospital = new(745.24, -281.71);
    /// <summary>The middle of the roof of the flat the story starts in.</summary>
    private static readonly WorldPos HomeRoof = new(-1288, -1083.6);
    private const double CanalRing = 800, HospitalReach = 300, RoofReach = 25;
    private const double NearMissWindow = 9, BalloonGold = 90, RaceSeconds = 3, CrossingSeconds = 6, StormSeconds = 30, TripMetres = 500;

    private void Source(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case NearMiss e:
                var state = Get(e.Player);
                var now = context.Tick * context.Delta;
                state.Streak = now - state.LastNearMiss <= NearMissWindow ? state.Streak + 1 : 1;
                state.LastNearMiss = now;
                Add(e.Player, "nearMiss", 1, context);
                Max(e.Player, "nearMissReeks", state.Streak, context);
                break;
            case StreetSceneWitnessed e: Find(e.Player, "straatscenes", e.Kind, context); break;
            case CityEventVisited e: Find(e.Player, "wereldleven", e.Id, context); break;
            case AnimalDiscovered e: Find(e.Player, "dierenboek", e.Kind == AnimalKind.RedCow ? nameof(AnimalKind.Cow) : e.Kind.ToString(), context); break;
            case Gde.Wildlife.WildlifeSeen e: Find(e.Player, "dierenboek", e.Species, context); break;
            case HairCut e: Find(e.Player, "kapsels", e.Hair, context); break;
            case TrainBoarded e when context.Find(e.Player) is { } rider:
                var boarding = Get(e.Player);
                (boarding.Riding, boarding.BoardedAt) = (true, rider.Position);
                break;
            case TrainAlighted e: Arrived(e, context); break;
        }
    }

    private void Arrived(TrainAlighted e, SimContext context)
    {
        var state = Get(e.Player);
        var rode = state.Riding;
        state.Riding = false;
        state.HasPosition = false;
        if (!rode || context.Find(e.Player) is not { } player || player.Position.DistanceTo(state.BoardedAt) < TripMetres) return;
        Add(e.Player, "trainTrips", 1, context);
        Add(e.Player, "trainRidesWatched", 1, context);
        if (e.Station < 0 || _world.Station(e.Station) is not { } station) return;
        Find(e.Player, "trainStations", station, context);
        if (_world.VillageStation(station)) Unlock(e.Player, "trein_dorp", context);
    }

    private void LookFurther(Player player, State state, SimContext context)
    {
        var at = player.Position;
        var step = SampleTicks * context.Delta;
        if (_world.TrainSeen(at) is { } train) Find(player.Id, "trains", train, context);
        state.Racing = _world.RacingTrain(player.Id) ? state.Racing + step : Math.Max(0, state.Racing - 2 * step);
        if (state.Racing > RaceSeconds) Unlock(player.Id, "trein_race", context);
        var ride = _world.Vehicle(player.Id);
        state.Waiting = (ride is not { } r || Math.Abs(r.Speed) < 0.5) && _world.AtClosedCrossing(at) ? state.Waiting + step : 0;
        if (state.Waiting > CrossingSeconds) Unlock(player.Id, "overweg", context);
        if (ride is { Kind: not "boot" } driving && Math.Abs(driving.Speed) > 5 && _world.Storm(at) && (state.Storm += step) > StormSeconds)
            Unlock(player.Id, "storm", context);
        Fly(player, state, step, context);
    }

    private void Fly(Player player, State state, double step, SimContext context)
    {
        if (_world.Craft(player.Id) is not { } craft)
        {
            state.Flew = state.Balloon = false;
            return;
        }
        var at = player.Position;
        if (!craft.OnGround)
        {
            if (!state.Flew) (state.Flew, state.Aloft) = (true, 0);
            state.Aloft += step;
            if (craft.Own && craft.Helicopter) Unlock(player.Id, "eigen_vleugels", context);
            if (craft.Helicopter && craft.NearBalloon && !state.Balloon)
            {
                state.Balloon = true;
                Unlock(player.Id, "ballonjacht", context);
                if (state.Aloft <= BalloonGold) Unlock(player.Id, "ballonjacht_goud", context);
            }
            return;
        }
        if (!state.Flew) return;
        state.Flew = state.Balloon = false;
        if (!craft.Helicopter) return;
        Add(player.Id, "heliRuns", 1, context);
        if (at.DistanceTo(Hospital) < HospitalReach) Unlock(player.Id, "umcg_heli", context);
        if (!craft.Own) return;
        if (at.DistanceTo(HomeRoof) < RoofReach) Unlock(player.Id, "helidak", context);
        else if (_world.InOmmeland(at)) Unlock(player.Id, "weiland", context);
    }
}
