using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game.Interaction;

/// <summary>
/// The prompts in the world: a small dot on what is at hand nearby and one card on the thing in focus, with its name, the
/// key and the word, and why something cannot be done. Paper with an ink edge, so it reads by night and in the sun.
/// </summary>
public sealed partial class PromptView : CanvasLayer
{
    private const float Dot = 7, Wide = 460;

    private readonly PromptPlacement _placement = new();
    private readonly List<ScreenPanel> _taken = [];
    private readonly List<Vector2> _dots = [];
    private Control _canvas = null!, _bar = null!;
    private PanelContainer _card = null!;
    private VBoxContainer _rows = null!;
    private string _shown = "", _id = "";
    private Vector2? _anchor;
    private bool _up;
    private double _held;
    private readonly List<(Control Row, Choice Choice)> _choices = [];

    /// <summary>A finger does what the card says: every choice is then a plate of a finger high, without a key.</summary>
    public bool Finger { get; set; }

    /// <summary>The choice under a finger on the card, or null beside the card.</summary>
    public Choice? Under(Vector2 at)
    {
        if (!_card.IsVisibleInTree() || !_card.GetGlobalRect().Grow(20).HasPoint(at)) return null;
        return _choices.OrderBy(c => Math.Abs(c.Row.GetGlobalRect().GetCenter().Y - at.Y)).Select(c => c.Choice).FirstOrDefault();
    }

    public override void _Ready()
    {
        Layer = 2;
        _canvas = new Control { MouseFilter = Control.MouseFilterEnum.Ignore, Theme = UiTheme.Theme };
        _canvas.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(_canvas);
        _canvas.Draw += Dots;
        _rows = UiTheme.Column(4);
        _rows.MouseFilter = Control.MouseFilterEnum.Ignore;
        _card = HudStyle.Plate(_rows, 14, 8);
        _canvas.AddChild(_card);
        // it steps aside for the plates by itself; where there is no room it waits like one of them
        UiZones.Rank(_card, HudRank.Prompt, UiZones.Yields);
        _bar = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        _bar.Draw += () => _bar.DrawRect(new Rect2(0, 0, _bar.Size.X * (float)_held, _bar.Size.Y), UiTheme.Green);
        _canvas.AddChild(_bar);
    }

    /// <summary>The card for this frame; no thing puts it away.</summary>
    /// <param name="key">What a choice shows as its key, or "" without one.</param>
    /// <param name="keys">"Toetshints" off: the words stay, the keys go.</param>
    public void Show(Thing? thing, Vector2? anchor, Func<Choice, string> key, bool keys, string more, double held)
    {
        (_up, _anchor, _held) = (thing is not null, anchor, held);
        if (thing is null)
        {
            _id = "";
            return;
        }
        _id = thing.Id;
        var said = Said(thing, key, keys && !Finger, more) + (Finger ? "\ntap" : "");
        if (said == _shown) return;
        _shown = said;
        foreach (var child in _rows.GetChildren())
        {
            _rows.RemoveChild(child);
            child.QueueFree();
        }
        _choices.Clear();
        if (thing.Name.Length > 0) Line(thing.Name, UiTheme.HelpSize, true, UiTheme.SoftInk);
        foreach (var choice in thing.Choices)
        {
            // a choice without a key of its own waits in the wheel
            var cap = key(choice);
            if (cap.Length == 0 && choice != thing.Choices[0]) continue;
            var row = HudStyle.Hint(new KeyHint(keys && !Finger ? cap : "", choice.Verb), UiTheme.TextSize);
            if (Finger) row = Plate(row);
            _choices.Add((row, choice));
            if (!choice.Available) row.Modulate = new Color(1, 1, 1, 0.55f);
            _rows.AddChild(row);
            if (choice.Reason is { } why) Line(why, UiTheme.HelpSize, false, UiTheme.DangerInk);
        }
        if (more.Length > 0) Line(more, UiTheme.HelpSize, false, UiTheme.SoftInk);
        if (thing.Info.Length > 0) Line(thing.Info, UiTheme.HelpSize, false, UiTheme.SoftInk);
        Accessibility.Announce(said);
        _card.ResetSize();
    }

    /// <summary>The dots of what is near but not in focus, on screen.</summary>
    public void Mark(IReadOnlyList<Vector2> spots)
    {
        _dots.Clear();
        _dots.AddRange(spots);
        _canvas.QueueRedraw();
    }

    public override void _Process(double delta)
    {
        _card.Visible = _up && Visible;
        _bar.Visible = _card.Visible && _held > 0;
        if (!_card.Visible) return;
        var size = _card.GetCombinedMinimumSize();
        var screen = _canvas.Size;
        var (x, y) = _placement.Step(_id, _anchor is { } a ? (a.X, a.Y) : null, size.X, size.Y, screen.X, screen.Y, delta);
        // a thing high in the picture would put its card under the goal bar or a card of the HUD: it steps aside
        _taken.Clear();
        foreach (var node in GetTree().GetNodesInGroup(UiZones.Panels))
            if (node is Control part && part.IsVisibleInTree() && part.Modulate.A > 0 && part.GetGlobalRect() is var at && at.HasArea())
                _taken.Add(new ScreenPanel(at.Position.X, at.Position.Y, at.Size.X, at.Size.Y));
        var (aside, down) = Overlap.Aside(new ScreenPanel((float)x, (float)y, size.X, size.Y), screen.X, screen.Y, 8, _taken);
        (x, y) = (x + aside, y + down);
        _card.Position = new Vector2((float)x, (float)y);
        _card.Size = size;
        _bar.Position = new Vector2((float)x, (float)y + size.Y + 2);
        _bar.Size = new Vector2(size.X, 6);
        _bar.QueueRedraw();
    }

    private static Control Plate(Control words)
    {
        words.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
        words.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
        var plate = UiTheme.Card(words);
        var box = UiTheme.Sheet(UiTheme.Paper, 3);
        (box.ContentMarginTop, box.ContentMarginBottom) = (4, 4);
        UiTheme.Panel(plate, box);
        plate.MouseFilter = Control.MouseFilterEnum.Ignore;
        plate.CustomMinimumSize = new Vector2(Wide, TouchSpace.Tap);
        return plate;
    }

    private void Line(string text, int size, bool condensed, Color color)
    {
        var label = UiTheme.Label(text, size, condensed, color);
        // long words of a job or a door: wrap, a short name keeps the card small
        if (text.Length > 34)
        {
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            label.CustomMinimumSize = new Vector2(Wide, 0);
        }
        _rows.AddChild(label);
    }

    private static string Said(Thing thing, Func<Choice, string> key, bool keys, string more)
    {
        var said = thing.Name;
        foreach (var choice in thing.Choices) said += $"\n{(keys ? key(choice) : "")} {choice.Verb} {choice.Reason}";
        return $"{said}\n{thing.Info}\n{more}";
    }

    private void Dots()
    {
        foreach (var at in _dots)
        {
            _canvas.DrawCircle(at, Dot + 2.5f, UiTheme.Ink, true, -1, true);
            _canvas.DrawCircle(at, Dot, UiTheme.Paper, true, -1, true);
            _canvas.DrawCircle(at, Dot - 4, UiTheme.Ink, true, -1, true);
        }
    }
}
