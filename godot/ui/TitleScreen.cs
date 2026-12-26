using System;
using Godot;

// The first screen: continue, new game, settings (through the pause menu) and quit.
public partial class TitleScreen : Control
{
    public Action Continue, NewGame, OpenSettings;
    private Button _first;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(new ColorRect { Color = new Color("17301f"), AnchorRight = 1, AnchorBottom = 1 });
        var centre = new CenterContainer { AnchorRight = 1, AnchorBottom = 1 };
        AddChild(centre);
        var column = new VBoxContainer();
        column.AddThemeConstantOverride("separation", 14);
        centre.AddChild(column);
        column.AddChild(UiTheme.Text("GDE Groningen", 72, true, UiTheme.Paper));
        column.AddChild(UiTheme.Text("Zomer vol misdaad", 30, true, UiTheme.Yellow));
        if (SaveGame.Exists) Add(column, "Verder spelen", () => Continue(), true);
        Add(column, "Nieuw spel", () => NewGame(), !SaveGame.Exists);
        Add(column, "Instellingen", () => OpenSettings());
        Add(column, "Afsluiten", () => GetTree().Quit());
        _first.GrabFocus();
    }

    private void Add(Control column, string text, Action run, bool primary = false)
    {
        var button = UiTheme.Button(text, primary, 26);
        button.CustomMinimumSize = new Vector2(280, 0);
        button.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        button.Pressed += run;
        column.AddChild(button);
        _first ??= button;
    }
}
