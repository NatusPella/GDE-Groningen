using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Screen reader support (AccessKit). Every control that enters the tree gets a name from what it shows, unless the
/// screen gave it one itself; the one with the focus is kept up to date. It also speaks messages and subtitles
/// through a live region, and checks all this for the tests (--a11y=file).
/// </summary>
public sealed partial class Accessibility : Node
{
    // marks a name or description of ours, which may be renewed; anything else was set by the screen itself
    private const string AutoName = "a11y_name", AutoSays = "a11y_says";
    private static Accessibility? _shared;
    private readonly List<Control> _new = [];
    private readonly List<string> _lines = [];
    private readonly SortedSet<string> _found = [];
    private readonly HashSet<ulong> _checked = [];
    private Label _live = null!;
    private double _since, _audited;
    private bool _lost;

    /// <summary>The choice "Schermlezer meldt berichten".</summary>
    public static bool Announcing { get; set; } = true;
    /// <summary>Where the check of the tests writes what it found.</summary>
    public string? Report { get; init; }

    public override void _Ready()
    {
        _shared = this;
        ProcessMode = ProcessModeEnum.Always;
        var layer = new CanvasLayer { Layer = 128 };
        // on screen for the reader, not for the eye
        _live = new Label { Modulate = new Color(1, 1, 1, 0), MouseFilter = Control.MouseFilterEnum.Ignore, ClipText = true, AccessibilityLive = AccessibilityServer.AccessibilityLiveMode.Polite };
        layer.AddChild(_live);
        AddChild(layer);
        GetTree().NodeAdded += Added;
        Walk(GetTree().Root);
    }

    public override void _ExitTree()
    {
        GetTree().NodeAdded -= Added;
        if (_shared == this) _shared = null;
        if (Report is not null) File.WriteAllLines(Report, _found.Prepend($"checked {_checked.Count}"));
    }

    /// <summary>A message or a subtitle for the screen reader; nothing happens without one.</summary>
    public static void Announce(string? text)
    {
        var line = AccessNames.Clean(text);
        if (Announcing && line.Length > 0) _shared?._lines.Add(line);
    }

    private void Added(Node node)
    {
        if (node is Control control) _new.Add(control);
    }

    private void Walk(Node node)
    {
        Added(node);
        foreach (var child in node.GetChildren()) Walk(child);
    }

    public override void _Process(double delta)
    {
        // a frame after entering, so the screen has put the words inside
        foreach (var control in _new)
            if (IsInstanceValid(control)) Describe(control);
        _new.Clear();
        if (_lines.Count > 0)
        {
            var said = string.Join(". ", _lines);
            _lines.Clear();
            // the same words again are spoken again
            _live.Text = _live.Text == said ? said + " " : said;
        }
        // values change under the focus
        if ((_since += delta) >= 0.15)
        {
            _since = 0;
            if (GetViewport().GuiGetFocusOwner() is { } focused) Describe(focused);
        }
        if (Report is not null && (_audited += delta) >= 0.4)
        {
            _audited = 0;
            Audit();
        }
    }

    private static void Describe(Control control)
    {
        if (control.GetFocusModeWithOverride() == Control.FocusModeEnum.None) return;
        var name = control.AccessibilityName;
        if (name.Length == 0 || control.HasMeta(AutoName) && control.GetMeta(AutoName).AsString() == name)
        {
            var next = NameOf(control);
            if (next != name) control.AccessibilityName = next;
            control.SetMeta(AutoName, next);
            name = next;
        }
        var says = control.AccessibilityDescription;
        if (says.Length == 0 || control.HasMeta(AutoSays) && control.GetMeta(AutoSays).AsString() == says)
        {
            var next = AccessNames.Description(name, control.TooltipText);
            if (next != says) control.AccessibilityDescription = next;
            control.SetMeta(AutoSays, next);
        }
    }

    private static string NameOf(Control control)
    {
        var own = control switch
        {
            OptionButton choice => choice.Selected >= 0 ? choice.GetItemText(choice.Selected) : "",
            Button button => button.Text,
            Label label => label.Text,
            RichTextLabel rich => rich.Text,
            LineEdit field => field.PlaceholderText,
            _ => "",
        };
        var inside = new List<string>();
        Words(control, inside);
        return AccessNames.Name(own, inside, control.TooltipText, Beside(control));
    }

    // the words of signs inside; what can be pressed by itself speaks for itself
    private static void Words(Node from, List<string> into)
    {
        foreach (var child in from.GetChildren())
        {
            if (child is BaseButton) continue;
            if (child is Label label) into.Add(label.Text);
            else if (child is RichTextLabel rich) into.Add(rich.Text);
            else if (child is Control { AccessibilityName.Length: > 0 } named) into.Add(named.AccessibilityName);
            Words(child, into);
        }
    }

    // a slider, choice or field has its name in the label before it
    private static string Beside(Control control)
    {
        if (control is not (Godot.Range or OptionButton or LineEdit)) return "";
        for (Node node = control; node.GetParent() is { } parent; node = parent)
        {
            for (var i = node.GetIndex(true) - 1; i >= 0; i--)
                if (parent.GetChild(i, true) is Label { Text.Length: > 0 } label) return label.Text;
            if (parent is not BoxContainer) break;
        }
        return "";
    }

    // for the tests: a focusable control without a name, a screen without focus and what the keys cannot reach
    private void Audit()
    {
        var all = new List<Control>();
        Focusable(GetTree().Root, all);
        foreach (var control in all)
        {
            Describe(control);
            _checked.Add(control.GetInstanceId());
            if (control.AccessibilityName.Length == 0) _found.Add($"nameless {control.GetClass()} of {Owner_(control)}, beside \"{Around(control)}\"");
        }
        // twice in a row: a screen gets its focus a frame after it opens. What only a screen reader can focus, like
        // the subtitle during play, asks no focus of anybody.
        var lost = all.Any(c => c.GetFocusModeWithOverride() != Control.FocusModeEnum.Accessibility)
            && GetViewport().GuiGetFocusOwner()?.IsVisibleInTree() != true;
        if (lost && _lost) _found.Add($"nofocus {Owner_(all[0])}");
        _lost = lost;
        if (GetViewport().GuiGetFocusOwner() is not { } start || !start.IsVisibleInTree()) return;
        var seen = new HashSet<Control> { start };
        var walk = new Queue<Control>(seen);
        while (walk.TryDequeue(out var at))
        {
            foreach (var next in (ReadOnlySpan<Control?>)[at.FindNextValidFocus(), at.FindPrevValidFocus(),
                at.FindValidFocusNeighbor(Side.Left), at.FindValidFocusNeighbor(Side.Top),
                at.FindValidFocusNeighbor(Side.Right), at.FindValidFocusNeighbor(Side.Bottom)])
                if (next is not null && seen.Add(next)) walk.Enqueue(next);
        }
        foreach (var control in all)
            if (!seen.Contains(control)) _found.Add($"unreachable {control.GetClass()} \"{control.AccessibilityName}\" of {Owner_(control)}, from \"{start.AccessibilityName}\" of {Owner_(start)}");
    }

    // the screen a control belongs to, for a finding a person can act on
    private static string Owner_(Node node)
    {
        var names = new List<string>();
        for (Node? at = node; at is not null && names.Count < 3; at = at.GetParent())
            if (at.GetType().Namespace?.StartsWith("Gde", StringComparison.Ordinal) == true) names.Add(at.GetType().Name);
        return string.Join(" in ", names);
    }

    private static string Around(Control control)
    {
        var words = new List<string>();
        for (Node? at = control.GetParent(); at is not null && words.Count == 0; at = at.GetParent()) Words(at, words);
        return AccessNames.Name(null, words.Take(3), null);
    }

    private static void Focusable(Node node, List<Control> into)
    {
        if (node is CanvasItem { Visible: false } or CanvasLayer { Visible: false }) return;
        if (node is Control control && control.GetFocusModeWithOverride() != Control.FocusModeEnum.None) into.Add(control);
        foreach (var child in node.GetChildren()) Focusable(child, into);
    }
}

/// <summary>A card that takes the focus to be read, like a message in a list.</summary>
public sealed partial class RoleCard : PanelContainer
{
    public override void _Notification(int what)
    {
        if (what == NotificationAccessibilityUpdate && GetAccessibilityElement() is { IsValid: true } element)
            AccessibilityServer.UpdateSetRole(element, AccessibilityServer.AccessibilityRole.ListItem);
    }
}

/// <summary>A button that tells the screen reader it is something else: a switch, a slider, a choice or a tab.</summary>
public sealed partial class RoleButton : Button
{
    private AccessibilityServer.AccessibilityRole _role = AccessibilityServer.AccessibilityRole.Button;
    private bool _checked;
    private string _value = "";

    public RoleButton() { }
    public RoleButton(AccessibilityServer.AccessibilityRole role) => _role = role;

    /// <summary>What the switch or choice stands on now.</summary>
    public void State(bool on, string value)
    {
        if (on == _checked && value == _value) return;
        (_checked, _value) = (on, value);
        QueueAccessibilityUpdate();
    }

    public override void _Notification(int what)
    {
        if (what != NotificationAccessibilityUpdate || GetAccessibilityElement() is not { IsValid: true } element) return;
        AccessibilityServer.UpdateSetRole(element, _role);
        if (_role == AccessibilityServer.AccessibilityRole.CheckButton) AccessibilityServer.UpdateSetChecked(element, _checked);
        if (_value.Length > 0) AccessibilityServer.UpdateSetValue(element, _value);
    }
}
