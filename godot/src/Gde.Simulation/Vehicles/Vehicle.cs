using Gde.Core;

namespace Gde.Vehicles;

public struct DriveInput
{
    public double Throttle, Steer, Brake, Pitch, Yaw;
    public bool Sprint, Assist, Horn, GearDown;
    public int Flaps;
    /// <summary>The trick key of a bicycle.</summary>
    public bool Trick;
    /// <summary>The number a driver elsewhere gave this input, 0 when it counts for nothing.</summary>
    public int Stamp;
}

/// <summary>What the upgrades of its owner do to a vehicle (factors on the catalogue figures).</summary>
public readonly record struct DriveBoost(double Speed, double Accel, double Brake, double Turn, bool Diff)
{
    public static readonly DriveBoost None = new(1, 1, 1, 1, false);
}

public enum SinkPhase : byte { None, Falling, Floating, Going, Sunk }

/// <summary>What damage does to a fixed wing; all zero is a whole one. Set by the aviation system.</summary>
public struct AirFault
{
    public double PowerLoss, Sputter, RollBias, LiftLoss, YawWobble, GearLoss, Clock;
}

/// <summary>State of one vehicle in the world. Only <see cref="VehicleSystem"/> changes it.</summary>
public sealed class Vehicle
{
    internal Vehicle(EntityId id, VehicleSpec spec)
    {
        Id = id;
        Spec = spec;
        Occupants = new PlayerId?[spec.Seats];
        Fuel = spec.TankLitres;
    }

    /// <summary>
    /// Makes this the new vehicle <paramref name="id"/>, as if just built: parked cars come and go all the time and
    /// reuse what left. Every field starts over; VehiclePoolTests compares them all with a new one.
    /// </summary>
    internal void Reuse(EntityId id, VehicleSpec spec)
    {
        (Id, Spec, Boost, StolenBy) = (id, spec, DriveBoost.None, null);
        X = Y = Z = Heading = Speed = Rolling = DriftX = DriftY = Spin = Steer = VerticalSpeed = Pitch = Roll = 0;
        Hop = HopSpeed = BurnLeft = Lever = Rotor = SinkTime = SinkDirection = ArmLift = BucketTilt = Nitro = 0;
        PedalTime = HoldStill = HoldSign = HitCooldown = AlarmLeft = CleanMetres = CleanHealth = 0;
        CleanDriver = default;
        (Health, Fuel, Gear, Paint, Doused) = (100, spec.TankLitres, 1, 0, 0);
        Disabled = Wrecked = Fallen = ClimbOut = Foreign = Lent = Street = Passing = Locked = InDitch = Manned = DoorsOpen = false;
        (SailTrim, Capsized) = (0.6, 0);
        (Flare, FlareUsed) = (0, false);
        FlatWheel = FlatWheel.None;
        Manual = HighBeam = Hazards = Boosting = Sliding = Preached = Lowered = Pto = false;
        Indicator = 0;
        (Work, Load, ImplementBroken) = (0, 0, false);
        (OnGround, Sink, Tuning) = (true, SinkPhase.None, TuningParts.None);
        Array.Clear(Occupants);
        (Towing, TowedBy, Input, Air, Dents, Bike) = (null, null, default, default, default, default);
        Lamps = LampParts.None;
        StampSteps = 0;
    }

    public EntityId Id { get; private set; }
    /// <summary>The catalogue figures with <see cref="Boost"/> applied.</summary>
    public VehicleSpec Spec { get; internal set; }
    public DriveBoost Boost { get; internal set; } = DriveBoost.None;
    /// <summary>Who took it from somebody else; null for a bought, lent or untouched vehicle.</summary>
    public PlayerId? StolenBy;
    public double X, Y, Z, Heading;
    /// <summary>Forward speed in m/s, negative when reversing.</summary>
    public double Speed;
    /// <summary>World velocity on top of Speed (slide after a hit or drift); for helicopters the whole velocity.</summary>
    public double DriftX, DriftY;
    public double Spin, Steer, VerticalSpeed, Pitch, Roll;

    /// <summary>
    /// The steering (-1..1, positive to the right) of a vehicle that is put along a path: from how it turned (radians,
    /// counter clockwise) over the metres it rolled.
    /// </summary>
    public static double SteerOfPath(double turned, double rolled, double length) =>
        rolled < 0.001 ? 0 : Math.Clamp(Math.Atan(length * 0.6 * turned / rolled) / 0.5, -1, 1);
    /// <summary>Speed of a vehicle that is only moved along a path (parking), so its wheels turn; 0 otherwise. Not saved.</summary>
    public double Rolling;
    /// <summary>Height above the road and its speed, while a bounced vehicle is in the air; not saved.</summary>
    public double Hop, HopSpeed;
    public double Health = 100;
    public double Fuel;
    /// <summary>Where it was hit; decides the loose parts.</summary>
    public VehicleDents Dents;
    /// <summary>The lamps that are broken.</summary>
    public LampParts Lamps;
    public BikeTricks Bike;
    public double BurnLeft;
    /// <summary>Drops of water that hit the fire; not saved.</summary>
    internal int Doused;
    public double Lever;
    public double Rotor;
    /// <summary>Seconds left of the flare of an autorotation, and whether it was used in this fall.</summary>
    public double Flare;
    public bool FlareUsed;
    public bool Disabled, Wrecked, Fallen, OnGround = true;
    /// <summary>The flat tyre, if there is one; see <see cref="Tyres"/>.</summary>
    public FlatWheel FlatWheel;
    public bool FlatTyre => FlatWheel != FlatWheel.None;
    /// <summary>Over the edge of the water; anything but <see cref="SinkPhase.None"/> is no longer driven.</summary>
    public SinkPhase Sink;
    internal double SinkTime, SinkDirection;
    /// <summary>Relaxed flying climbs gently away after take-off.</summary>
    public bool ClimbOut;
    /// <summary>A parked car off the street that nobody opened yet.</summary>
    public bool Locked;
    /// <summary>Seconds the alarm still sounds.</summary>
    public double AlarmLeft;
    /// <summary>Metres this driver covered without a new dent.</summary>
    public double CleanMetres;
    internal PlayerId CleanDriver;
    internal double CleanHealth;
    /// <summary>The police said something about this smoking engine.</summary>
    internal bool Preached;
    /// <summary>Lent for a mission, job, hire or lesson: never anybody's own, so no books, parking or garage.</summary>
    public bool Lent;
    /// <summary>Somebody else's: the first player to drive it commits theft.</summary>
    public bool Foreign;
    /// <summary>It came off the street or out of the traffic: such a vehicle carries its dirt and rust, also once taken.</summary>
    public bool Street;
    /// <summary>A road user of the polder that drives by the clock: not saved until somebody touches it.</summary>
    public bool Passing;
    /// <summary>A farmer of the countryside is at the wheel: not one of the seats, which are for players.</summary>
    public bool Manned;
    /// <summary>A scheduled bus standing at its stop; not saved.</summary>
    public bool DoorsOpen;
    /// <summary>A colour of <see cref="TrafficLooks.Paints"/> counting from 1; 0 is the model's own.</summary>
    public int Paint;
    /// <summary>Upgrades that show on the outside.</summary>
    public TuningParts Tuning;
    public bool Manual, HighBeam, Hazards, Boosting;
    /// <summary>Wheels in a ditch; a derived state, not saved.</summary>
    public bool InDitch;
    /// <summary>A sailboat: the sheet (0 loose, 1 tight) and the seconds it still lies capsized; neither is saved.</summary>
    public double SailTrim = 0.6, Capsized;
    /// <summary>A tractor: the lift is down, the PTO runs.</summary>
    public bool Lowered, Pto;
    /// <summary>What hangs behind a tractor while it works: 0 the bare lift, else 1 + the number of the farm task.</summary>
    public byte Work;
    /// <summary>How full the implement is, 0 to 1: seed, manure and spray run out, the harvest piles up.</summary>
    public float Load;
    /// <summary>The implement broke and works again once repaired (#1885).</summary>
    public bool ImplementBroken;
    /// <summary>The turn indicator: -1 left, 1 right, 0 off. Not saved.</summary>
    public int Indicator;
    /// <summary>The arm and bucket of the loader in radians from the driving position.</summary>
    public double ArmLift, BucketTilt;
    /// <summary>The gear of a manual box; 0 is neutral.</summary>
    public int Gear = 1;
    public double Nitro;
    /// <summary>Seat 0 is the driver.</summary>
    public PlayerId?[] Occupants { get; }
    public EntityId? Towing, TowedBy;
    public DriveInput Input;
    /// <summary>The steps driven with the current stamped input; not saved.</summary>
    public int StampSteps;
    public AirFault Air;

    internal double PedalTime, HoldStill, HoldSign, HitCooldown;
    internal bool Sliding;

    public PlayerId? Driver => Occupants.Length > 0 ? Occupants[0] : null;
    public WorldPos Position => new(X, Y, Z);

    public int SeatOf(PlayerId player)
    {
        for (var i = 0; i < Occupants.Length; i++)
            if (Occupants[i] == player) return i;
        return -1;
    }

    /// <summary>World position of a seat: two abreast from the front, the driver on the left.</summary>
    public WorldPos SeatPosition(int seat)
    {
        double along = 0, side = 0;
        // a bus: its own chairs
        if (Spec.Family == VehicleFamily.Bus && Gde.Traffic.Occupants.Places(Spec) is var chairs && seat >= 0 && seat < chairs.Length)
            (along, side) = (chairs[seat].Along, chairs[seat].Right);
        else
        // the pillion sits behind the rider, not beside them
        if (Spec.TwoWheeled) along = -0.45 * seat;
        else if (Spec.Seats > 1)
        {
            var rows = (Spec.Seats + 1) / 2;
            var row = seat / 2;
            along = Spec.Length * (0.1 - 0.5 * row / Math.Max(1, rows));
            side = (seat % 2 == 0 ? -0.5 : 0.5) * Spec.Radius;
        }
        double c = Math.Cos(Heading), s = Math.Sin(Heading);
        return new WorldPos(X + c * along - s * side, Y + s * along + c * side, Z);
    }
}
