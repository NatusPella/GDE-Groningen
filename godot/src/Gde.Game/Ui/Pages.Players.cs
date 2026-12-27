using Gde.Core;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The players of a session.</summary>
public partial class Hud
{
    private Control PlayersPage()
    {
        var page = UiTheme.Column();
        if (_systems is not null)
            foreach (var player in _systems.Simulation.Players)
                if (player.Connected) page.AddChild(UiTheme.Label(player.Name, UiTheme.ButtonSize, true));
        return page;
    }
}
