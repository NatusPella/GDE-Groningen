using Gde.Core;
using Gde.Game.Ui;
using Gde.Telemetry;
using Godot;

namespace Gde.Game.Privacy;

/// <summary>The one question about crash reports and play statistics; yes and no look the same.</summary>
public partial class ConsentDialog : CanvasLayer
{
    private readonly Action<Consent> _answer = null!;
    private Button _no = null!;

    public ConsentDialog() => throw new NotSupportedException();

    public ConsentDialog(Texts texts, Action<Consent> answer)
    {
        _answer = answer;
        Layer = 12;
        var dim = new ColorRect { Color = new Color(0, 0, 0, 0.65f), MouseFilter = Control.MouseFilterEnum.Stop };
        dim.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(dim);
        var center = new CenterContainer();
        center.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        dim.AddChild(center);
        var card = new PanelContainer { CustomMinimumSize = new Vector2(960, 0) };
        var sheet = UiTheme.Sheet(UiTheme.Paper2, 0);
        sheet.SetCornerRadiusAll(12);
        sheet.SetContentMarginAll(36);
        UiTheme.Panel(card, sheet);
        center.AddChild(card);
        var column = UiTheme.Column(18);
        card.AddChild(column);
        column.AddChild(UiTheme.Label(texts[new TextKey("consent.title")], 40, true, UiTheme.Green));
        foreach (var key in new[] { "consent.crashes", "consent.statistics", "consent.never" })
        {
            var line = UiTheme.Label(texts[new TextKey(key)]);
            line.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            line.CustomMinimumSize = new Vector2(880, 0);
            column.AddChild(line);
        }
        var buttons = UiTheme.Row(24);
        column.AddChild(buttons);
        var yes = UiTheme.Button(texts[new TextKey("consent.yes")], () => Choose(true));
        _no = UiTheme.Button(texts[new TextKey("consent.no")], () => Choose(false));
        foreach (var button in new[] { _no, yes })
        {
            button.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            button.CustomMinimumSize = new Vector2(0, 64);
            buttons.AddChild(button);
        }
        // the focus stays on these two: the screen below does not react
        foreach (var (button, other) in new[] { (_no, yes), (yes, _no) })
        {
            button.Ready += () =>
            {
                var path = button.GetPathTo(other);
                (button.FocusNeighborLeft, button.FocusNeighborRight, button.FocusNext, button.FocusPrevious) = (path, path, path, path);
                (button.FocusNeighborTop, button.FocusNeighborBottom) = (new NodePath("."), new NodePath("."));
            };
        }
    }

    public override void _Ready() => _no.CallDeferred(Control.MethodName.GrabFocus);

    public override void _Input(InputEvent happened)
    {
        if (!happened.IsActionPressed("ui_cancel")) return;
        GetViewport().SetInputAsHandled();
        Choose(false);
    }

    private void Choose(bool yes)
    {
        _answer(new Consent(yes, yes));
        QueueFree();
    }
}
