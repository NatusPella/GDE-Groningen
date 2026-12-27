namespace Gde.Trucking;

[Flags]
public enum TachoEvents { None = 0, Warn = 1, Forced = 2, DayOver = 4, Break = 8, FullRest = 16 }

public enum RestSpot { None, Bay, Bed }

/// <summary>Driving and rest times of one driver, in game seconds (game/js/vrachtrijden.js). The tank is that of the vehicle itself.</summary>
public sealed class Tachograph
{
    public const double DriveMax = 1200, DayMax = 5400, BreakSeconds = 45, FullRestSeconds = 90, WarnAt = 0.8;
    public const long FineOver = 150;

    /// <summary>2 with "Echte rijtijden": twice as long on the road before a break and in a day.</summary>
    public double Scale { get; set; } = 1;
    public double DriveLimit => DriveMax * Scale;
    public double DayLimit => DayMax * Scale;

    public double Drive { get; set; }
    public double Day { get; set; }
    public double Rest { get; set; }
    public bool Warned { get; set; }
    public bool Forced { get; set; }
    public bool DaySeen { get; set; }

    public double Fatigue => Math.Clamp(0.85 * (Drive / DriveLimit) + 0.35 * (Day / DayLimit), 0, 1);
    public bool DayOver => Day >= DayLimit;

    /// <summary>The slow sway of the wheel of a tired driver, in radians a second.</summary>
    public double Sway(double time) => Math.Max(0, Fatigue - 0.6) * 0.18 * Math.Sin(time * 0.9) * Math.Cos(time * 0.37);

    /// <summary>One step. <paramref name="restFactor"/> is below 1 with a sleeper cab.</summary>
    public TachoEvents Tick(double dt, double speed, RestSpot spot, double restFactor = 1)
    {
        var events = TachoEvents.None;
        if (Math.Abs(speed) > 0.8)
        {
            Drive += dt;
            Day += dt;
            Rest = 0;
            if (!Warned && Drive >= DriveLimit * WarnAt) (Warned, events) = (true, events | TachoEvents.Warn);
            if (!Forced && Drive >= DriveLimit) (Forced, events) = (true, events | TachoEvents.Forced);
            if (DayOver && !DaySeen) (DaySeen, events) = (true, events | TachoEvents.DayOver);
            return events;
        }
        // standing in the road is no break
        if (spot == RestSpot.None) return events;
        Rest += dt;
        var need = (spot == RestSpot.Bed ? FullRestSeconds : BreakSeconds) * Math.Clamp(restFactor, 0.4, 1.5);
        if (Rest < need || (Drive <= 0 && !(Day > 0 && spot == RestSpot.Bed))) return events;
        (Drive, Warned, Forced, Rest) = (0, false, false, 0);
        events |= TachoEvents.Break;
        if (spot == RestSpot.Bed)
        {
            (Day, DaySeen) = (0, false);
            events |= TachoEvents.FullRest;
        }
        return events;
    }

    /// <summary>What the inspection finds after a delivery.</summary>
    public long Inspect() => (Forced ? FineOver : 0) + (DayOver ? FineOver * 2 : 0);
}
