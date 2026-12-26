using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>
/// The menu of ADR 0096: seven tabs on top, the parts on the left, the page on the right. It draws the
/// <see cref="MenuModel"/>; the pages come from <see cref="Page"/>. It never pauses the world by itself.
/// </summary>
public partial class PauseMenu(MenuModel model, Texts texts) : Control
{
    private HBoxContainer _bar = null!;
    private VBoxContainer _side = null!, _content = null!;

    public Func<string, Control> Page { get; set; } = _ => new Control();

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        Visible = false;
        var shade = new ColorRect { Color = new Color(UiTheme.Ink, 0.55f) };
        shade.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(shade);
        var margin = new MarginContainer();
        margin.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) margin.AddThemeConstantOverride(side, 48);
        AddChild(margin);
        var column = UiTheme.Column(16);
        margin.AddChild(column);
        _bar = UiTheme.Row();
        column.AddChild(_bar);
        var body = UiTheme.Row(16);
        body.SizeFlagsVertical = SizeFlags.ExpandFill;
        column.AddChild(body);
        _side = UiTheme.Column(8);
        _side.CustomMinimumSize = new Vector2(220, 0);
        body.AddChild(_side);
        var sheet = new PanelContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ExpandFill };
        body.AddChild(sheet);
        _content = UiTheme.Column(14);
        sheet.AddChild(_content);
    }

    /// <summary>Rebuilds from the model and puts the focus on the current part.</summary>
    public void Refresh()
    {
        Visible = model.IsOpen;
        if (!model.IsOpen) return;
        Clear(_bar);
        Button? focus = null;
        foreach (var tab in model.VisibleTabs)
        {
            var button = UiTheme.Button(texts[tab.Label], () => { model.Select(tab.Id); Refresh(); }, tab == model.Tab);
            _bar.AddChild(button);
            if (tab == model.Tab) focus = button;
        }
        Clear(_side);
        _side.Visible = model.VisibleParts.Count > 1;
        foreach (var part in model.VisibleParts)
        {
            var button = UiTheme.Button(texts[part.Label], () => { model.Select(model.Tab.Id, part.Id); Refresh(); }, part == model.Part);
            button.SizeFlagsHorizontal = SizeFlags.Fill;
            _side.AddChild(button);
            if (part == model.Part && _side.Visible) focus = button;
        }
        Clear(_content);
        _content.AddChild(UiTheme.Label(texts[model.Part.Label], UiTheme.HeadingSize, true));
        var page = Page(model.Part.Id);
        page.SizeFlagsVertical = SizeFlags.ExpandFill;
        _content.AddChild(page);
        focus?.CallDeferred(Control.MethodName.GrabFocus);
    }

    private static void Clear(Container container)
    {
        foreach (var child in container.GetChildren()) { container.RemoveChild(child); child.QueueFree(); }
    }
}
