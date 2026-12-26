using Gde.Activities;
using Gde.Environment;

namespace Gde.Game.Activities;

/// <summary>Game day, hour and rain for the rules. Wind and water are not in the port yet (the defaults apply).</summary>
public sealed class ActivityWorld(ClockSystem clock, WeatherSystem weather) : IActivityWorld
{
    public int Day => clock.Day;
    public double Hour => clock.Hour;
    public bool Rain => weather.In(Region.Stad).Kind is WeatherKind.Motregen or WeatherKind.Regenbui or WeatherKind.Onweer;
}
