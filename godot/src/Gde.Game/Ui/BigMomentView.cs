using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Draws the moment of the queue as one small card in the column of the messages: a new place, a discovery, a
/// milestone, a shift, the recap and the outcome of a mission alike. It covers nothing, takes no input, never pauses
/// the game and waits while one drives or plays (DESIGN_SYSTEM.md, "Big moments").
/// </summary>
public sealed partial class BigMomentView(BigMomentQueue queue, Texts texts) : Control
{
    private const int Wide = 520;

    /// <summary>Something else has the screen (wheel, vote, arrest, loading): the moment waits.</summary>
    public bool Blocked { get; set; }

    /// <summary>Driving, flying or in a game: nothing new comes into the picture.</summary>
    public bool Busy { get; set; }

    private BigMoment? _shown;
    private Control? _card;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Ignore;
    }

    /// <summary>A moment is on screen: the messages wait for it.</summary>
    public bool Showing => Visible && _card is not null && IsInstanceValid(_card);

    /// <summary>Call every frame; <paramref name="held"/> hides it and stops its time.</summary>
    public void Advance(double delta, bool held)
    {
        held |= Blocked || Busy;
        // a place one drove past has no name to give any more
        if (Busy) queue.Jumped();
        queue.Tick(delta, held);
        Visible = !held;
        if (queue.Current != _shown)
        {
            _shown = queue.Current;
            Leave(_card);
            _card = _shown is null ? null : Put(Build(_shown));
        }
        if (_card is not null && IsInstanceValid(_card)) _card.Modulate = _card.Modulate with { A = held ? 0 : 1 };
    }

    // among the messages, first in line: they wait while the card is there
    private Control Put(PanelContainer card)
    {
        if (!UiZones.Adopt(card, UiZone.Top, () => card.Modulate.A > 0))
        {
            (card.AnchorLeft, card.AnchorRight, card.GrowHorizontal) = (0.5f, 0.5f, GrowDirection.Both);
            card.AnchorTop = card.AnchorBottom = 0.14f;
            AddChild(card);
            return card;
        }
        var box = card.GetParent();
        box.MoveChild(box.GetChild(card.GetIndex() - 1), 0);
        box.MoveChild(card, 1);
        return card;
    }

    private static void Leave(Control? card)
    {
        if (card is null || !IsInstanceValid(card)) return;
        card.QueueFree();
    }

    private PanelContainer Build(BigMoment moment)
    {
        var column = UiTheme.Column(3);
        var head = moment.Title ?? texts[moment.Head];
        // the line says what happened; after a failure or a shift why it did
        var line = moment.Kind is MomentKind.Failed or MomentKind.ShiftDone ? texts[moment.Line] : texts[moment.Small];
        column.AddChild(Words(head, UiTheme.ButtonSize, true));
        if (line.Length > 0) column.AddChild(Words(line, UiTheme.HelpSize, false));
        if (moment.Kind == MomentKind.Recap) column.AddChild(Words(texts[moment.Line], UiTheme.HelpSize, false));
        if (moment.Reward > 0)
        {
            var pay = UiTheme.Row(9);
            pay.Alignment = BoxContainer.AlignmentMode.Center;
            pay.AddChild(Icons.Picture("coins", 33));
            pay.AddChild(UiTheme.Label(UiFormat.Money(moment.Reward), UiTheme.ButtonSize, true, UiTheme.Ink));
            column.AddChild(pay);
        }
        // yellow, paper when it went wrong
        var sheet = UiTheme.Sheet(moment.Kind == MomentKind.Failed ? UiTheme.Paper : UiTheme.Yellow, 4);
        sheet.SetContentMarginAll(UiTheme.Edge);
        var plate = new PanelContainer { MouseFilter = MouseFilterEnum.Ignore };
        plate.AddThemeStyleboxOverride("panel", sheet);
        plate.AddChild(column);
        return plate;
    }

    private static Label Words(string text, int size, bool title)
    {
        var label = UiTheme.Label(text, size, title, UiTheme.Ink);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.CustomMinimumSize = new Vector2(Wide, 0);
        return label;
    }
}
