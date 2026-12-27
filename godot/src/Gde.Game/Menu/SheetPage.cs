using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Menu;

/// <summary>
/// The content of a sheet screen as a page of the menu, so a tab shows it at once: its own tabs, the picture and the
/// rows. <paramref name="only"/> limits it to the tabs that belong to this part.
/// </summary>
public sealed partial class SheetPage(Pages pages, int[]? only = null) : VBoxContainer
{
    private const double RedrawSeconds = 0.5;

    private SheetList _list = null!;
    private Control? _picture;
    private double _wait;

    public event Action<ICommand>? Command;

    public SheetPage() : this(null!) { }

    public override void _Ready()
    {
        AddThemeConstantOverride("separation", 10);
        pages.Opened();
        // a screen of the design has its own choices
        if (Designs.For(pages, only) is { } design)
        {
            AddChild(design);
            return;
        }
        var tabs = only ?? [.. Enumerable.Range(0, pages.Tabs.Count)];
        var row = new HFlowContainer();
        row.AddThemeConstantOverride("h_separation", 8);
        AddChild(row);
        var group = new ButtonGroup();
        _list = new SheetList(pages);
        _list.Command += command => Command?.Invoke(command);
        AddChild(_list);
        _list.Tab = tabs.Length > 0 ? tabs[0] : 0;
        foreach (var index in tabs.Length > 1 ? tabs : [])
        {
            var button = new Button { Text = pages.Tabs[index], ToggleMode = true, ButtonGroup = group, ButtonPressed = index == tabs[0] };
            button.AddThemeFontSizeOverride("font_size", 22);
            button.Pressed += () =>
            {
                _list.Tab = index;
                DrawPicture();
            };
            row.AddChild(button);
        }
        row.Visible = tabs.Length > 1;
        DrawPicture();
    }

    private void DrawPicture()
    {
        _wait = RedrawSeconds;
        if (pages is not IPictured pictured) return;
        _picture?.QueueFree();
        _picture = pictured.Picture(_list.Tab);
        if (_picture is null) return;
        AddChild(_picture);
        MoveChild(_picture, _list.GetIndex());
    }

    // the plan and the map follow what was chosen and where the player is
    public override void _Process(double delta)
    {
        if (_list is not null && pages is IPictured && (_wait -= delta) <= 0) DrawPicture();
    }

    // closing is part of the screen: what it has to tell the game still goes out
    public override void _ExitTree()
    {
        if (pages.Closing() is { } command) Command?.Invoke(command);
    }
}
