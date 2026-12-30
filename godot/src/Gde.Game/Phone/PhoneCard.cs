using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Phone;

/// <summary>One card at the top right for the newest message, with "+N" for more (DESIGN_SYSTEM HUD budget).</summary>
public partial class PhoneCard : PanelContainer
{
    private const double Seconds = 6;

    /// <summary>The group of the card, so the HUD does not say the same message a second time.</summary>
    public const string Group = "phone-card";

    /// <summary>The text of the message that is up, empty when none is.</summary>
    public string Said => Visible ? _body.Text : "";

    private readonly Texts _texts;
    private readonly PhoneSystem _phone;
    private Label _head = null!, _body = null!;
    private Message? _last;
    private PlayerId _lastPlayer;
    private double _left;
    private bool _up;
    private int _seen, _waiting;
    private Message? _ringing;
    private const double RingSeconds = 20;

    /// <summary>The player picked up: the sender of the call.</summary>
    public event Action<TextKey>? Answered;

    /// <summary>Takes away what is up, such as when the story step it belongs to is skipped.</summary>
    public void Drop() => (Visible, _up, _left, _waiting, _ringing) = (false, false, 0, 0, null);

    public PlayerId Me { get; set; }

    public PhoneCard() : this(new PhoneSystem(), Texts.Load()) { }

    public PhoneCard(PhoneSystem phone, Texts texts) => (_phone, _texts) = (phone, texts);

    /// <summary>The setting "Nieuws in beeld": off, a headline stays in the phone.</summary>
    public bool News { get; set; }

    public override void _Ready()
    {
        Visible = false;
        AddToGroup(Group);
        MouseFilter = MouseFilterEnum.Ignore;
        SetAnchorsPreset(LayoutPreset.TopRight);
        OffsetLeft = -570;
        OffsetRight = 0;
        OffsetTop = OffsetBottom = 0;
        Theme = UiTheme.Theme;
        UiTheme.Panel(this, UiTheme.Sheet(UiTheme.Paper, 6));
        var box = new VBoxContainer { MouseFilter = MouseFilterEnum.Ignore };
        _head = new Label();
        UiTheme.SetSize(_head, UiTheme.TextSize);
        UiTheme.Tint(_head, "font_color", UiTheme.Green);
        UiTheme.Face(_head, "font", UiTheme.Condensed);
        _body = new Label { AutowrapMode = TextServer.AutowrapMode.WordSmart, CustomMinimumSize = new Vector2(525, 0) };
        UiTheme.SetSize(_body, UiTheme.TileSize);
        UiTheme.Tint(_body, "font_color", UiTheme.Ink);
        var from = UiTheme.Row(6);
        from.MouseFilter = MouseFilterEnum.Ignore;
        from.AddChild(Icons.Picture("chat-text", 30, UiTheme.Green));
        from.AddChild(_head);
        box.AddChild(from);
        box.AddChild(_body);
        AddChild(box);
        // in the HUD it stands under money and clock instead of over them
        Callable.From(() => Ui.UiZones.Adopt(this, Ui.UiZone.TopRight, () => Visible)).CallDeferred();
    }

    public override void _Process(double delta)
    {
        // one card at a time: the message waits for an explanation, a call does not
        var held = _up && _ringing is null && ExplainCard.Up(this);
        if (_up) Visible = !held;
        if (!held && _left > 0 && (_left -= delta) <= 0) (Visible, _up, _waiting, _ringing) = (false, false, 0, null);
        if (_ringing is { } call) Ringing(call);
        // after loading or switching player, what is already there is not new
        var list = _phone.Messages(Me);
        var newest = list.Count > 0 ? list[^1] : null;
        if (_lastPlayer != Me) (_lastPlayer, _last, _seen) = (Me, newest, _phone.Version);
        if (_seen == _phone.Version) return;
        _seen = _phone.Version;
        if (newest is null || ReferenceEquals(newest, _last) || newest.Read || newest.App == PhoneApp.Feed && !News)
        {
            _last = newest;
            return;
        }
        _last = newest;
        _waiting = _left > 0 ? _waiting + 1 : 0;
        var head = $"{_texts[new TextKey($"phone.app.{newest.App.ToString().ToLowerInvariant()}")]} · {_texts[newest.Sender]}";
        _head.Text = _waiting > 0 ? string.Format(_texts[new TextKey("phone.card_more")], head, _waiting) : head;
        _ringing = newest.App == PhoneApp.Call ? newest : null;
        _body.Text = _ringing is null ? PhoneScreen.Body(_texts, newest) : _texts[new TextKey("phone.call.keys")];
        _left = _ringing is null ? Seconds : RingSeconds;
        Visible = _up = true;
        ResetSize();
    }

    // pick up with the first choice key, push away with the second; a missed call stays unread on the phone
    private void Ringing(Message call)
    {
        var input = Gde.Game.Controls.GameInput.Shared;
        if (input.Held("choose_1"))
        {
            _body.Text = PhoneScreen.Body(_texts, call);
            (_ringing, _left) = (null, Seconds * 2);
            Answered?.Invoke(call.Sender);
        }
        else if (input.Held("choose_2")) Drop();
    }

    /// <summary>Marks what is already on the phone as seen, after a save is loaded.</summary>
    public void Forget()
    {
        var list = _phone.Messages(Me);
        (_last, _seen, _left, _waiting, Visible, _up) = (list.Count > 0 ? list[^1] : null, _phone.Version, 0, 0, false, false);
    }
}
