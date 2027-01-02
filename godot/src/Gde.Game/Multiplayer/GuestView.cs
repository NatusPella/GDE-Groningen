using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Gde.Net;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>The clothes of the people in uniform, the same as the host draws them in.</summary>
public readonly record struct GuestOutfits(Color PoliceShirt, Color WardenShirt, Color Trousers);

/// <summary>What a guest sees: the host's world, a little in the past and interpolated.</summary>
public sealed class GuestView(ClientSession client, VehicleSystem vehicles)
{
    /// <summary>Told the loose parts of every vehicle it draws.</summary>
    public Action<long, Gde.Vehicles.LooseParts, WorldPos, double, Gde.Vehicles.VehicleSpec, Color>? Parts;

    /// <summary>The bonnet and boot of a vehicle, for the ones torn off.</summary>
    public Action<long, int, WorldPos, double, Gde.Vehicles.VehicleSpec, Color>? Panels;
    /// <summary>Every tractor drawn, with its lift and PTO.</summary>
    public Action<long, double, WorldPos, double, bool, bool, int, bool, bool>? Gear { get; set; }

    private readonly TrafficRigDraw _rigs = new();
    private const long Own = 1L << 40, PoliceFleet = 1L << 41;
    private static readonly Color PolicePaint = new("eceae4"), OwnPaint = new("d8231f");

    private readonly List<long> _ids = [];
    private readonly HashSet<long> _raged = [];
    private readonly DrivePrediction _own = new(vehicles);
    private readonly RideFollower _ride = new();
    private readonly List<PredictedBody> _bodies = [];
    private long _ownId, _correctedAt, _rideId;

    private PlayerId Me => client.Player;

    /// <summary>The clock of the host, in steps.</summary>
    public long Tick => client.View.LatestTick;

    /// <summary>False until the host has given this player a place; do not send movement before that.</summary>
    public bool TryGetMe(out PlayerView me) => client.View.TryGetLatestPlayer(Me, out me) && me.Position != default;

    /// <summary>The lift, PTO and implement of the tractor this player drives, for the hint on the field.</summary>
    public (bool Lowered, bool Pto, bool Broken)? Implement(PlayerId player)
    {
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
        {
            if (!client.View.TrySample(SectionKeys.Vehicles, id, out _, out var to, out _)) continue;
            var record = VehicleRecord.Read(to);
            if (record.SeatOf(player) == 0 && vehicles.Catalog[record.Spec].HasImplements)
                return ((record.Lamps & 1024) != 0, (record.Lamps & 2048) != 0, Gde.Vehicles.VehicleWear.Implement(record.Arm).Broken);
        }
        return null;
    }

    /// <summary>The code of <see cref="Gde.Vehicles.VehiclePanels"/> of one vehicle.</summary>
    public int PanelsOf(long id) => client.View.TrySample(SectionKeys.Vehicles, (int)id, out _, out var to, out _)
        ? Gde.Vehicles.VehiclePanels.Unpack(VehicleRecord.Read(to).Arm) : 0;

    /// <summary>The wrecks and the crawling cars of the host, for the matrix signs.</summary>
    public void RoadState(List<(double X, double Y)> wrecks, List<(double X, double Y)> slow)
    {
        client.View.Ids(SectionKeys.Traffic, _ids);
        foreach (var id in _ids)
        {
            if (!client.View.TrySample(SectionKeys.Traffic, id, out _, out var to, out _)) continue;
            var car = TrafficRecord.Read(to);
            if ((Gde.Traffic.VehicleKind)car.Kind != Gde.Traffic.VehicleKind.Bike && Gde.Province.MsiNetwork.Crawls(car.Speed))
                slow.Add((car.Position.X, car.Position.Y));
        }
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
        {
            if (!client.View.TrySample(SectionKeys.Vehicles, id, out _, out var to, out _)) continue;
            var record = VehicleRecord.Read(to);
            if ((record.Looks & 7) == 7) wrecks.Add((record.Position.X, record.Position.Y));
            else if (Gde.Province.MsiNetwork.Crawls(record.Speed)) slow.Add((record.Position.X, record.Position.Y));
        }
    }

    /// <summary>The broken shop windows of the host.</summary>
    public void Windows(List<Gde.Interiors.ShopPane> into)
    {
        into.Clear();
        client.View.Ids(WindowsSection.Key_, _ids);
        foreach (var id in _ids)
            if (client.View.TrySample(WindowsSection.Key_, id, out _, out var to, out _)) into.Add(WindowsSection.Read(id, to));
    }

    public bool TryGetStatus(out GuestStatus status)
    {
        status = null!;
        if (!client.View.TrySample(SectionKeys.Status, Me.Value, out _, out var to, out _)) return false;
        status = StatusSection.Read(to);
        return true;
    }

    /// <summary>The running game of the host this guest takes part in.</summary>
    public bool TryReadScene(Gde.Activities.SceneFrame frame) =>
        client.View.TrySample(Activities.ActivitySection.Key_, Me.Value, out _, out var to, out _) && Activities.ActivitySection.Read(to, frame);

    public bool TryGetMyVehicle(out GuestVehicle vehicle)
    {
        if (!TryFindVehicle(static (r, me, _) => r.SeatOf(me) >= 0, default, out vehicle))
        {
            _own.Stop();
            _ride.Stop();
            return false;
        }
        // the driver sees the car respond at once, a passenger sees it carried on to now
        if (vehicle.Seat != 0) _own.Stop();
        else _ride.Stop();
        if (_own.Active && _ownId == vehicle.Id.Value)
            vehicle = vehicle with { Position = _own.Drawn, Heading = _own.DrawnHeading, Speed = _own.Speed };
        else if (_ride.Active && _rideId == vehicle.Id.Value)
            vehicle = vehicle with { Position = _ride.Position, Heading = _ride.Heading, Speed = _ride.Speed };
        return true;
    }

    /// <summary>What somebody sits in as this guest sees it, for getting in and out.</summary>
    public bool TryGetVehicleOf(PlayerId player, out GuestVehicle vehicle)
    {
        var found = TryFindVehicle((r, _, _) => r.SeatOf(player) >= 0, default, out vehicle);
        if (found && client.View.TrySample(SectionKeys.Vehicles, vehicle.Id.Value, out _, out var to, out _))
            vehicle = vehicle with { Seat = VehicleRecord.Read(to).SeatOf(player) };
        if (player == Me && found && TryGetMyVehicle(out var mine) && mine.Id == vehicle.Id)
            vehicle = vehicle with { Position = mine.Position, Heading = mine.Heading, Speed = mine.Speed };
        return found;
    }

    /// <summary>A parked or passing vehicle as it is drawn, for getting in before the host has answered.</summary>
    public bool TryGetVehicle(EntityId id, out GuestVehicle vehicle)
    {
        vehicle = default;
        if (!client.View.TrySample(SectionKeys.Vehicles, id.Value, out _, out var to, out _)) return false;
        var record = VehicleRecord.Read(to);
        var seat = Array.IndexOf(record.Occupants, null);
        if (seat < 0) return false;
        vehicle = new GuestVehicle(id, record.Spec, record.Position, record.Heading, record.Speed, seat, record.Flat);
        return true;
    }

    /// <summary>What the own vehicle bumped into since the last call, to hear and feel it at once.</summary>
    internal VehicleImpact? TakeImpact()
    {
        var strength = _own.Active ? _own.TakeImpact() : 0;
        return strength > 0 ? new VehicleImpact(new EntityId(_ownId), _own.Position, strength) : null;
    }

    private const double BodyReach = 25;

    // what is drawn around the own vehicle: what you see is what you bump into
    private void Bodies(long own, WorldPos at)
    {
        _bodies.Clear();
        client.View.Ids(SectionKeys.Traffic, _ids);
        foreach (var id in _ids)
            if (TryPose(SectionKeys.Traffic, id, out var pose, out var rest) && (Gde.Traffic.VehicleKind)rest.Byte() != Gde.Traffic.VehicleKind.Bike
                && pose.Position.DistanceTo(at) < BodyReach)
                _bodies.Add(new PredictedBody(pose.Position.X, pose.Position.Y, pose.Position.Height, pose.Heading, 0, null));
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
        {
            if (id == own || !client.View.TrySample(SectionKeys.Vehicles, id, out var from, out var to, out var k)) continue;
            var b = VehicleRecord.Read(to);
            // on the hitch of the own tractor, or far off
            if ((b.Lamps & 8) != 0 || b.Position.DistanceTo(at) >= BodyReach) continue;
            var a = VehicleRecord.Read(from);
            var pose = Pose2.Lerp(new(a.Position, a.Heading), new(b.Position, b.Heading), k);
            _bodies.Add(new PredictedBody(pose.Position.X, pose.Position.Y, pose.Position.Height, pose.Heading, b.Speed, b.Spec));
        }
    }

    private int _stamp;

    /// <summary>Numbers a drive command, so the host can say how far it got with them.</summary>
    internal DriveCommand Stamped(DriveCommand drive) => drive with { Stamp = ++_stamp };

    /// <summary>One fixed step of this guest in a vehicle, at the wheel or beside it.</summary>
    internal void Predict(DriveCommand drive)
    {
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
        {
            if (!client.View.TryLatest(SectionKeys.Vehicles, id, out var data, out var tick)) continue;
            var record = VehicleRecord.Read(data);
            var seat = record.SeatOf(Me);
            if (seat < 0) continue;
            if (seat != 0)
            {
                _own.Stop();
                _ride.Correct(id, tick, record.Position, record.Heading, record.Speed);
                _rideId = id;
                _ride.Step(Simulation.TickSeconds);
                return;
            }
            _ride.Stop();
            if (!_own.Active || _ownId != id || tick != _correctedAt)
                _own.Correct(new EntityId(id), record.Spec, record.Position, record.Heading, record.Speed, record.Flight, record.Stamp);
            _own.SetFlat(record.Flat);
            (_ownId, _correctedAt) = (id, tick);
            Bodies(id, _own.Position);
            _own.Step(new DriveInput
            {
                Throttle = drive.Throttle, Steer = drive.Steer, Brake = drive.Brake, Pitch = drive.Pitch, Yaw = drive.Yaw,
                Assist = drive.Assist, Sprint = drive.Sprint, Horn = drive.Horn, Flaps = drive.Flaps, GearDown = drive.GearDown,
                Trick = drive.Trick, Stamp = drive.Stamp,
            }, Simulation.TickSeconds, System.Runtime.InteropServices.CollectionsMarshal.AsSpan(_bodies));
            return;
        }
        _own.Stop();
        _ride.Stop();
    }

    /// <summary>The nearest one, as E of the host takes it: parked vehicles stand close together.</summary>
    public bool TryGetVehicleNear(double x, double y, out GuestVehicle vehicle, double reach = 3.5)
    {
        vehicle = default;
        var best = double.PositiveInfinity;
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
        {
            if (!client.View.TrySample(SectionKeys.Vehicles, id, out var from, out var to, out var k)) continue;
            var b = VehicleRecord.Read(to);
            var (ex, ey) = Boarding.Entry(vehicles.Catalog[b.Spec], b.Position.X, b.Position.Y, b.Heading);
            double dx = ex - x, dy = ey - y;
            if (Math.Abs(dx) >= reach || Math.Abs(dy) >= reach || dx * dx + dy * dy >= best) continue;
            best = dx * dx + dy * dy;
            var a = VehicleRecord.Read(from);
            var pose = Pose2.Lerp(new(a.Position, a.Heading), new(b.Position, b.Heading), k);
            vehicle = new GuestVehicle(new EntityId(id), b.Spec, pose.Position, pose.Heading, b.Speed, -1);
        }
        return !double.IsPositiveInfinity(best);
    }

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

    /// <summary>The walkers near this guest, between two pictures of the host.</summary>
    public int CopyWalkers(Span<Gde.Pedestrians.PedestrianView> into)
    {
        var n = 0;
        client.View.Ids(SectionKeys.Walkers, _ids);
        foreach (var id in _ids)
        {
            if (n == into.Length || !client.View.TrySample(SectionKeys.Walkers, id, out var from, out var to, out var k)) continue;
            var a = new PacketReader(from);
            var first = new Pose2(a.Position(), a.F32());
            var walker = WalkerRecord.Read(id, to);
            var pose = Pose2.Lerp(first, new(new WorldPos(walker.X, walker.Y), walker.Heading), k);
            into[n++] = walker with { X = pose.Position.X, Y = pose.Position.Y, Heading = pose.Heading };
        }
        return n;
    }

    /// <summary>Where a walker of the host is, for the effects of a hit.</summary>
    public WorldPos? Walker(EntityId id) =>
        Gde.Police.PoliceIds.TryUnit(id, out var unit)
            ? client.View.TrySample(SectionKeys.Police, unit, out _, out var officer, out _) ? new PacketReader(officer).Position() : null
            : client.View.TrySample(SectionKeys.Walkers, id.Value, out _, out var to, out _) ? new PacketReader(to).Position() : null;

    /// <summary>The officers on foot of the host, for the auto aim.</summary>
    public void Officers(Gde.Game.Combat.CombatView combat)
    {
        client.View.Ids(SectionKeys.Police, _ids);
        foreach (var id in _ids)
        {
            if (!TryPose(SectionKeys.Police, id, out var pose, out var rest) || (Gde.Police.PoliceUnitKind)rest.Byte() != Gde.Police.PoliceUnitKind.Foot) continue;
            rest.I32();
            rest.Bool();
            combat.Officer(Gde.Police.PoliceIds.Unit((int)id), pose.Position.X, pose.Position.Y, rest.Bool());
        }
    }

    /// <summary>The traffic around the guest, for the ears.</summary>
    public int CopyTraffic(Span<Gde.Game.Audio.TrafficSound> into, WorldPos around)
    {
        var count = 0;
        client.View.Ids(SectionKeys.Traffic, _ids);
        foreach (var id in _ids)
        {
            if (count == into.Length || !TryPose(SectionKeys.Traffic, id, out var pose, out var rest)) continue;
            if ((Gde.Traffic.VehicleKind)rest.Byte() == Gde.Traffic.VehicleKind.Bike || pose.Position.DistanceTo(around) > 56) continue;
            into[count++] = new Gde.Game.Audio.TrafficSound(pose.Position, 8, Gde.Game.Audio.EngineKind.Petrol);
        }
        return count;
    }

    /// <summary>The cars of the traffic as this guest sees them.</summary>
    public void CopyCars(List<(long Id, WorldPos Position, double Heading)> into)
    {
        client.View.Ids(SectionKeys.Traffic, _ids);
        foreach (var id in _ids)
            if (TryPose(SectionKeys.Traffic, id, out var pose, out var rest) && (Gde.Traffic.VehicleKind)rest.Byte() != Gde.Traffic.VehicleKind.Bike)
                into.Add((id, pose.Position, pose.Heading));
    }

    /// <summary>The police units that are after <paramref name="target"/>, for the map.</summary>
    public void CopyPursuit(PlayerId target, List<Gde.Game.Map.MapUnit> into)
    {
        client.View.Ids(SectionKeys.Police, _ids);
        foreach (var id in _ids)
        {
            if (!TryPose(SectionKeys.Police, id, out var pose, out var rest)) continue;
            var kind = (Gde.Police.PoliceUnitKind)rest.Byte();
            if (new PlayerId(rest.I32()) != target) continue;
            var sees = rest.Bool();
            var range = rest.Bool() ? 0 : Gde.Game.Main.SightRange(kind);
            into.Add(new Gde.Game.Map.MapUnit(pose.Position.X, pose.Position.Y, pose.Heading, kind, range, sees));
        }
    }

    /// <summary>Where the own vehicle is drawn this frame: between two ticks, where the camera looks.</summary>
    internal (long Id, WorldPos At, double Heading)? OwnShown { get; set; }

    /// <summary>Fills the models of this frame; draw them with blend 1.</summary>
    public void Fill(VehicleFleet fleet, CharacterRenderer people, VehicleCatalog catalog, Func<WorldPos, WorldPos> grounded,
        GuestOutfits outfits, Police.PoliceView police, Span<WorldPos> sirens, out int sirenCount, long hidden = 0,
        CrewDoors? crew = null, double now = 0, double originX = 0, double originY = 0)
    {
        sirenCount = 0;
        police.Begin();
        fleet.Begin();
        people.Begin();
        _rigs.Begin();
        // drivers in a rage are out of their car
        _raged.Clear();
        client.View.Ids(ExtraPeopleSection.Key_, _ids);
        foreach (var id in _ids)
            if (id >= ExtraPeopleSection.AngryDrivers && TryPose(ExtraPeopleSection.Key_, id, out _, out var raging)) _raged.Add(raging.I32());
        client.View.Ids(SectionKeys.Traffic, _ids);
        foreach (var id in _ids)
        {
            if (!TryPose(SectionKeys.Traffic, id, out var pose, out var rest)) continue;
            var bike = (Gde.Traffic.VehicleKind)rest.Byte() == Gde.Traffic.VehicleKind.Bike;
            _rigs.Set(fleet, id, bike, rest.I32(), grounded(pose.Position), pose.Heading, 8, driverOut: _raged.Contains(id));
        }
        // the cars of the officers and the angry drivers, before the people who get out of them
        if (crew is not null) CrewCars(crew, catalog, grounded, now, originX, originY);
        client.View.Ids(SectionKeys.Police, _ids);
        foreach (var id in _ids)
        {
            if (!TryPose(SectionKeys.Police, id, out var pose, out var rest)) continue;
            var kind = (Gde.Police.PoliceUnitKind)rest.Byte();
            var target = new PlayerId(rest.I32());
            var sees = rest.Bool();
            var down = rest.Bool();
            if (kind == Gde.Police.PoliceUnitKind.Foot)
            {
                var officer = Gde.Police.PoliceIds.Unit((int)id).Value;
                if (crew is not null && crew.Out(officer, 0, pose.Position, out var stepping)) CrewFigure(people, grounded, officer, stepping, (int)id);
                else { people.Channel = Characters.StreetChannel.Police; people.Set(officer, grounded(pose.Position), pose.Heading, down ? 0 : 3, (int)id,
                    action: down ? CharacterAction.Down : CharacterAction.Move); people.Channel = Characters.StreetChannel.None; }
                people.Police(officer);
                continue;
            }
            var ground = kind is not (Gde.Police.PoliceUnitKind.Helicopter or Gde.Police.PoliceUnitKind.Boat) && OnRoad is { } road ? road(pose.Position, pose.Heading) : grounded(new WorldPos(pose.Position.X, pose.Position.Y));
            var unit = new Gde.Police.PoliceUnitView((int)id, kind, target, pose.Position, pose.Heading, down ? 0 : 12, sees, down);
            if (!police.Set(unit, PoliceFleet + id, fleet, ground, client.View.TryGetPlayer(target, out var chased) ? chased.Position : null))
                fleet.Set(PoliceFleet + id, Gde.Game.VehicleModels.Models.PoliceModel(id), ground, pose.Heading, PolicePaint, down ? 0 : 12, lights: down ? VehicleLights.Wrecked | VehicleLights.Off : VehicleLights.Siren,
                    who: new RiderWho((int)id, Police: true), crewed: !down);
            if (kind != Gde.Police.PoliceUnitKind.Helicopter && !down && sirenCount < sirens.Length) sirens[sirenCount++] = pose.Position;
        }
        client.View.Ids(ExtraPeopleSection.Key_, _ids);
        foreach (var id in _ids)
        {
            if (!TryPose(ExtraPeopleSection.Key_, id, out var pose, out var rest)) continue;
            var seed = rest.I32();
            var talking = rest.Bool();
            if (id < ExtraPeopleSection.AngryDrivers) people.Dress(id, outfits.WardenShirt, outfits.Trousers);
            var speed = rest.F32();
            if (crew is not null && id >= ExtraPeopleSection.AngryDrivers && crew.Out(id, seed, pose.Position, out var stepping))
                CrewFigure(people, grounded, id, stepping, seed);
            else people.Set(id, grounded(pose.Position), pose.Heading, speed, seed, Gde.Pedestrians.AgeGroup.Adult,
                talking ? CharacterAction.Talk : CharacterAction.Move);
        }
        if (crew is not null)
            foreach (var (person, pose) in crew.Leaving())
            {
                var officer = Gde.Police.PoliceIds.TryUnit(new EntityId(person), out var unit);
                CrewFigure(people, grounded, person, pose, officer ? (int)unit : (int)pose.Vehicle.Id);
                if (officer) people.Police(person);
            }
        client.View.Ids(SectionKeys.Vehicles, _ids);
        foreach (var id in _ids)
        {
            if (!client.View.TrySample(SectionKeys.Vehicles, id, out var from, out var to, out var k)) continue;
            if (id == hidden) continue;
            VehicleRecord a = VehicleRecord.Read(from), b = VehicleRecord.Read(to);
            var pose = Pose2.Lerp(new(a.Position, a.Heading), new(b.Position, b.Heading), k);
            var spec = catalog[b.Spec];
            if (OwnShown is { } shown && id == shown.Id) pose = new(shown.At, shown.Heading);
            else if (_own.Active && id == _ownId) pose = new(_own.Position, _own.Heading);
            else if (_ride.Active && id == _rideId) pose = new(_ride.Position, _ride.Heading);
            // dented and wrecked are the three bits from Dented1 up
            var damage = (VehicleLights)((b.Looks & 7) * (int)VehicleLights.Dented1);
            var driven = b.Occupants.Length > 0 && b.Occupants[0] is not null;
            if (spec.HasImplements) Gear?.Invoke(id, spec.Length, grounded(pose.Position), pose.Heading, (b.Lamps & 1024) != 0, (b.Lamps & 2048) != 0, b.Arm, Gde.Economy.FarmDriveSystem.IsHarvester(b.Spec), (b.Lamps & 4096) != 0);
            Parts?.Invoke(id, (Gde.Vehicles.LooseParts)(b.Looks >> 4), grounded(pose.Position), pose.Heading, spec, b.Paint > 0 ? Models.PaintColor(b.Paint) : Models.DefaultPaint(spec));
            var tuning = (Gde.Vehicles.TuningParts)b.Tuning;
            var panels = Gde.Vehicles.VehiclePanels.Unpack(b.Arm);
            Panels?.Invoke(id, panels, grounded(pose.Position), pose.Heading, spec, b.Paint > 0 ? Models.PaintColor(b.Paint) : Models.DefaultPaint(spec));
            fleet.Set(Own + id, b.Spec, grounded(pose.Position), pose.Heading,
                b.Paint > 0 ? Models.PaintColor(b.Paint) : b.Spec == "mug" ? OwnPaint : b.Spec == Gde.Transit.RealBusSystem.Model && (b.Lamps & 8192) != 0 ? Transit.TransitScene.Livery : Models.DefaultPaint(spec), b.Speed,
                rider: spec.TwoWheeled && driven, kit: tuning, arm: b.Arm & 4095, panels: panels, loose: b.Looks >> 4, doors: (b.Lamps & 64) != 0,
                who: new RiderWho((int)id, driven ? b.Occupants[0]!.Value.Value : 0),
                crewed: driven || (b.Lamps & 8192) != 0, aboard: b.Occupants,
                tilt: _own.Active && id == _ownId ? (float)_own.Tilt : (b.Lamps & 16) != 0 ? (float)Gde.Vehicles.BikeTricks.WheeliePitch : (b.Lamps & 32) != 0 ? (float)Gde.Vehicles.BikeTricks.StoppiePitch : 0,
                wear: (b.Looks & 8) != 0 && tuning == Gde.Vehicles.TuningParts.None ? Gde.Vehicles.VehicleWear.Code(id, spec) : 0,
                lights: damage | (driven || (b.Lamps & 8192) != 0 ? VehicleLights.None : VehicleLights.Off)
                    | ((b.Lamps & 1) != 0 ? VehicleLights.HighBeam : VehicleLights.None)
                    | ((b.Lamps & 2) != 0 ? VehicleLights.Left | VehicleLights.Right : VehicleLights.None)
                    | ((b.Lamps & 128) != 0 ? VehicleLights.Left : VehicleLights.None) | ((b.Lamps & 256) != 0 ? VehicleLights.Right : VehicleLights.None)
                    | ((b.Lamps & 4) != 0 ? VehicleLights.Braking : VehicleLights.None)
                    | ((b.Lamps & 8) != 0 ? VehicleLights.Coupled : VehicleLights.None)
                    | (driven && b.Speed < -0.3 ? VehicleLights.Reversing : VehicleLights.None)
                    | Models.With(VehicleLights.None, (Gde.Vehicles.LampParts)b.Broken)
                    | ((b.Looks & 4) != 0 ? VehicleLights.Off : VehicleLights.None)
                    | Models.With(VehicleLights.None, b.Flat));
        }
    }

    private static void CrewFigure(CharacterRenderer people, Func<WorldPos, WorldPos> grounded, long person, in Gde.Vehicles.BoardPose pose, int seed)
    {
        var (action, speed) = VehicleDoorView.ActionOf(pose);
        people.Set(person, grounded(pose.At), pose.Heading, speed, seed, action: action);
        people.Limbs(person, pose.Body);
    }

    private void CrewCars(CrewDoors crew, VehicleCatalog catalog, Func<WorldPos, WorldPos> grounded, double now, double originX, double originY)
    {
        crew.Begin(now, originX, originY);
        client.View.Ids(SectionKeys.Police, _ids);
        foreach (var id in _ids)
        {
            if (!TryPose(SectionKeys.Police, id, out var pose, out var rest)) continue;
            var kind = (Gde.Police.PoliceUnitKind)rest.Byte();
            rest.I32();
            rest.Bool();
            if (rest.Bool() || kind is not (Gde.Police.PoliceUnitKind.Patrol or Gde.Police.PoliceUnitKind.Interceptor or Gde.Police.PoliceUnitKind.Roadblock)) continue;
            crew.Car(PoliceFleet + id, catalog[Models.PoliceModel(id)], OnRoad?.Invoke(pose.Position, pose.Heading) ?? grounded(new WorldPos(pose.Position.X, pose.Position.Y)), pose.Heading, PolicePaint);
        }
        client.View.Ids(ExtraPeopleSection.Key_, _ids);
        foreach (var id in _ids)
        {
            if (id < ExtraPeopleSection.AngryDrivers || !TryPose(ExtraPeopleSection.Key_, id, out _, out var rest)) continue;
            var car = rest.I32();
            if (!TryPose(SectionKeys.Traffic, car, out var pose, out var traffic)) continue;
            traffic.Byte();
            var variant = traffic.I32();
            var spec = catalog[Gde.Vehicles.TrafficRigs.Of(variant).Model];
            var paint = Gde.Vehicles.TrafficLooks.Of(false, variant).Paint;
            crew.Car(car, spec, grounded(pose.Position), pose.Heading, paint > 0 ? Models.PaintColor(paint) : Models.DefaultPaint(spec));
        }
    }

    public int Count(string what)
    {
        client.View.Ids("game." + what, _ids);
        return _ids.Count;
    }

    /// <summary>Position and heading of a moving record; <paramref name="rest"/> reads what follows them.</summary>
    /// <summary>The place of a police car on the road it follows, given its heading.</summary>
    public Func<WorldPos, double, WorldPos>? OnRoad { get; set; }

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
