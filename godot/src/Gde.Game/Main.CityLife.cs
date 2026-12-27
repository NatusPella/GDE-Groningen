using Gde.Core;
using Gde.Game.CityLife;

namespace Gde.Game;

/// <summary>The village outings, the passport and the nightlife on this screen.</summary>
public partial class Main
{
    private CityLifeView? _cityLife;

    private void SetupCityLife()
    {
        AddChild(_cityLife = new CityLifeView(_session, Me, _audio!, new CityLifeScreen(
            Translate, Send, text => _hud?.SayText(text),
            text =>
            {
                // the story and the films have the subtitle line first
                if (!(_director?.Filming ?? false)) _hud?.Subtitle(text);
            },
            Open, () => _sheet?.Close(), () => Focus, () => (_originX, _originY), () => !_driving && !Carried,
            () => _director?.Filming ?? false, _camera)));
        var passport = new PassportPages(_session.CityLifeData, () => _cityLife!.Sets, () => _session.Clock.Day, Translate) { Me = Me };
        _hud!.AddMenu("citylife.menu", () => Open(passport));
    }
}
