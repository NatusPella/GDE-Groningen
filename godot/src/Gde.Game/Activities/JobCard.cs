using Gde.Game.Controls;
using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game.Activities;

/// <summary>
/// The card of a job or a sport, top right (.klus of the design, at one and a half times): a clock, three medals,
/// a few short rows and the keys as caps with a sign. It is of the own player only and built again when it changes.
/// </summary>
public sealed partial class JobCard : PanelContainer
{
    private const int Least = 285, Widest = 420, Right = 48, Top = 42, Gap = 15, ClockText = 69, ClockIcon = 57, MedalSize = 60;

    private readonly VBoxContainer _column;
    private readonly Control _extra;
    private string _shown = "";

    public JobCard() : this(null) { }

    /// <param name="extra">A control of the owner that stays on the card, such as a timing bar.</param>
    public JobCard(Control? extra)
    {
        MouseFilter = MouseFilterEnum.Ignore;
        Visible = false;
        AddToGroup(UiZones.Panels);
        var paper = UiTheme.Sheet(UiTheme.Paper, 6);
        (paper.ContentMarginLeft, paper.ContentMarginRight, paper.ContentMarginTop, paper.ContentMarginBottom) = (24, 24, 18, 18);
        UiTheme.Panel(this, paper);
        CustomMinimumSize = new Vector2(Least, 0);
        AddChild(_column = UiTheme.Column(Gap));
        _extra = extra ?? new Control { Visible = false };
    }

    /// <summary>Hangs the card in the top right corner of a safe area; it grows to the left and down.</summary>
    public void Hang(Control root)
    {
        root.AddChild(this);
        (AnchorLeft, AnchorTop, AnchorRight, AnchorBottom) = (1, 0, 1, 0);
        (OffsetLeft, OffsetRight, OffsetTop, OffsetBottom) = (-Right - Least, -Right, Top, Top);
        GrowHorizontal = GrowDirection.Begin;
    }

    /// <summary>Starts under what the HUD shows in the same corner (wanted, money, clock).</summary>
    public void Below(float taken, Rect2 goal = default)
    {
        // taken is where that corner ends on screen, which is lower than its height when the HUD stands in from the edge
        var top = taken > 0 ? Math.Max(Top, taken + HudStyle.Gap) : Top;
        // with large text or a small window the goal bar reaches into this corner: then the card starts under it
        if (goal.HasArea() && goal.End.X + HudStyle.Gap > GetGlobalRect().Position.X) top = Math.Max(top, goal.End.Y + HudStyle.Gap);
        foreach (var node in GetTree().GetNodesInGroup(Gde.Game.Touch.TouchControls.TopButtons))
            if (node is Gde.Game.Touch.TouchControls touch && touch.TopReach > 0) top = Math.Max(top, touch.TopReach + HudStyle.Gap);
        // a second card (a job and a game at once) goes under the first, never over it
        foreach (var node in GetTree().GetNodesInGroup(UiZones.Panels))
        {
            if (node == this) break;
            if (node is JobCard { Visible: true } other) top += other.Size.Y + HudStyle.Gap;
        }
        if (Mathf.IsEqualApprox(top, OffsetTop)) return;
        (OffsetTop, OffsetBottom) = (top, top);
        ResetSize();
        Callable.From(ResetSize).CallDeferred();
    }

    public void Show(CardModel model)
    {
        Visible = !model.Empty;
        var input = GameInput.Shared;
        // an explanation shows the keys already (every fact has one owner)
        var explained = IsInsideTree() && Gde.Game.Ui.ExplainCard.Up(this);
        var signature = model.Signature + (input?.Device == InputDevice.Pad ? "pad" : "") + (explained ? "explained" : "");
        if (signature == _shown) return;
        _shown = signature;
        foreach (var child in _column.GetChildren())
        {
            _column.RemoveChild(child);
            if (child != _extra) child.QueueFree();
        }
        if (model.Title.Length > 0)
        {
            var head = UiTheme.Row(12);
            if (model.Icon.Length > 0) head.AddChild(UiKit.Picture(model.Icon, 42, UiTheme.Ink));
            head.AddChild(UiTheme.Label(model.Title, UiTheme.ButtonSize, true));
            _column.AddChild(head);
        }
        if (model.Clock.Length > 0)
        {
            var clock = UiTheme.Row(Gap);
            clock.AddChild(UiKit.Picture("clock", ClockIcon, UiTheme.Ink));
            clock.AddChild(UiTheme.Label(model.Clock, ClockText, true));
            _column.AddChild(clock);
        }
        if (model.Medals is { } earned)
        {
            var medals = UiTheme.Row(12);
            for (var i = 0; i < 3; i++) medals.AddChild(Medal(i < earned));
            _column.AddChild(medals);
        }
        if (model.PipsIcon.Length > 0)
        {
            var level = UiTheme.Row(12);
            level.AddChild(UiKit.Picture(model.PipsIcon, 36, UiTheme.Ink));
            level.AddChild(UiKit.Pips(model.Pips, 5));
            _column.AddChild(level);
        }
        foreach (var row in model.Rows) _column.AddChild(Row(row));
        _column.AddChild(_extra);
        if (model.Keys.Count > 0 && !explained)
        {
            // rows of our own: a flow container only knows its height after the card has already been sized
            var keys = UiTheme.Column(12);
            _column.AddChild(keys);
            HBoxContainer? row = null;
            var used = 0f;
            foreach (var key in model.Keys)
            {
                var item = UiTheme.Row(6);
                foreach (var cap in CardModel.Caps(key, a => input?.Glyphs.Of(a), input?.Device == InputDevice.Pad, Word))
                    item.AddChild(UiTheme.KeyCap(cap));
                item.AddChild(key.Word.Length > 0 ? UiTheme.Label(Word("activitiesui.key." + key.Word), UiTheme.TextSize, true) : UiKit.Picture(key.Icon, 36, UiTheme.Ink));
                var wide = item.GetCombinedMinimumSize().X;
                if (row is null || used + 24 + wide > Widest - 48)
                {
                    keys.AddChild(row = UiTheme.Row(24));
                    used = -24;
                }
                used += 24 + wide;
                row.AddChild(item);
            }
        }
        ResetSize();
        Callable.From(ResetSize).CallDeferred();
    }

    private static string Word(string key) => _words?.Invoke(key) ?? key;
    private static Func<string, string>? _words;

    /// <summary>The names of keys such as the space bar, from the texts of the game.</summary>
    public static void Words(Func<string, string> words) => _words = words;

    private static Control Row(CardRow row)
    {
        var line = UiTheme.Row(12);
        if (row.Mark.Length > 0) line.AddChild(UiTheme.KeyCap(row.Mark));
        if (row.Level > 0) line.AddChild(UiKit.Pips(row.Level, 3));
        if (row.Icon.Length > 0) line.AddChild(UiKit.Picture(row.Icon, 36, UiTheme.Ink));
        var label = UiTheme.Label(row.Text, UiTheme.TextSize);
        // a long line wraps over the width of the card, never one word under the other
        if (UiTheme.Condensed.GetStringSize(row.Text, HorizontalAlignment.Left, -1, UiTheme.TextSize).X > Widest - 160)
        {
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            label.CustomMinimumSize = new Vector2(Widest - 100, 0);
        }
        line.AddChild(label);
        return line;
    }

    // round, edge of 4: earned is yellow, still to earn is the printed raster
    private static Control Medal(bool earned)
    {
        var medal = new Control { CustomMinimumSize = new Vector2(MedalSize, MedalSize), MouseFilter = MouseFilterEnum.Ignore };
        medal.Draw += () =>
        {
            var centre = medal.Size / 2;
            const float radius = MedalSize / 2f;
            medal.DrawCircle(centre, radius, UiTheme.Ink, true, -1, true);
            medal.DrawCircle(centre, radius - 4, earned ? UiTheme.Yellow : UiTheme.Paper2, true, -1, true);
            if (earned || UiTheme.Calm) return;
            for (var x = -3; x <= 3; x++)
            for (var y = -3; y <= 3; y++)
                if (x * x + y * y <= 9) medal.DrawCircle(centre + new Vector2(x, y) * 7, 1.6f, new Color(UiTheme.Ink, 0.45f), true, -1, true);
        };
        var sign = UiKit.Picture("medal", 36, earned ? UiTheme.Ink : UiTheme.SoftInk);
        sign.SetAnchorsAndOffsetsPreset(LayoutPreset.Center);
        medal.AddChild(sign);
        return medal;
    }

    /// <summary>What the HUD around the card shows: the goal bar and its corner top right. Read only.</summary>
    public sealed class Neighbours
    {
        private HudView? _view;
        private GoalBar? _bar;
        private VBoxContainer? _corner;

        public float Corner(Node from) => Find(from) && _corner is { } box && GodotObject.IsInstanceValid(box) && box.GetCombinedMinimumSize().Y > 0
            ? box.GetGlobalRect().Position.Y + box.GetCombinedMinimumSize().Y : 0;

        public Rect2 Goal(Node from) => Find(from) && _bar is { } bar && GodotObject.IsInstanceValid(bar) && bar.IsVisibleInTree() ? bar.GetGlobalRect() : default;

        /// <summary>Whether the goal bar says this already, so the card does not have to.</summary>
        public bool BarSays(Node from, string words) => Find(from) && _bar is { Visible: true } bar && Says(bar, words);

        private static bool Says(Node node, string words) =>
            node is Label label && label.Text.Contains(words, StringComparison.Ordinal) || node.GetChildren().Any(c => Says(c, words));

        private bool Find(Node from)
        {
            if (_view is not null && GodotObject.IsInstanceValid(_view)) return true;
            _view = from.GetTree().Root.FindChildren("*", "", true, false).OfType<HudView>().FirstOrDefault();
            if (_view is null) return false;
            _bar = _view.FindChildren("*", "", true, false).OfType<GoalBar>().FirstOrDefault();
            _corner = _view.FindChildren("*", "", true, false).OfType<VBoxContainer>()
                .FirstOrDefault(b => b.SizeFlagsHorizontal == SizeFlags.ShrinkEnd && b.SizeFlagsVertical == SizeFlags.ShrinkBegin);
            return true;
        }
    }
}
