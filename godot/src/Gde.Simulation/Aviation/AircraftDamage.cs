using Gde.Vehicles;

namespace Gde.Aviation;

public enum AirZone { Motor, WingLeft, WingRight, Tail, Body, Gear, Rotor, TailRotor }

public enum ZoneState { Whole, Yellow, Red, Gone }

/// <summary>
/// Aircraft damage (game/js/aircraftdamage.js): the vehicle's health stays the truth; the zones are a division of
/// it, 100 (whole) to 0 (gone). Not saved. No pilot or passenger is ever shown or hurt.
/// </summary>
public sealed class AirZones
{
    public const double GreenAt = 65, RedBelow = 30, FireBelow = 15, SmokeBelow = 55, FireHealth = 30, ExtraBurn = 14, MaxLandingHit = 28;

    private static readonly AirZone[] PlaneZones = [AirZone.Motor, AirZone.WingLeft, AirZone.WingRight, AirZone.Tail, AirZone.Body, AirZone.Gear];
    private static readonly AirZone[] HeliZones = [AirZone.Rotor, AirZone.TailRotor, AirZone.Motor, AirZone.Body];

    private readonly double[] _zones = [100, 100, 100, 100, 100, 100, 100, 100];

    public AirZones(bool helicopter) => Helicopter = helicopter;

    public bool Helicopter { get; }
    public ReadOnlySpan<AirZone> Zones => Helicopter ? HeliZones : PlaneZones;
    public double this[AirZone zone] { get => _zones[(int)zone]; set => _zones[(int)zone] = Math.Clamp(value, 0, 100); }

    public static ZoneState StateOf(double health) =>
        !(health > 0) ? ZoneState.Gone : health >= GreenAt ? ZoneState.Whole : health >= RedBelow ? ZoneState.Yellow : ZoneState.Red;

    public void Reset()
    {
        for (var i = 0; i < _zones.Length; i++) _zones[i] = 100;
    }

    /// <summary>The zone under a point of the aircraft: x along the nose, side to the right positive.</summary>
    public AirZone ZoneAt(double x, double side, double length, double width)
    {
        double a = x / Math.Max(0.1, length / 2), b = Math.Abs(side) / Math.Max(0.1, width / 2);
        if (Helicopter)
        {
            if (x < -length * 0.3) return AirZone.TailRotor;
            if (x > length * 0.18 || (a > -0.2 && b > 0.55)) return AirZone.Motor;
            return b > 0.4 ? AirZone.Rotor : AirZone.Body;
        }
        if (b > 0.32) return side < 0 ? AirZone.WingLeft : AirZone.WingRight;
        return a > 0.5 ? AirZone.Motor : a < -0.55 ? AirZone.Tail : AirZone.Body;
    }

    private static AirZone? Neighbour(AirZone zone) => zone switch
    {
        AirZone.Body => null,
        AirZone.Rotor => AirZone.Motor,
        _ => AirZone.Body,
    };

    /// <summary>A hit of damage in points of health; without a place it is spread the fixed way.</summary>
    public void Spread(double damage, AirZone? zone = null)
    {
        if (!(damage > 0)) return;
        var d = Math.Min(damage, 100);
        if (zone is { } z) { Hit(z, d); return; }
        if (Helicopter) { Hit(AirZone.Rotor, d * 0.45); Hit(AirZone.Body, d * 0.3); Hit(AirZone.TailRotor, d * 0.25); }
        else { Hit(AirZone.Body, d * 0.5); Hit(AirZone.Motor, d * 0.3); Hit(AirZone.Gear, d * 0.2); }
    }

    private void Hit(AirZone zone, double damage)
    {
        this[zone] -= damage * 2;
        if (Neighbour(zone) is { } near) this[near] -= damage * 0.35;
    }

    /// <summary>Health went up: a full repair restores all, a small one a bit of each zone.</summary>
    public void Heal(double gained)
    {
        foreach (var z in Zones) this[z] += gained * 2;
    }

    /// <summary>A crash: severity 0..1, roll and pitch in radians at the moment of impact.</summary>
    public void Crash(double severity, double roll = 0, double pitch = 0)
    {
        var s = Math.Clamp(severity, 0, 1);
        if (Helicopter)
        {
            this[AirZone.Rotor] = 100 - s * 90;
            this[AirZone.TailRotor] = 100 - s * 80;
            this[AirZone.Motor] = 100 - s * 75;
            this[AirZone.Body] = 100 - s * 85;
            return;
        }
        var nose = Math.Clamp(-pitch * 3, 0, 1);
        var side = Math.Clamp(roll * 2, -1, 1);
        this[AirZone.Motor] = 100 - s * (70 + 30 * nose);
        this[AirZone.Body] = 100 - s * 85;
        this[AirZone.Gear] = 100 - s * 100;
        this[AirZone.Tail] = 100 - s * (55 + 30 * (1 - nose));
        this[AirZone.WingLeft] = 100 - s * (45 + 55 * Math.Max(0, -side));
        this[AirZone.WingRight] = 100 - s * (45 + 55 * Math.Max(0, side));
    }

    /// <summary>What a hard landing costs the gear; never more than <see cref="MaxLandingHit"/>.</summary>
    public static double LandingHit(double sink, double speed, double landSink = 4, double stall = LandingGrading.Stall) =>
        Math.Clamp(Math.Max(0, sink - landSink * 0.7) * 4 + Math.Max(0, speed - stall * 2) * 0.8, 3, MaxLandingHit);

    public AirZone Worst
    {
        get
        {
            var worst = Zones[0];
            foreach (var z in Zones)
                if (this[z] < this[worst]) worst = z;
            return worst;
        }
    }

    /// <summary>Anything that is not green.</summary>
    public bool Any => this[Worst] < GreenAt;

    public bool Burning(double health, bool disabled) => this[Worst] < FireBelow || disabled || health <= FireHealth;

    public bool Smoking(double health, bool disabled) =>
        this[AirZone.Motor] < SmokeBelow || this[Worst] < RedBelow || Burning(health, disabled);

    private double Loss(AirZone z) => 1 - this[z] / 100;

    /// <summary>What the zones do to flying; a helicopter shows its damage but flies as before. Limited and forgiving.</summary>
    public AirFault Fault()
    {
        if (Helicopter) return default;
        var motor = this[AirZone.Motor];
        return new AirFault
        {
            PowerLoss = Math.Min(0.55, 0.62 * Loss(AirZone.Motor)),
            Sputter = motor < 50 ? Math.Clamp((50 - motor) / 50, 0, 1) : 0,
            RollBias = Math.Clamp((Loss(AirZone.WingRight) - Loss(AirZone.WingLeft)) * 0.32, -0.32, 0.32),
            LiftLoss = Math.Clamp((Loss(AirZone.WingLeft) + Loss(AirZone.WingRight)) / 2 * 0.2, 0, 0.2),
            YawWobble = Math.Clamp(Loss(AirZone.Tail) * 0.3, 0, 0.3),
            GearLoss = Math.Clamp(Loss(AirZone.Gear), 0, 1),
        };
    }

    /// <summary>The parts that have broken off, for the model and the lights.</summary>
    public bool TipLost(bool left) => !Helicopter && this[left ? AirZone.WingLeft : AirZone.WingRight] <= 15;

    /// <summary>Where smoke and flames sit, in the aircraft: along the nose, height, side (right positive).</summary>
    public static (double X, double Height, double Side) Anchor(AirZone zone, bool helicopter) => (helicopter, zone) switch
    {
        (true, AirZone.Rotor) => (0, 3, 0),
        (true, AirZone.TailRotor) => (-3.6, 1.8, 0),
        (true, AirZone.Motor) => (-0.6, 2.4, 0),
        (true, _) => (0.3, 1.5, 0),
        (_, AirZone.Motor) => (3.2, 1.6, 0),
        (_, AirZone.WingLeft) => (0.5, 2.7, -3.6),
        (_, AirZone.WingRight) => (0.5, 2.7, 3.6),
        (_, AirZone.Tail) => (-3.2, 1.9, 0),
        (_, AirZone.Gear) => (0.9, 0.6, 0),
        _ => (0, 2, 0),
    };
}
