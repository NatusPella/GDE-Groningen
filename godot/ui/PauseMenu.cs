using System;
using System.Collections.Generic;
using Godot;

// The pause menu of ADR 0096: seven tabs on top, the parts on the left. Esc closes to the game, Backspace or B goes back,
// the bumpers switch tabs. Parts whose system is not ported yet say so.
public partial class PauseMenu : Control
{
    private static readonly (string Tab, string[] Parts)[] Tabs =
    {
        ("Nu", new[] { "Nu" }),
        ("Kaart", new[] { "Kaart" }),
        ("Spelen", new[] { "Alles", "Verhaal", "Vervoer", "Werk", "Sport", "Album" }),
        ("Bedrijven", new[] { "Overzicht", "Boerderij", "Snackwagen", "Winkels", "Woningen", "Club", "Te koop" }),
        ("Spullen", new[] { "Bij je", "Kleding", "Garage" }),
        ("Samen", new[] { "Samen spelen", "Spelers", "Uitnodigen", "Sessie" }),
        ("Systeem", new[] { "Opslaan", "Instellingen", "Besturing", "Cheats", "Over" }),
    };

    public Func<(Vector2 Position, float Heading)> PlayerPose;

    private int _tab, _part;
    private readonly List<Button> _tabButtons = new();
    private VBoxContainer _side;
    private PanelContainer _content;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        Visible = false;
        AddChild(new ColorRect { Color = new Color(UiTheme.Ink, 0.55f), AnchorRight = 1, AnchorBottom = 1 });
        var margin = new MarginContainer { AnchorRight = 1, AnchorBottom = 1 };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) margin.AddThemeConstantOverride(side, 48);
        AddChild(margin);
        var column = new VBoxContainer();
        column.AddThemeConstantOverride("separation", 16);
        margin.AddChild(column);

        var bar = new HBoxContainer();
        bar.AddThemeConstantOverride("separation", 10);
        column.AddChild(bar);
        for (var i = 0; i < Tabs.Length; i++)
        {
            var index = i;
            var button = UiTheme.Button(Tabs[i].Tab);
            button.Pressed += () => Show(index, 0);
            bar.AddChild(button);
            _tabButtons.Add(button);
        }

        var body = new HBoxContainer { SizeFlagsVertical = SizeFlags.ExpandFill };
        body.AddThemeConstantOverride("separation", 16);
        column.AddChild(body);
        _side = new VBoxContainer { CustomMinimumSize = new Vector2(200, 0) };
        _side.AddThemeConstantOverride("separation", 8);
        body.AddChild(_side);
        _content = new PanelContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ExpandFill };
        _content.AddThemeStyleboxOverride("panel", UiTheme.Sheet());
        body.AddChild(_content);
    }

    public void Open(int tab = 0)
    {
        Visible = true;
        GetTree().Paused = true;
        Input.MouseMode = Input.MouseModeEnum.Visible;
        Show(tab, 0);
    }

    public void Close()
    {
        Visible = false;
        GetTree().Paused = false;
    }

    public void Show(int tab, int part)
    {
        _tab = Mathf.PosMod(tab, Tabs.Length);
        _part = Mathf.Clamp(part, 0, Tabs[_tab].Parts.Length - 1);
        for (var i = 0; i < _tabButtons.Count; i++)
            _tabButtons[i].AddThemeStyleboxOverride("normal", UiTheme.Sheet(i == _tab ? UiTheme.Yellow : UiTheme.Paper, 3));

        foreach (var child in _side.GetChildren()) { _side.RemoveChild(child); child.QueueFree(); }
        var parts = Tabs[_tab].Parts;
        _side.Visible = parts.Length > 1;
        Button current = null;
        for (var i = 0; i < parts.Length; i++)
        {
            var index = i;
            var button = UiTheme.Button(parts[i], i == _part, 20);
            button.Pressed += () => Show(_tab, index);
            _side.AddChild(button);
            if (i == _part) current = button;
        }

        foreach (var child in _content.GetChildren()) { _content.RemoveChild(child); child.QueueFree(); }
        _content.AddChild(Page(Tabs[_tab].Tab, parts[_part]));
        (parts.Length > 1 ? current : _tabButtons[_tab]).GrabFocus();
    }

    private Control Page(string tab, string part)
    {
        if (tab == "Kaart")
        {
            var pose = PlayerPose?.Invoke() ?? (Vector2.Zero, 0f);
            return new MapView { Draggable = true, Centre = pose.Item1, Player = pose.Item1, Heading = pose.Item2 };
        }
        var page = new VBoxContainer();
        page.AddThemeConstantOverride("separation", 14);
        page.AddChild(UiTheme.Text(part, 40, true));
        switch (part)
        {
            case "Nu":
                page.AddChild(UiTheme.Text($"Het is {GameState.Clock}. Je hebt € {GameState.Money}."));
                page.AddChild(UiTheme.Text(GameState.Objective));
                Action(page, "Verder spelen", Close, true);
                break;
            case "Instellingen":
                Toggle(page, "Volledig scherm", DisplayServer.WindowGetMode() == DisplayServer.WindowMode.Fullscreen,
                    on => DisplayServer.WindowSetMode(on ? DisplayServer.WindowMode.Fullscreen : DisplayServer.WindowMode.Windowed));
                Toggle(page, "Beeld vasthouden op het scherm (vsync)", DisplayServer.WindowGetVsyncMode() == DisplayServer.VSyncMode.Enabled,
                    on => DisplayServer.WindowSetVsyncMode(on ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled));
                break;
            case "Besturing":
                foreach (var line in new[] { "Rijden: W A S D of de pijltjes", "Menu: Esc", "Kaart: M", "Terug: Backspace", "Tabblad wisselen: Q en E, of de schouderknoppen" })
                    page.AddChild(UiTheme.Text(line));
                break;
            case "Over":
                page.AddChild(UiTheme.Text("GDE Groningen – Zomer vol misdaad. Versie in Godot, in aanbouw."));
                page.AddChild(UiTheme.Text("Gemaakt door NatusPella."));
                Action(page, "Spel afsluiten", () => GetTree().Quit());
                break;
            default:
                page.AddChild(UiTheme.Text("Dit zit nog niet in de Godot-versie."));
                break;
        }
        return page;
    }

    private static void Action(Control page, string text, Action run, bool primary = false)
    {
        var button = UiTheme.Button(text, primary);
        button.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        button.Pressed += run;
        page.AddChild(button);
    }

    private static void Toggle(Control page, string text, bool on, Action<bool> run)
    {
        var button = UiTheme.Button($"{text}: {(on ? "aan" : "uit")}", false, 20);
        button.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        button.Pressed += () =>
        {
            on = !on;
            run(on);
            button.Text = $"{text}: {(on ? "aan" : "uit")}";
        };
        page.AddChild(button);
    }

    public override void _Input(InputEvent @event)
    {
        var key = @event is InputEventKey { Pressed: true, Echo: false } k ? k.PhysicalKeycode : Key.None;
        var pad = @event is InputEventJoypadButton { Pressed: true } j ? j.ButtonIndex : JoyButton.Invalid;
        if (key == Key.Escape || pad == JoyButton.Start) { if (Visible) Close(); else Open(); }
        else if (key == Key.M || pad == JoyButton.Back) { if (Visible && _tab == 1) Close(); else Open(1); }
        else if (!Visible) return;
        else if (key == Key.Q || pad == JoyButton.LeftShoulder) Show(_tab - 1, 0);
        else if (key == Key.E || pad == JoyButton.RightShoulder) Show(_tab + 1, 0);
        else if (key == Key.Backspace || pad == JoyButton.B)
        {
            if (_part > 0) Show(_tab, 0);
            else Close();
        }
        else return;
        GetViewport().SetInputAsHandled();
    }
}
