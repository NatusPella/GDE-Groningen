using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Draws the big moment of the queue as a tilted yellow band across the middle. It never takes input
/// and never pauses the game. Without motion (reduced motion, calm print) it is straight and simply there.
/// </summary>
public sealed partial class BigMomentView(BigMomentQueue queue, Texts texts) : Control
{
    /// <summary>Something else has the screen (wheel, vote, arrest, loading): the moment waits.</summary>
    public bool Blocked { get; set; }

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
        held |= Blocked;
        queue.Tick(delta, held);
        Visible = !held;
        if (queue.Current == _shown) return;
        _shown = queue.Current;
        Leave(_card);
        _card = null;
        if (_shown is null || held && _card is not null) return;
        _card = Build(_shown);
        AddChild(_card);
        Arrive(_card, _shown.Kind == MomentKind.Milestone);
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

    // the band slams in from the side; an achievement or milestone lands as a stamp (game/js/achievementunlock.js)
    private static void Arrive(Control card, bool stamp)
    {
        if (UiMotion.Still) return;
        card.Modulate = new Color(1, 1, 1, 0);
        var tween = card.CreateTween().SetParallel();
        tween.TweenProperty(card, "modulate:a", 1.0, UiMotion.Normal);
        if (stamp) tween.TweenProperty(card, "scale", Vector2.One, UiMotion.Normal).From(new Vector2(1.6f, 1.6f))
            .SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.Out);
    }

    private Control Build(BigMoment moment)
    {
        var column = UiTheme.Column(12);
        column.MouseFilter = MouseFilterEnum.Ignore;
        var head = moment.Title ?? texts[moment.Head];
        // the line says what happened; after a failure or a shift why it did
        var recap = moment.Kind == MomentKind.Recap;
        var line = moment.Kind is MomentKind.Failed or MomentKind.ShiftDone ? texts[moment.Line] : texts[moment.Small];
        // a long name gets smaller letters rather than a broken word
        var big = UiTheme.Label(head, head.Length > 20 ? 96 : 132, true, UiTheme.Ink);
        big.ThemeTypeVariation = UiTheme.Misprint;
        big.AddThemeConstantOverride("shadow_offset_x", 6);
        big.AddThemeConstantOverride("shadow_offset_y", 6);
        foreach (var label in new[] { big, UiTheme.Label(line, 39, true, UiTheme.Ink) })
        {
            label.HorizontalAlignment = HorizontalAlignment.Center;
            column.AddChild(label);
        }
        if (recap)
        {
            var goal = UiTheme.Label(texts[moment.Line], UiTheme.TextSize, color: UiTheme.Ink);
            goal.HorizontalAlignment = HorizontalAlignment.Center;
            goal.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            goal.CustomMinimumSize = new Vector2(820, 0);
            column.AddChild(goal);
        }
        if (moment.Reward > 0)
        {
            var pay = UiTheme.Row(18);
            pay.Alignment = BoxContainer.AlignmentMode.Center;
            pay.AddChild(Icons.Picture("coins", 72));
            pay.AddChild(UiTheme.Label(UiFormat.Money(moment.Reward), 90, true, UiTheme.Ink));
            column.AddChild(pay);
        }
        // .moment .band: yellow (paper when it went wrong), ink edges of 8 and a pink shadow of 14 below
        var band = new StyleBoxFlat
        {
            BgColor = moment.Kind == MomentKind.Failed ? UiTheme.Paper : UiTheme.Yellow, BorderColor = UiTheme.Ink,
            ShadowColor = UiTheme.Pink, ShadowSize = UiTheme.Calm ? 0 : 1, ShadowOffset = new Vector2(0, 14),
        };
        (band.BorderWidthTop, band.BorderWidthBottom) = (8, 8);
        (band.ContentMarginTop, band.ContentMarginBottom) = (45, 45);
        var plate = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore };
        plate.AddThemeStyleboxOverride("panel", band);
        plate.AddChild(column);
        (plate.AnchorLeft, plate.AnchorTop, plate.AnchorRight, plate.AnchorBottom) = (-0.05f, 0.5f, 1.05f, 0.5f);
        plate.GrowVertical = GrowDirection.Both;
        if (!UiMotion.Still) plate.Resized += () => (plate.PivotOffset, plate.RotationDegrees) = (plate.Size / 2, -2.5f);
        return plate;
    }
}
