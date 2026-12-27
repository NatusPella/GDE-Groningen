using Gde.Core;
using Gde.Police;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>
/// Draws a <see cref="HudModel"/> as route B of the prototype (docs/ui-prototype-21-12): the goal bar on top, cards top
/// left, wanted, money and clock top right, a message low in the middle, health bottom left, speed and one key hint
/// bottom right. Parts only change when their value does.
/// </summary>
public partial class HudView(HudModel model, Texts texts) : Control
{
    private const int CardWidth = 320, NoticeWidth = 420, BesideMinimap = 290;
    // below this width (a small window or a large interface scale) the corners move out of the way of the middle
    private const float Narrow = 1150;
    private const int AboveHint = 52;

    /// <summary>Another simulation or player: the plates stay, with what others put between them.</summary>
    public void Use(HudModel next)
    {
        model = next;
        Refresh(true);
    }

    private Label _money = null!, _delta = null!, _clock = null!, _notice = null!, _invite = null!, _lesson = null!;
    private Control _moneyCard = null!, _clockCard = null!, _wantedCard = null!, _healthCard = null!, _helpCard = null!,
        _promptCard = null!, _noticeCard = null!, _inviteCard = null!, _lessonCard = null!, _savedSign = null!;
    private WantedView _wanted = null!;
    private BlocksView _health = null!;
    private SpeedView _speed = null!;
    private GoalBar _goal = null!;
    private HBoxContainer _help = null!, _prompt = null!;
    private Container _bottomLeft = null!, _low = null!, _cards = null!;
    private Control? _minimap;
    private bool _hasLesson;
    private TextureRect _lessonIcon = null!;
    private Tween? _counting;

    public bool KeyHints { get; set; } = true;
    public bool LessonIcons { get; set; } = true;
    private HudInput _shown;
    private long _shownDelta;
    private Notice? _shownNotice;
    private Invite? _shownInvite;
    private int _shownMore;

    // Delete sends the message on screen away
    public override void _UnhandledKeyInput(InputEvent happened)
    {
        if (happened is not InputEventKey { Pressed: true, Echo: false, PhysicalKeycode: Key.Delete } || model.Notices.Current is null || !IsVisibleInTree()) return;
        model.Notices.Dismiss();
        GetViewport().SetInputAsHandled();
    }

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Ignore;
        var screen = Screen();

        // zone A: an explanation, as a card top left
        var cards = Screen();
        var topLeft = Zone(cards, SizeFlags.ShrinkBegin, SizeFlags.ShrinkBegin);
        _lesson = UiTheme.Label("", UiTheme.HelpSize);
        _lesson.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _lesson.CustomMinimumSize = new Vector2(CardWidth, 0);
        var lesson = UiTheme.Row(8);
        lesson.AddChild(_lessonIcon = Icons.Rect("idee", 24, UiTheme.Ink));
        lesson.AddChild(_lesson);
        topLeft.AddChild(_lessonCard = HudStyle.Plate(lesson, 14, 8));

        // zone B: the goal
        var top = Zone(screen, SizeFlags.ShrinkCenter, SizeFlags.ShrinkBegin);
        top.AddChild(_goal = new GoalBar());

        // zone C
        var status = Screen();
        var topRight = Zone(status, SizeFlags.ShrinkEnd, SizeFlags.ShrinkBegin);
        _wanted = new WantedView();
        _wantedCard = Add(topRight, _wanted, 8, 6);
        var money = UiTheme.Row(10);
        _delta = UiTheme.Label("", UiTheme.TextSize, true);
        _delta.SizeFlagsVertical = SizeFlags.ShrinkEnd;
        _money = UiTheme.Label("", UiTheme.NumberSize, true);
        money.AddChild(_delta);
        money.AddChild(_money);
        _moneyCard = Add(topRight, money);
        _clock = UiTheme.Label("", UiTheme.NumberSize, true);
        _clockCard = Add(topRight, _clock);
        // saved is a sign without a plate, only when nothing else is there
        _savedSign = new SignView(HudIcon.Save) { Visible = false, SizeFlagsHorizontal = SizeFlags.ShrinkEnd };
        topRight.AddChild(_savedSign);

        var low = Screen();
        var bottom = Zone(low, SizeFlags.ShrinkCenter, SizeFlags.ShrinkEnd);
        // low in the middle: what asks for an answer, then one message, then the key to press
        _invite = UiTheme.Label("", UiTheme.TextSize);
        _inviteCard = Add(bottom, _invite, 14, 8);
        var message = UiTheme.Row(10);
        message.AddChild(new SignView(HudIcon.Check) { SizeFlagsVertical = SizeFlags.ShrinkCenter });
        _notice = UiTheme.Label("", UiTheme.TextSize, true);
        message.AddChild(_notice);
        _noticeCard = Add(bottom, message, 16, 8);
        var sel = UiTheme.Sheet(Selected, 4);
        (sel.ContentMarginLeft, sel.ContentMarginRight, sel.ContentMarginTop, sel.ContentMarginBottom) = (16, 16, 8, 8);
        _noticeCard.AddThemeStyleboxOverride("panel", sel);
        _prompt = UiTheme.Row(16);
        _promptCard = Add(bottom, _prompt, 10, 6);

        // zone H: a key hint above the dial
        var right = Zone(screen, SizeFlags.ShrinkEnd, SizeFlags.ShrinkEnd);
        var aboveSpeed = UiTheme.Column(HudStyle.Gap);
        aboveSpeed.MouseFilter = MouseFilterEnum.Ignore;
        aboveSpeed.SizeFlagsHorizontal = SizeFlags.ShrinkEnd;
        right.AddChild(aboveSpeed);
        _help = UiTheme.Row(14);
        _helpCard = Add(right, _help, 10, 6);
        right.AddChild(_speed = new SpeedView(texts[new("hud.kmh")]));

        _bottomLeft = Zone(screen, SizeFlags.ShrinkBegin, SizeFlags.ShrinkEnd);
        // zone F: you, to the right of the minimap
        var beside = Screen();
        beside.AddThemeConstantOverride("margin_left", BesideMinimap);
        var you = Zone(beside, SizeFlags.ShrinkBegin, SizeFlags.ShrinkEnd);
        _health = new BlocksView();
        _healthCard = Add(you, _health, 10, 6);

        // narrow: the cards join the middle column under the goal, the right column starts under it
        void Fit()
        {
            var narrow = Size.X < Narrow;
            var into = narrow ? (Container)top : cards;
            if (topLeft.GetParent() != into)
            {
                topLeft.GetParent().RemoveChild(topLeft);
                into.AddChild(topLeft);
                topLeft.SizeFlagsHorizontal = narrow ? SizeFlags.ShrinkCenter : SizeFlags.ShrinkBegin;
                if (narrow) top.MoveChild(topLeft, 1);
            }
            var middle = top.GetCombinedMinimumSize();
            var beyond = (Size.X + middle.X) / 2 + HudStyle.Gap > Size.X - SafeArea.Margins(Inset.Edge).Right - topRight.GetCombinedMinimumSize().X;
            var down = narrow && beyond ? (int)middle.Y + HudStyle.Gap : 0;
            status.AddThemeConstantOverride("margin_top", down);
            low.AddThemeConstantOverride("margin_bottom", narrow ? AboveHint : 0);
        }
        Resized += () => Callable.From(Fit).CallDeferred();
        top.MinimumSizeChanged += () => Callable.From(Fit).CallDeferred();
        topRight.MinimumSizeChanged += () => Callable.From(Fit).CallDeferred();
        Callable.From(Fit).CallDeferred();

        // other views ask for the top or the top right; route B keeps the goal and the status alone there, so their
        // messages go low in the middle and their cards top left
        (_low, _cards) = (bottom, topLeft);
        UiZones.Register(UiZone.Top, bottom);
        UiZones.Register(UiZone.Bottom, bottom);
        UiZones.Register(UiZone.TopRight, topLeft);
        UiZones.Register(UiZone.TopLeft, topLeft);
        UiZones.Register(UiZone.AboveSpeed, aboveSpeed);
        Refresh(true);
    }

    // every zone shares one margin box and picks its corner with size flags, so it grows inwards
    private MarginContainer Screen()
    {
        var screen = new MarginContainer { MouseFilter = MouseFilterEnum.Ignore };
        AddChild(screen);
        SafeArea.Keep(screen, Inset.Edge);
        return screen;
    }

    private static VBoxContainer Zone(Control screen, SizeFlags horizontal, SizeFlags vertical)
    {
        var box = UiTheme.Column(HudStyle.Gap);
        box.MouseFilter = MouseFilterEnum.Ignore;
        box.SizeFlagsHorizontal = horizontal;
        box.SizeFlagsVertical = vertical;
        screen.AddChild(box);
        return box;
    }

    private static Control Add(Container zone, Control content, float horizontal = 12, float vertical = 4)
    {
        var card = HudStyle.Plate(content, horizontal, vertical);
        card.SizeFlagsHorizontal = zone.SizeFlagsHorizontal;
        zone.AddChild(card);
        return card;
    }

    // the green of a chosen line (--sel of the prototype)
    private static readonly Color Selected = new("dcebdd");

    // a message is one line; only a long one wraps
    private void Say(string text)
    {
        var wide = UiTheme.Condensed.GetStringSize(text, HorizontalAlignment.Left, -1, UiTheme.TextSize).X > NoticeWidth;
        _notice.AutowrapMode = wide ? TextServer.AutowrapMode.WordSmart : TextServer.AutowrapMode.Off;
        _notice.CustomMinimumSize = new Vector2(wide ? NoticeWidth : 0, 0);
        _notice.Text = text;
    }

    /// <summary>Where the column low in the middle begins, so the subtitles stay above it.</summary>
    public float LowTop => Visible && _low.Size.Y > 0 ? _low.GetGlobalRect().Position.Y : float.MaxValue;

    // in a small window the cards share the middle with the messages: a message passes, so it goes first
    public override void _Process(double delta) =>
        _cards.Modulate = Size.X < Narrow && _cards.Size.Y > 0 && LowTop < _cards.GetGlobalRect().End.Y ? Colors.Transparent : Colors.White;

    public void Point(Bearing? bearing) => _goal.Point(bearing);

    public void SetGoal(in GoalView? goal) => _goal.Show(goal);

    public void ShowLesson(TextKey? lesson, TextKey? title = null)
    {
        _hasLesson = lesson is not null;
        // the text follows the device in use; a label only changes when it differs
        if (lesson is { } key) _lesson.Text = title is { } t ? $"{texts[t]}\n{texts[key]}" : texts[key];
    }

    public void Refresh(bool everything = false)
    {
        var input = model.Input;
        var visible = model.Visible;
        if (everything) _money.AddThemeColorOverride("font_color", UiTheme.Good);
        if (everything || input.Money != _shown.Money)
        {
            _counting?.Kill();
            if (input.Money is not { } m) _money.Text = "";
            // the amount runs to where it went
            else _counting = UiMotion.Count(this, everything ? m : _shown.Money ?? m, m, v => _money.Text = UiFormat.Money(v));
            if (!everything && _shown.Money is not null) UiMotion.Bump(_moneyCard);
        }
        if (everything || model.MoneyDelta != _shownDelta)
        {
            _shownDelta = model.MoneyDelta;
            _delta.Visible = _shownDelta != 0;
            _delta.Text = _shownDelta == 0 ? "" : (_shownDelta > 0 ? "+" : "") + UiFormat.Money(_shownDelta);
            _delta.AddThemeColorOverride("font_color", _shownDelta < 0 ? UiTheme.Bad : UiTheme.Good);
        }
        if (everything || (int?)input.ClockMinutes != (int?)_shown.ClockMinutes)
            _clock.Text = input.ClockMinutes is { } c ? UiFormat.Clock(c) : "";
        if (everything) _wanted.QueueRedraw();
        _wanted.Show(input.Stars, input.Phase == PolicePhase.Search);
        if (!everything && input.Stars != _shown.Stars) UiMotion.Bump(_wantedCard);
        _health.Show((input.Health ?? 0) / 100.0);
        _speed.Show(visible.Speed ? input.Kmh : null);
        if (everything || input.Prompt != _shown.Prompt || input.PromptText != _shown.PromptText)
            HudStyle.Fill(_prompt, HudText.Prompts(input.PromptText ?? (input.Prompt is { } p ? texts[p] : "")));
        if (everything || input.Help != _shown.Help)
            HudStyle.Fill(_help, input.Help is { } h ? HudText.Hints(texts[h]) : []);
        _shown = input;

        _moneyCard.Visible = visible.Money;
        _wantedCard.Visible = visible.Stars;
        _healthCard.Visible = visible.Health;
        _clockCard.Visible = visible.Clock;
        UiMotion.Show(_promptCard, visible.Prompt, UiMotion.Quick);

        var notice = model.Notices.Current;
        // saving says nothing: the sign is enough, a broken save keeps its words
        var saved = notice?.Text.Id == "ui.autosaved";
        _savedSign.Visible = saved && !visible.Stars && !visible.Money && !visible.Clock;
        _noticeCard.Visible = notice is not null && !saved;
        if (notice is { } n && !saved && (everything || n != _shownNotice || model.Notices.More != _shownMore))
        {
            _shownMore = model.Notices.More;
            Say(_shownMore == 0 ? texts.Format(n)
                : string.Format(texts[new(_shownMore > NoticeQueue.MostCounted ? "ui.notice.much_more" : "ui.notice.more")], texts.Format(n), _shownMore));
        }
        if (!everything && notice is { } fresh && !saved && fresh != _shownNotice) UiMotion.Appear(_noticeCard, UiMotion.Slow, 0.9f);
        _shownNotice = notice;
        UiMotion.Show(_lessonCard, _hasLesson, UiMotion.Slow);
        _lessonIcon.Visible = LessonIcons;
        _helpCard.Visible = visible.Help && !_hasLesson && KeyHints;

        var invite = model.Invite;
        _inviteCard.Visible = invite is not null;
        if (invite is { } i && (everything || invite != _shownInvite))
            _invite.Text = string.Format(texts[new("ui.invite.question")], texts[i.Title]);
        _shownInvite = invite;
    }
}
