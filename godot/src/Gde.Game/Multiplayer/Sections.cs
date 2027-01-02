using Gde.Core;
using Gde.Net;
using Gde.Countryside;
using Gde.Pedestrians;
using Gde.Traffic;
using Gde.Transit;

namespace Gde.Game.Multiplayer;

internal static class SectionKeys
{
    public const string Vehicles = "game.vehicles", Traffic = "game.traffic", Walkers = "game.walkers",
        Police = "game.police", Status = "game.status";
}

internal sealed class VehiclesSection(GameSession session) : ISnapshotSection
{
    public string Key => SectionKeys.Vehicles;

    public void Capture(RecordWriter records)
    {
        var vehicles = session.Vehicles.Vehicles;
        for (var i = 0; i < vehicles.Count; i++)
        {
            var v = vehicles[i];
            var w = records.Begin(v.Id.Value);
            w.String(v.Spec.Id);
            w.Position(v.Position);
            w.F32((float)v.Heading);
            w.F32((float)(v.Speed != 0 ? v.Speed : v.Rolling));
            w.Byte((byte)v.Occupants.Length);
            foreach (var p in v.Occupants) w.I32(p?.Value ?? 0);
            w.U16((ushort)((v.HighBeam ? 1 : 0) | (v.Hazards ? 2 : 0) | (v.Driver is not null && v.Input.Throttle < 0 && v.Speed > 0.5 ? 4 : 0) | (v.TowedBy is null && !(v.Spec.Family == Gde.Vehicles.VehicleFamily.Plane && !v.OnGround && !v.Input.GearDown) ? 0 : 8) | (v.Bike.Pitch > 0.15 ? 16 : v.Bike.Pitch < -0.1 ? 32 : 0) | (v.DoorsOpen || v.Driver is { } by && session.SideJobs.BusDoorsOpen(by) ? 64 : 0)
                | (v.Indicator < 0 ? 128 : v.Indicator > 0 ? 256 : 0) | VehicleRecord.FlatBits(v.FlatWheel) | (v.Lowered ? 1024 : 0) | (v.Pto ? 2048 : 0) | (v.Manned ? 4096 : 0) | (v.Passing ? 8192 : 0)));
            // what it looks like: paint, upgrades, damage, where it came from and the arm of the loader
            w.Byte((byte)v.Paint);
            w.Byte((byte)v.Tuning);
            w.Byte((byte)(Gde.Vehicles.VehicleWear.Damage(v) | (v.Street ? 8 : 0) | ((int)v.Dents.Loose(v.Spec) << 4)));
            w.I32(Gde.Vehicles.VehiclePanels.Pack(Gde.Vehicles.VehicleWear.ArmCode(v.ArmLift, v.BucketTilt) | Gde.Vehicles.VehicleWear.ImplementCode(v.Work, v.Load, v.ImplementBroken),
                Gde.Vehicles.VehiclePanels.Code(v, session.Simulation.Players)));
            w.U16((ushort)v.Lamps);
            VehicleRecord.WritePredicted(w, v);
        }
    }
}

internal sealed class TrafficSection(GameSession session) : ISnapshotSection
{
    public string Key => SectionKeys.Traffic;

    public void Capture(RecordWriter records)
    {
        foreach (var v in session.Traffic.Vehicles)
        {
            TrafficRecord.Write(records.Begin(v.Id), v.Position, v.Heading, (byte)v.Kind, v.Variant, v.Speed);
        }
    }
}

internal sealed class WalkersSection(GameSession session, Interest interest) : ISnapshotSection
{
    private const double Reach = 250;

    private readonly PedestrianView[] _buffer = new PedestrianView[512];

    public string Key => SectionKeys.Walkers;

    public void Capture(RecordWriter records)
    {
        if (interest.Look().Count == 0) return;
        var count = session.Pedestrians.CopyTo(_buffer, session.Simulation.TickCount);
        for (var i = 0; i < count; i++)
        {
            var p = _buffer[i];
            if (!interest.Near(p.X, p.Y, Reach)) continue;
            var w = records.Begin(p.Id.Value);
            w.Position(new WorldPos(p.X, p.Y));
            w.F32((float)p.Heading);
            w.Byte((byte)p.Mood);
            w.Byte((byte)p.Pose);
            w.Byte((byte)p.Age);
            w.I32(p.LookSeed);
            w.String(p.Line?.Id ?? "");
            w.F32((float)Math.Round(p.Speed, 1));
            w.Byte((byte)p.Gear);
        }
    }
}

internal sealed class PoliceSection(GameSession session) : ISnapshotSection
{
    public string Key => SectionKeys.Police;

    public void Capture(RecordWriter records)
    {
        for (var i = 0; i < session.Police.UnitSlots; i++)
        {
            if (!session.Police.TryGetUnit(i, out var unit)) continue;
            var w = records.Begin(unit.Id);
            w.Position(unit.Position);
            w.F32((float)unit.Heading);
            w.Byte((byte)unit.Kind);
            // for the helicopter and the roadblock: whom they are after
            w.I32(unit.Target.Value);
            w.Bool(unit.SeesTarget);
            w.Bool(unit.Down);
        }
    }
}

internal sealed class StatusSection(GameSession session) : ISnapshotSection
{
    // the same reach as E and F use for the player of the host
    private const double BusReach = 6, AnimalReach = 2;

    private readonly BusView[] _buses = new BusView[16];
    private readonly AnimalView[] _animals = new AnimalView[256];

    public string Key => SectionKeys.Status;

    public void Capture(RecordWriter records)
    {
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var step = session.Story.CurrentStep(player.Id);
            var stage = (session.Story.MissionOf(player.Id) ?? session.Story.ActivityOf(player.Id))?.Current;
            var weather = session.Weather.At(player.Position.X, player.Position.Y);
            var w = records.Begin(player.Id.Value);
            w.I64(session.Economy.Wallet.Balance(player.Id));
            var police = session.Police.Status(player.Id);
            w.Byte((byte)police.Stars);
            w.Byte((byte)Math.Ceiling(police.ArrestProgress * 255));
            w.F32((float)session.Clock.Hour);
            w.F32((float)session.Clock.SunElevation);
            w.F32((float)session.Clock.Night);
            w.F32((float)weather.Overcast);
            w.F32((float)weather.Rain);
            w.F32((float)weather.Mist);
            w.String(step?.Title ?? "");
            w.String(stage?.Label ?? "");
            var question = stage is { Kind: Gde.Story.StageKind.Choice } ? stage : null;
            w.String(question?.Question ?? "");
            w.Byte((byte)(question?.Options.Length ?? 0));
            if (question is not null)
                foreach (var option in question.Options) w.String(option.Label);
            var target = session.StepGoalFor(player.Id, player.Position)
                ?? (stage is null && step?.Start is { } begin ? new WorldPos(begin.X, begin.Y) : stage?.At is { } area ? new WorldPos(area.X, area.Y) : null);
            w.Bool(target is not null);
            if (target is { } goal) w.Position(goal);
            var near = Around(player);
            Write(w, near);
            WriteTake(w, near);
        }
    }

    private NearBy Around(Player player)
    {
        var at = player.Position;
        if (session.Trains?.Rider(player.Id) is not null || session.Buses?.Riding(player.Id) is not null
            || session.Journeys.Of(player.Id) is not null || session.Craft.Gliders.Of(player.Id) is not null)
            return new NearBy(true, null, null, null, null, default);
        if (session.Vehicles.VehicleOf(player.Id) is not null) return new NearBy(false, null, null, null, null, default);
        long? car = null;
        var bike = false;
        foreach (var v in session.Traffic.Vehicles)
        {
            double dx = v.Position.X - at.X, dy = v.Position.Y - at.Y;
            if (!TrafficSystem.Slow(v.Kind, v.Speed) || dx * dx + dy * dy > TrafficSystem.TakeReach * TrafficSystem.TakeReach) continue;
            (car, bike) = (v.Id, v.Kind == VehicleKind.Bike);
            break;
        }
        BusId? bus = null;
        if (session.Buses is { } buses)
        {
            var count = buses.Near(at, BusReach, _buses);
            for (var i = 0; i < count && bus is null; i++)
                if (_buses[i].AtStop) bus = _buses[i].Id;
        }
        long? animal = null;
        WorldPos where = default;
        var animals = session.Countryside.CopyTo(_animals);
        for (var i = 0; i < animals; i++)
        {
            var a = _animals[i];
            if (Math.Abs(a.X - at.X) > AnimalReach || Math.Abs(a.Y - at.Y) > AnimalReach) continue;
            (animal, where) = (a.Id, new WorldPos(a.X, a.Y, at.Height));
            break;
        }
        var unit = session.Police.Takeable(at);
        return new NearBy(false, car, session.Trains?.BoardableNear(at), bus, animal, where, bike, unit?.Id,
            unit?.Kind == Gde.Police.PoliceUnitKind.Horse);
    }

    private static void Write(PacketWriter w, NearBy near)
    {
        w.Bool(near.Carried);
        w.Bool(near.Car is not null);
        if (near.Car is { } car) w.I64(car);
        w.Bool(near.Train is not null);
        if (near.Train is { } train)
        {
            w.Byte((byte)train.Type);
            w.I32(train.Leg);
            w.I32(train.Call);
        }
        w.Bool(near.Bus is not null);
        if (near.Bus is { } bus)
        {
            w.I32(bus.Line);
            w.I32(bus.Run);
            w.I32(bus.Direction);
        }
        w.Bool(near.Animal is not null);
        if (near.Animal is not { } animal) return;
        w.I64(animal);
        w.Position(near.AnimalAt);
    }

    private static void WriteTake(PacketWriter w, NearBy near)
    {
        w.Bool(near.Bike);
        w.Bool(near.Police is not null);
        if (near.Police is not { } unit) return;
        w.I32(unit);
        w.Bool(near.PoliceHorse);
    }

    private static NearBy ReadTake(ref PacketReader r, NearBy near)
    {
        var bike = r.Bool();
        int? unit = r.Bool() ? r.I32() : null;
        return near with { Bike = bike, Police = unit, PoliceHorse = unit is not null && r.Bool() };
    }

    private static NearBy ReadNear(ref PacketReader r)
    {
        var carried = r.Bool();
        long? car = r.Bool() ? r.I64() : null;
        TrainId? train = r.Bool() ? new TrainId((DayType)r.Byte(), r.I32(), r.I32()) : null;
        BusId? bus = r.Bool() ? new BusId(r.I32(), r.I32(), r.I32()) : null;
        long? animal = r.Bool() ? r.I64() : null;
        return new NearBy(carried, car, train, bus, animal, animal is null ? default : r.Position());
    }

    public static GuestStatus Read(ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var money = r.I64();
        int stars = r.Byte();
        var arrest = r.Byte() / 255.0;
        double hour = r.F32(), sun = r.F32(), night = r.F32(), overcast = r.F32(), rain = r.F32(), mist = r.F32();
        string title = r.String(), label = r.String(), question = r.String();
        var options = new string[r.Byte()];
        for (var i = 0; i < options.Length; i++) options[i] = r.String();
        WorldPos? target = r.Bool() ? r.Position() : null;
        var near = ReadNear(ref r);
        return new GuestStatus(money, stars, hour, sun, night, overcast, rain, mist, title, label, question, options, target, ReadTake(ref r, near), arrest);
    }
}

/// <summary>People on foot that are neither walkers nor players: parking wardens and drivers in a rage.</summary>
internal sealed class ExtraPeopleSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.extrapeople";
    public const long Wardens = 1L << 45, AngryDrivers = 1L << 46, Hitchhiker = 1L << 47;

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        // by id, lowest first
        foreach (var warden in session.Parking.Walking.OrderBy(w => w.Vehicle))
            Write(records, Wardens + warden.Vehicle, new WorldPos(warden.Position.X, warden.Position.Y), warden.Heading,
                (int)warden.Vehicle, !warden.Leaving && warden.Writing > 0, 1.5);
        if (session.Hitchhiker is { Waiting: { } thumb } hitch) Write(records, Hitchhiker, thumb, 0, hitch.Seed, true, 0);
        foreach (var rage in session.Rage.Rages.OrderBy(r => r.Player.Value))
            Write(records, AngryDrivers + rage.Player.Value, rage.Position, rage.Heading, (int)rage.Car, rage.Shouting, 3);
    }

    private static void Write(RecordWriter records, long id, WorldPos at, double heading, int seed, bool talking, double speed)
    {
        var w = records.Begin(id);
        w.Position(at);
        w.F32((float)heading);
        w.I32(seed);
        w.Bool(talking);
        w.F32((float)(talking ? 0 : speed));
    }
}

/// <summary>The police spike strips lying on the road.</summary>
internal sealed class WindowsSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.windows";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var broken = session.ShopWindows;
        for (var i = 0; i < broken.Count; i++)
        {
            var pane = broken[i];
            var w = records.Begin(pane.Key);
            w.Position(new WorldPos(pane.Ax, pane.Ay));
            w.Position(new WorldPos(pane.Bx, pane.By));
            w.F32((float)pane.Sill);
            w.F32((float)pane.Top);
            w.F32((float)pane.Nx);
            w.F32((float)pane.Ny);
        }
    }

    public static Gde.Interiors.ShopPane Read(long key, ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        WorldPos a = r.Position(), b = r.Position();
        return new Gde.Interiors.ShopPane(key, a.X, a.Y, b.X, b.Y, r.F32(), r.F32(), r.F32(), r.F32());
    }
}

internal sealed class SpikesSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.spikes";

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var strips = session.Vehicles.Spikes;
        for (var i = 0; i < strips.Count; i++)
        {
            var w = records.Begin(i + 1);
            w.Position(new WorldPos(strips[i].X, strips[i].Y));
            w.F32((float)strips[i].Angle);
            w.F32((float)strips[i].Left);
            w.Bool(strips[i].Glass);
        }
    }
}
