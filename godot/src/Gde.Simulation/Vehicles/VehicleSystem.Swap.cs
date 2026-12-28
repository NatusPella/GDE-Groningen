using Gde.Core;

namespace Gde.Vehicles;

/// <summary>LT + Y on a controller: out of this vehicle and into the nearest other one of your own (game/js/voertuigwissel.js).</summary>
public sealed record SwapVehicle(PlayerId Player) : ICommand;

public sealed partial class VehicleSystem
{
    public const double SwapStill = 1.5, SwapReach = 14;

    private static bool Road(VehicleFamily family) => family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus
        or VehicleFamily.Tractor or VehicleFamily.Motorcycle or VehicleFamily.Scooter or VehicleFamily.Bicycle;

    /// <summary>The vehicle a swap would take: empty, not locked, not somebody else's, close to the one you sit in.</summary>
    public Vehicle? SwapTarget(PlayerId player)
    {
        if (VehicleOf(player) is not { } from || from.Driver != player || !Road(from.Spec.Family) || Math.Abs(from.Speed) > SwapStill) return null;
        Vehicle? best = null;
        var nearest = double.MaxValue;
        foreach (var v in _vehicles)
        {
            if (v == from || !Road(v.Spec.Family) || v.Spec.Seats == 0 || v.Driver is not null || v.Foreign || v.Locked || v.Wrecked || v.Disabled
                || v.Sink != SinkPhase.None || Reserved?.Invoke(player, v) == true || Math.Abs(v.Z - from.Z) > 3) continue;
            var d = Math.Sqrt((v.X - from.X) * (v.X - from.X) + (v.Y - from.Y) * (v.Y - from.Y));
            if (d - v.Spec.Length / 2 - from.Spec.Length / 2 <= SwapReach && d < nearest) (best, nearest) = (v, d);
        }
        return best;
    }

    private void Swap(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { } player) return;
        if (SwapTarget(id) is not { } next) { Refuse(id, "no_other", context); return; }
        Exit(id, context);
        if (VehicleOf(id) is not null) return;
        for (var seat = 0; seat < next.Spec.Seats; seat++)
            if (Free(next, seat, context))
            {
                Sit(next, seat, player, context);
                return;
            }
    }
}
