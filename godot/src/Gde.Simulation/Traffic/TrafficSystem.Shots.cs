using Gde.Core;

namespace Gde.Traffic;

/// <summary>
/// The traffic hears a shot (game/js/vehicle/shotreact.js): every driver within reach picks, fixed per vehicle,
/// between stepping on it and stopping. Anybody's shot counts; guests see it through the snapshot. Not saved.
/// </summary>
public sealed partial class TrafficSystem
{
    private const double ShotReach = 45, ShotGasSeconds = 6, ShotDuckSeconds = 4, ShotGasFactor = 1.5, ShotGasShare = 0.55;

    private void ShotAlarm(double x, double y, SimContext context)
    {
        var time = context.Tick * context.Delta;
        for (var v = 0; v < _vehicles.Length; v++)
        {
            ref var vehicle = ref _vehicles[v];
            // cyclists do not react, and one reaction runs at a time
            if (!vehicle.Alive || vehicle.Kind != VehicleKind.Car || time < vehicle.ShotUntil) continue;
            Locate(v, out var vx, out var vy, out _, out _);
            if ((vx - x) * (vx - x) + (vy - y) * (vy - y) > ShotReach * ShotReach) continue;
            var roll = Fraction(vehicle.Id, 1);
            vehicle.ShotGas = roll < ShotGasShare;
            vehicle.ShotFrom = time + 0.3 + Fraction(vehicle.Id, 2) * 0.5;
            vehicle.ShotUntil = vehicle.ShotFrom + (vehicle.ShotGas ? ShotGasSeconds : ShotDuckSeconds);
        }
    }

    // a lasting number 0..1 of a vehicle, without drawing from the shared random numbers
    private static double Fraction(long id, ulong salt)
    {
        var h = unchecked(((ulong)id * 0x9e3779b97f4a7c15ul) ^ (salt * 0xbf58476d1ce4e5b9ul));
        h = unchecked((h ^ (h >> 31)) * 0x94d049bb133111ebul);
        return ((h ^ (h >> 29)) >> 11) / 9007199254740992.0;
    }

    private static double ShotCruise(in Vehicle vehicle, double time) =>
        time >= vehicle.ShotUntil || time < vehicle.ShotFrom ? 1 : vehicle.ShotGas ? ShotGasFactor : 0;
}
