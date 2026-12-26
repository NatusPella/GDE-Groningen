using Gde.Core;
using Gde.Game.Settings;
using Gde.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>The built-in pages of the menu. A page in <see cref="UiSystems.Pages"/> goes before these.</summary>
public partial class Hud
{
    // keys on the caps (a letter is its own glyph; named keys come from the text table), then what they do
    private static readonly (string[] Keys, string Action)[] Controls =
    [
        (["W", "A", "S", "D"], "ui.control.move"), (["ui.key.shift"], "ui.control.run"), (["ui.key.mouse"], "ui.control.look"),
        (["E"], "ui.control.use"), (["ui.key.space"], "ui.control.brake"), (["ui.key.esc"], "ui.control.menu"),
        (["Q", "E"], "ui.control.tabs"), (["ui.key.backspace"], "ui.control.back"), (["J", "N"], "ui.control.answer"),
    ];

    private Control Page(string part)
    {
        if (_systems?.Pages.TryGetValue(part, out var own) == true) return own();
        switch (part)
        {
            case "nu": return NowPage();
            case "verhaal": return StoryPage();
            case "spelers": return PlayersPage();
            case "opslaan": return SavePage(false);
            case "instellingen": return SettingsPage.Build(_settings, _texts, _systems?.ExtraSettings?.Invoke());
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
        page.AddChild(UiTheme.Button(_texts[new("ui.save")], () => OpenMenu("systeem", "opslaan")));
        foreach (var (key, chosen) in _extra)
            page.AddChild(UiTheme.Button(_texts[new TextKey(key)], () => { SetMenu(false); chosen(); }));
        return page;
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
            var screen = new SaveScreen(_saves, _texts) { LoadOnly = loadOnly, ProposeLoad = _systems!.ProposeLoad };
            screen.Loaded += OnLoaded;
            return screen;
        }
        // without save slots the game handles saving itself
        var page = UiTheme.Column();
        page.AddChild(UiTheme.Button(_texts[new("ui.save")], () => { SetMenu(false); SaveChosen?.Invoke(); }, true));
        page.AddChild(UiTheme.Button(_texts[new("ui.load")], () => { SetMenu(false); LoadChosen?.Invoke(); }));
        return page;
    }

    private Control ControlsPage()
    {
        var page = UiTheme.Column(8);
        foreach (var (keys, action) in Controls)
        {
            var line = UiTheme.Row(8);
            var caps = UiTheme.Row(4);
            caps.CustomMinimumSize = new Vector2(220, 0);
            foreach (var key in keys) caps.AddChild(UiTheme.KeyCap(key.Length == 1 ? key : _texts[new TextKey(key)]));
            line.AddChild(caps);
            line.AddChild(UiTheme.Label(_texts[new TextKey(action)]));
            page.AddChild(line);
        }
        return page;
    }

    private Control AboutPage()
    {
        var page = UiTheme.Column();
        page.AddChild(Text("ui.about"));
        page.AddChild(Text("ui.credits"));
        page.AddChild(UiTheme.Button(_texts[new("ui.quit")], () => QuitChosen?.Invoke()));
        return page;
    }
}
