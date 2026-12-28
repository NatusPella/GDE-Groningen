using Gde.Activities;

namespace Gde.Vehicles;

/// <summary>
/// Sailing a sailboat in the open world (game/js/zeilvaren.js): the wind decides how fast it goes; forward and back
/// trim the sheet and the rudder steers. Capsizing is only getting wet. Multiplayer: the wind and the gusts follow
/// from day, hour and place, so every player sails the same breeze.
/// </summary>
public sealed partial class VehicleSystem
{
    public const string Sailboat = "zeilboot";
    private const double SailTopSpeed = 6.5, SailAccel = 0.7, SailBrake = 0.54, TrimRate = 0.5, CapsizeSeconds = 3;

    /// <summary>The summer breeze of now; null keeps a sailboat driving as a plain boat.</summary>
    public Func<Wind>? Breeze { get; set; }
    private double _sailTime;

    private void Sail(Vehicle v, double dt, double grip, double load, Wind wind)
    {
        wind = wind with { Speed = wind.Speed * Gust.Factor(v.X, v.Y, _sailTime, wind) };
        var input = v.Input;
        var before = v.Speed;
        v.Input = input with { Throttle = 0 };
        Physics.Drive(v, dt, grip, SailTopSpeed, load);
        v.Input = input;
        if (v.Capsized > 0)
        {
            v.Capsized = Math.Max(0, v.Capsized - dt);
            v.Speed = before * Math.Max(0, 1 - 2 * dt);
            v.Roll *= Math.Max(0, 1 - 2 * dt);
            return;
        }
        v.SailTrim = Math.Clamp(v.SailTrim + input.Throttle * TrimRate * dt, 0, 1);
        var angle = Math.IEEERemainder(wind.From - v.Heading, Math.Tau);
        var trimming = Math.Clamp(1 - Math.Abs(v.SailTrim - Sailing.BestTrim(angle)) * 1.1, 0.35, 1);
        var target = SailTopSpeed * (wind.Speed / Gde.Activities.Wind.Max) * Sailing.Polar(angle) * trimming;
        if (input.Brake <= 0) v.Speed = before + Math.Clamp(target - before, -SailBrake * dt, SailAccel * dt);
        var force = wind.Speed / Gde.Activities.Wind.Max * Math.Sin(Math.Abs(angle)) * v.SailTrim;
        v.Roll += (force * 0.6 * (angle < 0 ? -1 : 1) - v.Roll) * Math.Min(1, 3 * dt);
        if (Math.Abs(v.Roll) > 0.55 && wind.Speed > 7.5 && v.SailTrim > 0.85) v.Capsized = CapsizeSeconds;
    }
}
