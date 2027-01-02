using Gde.Combat;
using Gde.Settings;
using Gde.Vehicles;

namespace Gde.Game.Settings;

/// <summary>What the settings of handling do to what is sent to a vehicle. No Godot, so tests read it.</summary>
public static class Handling
{
    /// <summary>Steering after "Stuurgevoeligheid", and for a helicopter the curve and dead zone of the stick. Full stays full.</summary>
    public static double Steer(double steer, VehicleFamily family, GameSettings s)
    {
        if (family == VehicleFamily.Helicopter)
        {
            var dead = s.HeliDeadZone switch { HeliDeadZone.Small => 0, HeliDeadZone.Large => 0.2, _ => 0.08 };
            var curve = s.HeliStick switch { HeliStick.Linear => 1.0, HeliStick.Sharp => 0.7, _ => 1.5 };
            var push = Math.Max(0, Math.Abs(steer) - dead) / (1 - dead);
            steer = Math.Sign(steer) * Math.Pow(Math.Min(1, push), curve);
        }
        return Math.Clamp(steer * s.SteerSensitivity, -1, 1);
    }

    /// <summary>Whether the game helps: drifting, two wheels in a bend, or flying.</summary>
    public static bool Assist(VehicleFamily family, GameSettings s, Difficulty difficulty) => family switch
    {
        VehicleFamily.Plane or VehicleFamily.Helicopter => s.Flight switch
        {
            FlightMode.Relaxed => true,
            FlightMode.Sharp => false,
            _ => difficulty != Difficulty.Uitdagend,
        },
        VehicleFamily.Motorcycle or VehicleFamily.Scooter => s.BikeAssist,
        _ => s.DriftAssist,
    };

    /// <summary>The lessons a player who chose relaxed flying also flies relaxed: take-off up to the first circuit.</summary>
    private static readonly HashSet<string> FirstLessons = ["vt-takeoff", "vt-straight", "vt-altitude", "vt-turns", "vt-circuit"];

    /// <summary>Flying with help: by the flight setting and difficulty, in the flight school only for the first lessons when chosen.</summary>
    public static bool FlightAssist(GameSettings s, Difficulty difficulty, string? lesson) =>
        lesson is null ? Assist(VehicleFamily.Plane, s, difficulty) : s.Flight == FlightMode.Relaxed && FirstLessons.Contains(lesson);

    /// <summary>How fast the camera comes back behind the vehicle, per metre a second.</summary>
    public static double Recenter(RecenterSpeed speed) => speed switch
    {
        RecenterSpeed.Fast => 0.45, RecenterSpeed.Slow => 0.05, RecenterSpeed.Off => 0, _ => 0.15,
    };

    /// <summary>"Snelheidsgevoel": degrees added to the field of view, from 15 m/s up to 10 at 50.</summary>
    public static double SpeedFov(double speed, GameSettings s) =>
        s.SpeedFeel && !s.ReduceMotion ? Math.Clamp((Math.Abs(speed) - 15) / 35, 0, 1) * 10 : 0;
}

/// <summary>
/// "Zelf bijstellen": when the pictures come too slowly for two seconds the resolution goes a step down; after a
/// while of doing well it goes a step up again, to no lower than 70%; far too slow (half the wanted rate or less) it
/// takes bigger steps, down to 60% (#2068).
/// </summary>
public sealed class AutoResolution
{
    public const double Floor = 0.7, Lowest = 0.6, Window = 2, Step = 0.05;
    private const int Recover = 3;

    private double _time;
    private int _frames, _good;

    public double Scale { get; private set; } = 1;

    /// <summary>A small screen held close: under this share of it the picture is a smear, whatever "Zelf bijstellen" wants.</summary>
    public const double PhoneLowest = 0.62;

    /// <summary>The share of the screen that is drawn: the chosen one, less what "Zelf bijstellen" takes off.</summary>
    public static double Drawn(double chosen, double auto, bool phone) =>
        phone ? Math.Max(chosen * auto, Math.Min(chosen, PhoneLowest)) : chosen * auto;

    /// <param name="target">The frame time that is wanted, in seconds.</param>
    public double Update(double delta, double target, bool on)
    {
        if (!on)
        {
            (_time, _frames, _good) = (0, 0, 0);
            return Scale = 1;
        }
        // a hitch of loading says nothing about the machine
        if (delta > 0.25) return Scale;
        _time += delta;
        _frames++;
        if (_time < Window) return Scale;
        var average = _time / _frames;
        (_time, _frames) = (0, 0);
        if (average > target * 1.15)
        {
            _good = 0;
            var far = average > target * 2.05;
            Scale = Math.Max(far ? Lowest : Math.Min(Floor, Scale), Scale - (far ? Step * 2 : Step));
        }
        else if (average <= target * 1.02 && ++_good >= Recover)
        {
            _good = 0;
            Scale = Math.Min(1, Scale + Step);
        }
        return Scale;
    }
}
