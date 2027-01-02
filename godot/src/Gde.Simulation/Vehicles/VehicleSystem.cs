using Gde.Core;
using Gde.Combat;

namespace Gde.Vehicles;

/// <summary>
/// All vehicles of the session. Every player is equal: whoever sits in seat 0 drives, any seat can be
/// taken over when free. The system runs where the authoritative simulation runs.
/// </summary>
public sealed partial class VehicleSystem(VehicleCatalog catalog, IVehicleWorld world, IWallet? wallet = null) : ISystem
{
    private const double Reach = 2.5, EnterSpeed = 3, ExitSpeed = 8, BlastReach = 9, CrashScale = 0.32, PlayerCrash = 2;
    private const double GameHourSeconds = 60;

    /// <summary>Each driver's own share of crash damage (difficulty); unset is all of it.</summary>
    public Func<PlayerId, double>? DriverDamage { get; set; }

    /// <summary>The driver's own drift and cycling help on the road; null leaves the input as it came.</summary>
    public Func<PlayerId, bool?>? DriverAssist { get; set; }

    /// <summary>Whether the driver waits for a start signal: the vehicle stands with the handbrake on.</summary>
    public Func<PlayerId, bool>? StartHeld { get; set; }

    private readonly List<Vehicle> _vehicles = [];
    private long _nextId = 1;
    // parked cars that left the street, to be parked again as new ones
    private readonly List<Vehicle> _spare = [];
    private const int Spares = 128;

    public string Key => "vehicles";
    public VehicleCatalog Catalog => catalog;
    public IReadOnlyList<Vehicle> Vehicles => _vehicles;

    /// <summary>Whether a building or water stands there; an aircraft that is put down turns to a free run-up.</summary>
    public Func<double, double, bool>? RunBlocked { get; set; }

    /// <summary>Where the drive a player is on may be skipped to; null: there is nothing to skip.</summary>
    public Func<PlayerId, WorldPos?>? SkipTarget { get; set; }

    public Vehicle Spawn(string specId, double x, double y, double heading = 0, bool foreign = false, bool lent = false)
    {
        var v = Make(new EntityId(_nextId++), catalog[specId]);
        (v.X, v.Y, v.Heading, v.Foreign, v.Street, v.Lent) = (x, y, heading, foreign, foreign, lent);
        v.Z = world.GroundHeight(x, y);
        _vehicles.Add(v);
        AddRear(v);
        return v;
    }

    /// <summary>
    /// <see cref="Spawn"/> under the number a vehicle that was not saved had before a load: whoever saved that
    /// number finds it again, and loading hands out no new one. A number that is taken gets a fresh one.
    /// </summary>
    internal Vehicle Respawn(EntityId id, string specId, double x, double y, double heading, bool foreign)
    {
        if (id.Value <= 0 || Find(id) is not null) return Spawn(specId, x, y, heading, foreign);
        var next = Math.Max(_nextId, id.Value + 1);
        _nextId = id.Value;
        var v = Spawn(specId, x, y, heading, foreign);
        _nextId = next;
        return v;
    }

    private Vehicle Make(EntityId id, VehicleSpec spec)
    {
        for (var i = _spare.Count - 1; i >= 0; i--)
        {
            var spare = _spare[i];
            if (spare.Occupants.Length != spec.Seats) continue;
            _spare.RemoveAt(i);
            spare.Reuse(id, spec);
            return spare;
        }
        return new Vehicle(id, spec);
    }

    /// <summary>
    /// <see cref="Remove"/> for a vehicle nobody is near and nobody holds: the object is used again for a later one.
    /// Whoever keeps a vehicle keeps its id, not the object.
    /// </summary>
    internal void Retire(EntityId id)
    {
        if (Find(id) is not { } v) return;
        var rear = v.Towing is { } towed && Find(towed) is { } trailer && trailer.Spec.Id == v.Spec.Rear ? trailer : null;
        Remove(id);
        if (_spare.Count < Spares) _spare.Add(v);
        if (rear is not null && _spare.Count < Spares) _spare.Add(rear);
    }

    // the rear of an articulated bus is a trailer that cannot come off (game/js/vehicle/trailer.js)
    private void AddRear(Vehicle v)
    {
        if (v.Spec.Rear is { } rear && v.Towing is null) Couple(v, Spawn(rear, v.X, v.Y, v.Heading));
    }

    public void SetBoost(Vehicle vehicle, DriveBoost boost)
    {
        if (vehicle.Boost == boost) return;
        vehicle.Boost = boost;
        var stock = catalog[vehicle.Spec.Id];
        vehicle.Spec = boost == DriveBoost.None ? stock : stock with
        {
            TopSpeed = stock.TopSpeed * boost.Speed, Accel = stock.Accel * boost.Accel,
            Brake = stock.Brake * boost.Brake, TurnRate = stock.TurnRate * boost.Turn,
        };
    }

    public Vehicle? Find(EntityId id)
    {
        for (var i = 0; i < _vehicles.Count; i++)
            if (_vehicles[i].Id == id) return _vehicles[i];
        return null;
    }

    public Vehicle? VehicleOf(PlayerId player)
    {
        for (var i = 0; i < _vehicles.Count; i++)
            if (_vehicles[i].SeatOf(player) >= 0) return _vehicles[i];
        return null;
    }

    public void Remove(EntityId id)
    {
        if (Find(id) is not { } v) return;
        if (v.Towing is { } towed && Find(towed) is { } trailer)
        {
            if (trailer.Spec.Id == v.Spec.Rear) _vehicles.Remove(trailer);
            else trailer.TowedBy = null;
        }
        if (v.TowedBy is { } towing && Find(towing) is { } tractor) tractor.Towing = null;
        _vehicles.Remove(v);
    }

    /// <summary>Takes a player out of their seat without moving them: for the story, which puts them elsewhere.</summary>
    public void Eject(PlayerId player, SimContext context)
    {
        if (VehicleOf(player) is not { } v) return;
        var seat = v.SeatOf(player);
        v.Occupants[seat] = null;
        if (seat == 0) v.Input = default;
        context.Publish(new VehicleExited(player, v.Id));
    }

    /// <summary>Something too heavy to stop: the vehicle is flung away at the given speed and damaged.</summary>
    public void Struck(Vehicle v, double vx, double vy, double spin, double raw, double cooldown, SimContext context)
    {
        v.Speed = 0;
        Collision.SetVelocity(v, vx, vy);
        v.Spin = spin;
        v.HitCooldown = cooldown;
        context.Publish(new VehicleImpact(v.Id, v.Position, 1));
        Damage(v, raw, context);
    }

    /// <summary>For garages and missions: paying is the caller's business.</summary>
    public void Repair(EntityId id)
    {
        if (Find(id) is not { } v) return;
        v.Health = 100;
        v.Dents = default;
        v.Lamps = LampParts.None;
        v.Disabled = v.Wrecked = v.Fallen = false;
        v.FlatWheel = FlatWheel.None;
        v.AlarmLeft = 0;
        v.BurnLeft = 0;
        v.Sink = SinkPhase.None;
        v.Pitch = v.VerticalSpeed = 0;
    }

    // a race started over (R held): back on the start, standing still
    private void Replace(Gde.Activities.ActivityRestarted again, SimContext context)
    {
        if (VehicleOf(again.Player) is { } v && v.SeatOf(again.Player) == 0)
        {
            (v.X, v.Y, v.Z, v.Heading) = (again.At.X, again.At.Y, again.At.Height, again.Heading);
            (v.Speed, v.DriftX, v.DriftY, v.Spin, v.VerticalSpeed, v.Hop, v.HopSpeed) = (0, 0, 0, 0, 0, 0, 0);
        }
        else if (context.Find(again.Player) is { } walker)
        {
            walker.Position = again.At;
        }
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (HandleControls(command, context)) return;
        switch (command)
        {
            case EnterVehicle enter: Enter(enter, context); break;
            case ExitVehicle exit: Exit(exit.Player, context); break;
            case SkipDrive skip:
                if (SkipTarget?.Invoke(skip.Player) is { } to && VehicleOf(skip.Player) is { } driven && driven.Driver == skip.Player)
                    (driven.X, driven.Y, driven.Speed) = (to.X, to.Y, 0);
                break;
            case SwapVehicle swap: Swap(swap.Player, context); break;
            case MoveCommand move: Settle(move, context); break;
            case SwitchSeat change: Switch(change, context); break;
            case DriveCommand drive: Steer(drive); break;
            case ToggleTrailer toggle: Trailer(toggle.Player, context); break;
            case Refuel refuel: Fill(refuel, context); break;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is Gde.Activities.ActivityRestarted again) Replace(again, context);
        if (happened is VehicleStruck struck && Find(struck.Vehicle) is { } aimed && Guarded?.Invoke(struck.Attacker, aimed) != true) Shot(struck, context);
        if (happened is VehicleDoused doused) Douse(doused.Vehicle);
        if (happened is Explosion blast) Blasted(blast, context);
        if (happened is Gde.Police.PoliceShotHit bullet && VehicleOf(bullet.Player) is { } hit)
            Shot(new VehicleStruck(bullet.Player, hit.Id, bullet.Damage * Gde.Police.PoliceRules.ShotVehicleScale), context);
        if (happened is Gde.Police.PoliceRam ram) Rammed(ram, context);
        if (happened is NearMiss miss) FillNitro(miss);
        if (happened is VehicleWrecked wreck) StrewGlass(wreck.Vehicle);
        if (happened is SpikesDropped spikes)
        {
            if (_strips.Count >= MaxStrips) _strips.RemoveAt(0);
            _strips.Add(new SpikeStrip(spikes.Where.X, spikes.Where.Y, spikes.Angle, SpikeLife));
        }
        if (happened is not PlayerLeft left || context.Find(left.Player) is { Connected: true }) return;
        if (VehicleOf(left.Player) is not { } v) return;
        var seat = v.SeatOf(left.Player);
        v.Occupants[seat] = null;
        if (seat == 0) v.Input = default;
        context.Publish(new VehicleExited(left.Player, v.Id));
    }

    /// <summary>Gunfire takes health straight off (combat.js); combat has scaled it already.</summary>
    private void Shot(VehicleStruck struck, SimContext context)
    {
        if (Find(struck.Vehicle) is not { Wrecked: false, Spec.Heavy: false } v || struck.Damage <= 0) return;
        if (struck.Where is { } at)
        {
            var (ahead, right) = Local(v, at.X, at.Y);
            v.Lamps |= VehicleLamps.Shot(ahead, right, v.Lamps);
        }
        v.Health = Math.Max(0, v.Health - struck.Damage);
        if (v.Health <= 0) Wreck(v, context);
    }

    /// <summary>A hit from the world at (x, y): breaks the lamps on that corner.</summary>
    internal static void Strike(Vehicle v, double x, double y, double closing)
    {
        var (ahead, right) = Local(v, x, y);
        var hit = VehicleLamps.Crash(ahead, right, closing);
        if ((hit & ~v.Lamps) == 0) return;
        v.Lamps |= hit;
        // a broken lamp is work for the garage, however soft the knock was
        v.Health = Math.Min(v.Health, 99);
    }

    // the direction towards a point, as (ahead, right) with the longer of the two at most one
    private static (double Ahead, double Right) Local(Vehicle v, double x, double y)
    {
        double dx = x - v.X, dy = y - v.Y, c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
        double half = Math.Max(0.3, v.Spec.Length / 2), wide = Math.Max(0.2, v.Spec.Radius);
        double ahead = (dx * c + dy * s) / half, right = (-dx * s + dy * c) / wide;
        var over = Math.Max(1, Math.Max(Math.Abs(ahead), Math.Abs(right)));
        return (ahead / over, right / over);
    }

    private const int DouseHits = 28;

    // throwables.js: the pistol holds the fire off, and after enough water it is out
    private void Douse(EntityId id)
    {
        if (Find(id) is not { Wrecked: false, Disabled: true } v) return;
        v.BurnLeft += 0.3;
        if (++v.Doused < DouseHits) return;
        (v.Disabled, v.Doused, v.Health) = (false, 0, 38);
    }

    // carbide and fireworks near the ground batter and shove what stands around (throwables.js explode)
    private void Blasted(Explosion blast, SimContext context)
    {
        if (!blast.Carbid && blast.Where.Height >= 3.5) return;
        var scale = blast.Carbid ? 1.15 : 0.42;
        var reach = 9 * scale;
        foreach (var v in Vehicles)
        {
            if (v.Wrecked || v.Spec.Heavy || v.Sink != SinkPhase.None || v.Spec.Family == VehicleFamily.Boat || Guarded?.Invoke(blast.Attacker, v) == true) continue;
            double dx = v.X - blast.Where.X, dy = v.Y - blast.Where.Y, d = Math.Sqrt(dx * dx + dy * dy);
            if (d > reach) continue;
            var k = 1 - d / reach;
            Strike(v, blast.Where.X, blast.Where.Y, 14 * k * scale);
            if (d > 0.1) { v.DriftX += dx / d * 4 * k; v.DriftY += dy / d * 4 * k; }
            if (v.Disabled) { v.BurnLeft -= 6 * k; continue; }
            v.Health = Math.Max(0, v.Health - 90 * k * scale);
            if (v.Health <= 0) Wreck(v, context);
        }
    }

    private static void Refuse(PlayerId player, string reason, SimContext context) =>
        context.Publish(new VehicleRefused(player, new TextKey("vehicle.msg." + reason)));

    private static double Gap(Vehicle v, WorldPos p)
    {
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading), dx = p.X - v.X, dy = p.Y - v.Y;
        double along = Math.Max(0, Math.Abs(dx * c + dy * s) - v.Spec.Length / 2), side = Math.Max(0, Math.Abs(-dx * s + dy * c) - v.Spec.Radius);
        var body = Math.Sqrt(along * along + side * side);
        if (!v.Spec.Heavy) return body;
        // the foot of the stairs of the airliner stands well clear of its side
        var (x, y) = Boarding.Entry(v.Spec, v.X, v.Y, v.Heading);
        return Math.Min(body, Math.Sqrt((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y)));
    }

    /// <summary>A seat of somebody who is not connected (after loading) counts as free.</summary>
    private static bool Free(Vehicle v, int seat, SimContext context) =>
        v.Occupants[seat] is not { } p || context.Find(p) is not { Connected: true };

    /// <summary>Whether this vehicle is not for this player, for example the mission vehicle of another story group.</summary>
    public Func<PlayerId, Vehicle, bool>? Reserved { get; set; }

    /// <summary>
    /// Whether this vehicle is safe from what this player shoots or blows up (passive mode covers property too);
    /// no player means a blast nobody can be named for.
    /// </summary>
    public Func<PlayerId?, Vehicle, bool>? Guarded { get; set; }

    private void Enter(EnterVehicle command, SimContext context)
    {
        if (context.Find(command.Player) is not { } player || VehicleOf(player.Id) is not null) return;
        if (Find(command.Vehicle) is not { } v || v.Spec.Seats == 0) return;
        if (v.Wrecked || v.Disabled || v.Sink != SinkPhase.None) { Refuse(player.Id, "broken", context); return; }
        if (Reserved?.Invoke(player.Id, v) == true) { Refuse(player.Id, "reserved", context); return; }
        if (Gap(v, player.Position) > Reach || Math.Abs(v.Z - player.Position.Height) > 3) { Refuse(player.Id, "too_far", context); return; }
        // a slow cyclist of the Ommeland can be taken off the bike
        if (Math.Max(Math.Abs(v.Speed), v.Rolling) > (v.Passing && v.Spec.Family == VehicleFamily.Bicycle ? Gde.Traffic.TrafficSystem.TakeBikeSpeed : EnterSpeed)) { Refuse(player.Id, "moving", context); return; }
        if (v.Locked && !PickLock(v, player, context)) return;
        var seat = command.Seat;
        if (seat < 0)
        {
            // from where they stand: the server picks, so that two never get the same seat
            seat = Boarding.SeatFor(new BoardVehicle(v.Id.Value, v.Spec, v.Position, v.Heading, v.Speed), player.Position, i => Free(v, i, context));
            if (seat < 0) { Refuse(player.Id, "full", context); return; }
        }
        else if (seat >= Boarding.SeatsOf(v.Spec) || !Free(v, seat, context)) { Refuse(player.Id, "seat_taken", context); return; }
        Sit(v, seat, player, context);
    }

    private static void Sit(Vehicle v, int seat, Player player, SimContext context)
    {
        v.Occupants[seat] = player.Id;
        if (seat == 0)
        {
            v.Input = new DriveInput { Assist = true, GearDown = true };
            v.Fallen = false;
            if (v.Foreign)
            {
                v.Foreign = false;
                v.StolenBy = player.Id;
                context.Publish(new CrimeCommitted(player.Id, CrimeKind.Theft, v.Position));
            }
        }
        player.Position = v.SeatPosition(seat);
        context.Publish(new VehicleEntered(player.Id, v.Id, seat));
    }

    private void Switch(SwitchSeat command, SimContext context)
    {
        if (context.Find(command.Player) is not { } player || VehicleOf(player.Id) is not { } v) return;
        var from = v.SeatOf(player.Id);
        if (command.Seat < 0 || command.Seat >= Boarding.SeatsOf(v.Spec) || command.Seat == from) return;
        if (!Free(v, command.Seat, context)) { Refuse(player.Id, "seat_taken", context); return; }
        v.Occupants[from] = null;
        if (from == 0) v.Input = default;
        Sit(v, command.Seat, player, context);
    }

    /// <summary>
    /// Down into another chair of the bus one walks about in. Whoever stands and had that chair gets the old one; a
    /// chair somebody sits on is not to be had.
    /// </summary>
    public bool Reseat(PlayerId id, int seat, Func<PlayerId, bool> standing, SimContext context)
    {
        if (context.Find(id) is not { } player || VehicleOf(id) is not { } v || seat < 0 || seat >= Boarding.SeatsOf(v.Spec)) return false;
        var from = v.SeatOf(id);
        if (seat == from) return true;
        if (v.Occupants[seat] is { } other && context.Find(other) is { Connected: true })
        {
            if (seat == 0 || !standing(other)) return false;
            (v.Occupants[from], v.Occupants[seat]) = (other, id);
            player.Position = v.SeatPosition(seat);
            context.Publish(new VehicleEntered(id, v.Id, seat));
            return true;
        }
        v.Occupants[from] = null;
        Sit(v, seat, player, context);
        return true;
    }

    private void Steer(DriveCommand c)
    {
        if (VehicleOf(c.Player) is not { } v || v.Driver != c.Player) return;
        static double Axis(double a) => double.IsFinite(a) ? Math.Clamp(a, -1, 1) : 0;
        v.StampSteps = 0;
        v.Input = new DriveInput
        {
            Stamp = c.Stamp,
            Throttle = Axis(c.Throttle), Steer = Axis(c.Steer), Brake = Math.Max(0, Axis(c.Brake)), Pitch = Axis(c.Pitch), Yaw = Axis(c.Yaw),
            Sprint = c.Sprint, Assist = c.Assist, Horn = c.Horn, Flaps = c.Flaps, GearDown = c.GearDown, Trick = c.Trick,
        };
    }

    private void Trailer(PlayerId id, SimContext context)
    {
        // the same keys work the arm of the loader
        if (VehicleOf(id) is not { } v || v.Driver != id || v.Spec.Id == "laadmachine") return;
        if (Math.Abs(v.Speed) > 1) { Refuse(id, "moving", context); return; }
        if (v.Spec.Rear is not null) return;
        if (v.Towing is { } current)
        {
            if (Find(current) is { } towed) { towed.TowedBy = null; towed.Spin = towed.Speed = 0; }
            v.Towing = null;
            // the little flat cart of a quad or tractor goes back where it came from
            if (CarriesCart(v) && Find(current)?.Spec.Id == Cart) Remove(current);
            return;
        }
        var (hx, hy) = HitchPoint(v);
        for (var i = 0; i < _vehicles.Count; i++)
        {
            var t = _vehicles[i];
            if (t.Spec.Coupling is null || t.Spec.Coupling != v.Spec.Hitch || t.TowedBy is not null) continue;
            var (kx, ky) = CouplingPoint(t);
            if ((kx - hx) * (kx - hx) + (ky - hy) * (ky - hy) > 1.6 * 1.6 || Math.Abs(Physics.Wrap(t.Heading - v.Heading)) > 0.45) continue;
            (v.Towing, t.TowedBy) = (t.Id, v.Id);
            Follow(v, t, 0);
            return;
        }
        // a quad or a tractor gets a small flat cart of its own (game/js/aanhangerkoppel.js)
        if (CarriesCart(v)) Couple(v, Spawn(Cart, v.X, v.Y, v.Heading));
        else Refuse(id, "no_trailer", context);
    }

    private const string Cart = "bagagekar";
    private static bool CarriesCart(Vehicle v) => v.Spec.Id == "quad" || v.Spec.Id.StartsWith("trekker", StringComparison.Ordinal) && v.Spec.Id != "trekkerlimo";

    private static (double X, double Y) HitchPoint(Vehicle v)
    {
        // a fifth wheel sits over the rear axle, a tow ball behind the bumper
        var back = v.Spec.Hitch switch { "fifthwheel" => 1.6, "turntable" => v.Spec.Length / 2, _ => v.Spec.Length / 2 + 0.15 };
        return (v.X - Math.Cos(v.Heading) * back, v.Y - Math.Sin(v.Heading) * back);
    }

    private static double CouplingAhead(VehicleSpec trailer) => trailer.Coupling switch
    {
        "ball" => trailer.Axle,
        // the rear of a bus starts at the joint
        "turntable" => trailer.Length / 2,
        _ => trailer.Length / 2 - 0.8,
    };

    private static (double X, double Y) CouplingPoint(Vehicle t)
    {
        var ahead = CouplingAhead(t.Spec);
        return (t.X + Math.Cos(t.Heading) * ahead, t.Y + Math.Sin(t.Heading) * ahead);
    }

    // game/js/vehicle/trailer.js: below these the tyres of the trailer keep it in line
    private const double JointLimit = 1.1, FoldLimit = 1.65, BrakeGrip = 9, SideGrip = 7, SwingDamping = 2.5, MostSwing = 4;

    /// <summary>Braking hard or steering sharply at speed pushes the trailer round: its <see cref="Vehicle.Spin"/> is the swing.</summary>
    private static void Swing(Vehicle tractor, Vehicle trailer, double speedBefore, double headingBefore, double dt)
    {
        // the joint of a bus holds its rear: it neither swings nor jackknifes
        if (trailer.Spec.Coupling == "turntable") return;
        var speed = Math.Abs(tractor.Speed);
        if (speed < 0.5) { trailer.Spin = 0; return; }
        if (speed > 6)
        {
            var yaw = Physics.Wrap(tractor.Heading - headingBefore) / dt;
            var braking = tractor.Speed > 0 ? Math.Max(0, Math.Abs(speedBefore) - speed) / dt : 0;
            var fold = Physics.Wrap(tractor.Heading - trailer.Heading);
            var side = Math.Abs(fold) > 0.04 ? Math.Sign(fold) : Math.Sign(yaw);
            var push = Math.Max(0, Math.Min(braking, 30) - BrakeGrip) * 0.22 + Math.Max(0, speed * Math.Abs(yaw) - SideGrip) * 0.3
                + (tractor.Input.Brake > 0 && Math.Abs(yaw) > 0.3 ? 2 : 0);
            trailer.Spin += side * push * Math.Min(1, speed / 18) * dt;
        }
        trailer.Spin = Math.Clamp(trailer.Spin * Math.Exp(-SwingDamping * dt), -MostSwing, MostSwing);
    }

    /// <summary>A knock against a towed trailer sets it swinging; (nx, ny) is the way it is pushed.</summary>
    private static void Knock(Vehicle trailer, double nx, double ny, double closing)
    {
        var across = -nx * Math.Sin(trailer.Heading) + ny * Math.Cos(trailer.Heading);
        trailer.Spin = Math.Clamp(trailer.Spin + closing * across * 0.9 / trailer.Spec.Axle, -MostSwing, MostSwing);
    }

    /// <summary>Couples a trailer to a vehicle that has none, wherever it stands.</summary>
    internal void Couple(Vehicle tractor, Vehicle trailer)
    {
        (tractor.Towing, trailer.TowedBy) = (trailer.Id, tractor.Id);
        Follow(tractor, trailer, 0);
    }

    /// <summary>The axle only rolls along the trailer: its heading turns with the sideways movement of the coupling.</summary>
    private static void Follow(Vehicle tractor, Vehicle trailer, double dt)
    {
        var (hx, hy) = HitchPoint(tractor);
        if (dt > 0)
        {
            var (kx, ky) = CouplingPoint(trailer);
            var sideways = -Math.Sin(trailer.Heading) * (hx - kx) + Math.Cos(trailer.Heading) * (hy - ky);
            var heading = trailer.Heading + sideways / trailer.Spec.Axle - trailer.Spin * dt;
            var fold = Physics.Wrap(heading - tractor.Heading);
            var limit = trailer.Spec.Coupling == "turntable" ? JointLimit : FoldLimit;
            if (Math.Abs(fold) >= limit)
            {
                // it hits the cab: reversing ends here
                heading = tractor.Heading + Math.Sign(fold) * limit;
                trailer.Spin = 0;
                if (tractor.Speed < 0) tractor.Speed = 0;
            }
            // jackknifed, it scrubs off its speed
            if (Math.Abs(fold) > 1.3 && trailer.Spec.Coupling != "turntable" && tractor.Speed > 0) tractor.Speed *= Math.Exp(-2.5 * dt);
            trailer.Heading = Physics.Wrap(heading);
        }
        else trailer.Heading = tractor.Heading;
        var ahead = CouplingAhead(trailer.Spec);
        trailer.X = hx - Math.Cos(trailer.Heading) * ahead;
        trailer.Y = hy - Math.Sin(trailer.Heading) * ahead;
        trailer.Z = tractor.Z;
        trailer.Speed = tractor.Speed;
    }

    private void Fill(Refuel command, SimContext context)
    {
        if (context.Find(command.Player) is not { } player) return;
        var v = VehicleOf(player.Id);
        for (var i = 0; v is null && i < _vehicles.Count; i++)
            if (_vehicles[i].Spec.TankLitres > 0 && Gap(_vehicles[i], player.Position) <= Reach) v = _vehicles[i];
        if (v is null) { Refuse(player.Id, "too_far", context); return; }
        if (v.Spec.TankLitres <= 0) { Refuse(player.Id, "no_tank", context); return; }
        if (Math.Abs(v.Speed) > 1) { Refuse(player.Id, "moving", context); return; }
        var price = world.FuelPrice(v.X, v.Y);
        if (price <= 0 || wallet is null) { Refuse(player.Id, "no_pump", context); return; }
        var litres = Math.Min(v.Spec.TankLitres - v.Fuel, command.MaxLitres);
        if (litres < 0.5) { Refuse(player.Id, "tank_full", context); return; }
        litres = Math.Min(litres, Math.Floor(wallet.Balance(player.Id) / price * 10) / 10);
        if (!(litres >= 1) || !wallet.TrySpend(player.Id, (long)Math.Round(litres * price), new TextKey("vehicle.msg.fuel_bought"), context))
        {
            Refuse(player.Id, "no_money", context);
            return;
        }
        v.Fuel = Math.Min(v.Spec.TankLitres, v.Fuel + litres);
    }
}
