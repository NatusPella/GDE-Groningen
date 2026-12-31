using Gde.Core;
using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// The card with moving steps that shows how something works (game/js/uitleg.js): a big key or icon per step with its
/// own small loop and a few words. Each one is shown once per computer. Per player; nothing of it is shared.
/// </summary>
public sealed partial class ExplainCard(Explanations all, Func<string, string> words, Func<string, string> raw, Func<string?> situation) : CanvasLayer
{
    /// <summary>The group of the card that is up, so the other tips wait for it.</summary>
    public const string Group = "explain-card";

    /// <summary>Whether an explanation is on screen: one card at a time.</summary>
    public static bool Up(Node from) =>
        from.GetTree().GetFirstNodeInGroup(Group) is Control { } card && card.IsVisibleInTree() && !card.IsQueuedForDeletion();

    private const double Seconds = 12;
    private const int HolderWide = 190, TextWide = 270;
    private const string Seen = "user://explained.txt";
    private readonly HashSet<string> _seen = [.. Godot.FileAccess.FileExists(Seen) ? Godot.FileAccess.GetFileAsString(Seen).Split('\n') : []];
    private readonly List<(Control Picture, string Motion)> _moving = [];
    private PanelContainer? _card;
    private double _left, _time;
    private string? _situation;
    private readonly Queue<string> _waiting = new();

    /// <summary>Whether another card is up: then this one waits its turn.</summary>
    public Func<bool> Busy { get; set; } = static () => false;

    public bool Showing => _card is not null && IsInstanceValid(_card);

    /// <summary>Whether this explanation belongs where one is now: indoors there is no help for driving.</summary>
    public Func<string, bool> Fits { get; set; } = static _ => true;
    private string _id = "";

    public void Explain(string id)
    {
        if (all.Find(id) is not { } found || _seen.Contains(id) || !Fits(id)) return;
        if (Showing || Busy())
        {
            if (!_waiting.Contains(id)) _waiting.Enqueue(id);
            return;
        }
        _seen.Add(id);
        _id = id;
        using (var file = Godot.FileAccess.Open(Seen, Godot.FileAccess.ModeFlags.Write)) file?.StoreString(string.Join('\n', _seen));
        Drop();
        _moving.Clear();
        _left = Seconds;
        _card = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        var box = UiTheme.Column(9);
        var (texts, explanation) = found;
        if (explanation.Title) box.AddChild(UiTheme.Label(words($"explain.{texts}.title"), UiTheme.ButtonSize, true));
        for (var i = 0; i < explanation.Steps!.Length; i++)
        {
            var step = explanation.Steps[i];
            var row = UiTheme.Row(15);
            var holder = UiTheme.Row(4);
            holder.CustomMinimumSize = new Vector2(HolderWide, 46);
            holder.Alignment = BoxContainer.AlignmentMode.End;
            if (step.Keys.Length > 0)
                foreach (var key in step.Keys.SelectMany(k => KeyText.Keys($"{{{k}}}", words))) holder.AddChild(UiTheme.KeyCap(key));
            else holder.AddChild(Icons.Rect(step.Icon!, 44, UiTheme.Ink));
            row.AddChild(holder);
            var said = KeyText.Flow(raw($"explain.{texts}.{i}"), words, UiTheme.TextSize);
            said.CustomMinimumSize = new Vector2(TextWide, 0);
            said.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
            row.AddChild(said);
            box.AddChild(row);
            // the row nudges once a beat, so the eye finds the key that does it
            _moving.Add((holder, step.Motion));
        }
        _card.AddChild(box);
        _card.AddToGroup(Group);
        // a card top left, where explanations stand; without a HUD it stands alone in that corner
        if (UiZones.Adopt(_card, UiZone.TopLeft)) return;
        (_card.OffsetLeft, _card.OffsetTop) = (48, 48);
        AddChild(_card);
    }

    // the card stands in a zone of the HUD: it does not stay there without the view that times it
    public override void _ExitTree() => Drop();

    private void Drop()
    {
        if (_card is not null && IsInstanceValid(_card)) _card.QueueFree();
        _card = null;
    }

    public override void _Process(double delta)
    {
        // what one is doing now; a new situation brings its explanation, once
        if (situation() is var now && now != _situation)
        {
            _situation = now;
            if (now is not null) Explain(now);
        }
        if (Showing && !Fits(_id)) Drop();
        if (!Showing && _waiting.Count > 0 && !Busy()) Explain(_waiting.Dequeue());
        // hidden behind the title or a menu its time stands still
        if (_card is null || !_card.IsVisibleInTree() || UiZones.Waiting(_card)) return;
        if ((_left -= delta) <= 0)
        {
            Drop();
            _moving.Clear();
            return;
        }
        _time += delta;
        if (UiTheme.Calm || UiTheme.ReducedMotion) return;
        var dip = Mathf.Max(0, Mathf.Sin((float)(_time % 1.0) * Mathf.Tau));
        foreach (var (picture, motion) in _moving)
            picture.Modulate = motion.Length > 0 ? new Color(1, 1, 1, 1 - 0.25f * dip) : Colors.White;
    }
}
