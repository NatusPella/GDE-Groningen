using Gde.Core;
using Gde.Police;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>Draws a <see cref="HudModel"/>: paper plates in the corners, text only set when it changes.</summary>
public partial class HudView(HudModel model, Texts texts) : Control
{
    /// <summary>Another simulation or player: the plates stay, with what others put between them.</summary>
    public void Use(HudModel next)
    {
        model = next;
        Refresh(true);
    }

    private Label _money = null!, _clock = null!, _stars = null!, _police = null!, _health = null!, _speed = null!,
        _objective = null!, _prompt = null!, _help = null!, _notice = null!, _invite = null!;
    private Control _moneyCard = null!, _clockCard = null!, _starsCard = null!, _healthCard = null!, _speedCard = null!,
        _objectiveCard = null!, _promptCard = null!, _helpCard = null!, _noticeCard = null!, _inviteCard = null!;
    private ProgressBar _noticeBar = null!;
    private Label _lesson = null!;
    private Control _lessonCard = null!;
    private CompassView _compass = null!;
    private HudInput _shown;
    private Tween? _counting;
    private TextureRect _lessonIcon = null!;

    public bool KeyHints { get; set; } = true;
    public bool LessonIcons { get; set; } = true;
    private Notice? _shownNotice;
    private Invite? _shownInvite;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Ignore;
        // every zone shares one margin box and picks its corner with size flags, so it grows inwards
        var screen = new MarginContainer { MouseFilter = MouseFilterEnum.Ignore };
        screen.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(screen);
        SafeArea.Pad(screen, Inset.Edge);

        var topRight = Zone(screen, SizeFlags.ShrinkEnd, SizeFlags.ShrinkBegin);
        _stars = Plate(topRight, out _starsCard, UiTheme.NumberSize, UiTheme.Pink);
        _police = UiTheme.Label("", UiTheme.HelpSize);
        _stars.GetParent().RemoveChild(_stars);
        var wanted = UiTheme.Column(0);
        wanted.AddChild(_stars);
        wanted.AddChild(_police);
        _starsCard.AddChild(wanted);
        _money = Plate(topRight, out _moneyCard, UiTheme.NumberSize, UiTheme.Green, "geld");
        _health = Plate(topRight, out _healthCard, UiTheme.NumberSize, UiTheme.Danger, "hart");
        _clock = Plate(topRight, out _clockCard, UiTheme.NumberSize, icon: "tijd");

        var top = Zone(screen, SizeFlags.ShrinkCenter, SizeFlags.ShrinkBegin);
        var notice = UiTheme.Column(6);
        _notice = UiTheme.Label("", UiTheme.ButtonSize, true);
        _notice.HorizontalAlignment = HorizontalAlignment.Center;
        _notice.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _notice.CustomMinimumSize = new Vector2(480, 0);
        notice.AddChild(_notice);
        _noticeBar = new ProgressBar { ShowPercentage = false, MaxValue = 1, Step = 0, CustomMinimumSize = new Vector2(0, 5), ThemeTypeVariation = "NoticeBar" };
        notice.AddChild(_noticeBar);
        top.AddChild(_noticeCard = UiTheme.Card(notice));
        _invite = Plate(top, out _inviteCard, UiTheme.ButtonSize);

        var bottom = Zone(screen, SizeFlags.ShrinkCenter, SizeFlags.ShrinkEnd);
        _prompt = Plate(bottom, out _promptCard, UiTheme.TextSize);
        _objective = Plate(bottom, out _objectiveCard, UiTheme.ButtonSize, icon: "doel");

        var right = Zone(screen, SizeFlags.ShrinkEnd, SizeFlags.ShrinkEnd);
        _speed = Plate(right, out _speedCard, UiTheme.HeadingSize, icon: "tempo");
        _help = Plate(right, out _helpCard, UiTheme.HelpSize);

        var topLeft = Zone(screen, SizeFlags.ShrinkBegin, SizeFlags.ShrinkBegin);
        _compass = new CompassView(texts) { SizeFlagsHorizontal = SizeFlags.ShrinkBegin };
        topLeft.AddChild(_compass);
        _lesson = Plate(topLeft, out _lessonCard, UiTheme.TextSize, icon: "idee");
        _lessonIcon = (TextureRect)_lesson.GetParent().GetChild(0);
        _lesson.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _lesson.CustomMinimumSize = new Vector2(320, 0);

        UiZones.Register(UiZone.Top, top);
        UiZones.Register(UiZone.Bottom, bottom);
        UiZones.Register(UiZone.TopRight, topRight);
        UiZones.Register(UiZone.TopLeft, topLeft);
        Refresh(true);
    }

    private static VBoxContainer Zone(Control screen, SizeFlags horizontal, SizeFlags vertical)
    {
        var box = UiTheme.Column(8);
        box.MouseFilter = MouseFilterEnum.Ignore;
        box.SizeFlagsHorizontal = horizontal;
        box.SizeFlagsVertical = vertical;
        screen.AddChild(box);
        return box;
    }

    private static Label Plate(Container zone, out Control card, int size, Color? color = null, string? icon = null)
    {
        var label = UiTheme.Label("", size, size > UiTheme.TextSize, color);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        if (icon is null) card = UiTheme.Card(label);
        else
        {
            var line = UiTheme.Row(8);
            line.MouseFilter = MouseFilterEnum.Ignore;
            line.AddChild(Icons.Rect(icon, Math.Max(24, size - 4), color ?? UiTheme.Ink));
            line.AddChild(label);
            card = UiTheme.Card(line);
        }
        card.SizeFlagsHorizontal = zone.SizeFlagsHorizontal;
        card.Visible = false;
        zone.AddChild(card);
        return label;
    }

    public void Point(Bearing? bearing) => _compass.Point(bearing);

    public void ShowLesson(TextKey? lesson, TextKey? title = null)
    {
        UiMotion.Show(_lessonCard, lesson is not null, UiMotion.Slow);
        _lessonIcon.Visible = LessonIcons;
        // the text follows the device in use; a label only changes when it differs
        if (lesson is { } key) _lesson.Text = title is { } t ? $"{texts[t]}\n{texts[key]}" : texts[key];
    }

    public void Refresh(bool everything = false)
    {
        var input = model.Input;
        var visible = model.Visible;
        if (everything)
        {
            _money.AddThemeColorOverride("font_color", UiTheme.Good);
            _stars.AddThemeColorOverride("font_color", UiTheme.Alert);
            _health.AddThemeColorOverride("font_color", UiTheme.Bad);
        }
        if (everything || input.Money != _shown.Money)
        {
            _counting?.Kill();
            if (input.Money is not { } m) _money.Text = "";
            // the amount runs to where it went
            else _counting = UiMotion.Count(this, everything ? m : _shown.Money ?? m, m, v => _money.Text = UiFormat.Money(v));
            if (!everything && _shown.Money is not null) UiMotion.Bump(_moneyCard);
        }
        // with a colour mode the number goes along with the stars, so it is never colour or shape alone
        if (everything || input.Stars != _shown.Stars)
        {
            _stars.Text = new string('★', Math.Max(0, input.Stars)) + (UiTheme.ExtraShapes && input.Stars > 0 ? $" {input.Stars}" : "");
            if (!everything) UiMotion.Bump(_starsCard);
        }
        if (everything || input.Phase != _shown.Phase)
            _police.Text = input.Phase switch
            {
                PolicePhase.Chase => texts[PoliceText.StatusChase],
                PolicePhase.Search => texts[PoliceText.StatusSearch],
                _ => "",
            };
        if (everything || input.Health != _shown.Health) _health.Text = input.Health is { } hp ? $"♥ {hp}" : "";
        if (everything || (int?)input.ClockMinutes != (int?)_shown.ClockMinutes)
            _clock.Text = input.ClockMinutes is { } c ? UiFormat.Clock(c) : "";
        if (everything || input.Kmh != _shown.Kmh)
            _speed.Text = input.Kmh is { } v ? string.Format(texts[new("ui.speed")], v) : "";
        if (everything || input.Objective != _shown.Objective || input.ObjectiveText != _shown.ObjectiveText)
            _objective.Text = input.ObjectiveText ?? (input.Objective is { } o ? texts[o] : "");
        if (everything || input.Prompt != _shown.Prompt || input.PromptText != _shown.PromptText)
            _prompt.Text = input.PromptText ?? (input.Prompt is { } p ? texts[p] : "");
        if (everything || input.Help != _shown.Help) _help.Text = input.Help is { } h ? texts[h] : "";
        _shown = input;

        UiMotion.Show(_moneyCard, visible.Money);
        UiMotion.Show(_starsCard, visible.Stars);
        UiMotion.Show(_healthCard, visible.Health);
        UiMotion.Show(_clockCard, visible.Clock);
        _speedCard.Visible = visible.Speed;
        UiMotion.Show(_objectiveCard, visible.Objective);
        UiMotion.Show(_promptCard, visible.Prompt, UiMotion.Quick);
        UiMotion.Show(_helpCard, visible.Help && KeyHints);

        var notice = model.Notices.Current;
        _noticeCard.Visible = notice is not null;
        if (notice is { } n)
        {
            if (everything || n != _shownNotice)
            {
                _notice.Text = texts.Format(n);
                if (!everything) UiMotion.Appear(_noticeCard, UiMotion.Slow, 0.9f);
            }
            _noticeBar.Value = model.Notices.Remaining;
        }
        _shownNotice = notice;

        var invite = model.Invite;
        _inviteCard.Visible = invite is not null;
        if (invite is { } i && (everything || invite != _shownInvite))
            _invite.Text = string.Format(texts[new("ui.invite.question")], texts[i.Title]);
        _shownInvite = invite;
    }
}
