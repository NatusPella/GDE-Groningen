using Gde.Core;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The story page of the menu and what the story systems added to it.</summary>
public partial class Hud
{
    // what the story systems added: it stands with the story
    private static readonly (string Key, string Icon, string Label)[] StoryActions =
    [
        ("ui.story.errands", "flag", "ui.tile.errands"), ("story.ui.journal", "book-open", "ui.tile.journal"),
        ("story.ui.switch", "users", "ui.tile.switch"), ("story.ui.skip", "fast-forward", "ui.tile.skip"),
        ("actions.mission.leave", "x-circle", "actions.mission.leave"),
    ];

    private Control Actions()
    {
        var row = new HFlowContainer();
        row.AddThemeConstantOverride("h_separation", 10);
        row.AddThemeConstantOverride("v_separation", 10);
        foreach (var (key, icon, label) in StoryActions)
            foreach (var chosen in Extra(key))
            {
                var button = UiTheme.Sign(icon, _texts[new TextKey(label)], () => { SetMenu(false); chosen(); }, iconSize: 40, textSize: 20);
                button.CustomMinimumSize = new Vector2(160, 120);
                row.AddChild(button);
            }
        return row;
    }

    private Control StoryPage()
    {
        if (_systems?.Story?.CurrentStep(_systems.Player) is not { } step) return Text("ui.story.none");
        var page = UiTheme.Column();
        page.AddChild(UiTheme.Label(_texts[new TextKey(step.Title)], UiTheme.ButtonSize, true));
        if (step.Lead is { } lead)
        {
            var label = UiTheme.Label(_texts[new TextKey(lead)]);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            page.AddChild(label);
        }
        page.AddChild(Actions());
        return page;
    }
}
