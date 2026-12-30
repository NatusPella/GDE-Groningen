using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Draws the moment of the queue as one small card in a column at the edge of the screen: a new place, a discovery, a
/// milestone, a shift, the recap and the outcome of a mission alike. It never lies over the player or a panel, takes
/// no input, never pauses the game and waits while there is no room or one drives or plays (DESIGN_SYSTEM.md, "Big moments").
/// </summary>
public sealed partial class BigMomentView(BigMomentQueue queue, Texts texts) : Control
{
    private const int Wide = 380, Gap = 12;
    private readonly List<ScreenPanel> _taken = [];

    /// <summary>Something else has the screen (wheel, vote, arrest, loading): the moment waits.</summary>
    public bool Blocked { get; set; }

    /// <summary>Driving, flying or in a game: nothing new comes into the picture.</summary>
    public bool Busy { get; set; }

    private const double LongestDrive = 10;
    private double _driven;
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
        // the outcome of a step does not wait for ever on a long drive
        _driven = Busy && !Blocked && queue.Current is { Form: MomentForm.Band } ? _driven + delta : 0;
        held |= Blocked || Busy && _driven < LongestDrive;
        // a place one drove past has no name to give any more
        if (Busy) queue.Jumped();
        queue.Tick(delta, held || Waiting);
        Visible = !held;
        if (queue.Current != _shown)
        {
            _shown = queue.Current;
            Leave(_card);
            _card = _shown is null ? null : Build(_shown);
            if (_card is not null) AddChild(_card);
        }
        Place(held);
    }

    // no room in either column: the card waits unseen and its time stands still
    private bool Waiting;

    private void Place(bool held)
    {
        Waiting = false;
        if (_card is null || !IsInstanceValid(_card)) return;
        _taken.Clear();
        foreach (var node in GetTree().GetNodesInGroup(UiZones.Panels))
            if (node is Control part && part.IsVisibleInTree() && part.Modulate.A > 0 && part.GetGlobalRect() is var at && at.HasArea())
                _taken.Add(new ScreenPanel(at.Position.X, at.Position.Y, at.Size.X, at.Size.Y));
        var width = Math.Min(Wide, Size.X * 0.27f);
        foreach (var child in _card.GetChild(0).GetChildren())
            if (child is Label label) label.CustomMinimumSize = new Vector2(width - 2 * UiTheme.Edge - 2 * UiTheme.Corner, 0);
        var size = _card.GetCombinedMinimumSize();
        var spot = Overlap.Column(Size.X, Size.Y, Math.Max(width, size.X), size.Y, SafeArea.Margins(Inset.Edge).Right, Gap, _taken);
        Waiting = spot is null;
        _card.Modulate = _card.Modulate with { A = held || spot is null ? 0 : 1 };
        if (spot is not { } free) return;
        _card.Position = new Vector2(free.X, free.Y);
        _card.Size = size;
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
        column.AddChild(Words(head, moment.Brief ? UiTheme.HelpSize : UiTheme.ButtonSize, true));
        if (line.Length > 0) column.AddChild(Words(line, UiTheme.HelpSize, false));
        foreach (var more in moment.Lines) column.AddChild(Words(more, UiTheme.HelpSize, false));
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
        UiTheme.Panel(plate, sheet);
        plate.AddChild(column);
        return plate;
    }

    private static Label Words(string text, int size, bool title)
    {
        var label = UiTheme.Label(text, size, title, UiTheme.Ink);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.CustomMinimumSize = new Vector2(Wide - 2 * UiTheme.Edge - 2 * UiTheme.Corner, 0);
        return label;
    }
}
