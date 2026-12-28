using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Menu;

/// <summary>
/// The screens of the design for sheets whose <see cref="Pages"/> stay engine free: registered per type, shown by the
/// menu page and by the popup sheet alike. A screen is built anew when what its pages say changes.
/// </summary>
public static class Designs
{
    /// <summary>Per type of pages: (pages, its tabs that are wanted or null, redraw) to a screen.</summary>
    public static readonly Dictionary<Type, Func<Pages, int[]?, Action, Control>> Views = [];

    public static void Add<T>(Func<T, int[]?, Action, Control> view) where T : Pages =>
        Views[typeof(T)] = (pages, only, redraw) => view((T)pages, only, redraw);

    public static DesignView? For(Pages pages, int[]? only = null) =>
        Views.TryGetValue(pages.GetType(), out var view) ? new DesignView(pages, redraw => view(pages, only, redraw)) : null;
}

public sealed partial class DesignView(Pages pages, Func<Action, Control> build) : VBoxContainer
{
    private const double RefreshSeconds = 0.5;
    private Control? _view;
    private string _drawn = "";
    private double _wait;
    private bool _asked;

    public DesignView() : this(null!, null!) { }

    public override void _Ready()
    {
        (SizeFlagsHorizontal, SizeFlagsVertical) = (SizeFlags.ExpandFill, SizeFlags.ExpandFill);
        _drawn = Signature();
        Rebuild();
    }

    // everything the pages say over all their tabs: what a screen shows changes with it
    private string Signature() => string.Join('\n', Enumerable.Range(0, Math.Max(1, pages.Tabs.Count))
        .SelectMany(t => pages.Build(t).Rows).Select(r => $"{r.Text}|{r.Meter:0.00}|{string.Join('|', r.Choices.Select(c => $"{c.Label}{c.Enabled}"))}"));

    /// <summary>After a choice that only the screen knows of.</summary>
    public void Redraw()
    {
        if (_asked) return;
        _asked = true;
        Callable.From(Rebuild).CallDeferred();
    }

    private void Rebuild()
    {
        _asked = false;
        var at = _view is null ? -1 : Buttons(_view).FindIndex(b => b.HasFocus());
        if (_view is not null)
        {
            RemoveChild(_view);
            _view.QueueFree();
        }
        _view = build(Redraw);
        _view.SizeFlagsVertical = SizeFlags.ExpandFill;
        _view.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        AddChild(_view);
        if (at < 0) return;
        var now = Buttons(_view);
        if (now.Count > 0) now[Math.Min(at, now.Count - 1)].GrabFocus();
    }

    private static List<BaseButton> Buttons(Node from)
    {
        var found = new List<BaseButton>();
        void Walk(Node node)
        {
            if (node is BaseButton button) found.Add(button);
            foreach (var child in node.GetChildren()) Walk(child);
        }
        Walk(from);
        return found;
    }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree() || (_wait -= delta) > 0) return;
        _wait = RefreshSeconds;
        var now = Signature();
        if (now == _drawn) return;
        _drawn = now;
        Redraw();
    }
}

/// <summary>Pieces the screens of Spelen, Bedrijven and Spullen share (route-b.js at one and a half times).</summary>
public static class Kit
{
    /// <summary>The width of a detail column (330 in the design).</summary>
    public const int DetailWidth = 495;

    private static readonly Dictionary<string, Texture2D?> _photos = [];

    /// <summary>A render of the game from game/img/laad, or null when the file is missing.</summary>
    public static Texture2D? Photo(string name)
    {
        if (_photos.TryGetValue(name, out var photo)) return photo;
        var path = GamePaths.Asset("img", "laad", name + ".jpg");
        return _photos[name] = File.Exists(path) ? ImageTexture.CreateFromImage(Image.LoadFromFile(path)) : null;
    }

    /// <summary>The choices along the top of a page, to the right (.kies).</summary>
    public static Control Head(IReadOnlyList<(string Icon, string Label, bool Chosen, bool Dot, Action Pick)> chips, Control? left = null)
    {
        var row = new HFlowContainer { Alignment = left is null ? FlowContainer.AlignmentMode.End : FlowContainer.AlignmentMode.Begin };
        row.AddThemeConstantOverride("h_separation", 12);
        row.AddThemeConstantOverride("v_separation", 12);
        if (left is not null)
        {
            left.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            row.AddChild(left);
        }
        foreach (var (icon, label, chosen, dot, pick) in chips)
        {
            var chip = UiKit.Chip(icon, label, chosen, pick);
            if (dot) UiKit.Pin(chip, UiKit.Dot(21), 21, -6);
            row.AddChild(chip);
        }
        return row;
    }

    /// <summary>A ring with its sign in the middle.</summary>
    public static Ring Ringed(double share, int size, string icon)
    {
        var ring = new Ring(share, size);
        var middle = new CenterContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        middle.AddChild(UiKit.Picture(icon, size / 2, UiTheme.Ink));
        ring.AddChild(middle);
        middle.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        return ring;
    }

    /// <summary>A sign and a few words (.rij.k).</summary>
    public static Control Fact(string icon, string text, int size = UiTheme.TileSize)
    {
        var row = UiTheme.Row(15);
        row.AddChild(UiKit.Picture(icon, 39, UiTheme.Ink));
        var label = UiTheme.Label(text, size, true);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        label.VerticalAlignment = VerticalAlignment.Center;
        row.AddChild(label);
        return row;
    }

    public static Label Words(string text, int size = UiTheme.TextSize, bool condensed = false, Color? color = null)
    {
        var label = UiTheme.Label(text, size, condensed, color);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        return label;
    }

    /// <summary>The column right of a page with its rule on the left (.detail).</summary>
    public static Control Detail(params Control[] parts)
    {
        var frame = new PanelContainer { CustomMinimumSize = new Vector2(DetailWidth, 0) };
        var rule = new StyleBoxFlat { DrawCenter = false, BorderColor = UiTheme.Ink, BorderWidthLeft = UiTheme.Edge, ContentMarginLeft = 33 };
        frame.AddThemeStyleboxOverride("panel", rule);
        var column = UiTheme.Column(21);
        foreach (var part in parts)
        {
            if (part is Button button) button.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
            column.AddChild(part);
        }
        frame.AddChild(column);
        return frame;
    }

    /// <summary>A scrolling grid; returns the scroll, adds the cards to it.</summary>
    public static ScrollContainer Grid(int columns, IEnumerable<Control> cards, int gap = 18)
    {
        var scroll = Scroll(out var inside);
        var grid = new GridContainer { Columns = columns, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        grid.AddThemeConstantOverride("h_separation", gap);
        grid.AddThemeConstantOverride("v_separation", gap);
        foreach (var card in cards)
        {
            card.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            // a tile sizes itself to its content; a frame around it keeps the height the design asks
            var cell = new MarginContainer { CustomMinimumSize = new Vector2(0, card.CustomMinimumSize.Y), SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
            cell.AddChild(card);
            grid.AddChild(cell);
        }
        inside.AddChild(grid);
        return scroll;
    }

    /// <summary>A scroll with room for the hard shadows and the focus ring.</summary>
    public static ScrollContainer Scroll(out VBoxContainer inside)
    {
        var scroll = new ScrollContainer { ScrollHintMode = ScrollContainer.ScrollHintModeEnum.All, FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled,
            SizeFlagsVertical = Control.SizeFlags.ExpandFill, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        var inset = new MarginContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) inset.AddThemeConstantOverride(side, 9);
        inside = UiTheme.Column(18);
        inside.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        inset.AddChild(inside);
        scroll.AddChild(inset);
        return scroll;
    }

    /// <summary>A card with a sign above its parts, not to be pressed.</summary>
    public static PanelContainer Card(Color fill, params Control[] parts)
    {
        var card = new PanelContainer();
        card.AddThemeStyleboxOverride("panel", UiTheme.Sheet(fill, 0));
        var column = UiTheme.Column(12);
        foreach (var part in parts) column.AddChild(part);
        card.AddChild(column);
        return card;
    }

    /// <summary>Pips laid over the bottom of a tile.</summary>
    public static Button WithPips(Button tile, int done, int of)
    {
        var pips = UiKit.Pips(done, of);
        tile.AddChild(pips);
        pips.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.CenterBottom, Control.LayoutPresetMode.Minsize, 18);
        return tile;
    }

    /// <summary>The one yellow button of a screen.</summary>
    public static Button Main(string icon, string text, Action pressed, bool enabled = true)
    {
        var button = UiKit.Knob(icon, text, pressed, true);
        button.Disabled = !enabled;
        button.AddToGroup(PauseMenu.Primary);
        return button;
    }

    public static Button Danger(string icon, string text, Action pressed)
    {
        var button = UiKit.Knob(icon, text, pressed);
        var box = UiTheme.Sheet(UiTheme.Paper, 6);
        box.BorderColor = box.ShadowColor = UiTheme.Danger;
        button.AddThemeStyleboxOverride("normal", box);
        return button;
    }
}
