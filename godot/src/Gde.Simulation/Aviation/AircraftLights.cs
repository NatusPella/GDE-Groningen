namespace Gde.Aviation;

/// <summary>What is on; Automatic is what the landing light does without the pilot's say.</summary>
public readonly record struct LightState(bool Master, bool Engine, bool Nav, bool TipLeft, bool TipRight, bool Strobe, bool Landing, bool Taxi, bool Automatic);

/// <summary>What the light rules need to know of an aircraft; equal for host and guest.</summary>
public readonly record struct LightInput(bool Helicopter, bool Wrecked, bool MotorDead, bool Manned, double Throttle, double Rotor,
    bool OnGround, double Speed, double Height, double Night, sbyte Override, bool TipLeftLost = false, bool TipRightLost = false);

/// <summary>Navigation lights, strobes, beacon, landing and taxi light (game/js/aircraftlights.js).</summary>
public static class AircraftLights
{
    public const double StrobePeriod = 1.2, BeaconPeriod = 1, LandingHeight = 300, TakeoffSpeed = 10, DayLevel = 0.4, NavNight = 0.25,
        Edge = 0.012;

    private static double Smooth(double a, double b, double x)
    {
        var t = Math.Clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }

    private static double Pulse(double phase, double a, double b) =>
        Smooth(a - Edge, a + Edge, phase) * (1 - Smooth(b - Edge, b + Edge, phase));

    private static double Phase(double t, double period) => (t % period + period) % period;

    /// <summary>Two short white flashes per period.</summary>
    public static double Strobe(double t)
    {
        var p = Phase(t, StrobePeriod);
        return Math.Max(Pulse(p, 0, 0.07), Pulse(p, 0.17, 0.24));
    }

    /// <summary>One red flash per second.</summary>
    public static double Beacon(double t) => Pulse(Phase(t, BeaconPeriod), 0.02, 0.18);

    public static double Level(double night) => DayLevel + (1 - DayLevel) * Math.Clamp(night, 0, 1);

    public static LightState State(in LightInput v)
    {
        if (v.Wrecked) return default;
        var speed = Math.Abs(v.Speed);
        var engine = !v.MotorDead && (v.Helicopter ? v.Rotor > 0.05 : v.Manned || v.Throttle > 0.02 || !v.OnGround || speed > 0.5);
        var master = engine || v.Manned || !v.OnGround;
        var nav = master && (v.Night > NavNight || !v.OnGround);
        var automatic = !v.Helicopter && master && ((v.OnGround && engine && speed > TakeoffSpeed) || (!v.OnGround && v.Height < LandingHeight));
        var landing = master && (v.Override > 0 || (v.Override == 0 && automatic));
        var taxi = !v.Helicopter && engine && v.OnGround && speed <= TakeoffSpeed && !landing;
        return new LightState(master, engine, nav, nav && !v.TipLeftLost, nav && !v.TipRightLost, engine, landing, taxi, automatic);
    }

    /// <summary>The key in an aircraft: flips the landing light; an override equal to the automatic rule is dropped.</summary>
    public static sbyte Toggle(in LightInput v)
    {
        var now = State(v);
        if (!now.Master) return v.Override;
        var want = !now.Landing;
        return want == now.Automatic ? (sbyte)0 : want ? (sbyte)1 : (sbyte)-1;
    }
}
