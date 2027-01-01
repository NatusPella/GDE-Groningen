using Gde.Core;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The people in the vehicles of one fleet (<see cref="Occupants"/>): the driver at any distance, those who ride along
/// from nearby. Nearby they are figures like everybody in the street, farther off a body and a head.
/// </summary>
internal sealed class CrewDraw
{
    private const float PassengerDistance = 70;
    private static long _fleets;
    private readonly long _salt = Interlocked.Increment(ref _fleets) << 57;

    /// <param name="driver">The seed or the player of the driver.</param>
    /// <param name="distance">From the camera, squared.</param>
    public void Draw(IRiderSink? riders, TrafficInsides insides, long id, VehicleSpec spec, in Transform3D pose, float heading, float distance,
        double speed, bool? crewed, bool wrecked, PlayerId?[]? aboard, bool driverOut, in RiderWho driver)
    {
        var places = Occupants.Places(spec);
        if (places.Length == 0) return;
        var players = false;
        if (aboard is not null)
        {
            for (var i = 0; i < aboard.Length && i < places.Length; i++)
            {
                if (aboard[i] is not { } player) continue;
                players = true;
                Sit(riders, insides, id, spec, places, i, pose, heading, distance, new RiderWho(0, player.Value));
            }
        }
        if (players || !Occupants.Manned(spec, speed, crewed, wrecked)) return;
        long key = driver.Seed != 0 ? driver.Seed : id;
        if (!driverOut) Sit(riders, insides, id, spec, places, 0, pose, heading, distance, driver with { Seed = (int)key });
        if (distance > PassengerDistance * PassengerDistance) return;
        var riding = Occupants.Passengers(key, spec);
        for (var i = 1; i <= riding; i++)
            Sit(riders, insides, id, spec, places, i, pose, heading, distance, new RiderWho(Occupants.Seed(key, i), Police: driver.Police));
    }

    private void Sit(IRiderSink? riders, TrafficInsides insides, long id, VehicleSpec spec, CabSeat[] places, int place, in Transform3D pose, float heading,
        float distance, in RiderWho who)
    {
        var seat = places[place];
        var figure = seat.Standing ? Characters.RideSeats.Paddle : seat.Astride ? place == 0 ? Characters.RideSeats.Saddle : Characters.RideSeats.Pillion
            : place == 0 ? Characters.RideSeats.Wheel : Characters.RideSeats.Chair;
        // +X of a model is its left
        var at = pose * new Vector3(-(float)seat.Right, (float)seat.Hip - Characters.RideSeats.HipOf(figure) * Characters.RideSeats.ScaleOf(figure), (float)seat.Along);
        if (riders is not null && distance < VehicleFleet.RiderDistance * VehicleFleet.RiderDistance)
            riders.Ride(_salt | (long)place << 52 | id, spec.Id, at, heading, 0, who, figure, MathF.Asin(Math.Clamp(pose.Basis.Z.Normalized().Y, -1, 1)));
        else insides.Figure(pose, seat, who.Seed);
    }
}
