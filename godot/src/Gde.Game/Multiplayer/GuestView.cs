using Gde.Core;
using Gde.Net;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>The actor layers of Main, filled from snapshots instead of from a simulation.</summary>
public sealed record SceneActors(Actors Cars, Actors Bikes, Actors Police, Actors Vehicles, Actors Adults, Actors Children);

/// <summary>What a guest sees: the host's world, a little in the past and interpolated.</summary>
public sealed class GuestView(ClientSession client)
{
    private static readonly Color[] Paint = [new("b21e1e"), new("1f4e9c"), new("e8e8e8"), new("202225"), new("2e7d4f"), new("c9a227"), new("7a7f86")];
    private static readonly Color PoliceBlue = new("12306b"), OwnCar = new("d8231f");

    private readonly List<long> _ids = [];

    private PlayerId Me => client.Player;

    /// <summary>False until the host has given this player a place; do not send movement before that.</summary>
    public bool TryGetMe(out PlayerView me) => client.View.TryGetPlayer(Me, out me) && me.Position != default;

    public bool TryGetStatus(out GuestStatus status)
    {
        status = null!;
        if (!client.View.TrySample(SectionKeys.Status, Me.Value, out _, out var to, out _)) return false;
        status = StatusSection.Read(to);
        return true;
    }

    public bool TryGetMyVehicle(out GuestVehicle vehicle) => TryFindVehicle(static (r, me, _) => r.SeatOf(me) >= 0, default, out vehicle);

    public bool TryGetVehicleNear(double x, double y, out GuestVehicle vehicle) =>
        TryFindVehicle(static (r, _, at) => Math.Abs(at.X - r.Position.X) < 3.5 && Math.Abs(at.Y - r.Position.Y) < 3.5, new WorldPos(x, y), out vehicle);

    private bool TryFindVehicle(Func<VehicleRecord, PlayerId, WorldPos, bool> wanted, WorldPos at, out GuestVehicle vehicle)
    {
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
        {
            if (!client.View.TrySample(SectionKeys.Vehicles, id, out var from, out var to, out var k)) continue;
            var b = VehicleRecord.Read(to);
            if (!wanted(b, Me, at)) continue;
            var a = VehicleRecord.Read(from);
            var pose = Pose2.Lerp(new(a.Position, a.Heading), new(b.Position, b.Heading), k);
            vehicle = new GuestVehicle(new EntityId(id), b.Spec, pose.Position, pose.Heading, b.Speed, b.SeatOf(Me));
            return true;
        }
        vehicle = default;
        return false;
    }

    public bool InVehicle(PlayerId player)
    {
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
            if (client.View.TrySample(SectionKeys.Vehicles, id, out _, out var to, out _) && VehicleRecord.Read(to).SeatOf(player) >= 0) return true;
        return false;
    }

    /// <summary>Fills the layers for this frame; draw them with blend 1.</summary>
    public void Fill(SceneActors actors)
    {
        actors.Cars.Begin();
        actors.Bikes.Begin();
        client.View.Ids(SectionKeys.Traffic, _ids);
        foreach (var id in _ids)
        {
            if (!TryPose(SectionKeys.Traffic, id, out var pose, out var rest)) continue;
            var kind = (Gde.Traffic.VehicleKind)rest.Byte();
            (kind == Gde.Traffic.VehicleKind.Bike ? actors.Bikes : actors.Cars).Set(id, pose.Position, pose.Heading, Paint[(rest.I32() & 0x7fffffff) % Paint.Length]);
        }
        actors.Police.Begin();
        client.View.Ids(SectionKeys.Police, _ids);
        foreach (var id in _ids)
            if (TryPose(SectionKeys.Police, id, out var pose, out _)) actors.Police.Set(id, pose.Position, pose.Heading, PoliceBlue);
        actors.Adults.Begin();
        actors.Children.Begin();
        client.View.Ids(SectionKeys.Walkers, _ids);
        foreach (var id in _ids)
        {
            if (!TryPose(SectionKeys.Walkers, id, out var pose, out var rest)) continue;
            rest.Byte();
            rest.Byte();
            var age = (Gde.Pedestrians.AgeGroup)rest.Byte();
            (age == Gde.Pedestrians.AgeGroup.Child ? actors.Children : actors.Adults).Set(id, pose.Position, pose.Heading, Paint[(rest.I32() & 0x7fffffff) % Paint.Length]);
        }
        actors.Vehicles.Begin();
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
        {
            if (!client.View.TrySample(SectionKeys.Vehicles, id, out var from, out var to, out var k)) continue;
            VehicleRecord a = VehicleRecord.Read(from), b = VehicleRecord.Read(to);
            var pose = Pose2.Lerp(new(a.Position, a.Heading), new(b.Position, b.Heading), k);
            actors.Vehicles.Set(id, pose.Position, pose.Heading, OwnCar);
        }
    }

    public int Count(string what)
    {
        client.View.Ids("game." + what, _ids);
        return _ids.Count;
    }

    /// <summary>Position and heading of a moving record; <paramref name="rest"/> reads what follows them.</summary>
    private bool TryPose(string section, long id, out Pose2 pose, out PacketReader rest)
    {
        pose = default;
        rest = default;
        if (!client.View.TrySample(section, id, out var from, out var to, out var k)) return false;
        var a = new PacketReader(from);
        var first = new Pose2(a.Position(), a.F32());
        rest = new PacketReader(to);
        var second = new Pose2(rest.Position(), rest.F32());
        pose = Pose2.Lerp(first, second, k);
        return true;
    }
}
