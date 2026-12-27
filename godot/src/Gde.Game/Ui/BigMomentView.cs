using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Draws the big moment of the queue: a tilted yellow band, a place card or a tag at the edge. It never takes input
/// and never pauses the game. Without motion (reduced motion, calm print) it is straight and simply there.
/// </summary>
public sealed partial class BigMomentView(BigMomentQueue queue, Texts texts) : Control
{
    private BigMoment? _shown;
    private Control? _card;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Ignore;
    }

    /// <summary>Call every frame; <paramref name="held"/> hides it and stops its time.</summary>
    public void Advance(double delta, bool held)
    {
        queue.Tick(delta, held);
        Visible = !held;
        if (queue.Current == _shown) return;
        _shown = queue.Current;
        Leave(_card);
        _card = null;
        if (_shown is null || held && _card is not null) return;
        _card = Build(_shown);
        AddChild(_card);
        Arrive(_card, _shown.Form);
    }

    private static void Leave(Control? card)
    {
        if (card is null) return;
        if (UiMotion.Still || !card.IsInsideTree())
        {
            card.QueueFree();
            return;
        }
        var tween = card.CreateTween();
        tween.TweenProperty(card, "modulate:a", 0.0, UiMotion.Slow);
        tween.TweenCallback(Callable.From(card.QueueFree));
    }

    private static void Arrive(Control card, MomentForm form)
    {
        if (UiMotion.Still) return;
        // the band slams in from the side, a card is stamped on, a tag slides
        card.PivotOffset = card.Size / 2;
        var tween = card.CreateTween().SetParallel().SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.Out);
        card.Modulate = new Color(1, 1, 1, 0);
        tween.TweenProperty(card, "modulate:a", 1.0, UiMotion.Normal);
        if (form == MomentForm.Place)
        {
            card.Scale = new Vector2(1.3f, 1.3f);
            tween.TweenProperty(card, "scale", Vector2.One, UiMotion.Slow);
        }
        else
        {
            var rest = card.Position;
            card.Position = rest + new Vector2(form == MomentForm.Band ? -240 : 160, 0);
            tween.TweenProperty(card, "position", rest, UiMotion.Slow);
        }
    }

    private Control Build(BigMoment moment)
    {
        var column = UiTheme.Column(4);
        column.MouseFilter = MouseFilterEnum.Ignore;
        var edge = moment.Form == MomentForm.Edge;
        var head = moment.Title ?? texts[moment.Head];
        // a long name gets smaller letters rather than a broken word
        var size = edge ? UiTheme.NumberSize : head.Length > (moment.Form == MomentForm.Place ? 10 : 16) ? 56 : 80;
        foreach (var (text, points, condensed) in new[] { (texts[moment.Small], UiTheme.ButtonSize, true), (head, size, true), (texts[moment.Line], UiTheme.TextSize, false) })
        {
            var label = UiTheme.Label(text, points, condensed, UiTheme.Ink);
            label.HorizontalAlignment = HorizontalAlignment.Center;
            column.AddChild(label);
        }
        if (moment.Reward > 0 || moment.Stars > 0)
        {
            var extra = UiTheme.Label(moment.Stars > 0 ? new string('★', moment.Stars) + (UiTheme.ExtraShapes ? $" {moment.Stars}" : "") : UiFormat.Money(moment.Reward),
                UiTheme.HeadingSize, true, moment.Stars > 0 ? UiTheme.Alert : UiTheme.Good);
            extra.HorizontalAlignment = HorizontalAlignment.Center;
            column.AddChild(extra);
        }
        var plate = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore };
        if (moment.Form == MomentForm.Band)
        {
            var yellow = new StyleBoxFlat { BgColor = moment.Kind == MomentKind.Passed ? UiTheme.Yellow : UiTheme.Paper, BorderColor = UiTheme.Ink };
            (yellow.BorderWidthTop, yellow.BorderWidthBottom) = (6, 6);
            yellow.SetContentMarginAll(20);
            plate.AddThemeStyleboxOverride("panel", yellow);
        }
        plate.AddChild(column);
        var (left, top, right) = moment.Form switch
        {
            MomentForm.Band => (-0.05f, 0.18f, 1.05f),
            MomentForm.Edge => (0.76f, 0.4f, 0.98f),
            _ => (0.3f, 0.16f, 0.7f),
        };
        (plate.AnchorLeft, plate.AnchorTop, plate.AnchorRight, plate.AnchorBottom) = (left, top, right, top);
        if (!UiMotion.Still) plate.RotationDegrees = moment.Form == MomentForm.Edge ? 3 : -2;
        return plate;
    }
}
