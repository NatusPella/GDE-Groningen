using Gde.Game.Controls;
using Gde.Core;
using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game.Business;

/// <summary>
/// The one screen that draws any Pages: title, tabs, rows with buttons. Wiring: add as a child of a CanvasLayer,
/// send Command to Simulation.Enqueue, set Pages.Me, call Open. While Visible the host must not steer the player
/// and must keep the mouse free. Esc closes it and is consumed.
/// </summary>
public interface IPictured
{
    /// <summary>A map or plan above the rows of a tab, or null.</summary>
    Control? Picture(int tab);

    /// <summary>A picture that never changes is made once per tab.</summary>
    bool Still => false;
}

public sealed partial class SheetScreen : Control
{
    private const double RedrawSeconds = 0.5;
    private const float MinWide = 1600, MinHigh = 900;
    private Control? _picture;
    private double _wait;
    private readonly Pages _pages;
    private readonly Texts _texts;
    private HBoxContainer _title = null!;
    private HFlowContainer _tabs = null!;
    private VBoxContainer _rows = null!;
    private SheetList? _list;
    private Control? _design;
    private PanelContainer _panel = null!;
    private Control _stage = null!;

    public event Action<ICommand>? Command;
    public event Action? Closed;

    public SheetScreen(Pages pages, Texts texts)
    {
        (_pages, _texts) = (pages, texts);
        Visible = false;
        SetAnchorsPreset(LayoutPreset.FullRect);
    }

    public override void _Ready()
    {
        // the game steps back: no card of the HUD stands beside a sheet
        var back = new ColorRect { Color = new Color(UiTheme.Backdrop, 0.94f), MouseFilter = MouseFilterEnum.Ignore };
        back.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(back);
        _stage = new Control { MouseFilter = MouseFilterEnum.Ignore };
        AddChild(_stage);
        var centre = new CenterContainer();
        _stage.AddChild(centre);
        centre.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var panel = _panel = new PanelContainer { CustomMinimumSize = new Vector2(960, 640) };
        centre.AddChild(panel);
        var rows = _rows = new VBoxContainer();
        panel.AddChild(rows);

        var head = new HBoxContainer();
        _title = UiTheme.Title(_pages.Icon, _pages.Title);
        _title.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        var close = new Button { Text = _texts[new TextKey("businessui.close")], Icon = Icons.Get("x", 24) };
        close.Pressed += Close;
        head.AddChild(_title);
        head.AddChild(close);
        rows.AddChild(head);

        _tabs = new HFlowContainer();
        rows.AddChild(_tabs);
        Resized += Fit;
        panel.MinimumSizeChanged += Fit;
        Fit();
    }

    // a sheet that does not fit a small window shrinks as a whole instead of running off the right
    private void Fit()
    {
        if (Size.X <= 0 || Size.Y <= 0) return;
        var least = _panel.GetCombinedMinimumSize();
        var (scale, left, width, height) = ScreenLayout.Stage(Size.X, Size.Y, Math.Max(MinWide, least.X + 40), Math.Max(MinHigh, least.Y + 20));
        _stage.Scale = new Vector2((float)scale, (float)scale);
        _stage.Position = new Vector2((float)left, 0);
        _stage.Size = new Vector2((float)width, (float)height);
    }

    public void Open(int tab = 0)
    {
        _pages.Opened();
        Visible = true;
        _title.GetChild<Label>(1).Text = _pages.Title;
        Clear(_tabs);
        var group = new ButtonGroup();
        var tabs = _pages.Tabs;
        tab = Math.Clamp(tab, 0, Math.Max(0, tabs.Count - 1));
        _list?.QueueFree();
        _list = null;
        _design?.QueueFree();
        _design = Gde.Game.Menu.Designs.For(_pages);
        _panel.CustomMinimumSize = _design is null ? new Vector2(960, 640) : new Vector2(1500, 780);
        if (_design is not null)
        {
            _rows.AddChild(_design);
            Callable.From(EnsureFocus).CallDeferred();
            return;
        }
        _list = new SheetList(_pages);
        _list.Command += command => Command?.Invoke(command);
        _rows.AddChild(_list);
        _list.Tab = tab;
        DrawPicture();
        for (var i = 0; i < tabs.Count; i++)
        {
            var index = i;
            var button = new Button { Text = tabs[i], ToggleMode = true, ButtonGroup = group, ButtonPressed = i == tab };
            UiTheme.SetSize(button, UiTheme.TileSize);
            button.Pressed += () =>
            {
                _list.Tab = index;
                DrawPicture();
            };
            _tabs.AddChild(button);
        }
        if (_tabs.GetChildCount() > 0) ((Button)_tabs.GetChild(tab)).GrabFocus();
        else _list.FocusFirst();
        Callable.From(EnsureFocus).CallDeferred();
    }

    // keys and the pad need a place to start, also on a sheet without rows to press
    private void EnsureFocus()
    {
        if (!IsVisibleInTree() || GetViewport().GuiGetFocusOwner() is { } owner && IsAncestorOf(owner) && owner.IsVisibleInTree()) return;
        First(this)?.GrabFocus();

        static Control? First(Node from)
        {
            if (from is CanvasItem { Visible: false }) return null;
            if (from is BaseButton { Disabled: false, FocusMode: FocusModeEnum.All } button) return button;
            foreach (var child in from.GetChildren())
                if (First(child) is { } found) return found;
            return null;
        }
    }

    private void DrawPicture()
    {
        _wait = RedrawSeconds;
        if (_pages is not IPictured pictured || _list is null) return;
        _picture?.QueueFree();
        _picture = pictured.Picture(_list.Tab);
        if (_picture is null) return;
        _rows.AddChild(_picture);
        _rows.MoveChild(_picture, _list.GetIndex());
    }

    // the plan and the map follow what was chosen and where the player is
    public override void _Process(double delta)
    {
        if (Visible && _pages is IPictured { Still: false } && (_wait -= delta) <= 0) DrawPicture();
    }

    public void Close()
    {
        if (!Visible) return;
        Visible = false;
        if (_pages.Closing() is { } command) Command?.Invoke(command);
        Closed?.Invoke();
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (!Visible || !GameInput.Shared.Pressed(happened, "menu_cancel")) return;
        GetViewport().SetInputAsHandled();
        Close();
    }

    private static void Clear(Node box)
    {
        foreach (var child in box.GetChildren())
        {
            box.RemoveChild(child);
            child.QueueFree();
        }
    }
}
