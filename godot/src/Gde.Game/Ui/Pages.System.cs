using Gde.Core;
using Gde.Game.Controls;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The pages under Systeem that are built here: the keys and about.</summary>
public partial class Hud
{
    // every action of the catalogue with the key it has now, so nothing that can be pressed is missing
    private Control ControlsPage()
    {
        var page = UiTheme.Column(8);
        var scroll = new ScrollContainer { SizeFlagsVertical = Control.SizeFlags.ExpandFill, FollowFocus = true };
        var list = UiTheme.Column(6);
        list.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        scroll.AddChild(list);
        page.AddChild(scroll);
        var input = GameInput.Shared;
        foreach (var group in input.Profile.Bindings.Catalog.Actions.GroupBy(a => a.Context))
        {
            var headed = false;
            foreach (var action in group)
            {
                if (input.Glyphs.Of(action.Id) is not { } glyph) continue;
                if (!headed) list.AddChild(UiTheme.Label(_texts[new TextKey($"input.context.{group.Key}")], UiTheme.ButtonSize, true, UiTheme.Green));
                headed = true;
                var line = UiTheme.Row(8);
                // so keys and the pad can scroll
                line.FocusMode = Control.FocusModeEnum.All;
                var cap = UiTheme.Row(4);
                cap.CustomMinimumSize = new Vector2(220, 0);
                cap.AddChild(UiTheme.KeyCap(Glyphs.Word(glyph, key => _texts[new TextKey(key)])));
                line.AddChild(cap);
                line.AddChild(UiTheme.Label(_texts[new TextKey(action.LabelKey)]));
                list.AddChild(line);
            }
        }
        page.AddChild(UiTheme.Button(_texts[new(_practice.Active ? "ui.practice.stop" : "ui.practice.start")], TogglePractice));
        // the rebinding screen, when the game has one
        if (_systems?.Rebind is { } rebind) page.AddChild(UiTheme.Button(_texts[new("input.open")], rebind, true));
        return page;
    }

    private Control AboutPage()
    {
        var page = UiTheme.Column();
        page.AddChild(Text("ui.about"));
        page.AddChild(NewsBlock());
        page.AddChild(CreditsPage.Build(_texts));
        return page;
    }
}
