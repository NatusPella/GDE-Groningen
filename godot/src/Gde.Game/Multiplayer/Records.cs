using Gde.Core;
using Gde.Net;
using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Game.Multiplayer;

public readonly record struct GuestVehicle(EntityId Id, string Spec, WorldPos Position, double Heading, double Speed, int Seat, FlatWheel Flat = FlatWheel.None);

/// <summary>What one player needs on screen besides the world. Text fields are TextKey ids, "" when absent.</summary>
public sealed record GuestStatus(long Money, int Stars, double Hour, double SunElevation, double Night, double Overcast,
    double Rain, double Mist, string Title, string Label, string Question, string[] Options, WorldPos? Target, NearBy Near,
    double Arrest = 0);

/// <summary>
/// What the host sees within reach of a player: a guest has no traffic, trains or animals of its own, so E there
/// asks the host's picture. <see cref="Carried"/> is riding a train or bus.
/// </summary>
public sealed record NearBy(bool Carried, long? Car, TrainId? Train, BusId? Bus, long? Animal, WorldPos AnimalAt,
    bool Bike = false, int? Police = null, bool PoliceHorse = false);

internal readonly record struct VehicleRecord(string Spec, WorldPos Position, double Heading, double Speed, PlayerId?[] Occupants, ushort Lamps,
    byte Paint, byte Tuning, byte Looks, int Arm, ushort Broken, CraftFlightState? Flight = null, int Stamp = 0)
{
    public static VehicleRecord Read(ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var spec = r.String(64);
        var position = r.Position();
        double heading = r.F32(), speed = r.F32();
        var seats = new PlayerId?[r.Byte()];
        for (var i = 0; i < seats.Length; i++)
        {
            var id = r.I32();
            seats[i] = id == 0 ? null : new PlayerId(id);
        }
        var record = new VehicleRecord(spec, position, heading, speed, seats, r.U16(), r.Byte(), r.Byte(), r.Byte(), r.I32(), r.U16());
        // only who predicts needs what follows: an aircraft its dials, a driver elsewhere the number of its input
        if (r.Remaining == 0) return record;
        var extras = r.Byte();
        if ((extras & 2) != 0) record = record with { Stamp = r.I32() + r.Byte() - 1 };
        if ((extras & 1) == 0) return record;
        double lever = r.F32(), rotor = r.F32(), climb = r.F32(), pitch = r.F32(), roll = r.F32(), driftX = r.F32(), driftY = r.F32(), spin = r.F32();
        var flags = r.Byte();
        return record with
        {
            Flight = new CraftFlightState(lever, rotor, climb, pitch, roll, driftX, driftY, spin, (flags & 1) != 0, (flags & 2) != 0, (flags & 4) != 0),
        };
    }

    public static void WritePredicted(PacketWriter w, Vehicle vehicle)
    {
        var stamped = vehicle.Driver is not null && vehicle.Input.Stamp != 0 && vehicle.StampSteps > 0;
        if (!vehicle.Spec.Flies && !stamped) return;
        w.Byte((byte)((vehicle.Spec.Flies ? 1 : 0) | (stamped ? 2 : 0)));
        if (stamped)
        {
            w.I32(vehicle.Input.Stamp);
            w.Byte((byte)Math.Min(255, vehicle.StampSteps));
        }
        if (!vehicle.Spec.Flies) return;
        var f = VehicleSystem.FlightOf(vehicle);
        w.F32((float)f.Lever);
        w.F32((float)f.Rotor);
        w.F32((float)f.VerticalSpeed);
        w.F32((float)f.Pitch);
        w.F32((float)f.Roll);
        w.F32((float)f.DriftX);
        w.F32((float)f.DriftY);
        w.F32((float)f.Spin);
        w.Byte((byte)((f.OnGround ? 1 : 0) | (f.ClimbOut ? 2 : 0) | (f.Disabled ? 4 : 0)));
    }

    public int SeatOf(PlayerId player) => Array.IndexOf(Occupants, player);

    // the flat tyre in the lamp bits: 512 says there is one, 16384 and 32768 which corner
    public static int FlatBits(FlatWheel wheel) => wheel == FlatWheel.None ? 0 : 512 | (((int)wheel - 1) << 14);
    public FlatWheel Flat => (Lamps & 512) == 0 ? FlatWheel.None : (FlatWheel)(1 + (Lamps >> 14));
}

/// <summary>A car or bike of the traffic; the speed is in whole m/s, for the matrix signs of a guest.</summary>
internal readonly record struct TrafficRecord(WorldPos Position, double Heading, byte Kind, int Variant, byte Speed)
{
    public static void Write(PacketWriter w, WorldPos position, double heading, byte kind, int variant, double speed)
    {
        w.Position(position);
        w.F32((float)heading);
        w.Byte(kind);
        w.I32(variant);
        w.Byte((byte)Math.Clamp(Math.Round(Math.Abs(speed)), 0, 255));
    }

    public static TrafficRecord Read(ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        return new TrafficRecord(r.Position(), r.F32(), r.Byte(), r.I32(), r.Byte());
    }
}

/// <summary>Position and heading lead every moving record, so they interpolate the same way.</summary>
internal readonly record struct Pose2(WorldPos Position, double Heading)
{
    public static Pose2 Lerp(Pose2 a, Pose2 b, float k)
    {
        if (a.Position.DistanceTo(b.Position) > 20) return b;
        return new Pose2(
            new WorldPos(a.Position.X + (b.Position.X - a.Position.X) * k, a.Position.Y + (b.Position.Y - a.Position.Y) * k,
                a.Position.Height + (b.Position.Height - a.Position.Height) * Math.Min(1, k)),
            a.Heading + Math.IEEERemainder(b.Heading - a.Heading, Math.Tau) * k);
    }
}
