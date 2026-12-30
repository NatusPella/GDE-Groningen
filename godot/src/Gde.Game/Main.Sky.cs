using Gde.Environment;
using Gde.Ui;
using System.Text.Json.Nodes;

namespace Gde.Game;

/// <summary>
/// The sky as it is drawn, where that differs from the clock of the game: a golden evening behind the title screen and
/// the sun the player chose in the photo mode. Presentation only; the clock, the weather and the others in a session
/// stay as they are.
/// </summary>
public partial class Main
{
    private readonly ClockSystem _pictureClock = new();

    private (ClockSystem Clock, WeatherSample Weather) PictureSky(WeatherSample weather)
    {
        var title = _hud?.Title is not null;
        var hour = title ? GoldenHour.Evening(Calendar.SunDeclinationDegrees(_session.Clock.Day)) : _photo.SunHour;
        if (hour is not { } chosen) return (_session.Clock, weather);
        if (_pictureClock.Day != _session.Clock.Day) _pictureClock.Load(new JsonObject { ["day"] = _session.Clock.Day });
        _pictureClock.StageHour(chosen);
        // the first picture of the game is a dry, clear evening
        if (title) weather = weather with { Kind = WeatherKind.Helder, Rain = 0, Overcast = 0.15, Mist = 0, Thunder = false, Wet = 0, Pool = 0 };
        return (_pictureClock, weather);
    }
}
