using Gde.Core;
using Gde.Net;
using Gde.Transit;

namespace Gde.Game.Multiplayer;

public readonly record struct GuestVehicle(EntityId Id, string Spec, WorldPos Position, double Heading, double Speed, int Seat);

/// <summary>What one player needs on screen besides the world. Text fields are TextKey ids, "" when absent.</summary>
public sealed record GuestStatus(long Money, int Stars, double Hour, double SunElevation, double Night, double Overcast,
    double Rain, double Mist, string Title, string Label, string Question, string[] Options, WorldPos? Target, NearBy Near);

/// <summary>
/// What the host sees within reach of a player: a guest has no traffic, trains or animals of its own, so E there
/// asks the host's picture. <see cref="Carried"/> is riding a train or bus.
/// </summary>
public sealed record NearBy(bool Carried, long? Car, TrainId? Train, BusId? Bus, long? Animal, WorldPos AnimalAt);

internal readonly record struct VehicleRecord(string Spec, WorldPos Position, double Heading, double Speed, PlayerId?[] Occupants, ushort Lamps,
    byte Paint, byte Tuning, byte Looks, int Arm)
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
        return new VehicleRecord(spec, position, heading, speed, seats, r.U16(), r.Byte(), r.Byte(), r.Byte(), r.I32());
    }

    public int SeatOf(PlayerId player) => Array.IndexOf(Occupants, player);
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
