using Gde.Core;
using Gde.Police;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>
/// Draws a <see cref="HudModel"/> as route B of the design prototype of 21-12: the goal bar on top, cards top
/// left, wanted, money and clock top right, a message low in the middle, health bottom left, speed and the weapon
/// bottom right. On foot without trouble only the goal and the minimap are there. Parts only change when their value does.
/// </summary>
public partial class HudView(HudModel model, Texts texts) : Control
{
    /// <summary>Where your own blocks begin: past the minimap, which is 294 wide and 48 from the edge.</summary>
    public const int BlocksLeft = 360;
    private const int CardWidth = 440, NoticeWidth = 640, PromptText = 33;
    private const double AreaShow = 4;
    // below this width (a small window or a large interface scale) the corners move out of the way of the middle
    private const float Narrow = 1150;
    private bool _narrow;

    /// <summary>Another simulation or player: the plates stay, with what others put between them.</summary>
    public void Use(HudModel next)
    {
        model = next;
        Refresh(true);
    }

    private Label _money = null!, _delta = null!, _clock = null!, _notice = null!, _invite = null!;
    private HFlowContainer _lesson = null!;
    private string _lessonText = "";
    private Control _noticeSign = null!;
    private TextureRect _noticeWhy = null!;
    private Control _moneyCard = null!, _clockCard = null!, _wantedCard = null!, _healthCard = null!,
        _promptCard = null!, _noticeCard = null!, _inviteCard = null!, _lessonCard = null!, _savedSign = null!,
        _weaponCard = null!, _areaCard = null!;
    private WantedView _wanted = null!;
    private BlocksView _health = null!, _armor = null!;
    // a message of more than this is no line in the middle: it is a card top left (DESIGN_SYSTEM.md, 14-word budget)
    private const int LineWords = 14, CardWords = 30;
    private Control _storyCard = null!;
    private Label _story = null!;
    private bool _long;
    private Label _weapon = null!, _rounds = null!, _area = null!;
    private string _areaName = "", _name = "";
    private double _areaLeft;
    private SpeedView _speed = null!;
    private GoalBar _goal = null!;
    private HBoxContainer _prompt = null!;
    private Control _floating = null!;
    private MarginContainer _beside = null!, _lift = null!;
    private Container _you = null!;
    private int _lifted;
    private Vector2? _promptAt;
    private bool _shownKeys = true;
    private Container _low = null!;
    private MarginContainer _status = null!, _arms = null!;
    private int _statusDown;
    private Container _topRight = null!;
    private bool _hasLesson, _noticeWanted;
    private TextureRect _lessonIcon = null!;
    private Tween? _counting;

    public bool KeyHints { get; set; } = true;

    /// <summary>The lessons seen, to tell which keys are still new, and how a use is kept.</summary>
    public Func<string> Seen = () => "";
    public Action<string>? KeyUsed;
    private readonly List<string> _hintKeys = [];

    public override void _Input(InputEvent @event)
    {
        if (@event is not InputEventKey { Pressed: true, Echo: false } key || _hintKeys.Count == 0 || !_promptCard.IsVisibleInTree()) return;
        var name = OS.GetKeycodeString(key.Keycode);
        // a copy: keeping the use may rewrite the list of hints
        foreach (var hint in _hintKeys.ToArray())
            if (string.Equals(hint, name, StringComparison.OrdinalIgnoreCase)) KeyUsed?.Invoke(hint);
    }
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
        _lesson = KeyText.Flow("", texts.Word);
        _lesson.CustomMinimumSize = new Vector2(CardWidth, 0);
        var lesson = UiTheme.Row(14);
        lesson.AddChild(_lessonIcon = Icons.Rect("idee", 36, UiTheme.Ink));
        lesson.AddChild(_lesson);
        topLeft.AddChild(_lessonCard = HudStyle.Plate(lesson, 14, 8));
        UiZones.Rank(_lessonCard, HudRank.Card);

        _story = UiTheme.Label("", UiTheme.TextSize);
        _story.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _story.CustomMinimumSize = new Vector2(CardWidth, 0);
        topLeft.AddChild(_storyCard = HudStyle.Plate(_story, 18, 12));
        UiZones.Rank(_storyCard, HudRank.Card);

        // zone B: the goal
        var top = Zone(screen, SizeFlags.ShrinkCenter, SizeFlags.ShrinkBegin);
        top.AddChild(_goal = new GoalBar(texts[new("hud.turn.now")]));
        UiZones.Rank(_goal, HudRank.Goal);

        // zone C
        var status = _status = new MarginContainer { MouseFilter = MouseFilterEnum.Ignore };
        Screen().AddChild(status);
        var topRight = Zone(status, SizeFlags.ShrinkEnd, SizeFlags.ShrinkBegin);
        topRight.AddThemeConstantOverride("separation", HudStyle.StatusGap);
        _topRight = topRight;
        UiZones.Rank(topRight, HudRank.Status);
        _wanted = new WantedView { Said = texts[new("ui.a11y.wanted")], Searching = texts[new("ui.a11y.searching")] };
        _wantedCard = Add(topRight, _wanted, 12, 9);
        var money = UiTheme.Row(14);
        money.AddChild(Icons.Picture("coins", HudStyle.StatusIcon));
        _delta = UiTheme.Label("", UiTheme.TextSize, true);
        _delta.SizeFlagsVertical = SizeFlags.ShrinkEnd;
        _money = UiTheme.Label("", HudStyle.StatusText, true);
        money.AddChild(_delta);
        money.AddChild(_money);
        _moneyCard = Add(topRight, money, HudStyle.StatusX, HudStyle.StatusY);
        var time = UiTheme.Row(14);
        time.AddChild(Icons.Picture("clock", HudStyle.StatusIcon));
        _clock = UiTheme.Label("", HudStyle.StatusText, true);
        time.AddChild(_clock);
        _clockCard = Add(topRight, time, HudStyle.StatusX, HudStyle.StatusY);
        // saved is a sign without a plate, only when nothing else is there
        _savedSign = new SignView(HudIcon.Save) { Visible = false, SizeFlagsHorizontal = SizeFlags.ShrinkEnd };
        topRight.AddChild(_savedSign);

        var low = Screen();
        // lifted over your own blocks where a small window brings the two together
        _lift = new MarginContainer { MouseFilter = MouseFilterEnum.Ignore, SizeFlagsHorizontal = SizeFlags.ShrinkCenter, SizeFlagsVertical = SizeFlags.ShrinkEnd };
        low.AddChild(_lift);
        var bottom = Zone(_lift, SizeFlags.ShrinkCenter, SizeFlags.ShrinkEnd);
        // low in the middle: what asks for an answer, then one message, then the key to press
        _invite = UiTheme.Label("", UiTheme.TextSize);
        _inviteCard = Add(bottom, _invite, 14, 8);
        var message = UiTheme.Row(10);
        message.AddChild(_noticeSign = new SignView(HudIcon.Check) { SizeFlagsVertical = SizeFlags.ShrinkCenter });
        message.AddChild(_noticeWhy = Icons.Picture("police-car", 24));
        _noticeWhy.Visible = false;
        _notice = UiTheme.Label("", UiTheme.TextSize, true);
        message.AddChild(_notice);
        var messages = UiTheme.Column(0);
        messages.MouseFilter = MouseFilterEnum.Ignore;
        messages.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        bottom.AddChild(messages);
        _noticeCard = Add(messages, message, 16, 8);
        UiZones.Rank(_noticeCard, HudRank.Message);
        _noticeCard.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        var sel = UiTheme.Sheet(Selected, 4);
        (sel.ContentMarginLeft, sel.ContentMarginRight, sel.ContentMarginTop, sel.ContentMarginBottom) = (16, 16, 8, 8);
        UiTheme.Panel(_noticeCard, sel);
        _prompt = UiTheme.Row(30);
        _promptCard = Add(bottom, _prompt, 21, 10);
        UiZones.Rank(_inviteCard, HudRank.Question);
        UiZones.Rank(_promptCard, HudRank.Prompt);
        _floating = new Control { MouseFilter = MouseFilterEnum.Ignore };
        AddChild(_floating);
        _floating.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);

        // zone H: the weapon in the hand and the dial
        // in a box of its own: the buttons of a finger take that corner, and then these stand left of them
        _arms = new MarginContainer { MouseFilter = MouseFilterEnum.Ignore };
        Screen().AddChild(_arms);
        var right = Zone(_arms, SizeFlags.ShrinkEnd, SizeFlags.ShrinkEnd);
        // vehicle rules of other views, above the weapon and the dial
        var aboveSpeed = UiTheme.Column(HudStyle.Gap);
        aboveSpeed.MouseFilter = MouseFilterEnum.Ignore;
        aboveSpeed.SizeFlagsHorizontal = SizeFlags.ShrinkEnd;
        right.AddChild(aboveSpeed);
        var arm = UiTheme.Row(12);
        _weapon = UiTheme.Label("", 45, true);
        _rounds = UiTheme.Label("", 45, true);
        arm.AddChild(_weapon);
        arm.AddChild(_rounds);
        _weaponCard = Add(right, arm, 21, 9);
        right.AddChild(_speed = new SpeedView(texts[new("hud.kmh")]));
        UiZones.Rank(_weaponCard, HudRank.Arm);
        UiZones.Rank(_speed, HudRank.Arm);

        // zone F: you, to the right of the minimap
        _beside = new MarginContainer { MouseFilter = MouseFilterEnum.Ignore };
        Screen().AddChild(_beside);
        var you = _you = Zone(_beside, SizeFlags.ShrinkBegin, SizeFlags.ShrinkEnd);
        var blocks = UiTheme.Column(12);
        blocks.AddChild(_health = new BlocksView(HudIcon.Heart, UiTheme.Green) { Said = texts[new("ui.a11y.health")] });
        blocks.AddChild(_armor = new BlocksView(HudIcon.Shield, UiTheme.Ink) { Said = texts[new("ui.a11y.armor")] });
        _healthCard = Add(you, blocks, 17, 14);
        UiZones.Rank(_healthCard, HudRank.Health);
        UiZones.Register(UiZone.Beside, you);
        // the neighbourhood says itself once, when you get there
        _area = UiTheme.Label("", 36, true);
        _areaCard = Add(you, _area, 21, 14);

        // narrow: the cards join the middle column under the goal, the right column starts under it
        void Fit()
        {
            // cards that would run under the goal bar go below it as well, also on a screen that is not narrow
            var goal = 0f;
            foreach (var child in top.GetChildren())
                if (child != topLeft && child is Control { Visible: true } part) goal = Math.Max(goal, part.GetCombinedMinimumSize().X);
            var narrow = Size.X < Narrow || HudModel.CardsUnderGoal(Size.X, goal, topLeft.GetCombinedMinimumSize().X,
                SafeArea.Margins(Inset.Edge).Left, HudStyle.Gap);
            _narrow = narrow;
            // narrow or large text: the cards stay top left, but start under the goal bar
            cards.AddThemeConstantOverride("margin_top", SafeArea.Margins(Inset.Edge).Top is var edge && narrow
                ? (int)(edge + _goal.GetCombinedMinimumSize().Y) + HudStyle.Gap : (int)edge);
            var middle = top.GetCombinedMinimumSize();
            var beyond = (Size.X + middle.X) / 2 + HudStyle.Gap > Size.X - SafeArea.Margins(Inset.Edge).Right - topRight.GetCombinedMinimumSize().X;
            var down = narrow && beyond ? (int)middle.Y + HudStyle.Gap : 0;
            _statusDown = down;
            _beside.AddThemeConstantOverride("margin_left", Math.Max(0, BlocksLeft + (int)SafeArea.Margins(Inset.Hud).Left - (int)SafeArea.Margins(Inset.Edge).Left));
        }
        Resized += () => Callable.From(Fit).CallDeferred();
        top.MinimumSizeChanged += () => Callable.From(Fit).CallDeferred();
        topRight.MinimumSizeChanged += () => Callable.From(Fit).CallDeferred();
        topLeft.MinimumSizeChanged += () => Callable.From(Fit).CallDeferred();
        Callable.From(Fit).CallDeferred();

        // other views ask for the top or the top right; route B keeps the goal and the status alone there, so their
        // messages go low in the middle and their cards top left
        _low = bottom;
        UiZones.Register(UiZone.Top, messages, oneAtATime: true);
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
        screen.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(screen);
        SafeArea.Pad(screen, Inset.Edge);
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
        var words = text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        _long = words.Length > LineWords;
        if (_long)
        {
            _story.Text = words.Length > CardWords ? string.Join(' ', words.Take(CardWords)) + "…" : text;
            _notice.Text = "";
            return;
        }
        var wide = UiTheme.Condensed.GetStringSize(text, HorizontalAlignment.Left, -1, UiTheme.TextSize).X * UiTheme.TextFactor > NoticeWidth;
        _notice.AutowrapMode = wide ? TextServer.AutowrapMode.WordSmart : TextServer.AutowrapMode.Off;
        _notice.CustomMinimumSize = new Vector2(wide ? NoticeWidth : 0, 0);
        _notice.Text = text;
    }

    /// <summary>Where the column low in the middle begins, so the subtitles stay above it.</summary>
    public float LowTop => Visible && _low.Size.Y > 0 ? _low.GetGlobalRect().Position.Y : float.MaxValue;

    /// <summary>The corner of the route ahead, only while driving.</summary>
    public void Turn((double Metres, int Way)? turn) => _goal.Turn(_speed.Visible, turn);
    public bool ShowsTurn => _goal.ShowsTurn;

    public void Engine((int Gear, double Revs) engine) => _speed.Engine(engine);
    public void Limit(int kmh, bool over) => _speed.Limit(kmh, over);

    /// <summary>The neighbourhood you are in; the card shows for a few seconds when it changes.</summary>
    public void Area(string name) => _name = PlaceNames.Village(name);

    /// <summary>Where the thing to use is on screen; null puts the key hint low in the middle.</summary>
    public void PromptAt(Vector2? at) => _promptAt = at;

    /// <summary>
    /// The key word of the prompt under this spot of the screen ("" for one without a key), or null when it is not the
    /// prompt. A finger on a prompt does what it says.
    /// </summary>
    public string? PromptUnder(Vector2 at)
    {
        if (!_promptCard.IsVisibleInTree() || !FingerArea(_promptCard.GetGlobalRect()).HasPoint(at)) return null;
        var shown = HudText.Prompts(_shown.PromptText ?? (_shown.Prompt is { } p ? texts[p] : ""));
        if (shown.Count == 0) return null;
        var row = 0;
        for (var i = 1; i < _prompt.GetChildCount() && i < shown.Count; i++)
            if (at.X >= ((Control)_prompt.GetChild(i)).GetGlobalRect().Position.X) row = i;
        return shown[row].Keys;
    }

    // a finger is wider than the card
    private static Rect2 FingerArea(Rect2 card) =>
        card.GrowIndividual(Wider(card.Size.X), Wider(card.Size.Y), Wider(card.Size.X), Wider(card.Size.Y));

    private static float Wider(float size) => Math.Max(16, (TouchSpace.Finger - size) / 2);

    // above the thing itself; out of view the hint stays in its column rather than stick to the edge
    private void PlacePrompt()
    {
        var size = _promptCard.GetCombinedMinimumSize();
        var spot = _promptAt is { } at ? new Vector2(at.X - size.X / 2, at.Y - size.Y) : default;
        // low on the screen it would lie over the subtitles and the map: then it stays in its column, which they respect
        var there = _promptAt is not null && new Rect2(0, 0, Size.X, Size.Y * 0.6f).Encloses(new Rect2(spot, size))
            && Uncovered(new ScreenPanel(spot.X, spot.Y, size.X, size.Y));
        var parent = there ? _floating : _low;
        if (_promptCard.GetParent() != parent)
        {
            _promptCard.GetParent().RemoveChild(_promptCard);
            parent.AddChild(_promptCard);
            _promptCard.ResetSize();
        }
        if (there) _promptCard.Position = spot;
    }

    private readonly List<ScreenPanel> _taken = [];

    // the key hint never lies over a card: then it stays in its own column
    private bool Uncovered(ScreenPanel wanted)
    {
        _taken.Clear();
        foreach (var node in GetTree().GetNodesInGroup(UiZones.Panels))
            if (node is Control part && part != _promptCard && part.IsVisibleInTree() && part.Modulate.A > 0)
            {
                var at = part.GetGlobalRect();
                if (at.HasArea()) _taken.Add(new ScreenPanel(at.Position.X, at.Position.Y, at.Size.X, at.Size.Y));
            }
        return Overlap.Free(wanted, _taken);
    }

    private void ShowArea(double delta)
    {
        var name = _name;
        if (name != _areaName) (_areaLeft, _areaName) = (_areaName.Length > 0 ? AreaShow : 0, name);
        if (_areaLeft > 0) _areaLeft -= delta;
        if (_area.Text != name) _area.Text = name;
        // health has the same place and goes first
        _areaCard.Visible = _areaLeft > 0 && name.Length > 0 && !_healthCard.Visible;
    }

    // judged sideways only, which lifting does not change, so it does not go up and down
    private void Lift()
    {
        var low = _low.GetGlobalRect();
        var up = 0;
        if (low.Size.Y > 0)
            foreach (var corner in (ReadOnlySpan<Control>)[_you, _weaponCard, _speed])
            {
                var at = corner.GetGlobalRect();
                if (corner.IsVisibleInTree() && at.Size.Y > 0 && low.Position.X < at.End.X && low.End.X > at.Position.X)
                    up = Math.Max(up, (int)at.Size.Y + HudStyle.Gap);
            }
        if (up == _lifted) return;
        _lifted = up;
        _lift.AddThemeConstantOverride("margin_bottom", up);
    }

    // in a small window the cards share the middle with the messages: a message passes, so it goes first
    public override void _Process(double delta)
    {
        ShowArea(delta);
        Lift();
        PlacePrompt();
        _noticeCard.Visible = _noticeWanted && !_long && !MomentUp;
        _storyCard.Visible = _noticeWanted && _long && !MomentUp;
        // one card to read at a time: the other words wait for the explanation
        // every fact has one owner: what the phone card shows is not said a second time
        var phone = GetTree().GetFirstNodeInGroup(Phone.PhoneCard.Group) is Phone.PhoneCard card ? card.Said : "";
        if (phone.Length > 0)
        {
            if (_story.Text.Contains(phone)) _storyCard.Visible = false;
            if (_notice.Text.Contains(phone)) _noticeCard.Visible = false;
        }
        if (ExplainCard.Up(this))
            (_lessonCard.Visible, _storyCard.Visible) = (false, false);
        // a message passes and a tip stays: the tip waits for the message
        else
        {
            _lessonCard.Visible = _hasLesson && !_storyCard.Visible && phone.Length == 0;
            _storyCard.Visible = _noticeWanted && _long && !MomentUp && !(phone.Length > 0 && _story.Text.Contains(phone));
        }
        MakeRoomForFingers();
        var corner = _topRight.GetGlobalRect();
        _speed.Across = (float)HudSpace.DialSide(Size.Y, corner.Size.Y > 0 ? corner.End.Y : 0, SafeArea.Margins(Inset.Edge).Bottom);
        _goal.Modulate = _lessonCard.Modulate = Quiet ? Colors.Transparent : Colors.White;
    }

    /// <summary>The card of an explanation waits behind something that goes first: its time stands still.</summary>
    public bool LessonWaits => UiZones.Waiting(_lessonCard);

    // the touch buttons own the right side: the weapon and the dial stand left of them, the status under the two at the top
    private void MakeRoomForFingers()
    {
        var fingers = GetTree().GetFirstNodeInGroup(Touch.TouchControls.TopButtons) as Touch.TouchControls;
        var (edge, device) = (SafeArea.Margins(Inset.Edge), SafeArea.Margins(Inset.Device));
        var width = fingers?.Cluster.Width ?? 0;
        var top = fingers?.TopReach ?? 0;
        Margin(_arms, "margin_right", width > 0 ? (int)(width - (edge.Right - device.Right)) + HudStyle.Gap : 0);
        Margin(_status, "margin_top", Math.Max(_statusDown, top > 0 ? (int)(top - (edge.Top - device.Top)) + HudStyle.Gap : 0));
    }

    private static void Margin(MarginContainer box, string side, int value)
    {
        if (box.GetThemeConstant(side) != value) box.AddThemeConstantOverride(side, value);
    }

    /// <summary>A big moment is up: the message under it waits.</summary>
    public bool MomentUp { private get; set; }

    /// <summary>A game with a camera of its own: the goal and the tips stay out of its picture.</summary>
    public bool Quiet { private get; set; }

    public void Point(Bearing? bearing) => _goal.Point(bearing);

    public void SetGoal(in GoalView? goal) => _goal.Show(goal);

    public void ShowLesson(TextKey? lesson, TextKey? title = null)
    {
        _hasLesson = lesson is not null;
        // the text follows the device in use; a label only changes when it differs
        if (lesson is not { } key) return;
        var raw = title is { } t ? $"{texts.Raw(t)} · {texts.Raw(key)}" : texts.Raw(key);
        // texts[key] changes with the device, so it tells when the caps have to be drawn again
        var said = texts[key] + raw;
        if (said == _lessonText) return;
        _lessonText = said;
        KeyText.Fill(_lesson, raw, texts.Word);
    }

    public void Refresh(bool everything = false)
    {
        var input = model.Input;
        var visible = model.Visible;
        if (everything) UiTheme.Tint(_money, "font_color", UiTheme.Good);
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
            UiTheme.Tint(_delta, "font_color", _shownDelta < 0 ? UiTheme.Bad : UiTheme.Good);
        }
        if (everything || (int?)input.ClockMinutes != (int?)_shown.ClockMinutes || input.Day != _shown.Day)
            _clock.Text = input.ClockMinutes is { } c ? input.Day is { } day ? $"{UiFormat.Clock(c)}  ·  {day}" : UiFormat.Clock(c) : "";
        if (everything) _wanted.QueueRedraw();
        _wanted.Show(input.Stars, input.Phase == PolicePhase.Search);
        if (!everything && input.Stars != _shown.Stars) UiMotion.Bump(_wantedCard);
        _health.Show((input.Health ?? 0) / 100.0);
        _armor.Show((input.Armor ?? 0) / 100.0);
        _armor.Visible = input.Armor > 0 || input.Weapon is not null;
        if (everything || input.Weapon != _shown.Weapon) _weapon.Text = input.Weapon ?? "";
        if (everything || input.Rounds != _shown.Rounds) _rounds.Text = input.Rounds.ToString();
        _weaponCard.Visible = input.Weapon is not null && !visible.Speed;
        _speed.Show(visible.Speed ? input.Kmh : null);
        if (everything || input.Prompt != _shown.Prompt || input.PromptText != _shown.PromptText || KeyHints != _shownKeys)
        {
            _shownKeys = KeyHints;
            var hints = HudText.Prompts(input.PromptText ?? (input.Prompt is { } p ? texts[p] : ""));
            // "Toetshints" off: the words stay, the keys go
            _hintKeys.Clear();
            _hintKeys.AddRange(hints.Select(h => h.Keys).Where(k => k.Length > 0));
            // a key that is still new is shown bigger
            var seen = Seen();
            HudStyle.Fill(_prompt, KeyHints ? hints : [.. hints.Select(h => new KeyHint("", h.Word))],
                _hintKeys.Any(k => KeyLearning.Fresh(seen, k)) ? PromptText + 5 : PromptText);
        }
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
        _noticeWanted = notice is not null && !saved;
        var why = notice is { } shown ? Gde.Ui.WantedWhyIcons.For(shown.Text.Id) : null;
        _noticeSign.Visible = why is null;
        _noticeWhy.Visible = why is not null;
        if (why is not null) _noticeWhy.Texture = Icons.Get(why, 24);
        if (notice is { } n && !saved && (everything || n != _shownNotice || model.Notices.More != _shownMore))
        {
            _shownMore = model.Notices.More;
            Say(_shownMore == 0 ? texts.Format(n)
                : string.Format(texts[new(_shownMore > NoticeQueue.MostCounted ? "ui.notice.much_more" : "ui.notice.more")], texts.Format(n), _shownMore));
        }
        _noticeCard.Visible = _noticeWanted && !_long && !MomentUp;
        _storyCard.Visible = _noticeWanted && _long && !MomentUp;
        if (!everything && notice is { } fresh && !saved && fresh != _shownNotice) UiMotion.Appear(_long ? _storyCard : _noticeCard, UiMotion.Slow, 0.9f);
        _shownNotice = notice;
        UiMotion.Show(_lessonCard, _hasLesson, UiMotion.Slow);
        _lessonIcon.Visible = LessonIcons;

        var invite = model.Invite;
        _inviteCard.Visible = invite is not null;
        if (invite is { } i && (everything || invite != _shownInvite))
            _invite.Text = string.Format(texts[new("ui.invite.question")], texts[i.Title]);
        _shownInvite = invite;
    }
}
