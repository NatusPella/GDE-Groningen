using Gde.Core;
using Gde.Game.Controls;
using Gde.Game.Settings;
using Gde.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The built-in pages of the menu. A page in <see cref="UiSystems.Pages"/> goes before these.</summary>
public partial class Hud
{
    private Control Page(string part)
    {
        if (_systems?.Pages.TryGetValue(part, out var own) == true) return own();
        switch (part)
        {
            case "nu": return NowPage();
            case "meldingen": return LogPage();
            case "verhaal": return StoryPage();
            case "spelers": return PlayersPage();
            case "opslaan": return SavePage(false);
            case "instellingen":
                var focus = _focusSetting;
                _focusSetting = null;
                return SettingsPage.Build(_settings, _texts,
                    new SettingsExtras { Game = _systems?.ExtraSettings?.Invoke(), Rebind = _systems?.Rebind }, focus);
            case "besturing": return ControlsPage();
            case "over": return AboutPage();
            default: return Text("ui.not_yet");
        }
    }

    private Label Text(string key)
    {
        var label = UiTheme.Label(_texts[new TextKey(key)]);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        return label;
    }

    private Control NowPage()
    {
        var page = UiTheme.Column();
        var input = _model.Input;
        if (input.ClockMinutes is { } clock) page.AddChild(UiTheme.Label(UiFormat.Clock(clock), UiTheme.NumberSize, true));
        if (input.Money is { } money) page.AddChild(UiTheme.Label(UiFormat.Money(money), UiTheme.NumberSize, true, UiTheme.Green));
        if (input.Objective is { } objective) page.AddChild(UiTheme.Label(_texts[objective]));
        page.AddChild(UiTheme.Button(_texts[new("ui.resume")], () => SetMenu(false), true));
        if (_systems?.Guest?.Invoke() != true) page.AddChild(UiTheme.Button(_texts[new("ui.save")], () => OpenMenu("systeem", "opslaan")));
        foreach (var (key, chosen, when) in _extra)
            if (when?.Invoke() != false) page.AddChild(UiTheme.Button(_texts[new TextKey(key)], () => { SetMenu(false); chosen(); }));
        return page;
    }

    private Control LogPage()
    {
        if (_model.Notices.Log.Count == 0) return Text("ui.log.empty");
        var scroll = new ScrollContainer { FollowFocus = true };
        var page = UiTheme.Column(6);
        page.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        scroll.AddChild(page);
        // newest first
        for (var i = _model.Notices.Log.Count - 1; i >= 0; i--)
        {
            var (notice, clock) = _model.Notices.Log[i];
            var line = _texts.Format(notice);
            var label = UiTheme.Label(clock is { } minutes ? $"{UiFormat.Clock(minutes)}  {line}" : line);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            // so keys and the pad can scroll
            label.FocusMode = Control.FocusModeEnum.All;
            page.AddChild(label);
        }
        return scroll;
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
        return page;
    }

    private Control PlayersPage()
    {
        var page = UiTheme.Column();
        if (_systems is not null)
            foreach (var player in _systems.Simulation.Players)
                if (player.Connected) page.AddChild(UiTheme.Label(player.Name, UiTheme.ButtonSize, true));
        return page;
    }

    private Control SavePage(bool loadOnly)
    {
        if (_saves is not null)
        {
            var screen = new SaveScreen(_saves, _texts) { LoadOnly = loadOnly, ProposeLoad = _systems!.ProposeLoad, NoLoad = InSession };
            screen.Loaded += OnLoaded;
            return screen;
        }
        // without save slots the game handles saving itself
        var page = UiTheme.Column();
        page.AddChild(UiTheme.Button(_texts[new("ui.save")], () => { SetMenu(false); SaveChosen?.Invoke(); }, true));
        page.AddChild(UiTheme.Button(_texts[new("ui.load")], () => { SetMenu(false); LoadChosen?.Invoke(); }));
        return page;
    }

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
        page.AddChild(CreditsPage.Build(_texts));
        page.AddChild(UiTheme.Button(_texts[new("ui.quit")], () => QuitChosen?.Invoke()));
        return page;
    }
}
