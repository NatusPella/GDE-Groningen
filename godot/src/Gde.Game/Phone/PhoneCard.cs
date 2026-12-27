using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Phone;

/// <summary>One card at the top right for the newest message, with "+N" for more (DESIGN_SYSTEM HUD budget).</summary>
public partial class PhoneCard : PanelContainer
{
    private const double Seconds = 6;

    private readonly Texts _texts;
    private readonly PhoneSystem _phone;
    private Label _head = null!, _body = null!;
    private Message? _last;
    private PlayerId _lastPlayer;
    private double _left;
    private int _seen, _waiting;

    public PlayerId Me { get; set; }

    public PhoneCard() : this(new PhoneSystem(), Texts.Load()) { }

    public PhoneCard(PhoneSystem phone, Texts texts) => (_phone, _texts) = (phone, texts);

    public override void _Ready()
    {
        Visible = false;
        MouseFilter = MouseFilterEnum.Ignore;
        SetAnchorsPreset(LayoutPreset.TopRight);
        OffsetLeft = -404;
        OffsetRight = -24;
        OffsetTop = OffsetBottom = 24;
        var paper = new StyleBoxFlat { BgColor = new Color("f5efe0"), BorderColor = new Color("1d1b17"), ShadowColor = new Color(0, 0, 0, 0.35f), ShadowSize = 2, ShadowOffset = new Vector2(3, 3), ContentMarginLeft = 14, ContentMarginRight = 14, ContentMarginTop = 10, ContentMarginBottom = 10 };
        paper.SetBorderWidthAll(1);
        AddThemeStyleboxOverride("panel", paper);
        var box = new VBoxContainer { MouseFilter = MouseFilterEnum.Ignore };
        _head = new Label();
        _head.AddThemeFontSizeOverride("font_size", 14);
        _head.AddThemeColorOverride("font_color", new Color("0e6b3c"));
        _body = new Label { AutowrapMode = TextServer.AutowrapMode.WordSmart, CustomMinimumSize = new Vector2(350, 0) };
        _body.AddThemeFontSizeOverride("font_size", 18);
        _body.AddThemeColorOverride("font_color", new Color("1d1b17"));
        box.AddChild(_head);
        box.AddChild(_body);
        AddChild(box);
        // in the HUD it stands under money and clock instead of over them
        Callable.From(() => Ui.UiZones.Adopt(this, Ui.UiZone.TopRight, () => Visible)).CallDeferred();
    }

    public override void _Process(double delta)
    {
        if (_left > 0 && (_left -= delta) <= 0) (Visible, _waiting) = (false, 0);
        // after loading or switching player, what is already there is not new
        var list = _phone.Messages(Me);
        var newest = list.Count > 0 ? list[^1] : null;
        if (_lastPlayer != Me) (_lastPlayer, _last, _seen) = (Me, newest, _phone.Version);
        if (_seen == _phone.Version) return;
        _seen = _phone.Version;
        if (newest is null || ReferenceEquals(newest, _last) || newest.Read)
        {
            _last = newest;
            return;
        }
        _last = newest;
        _waiting = _left > 0 ? _waiting + 1 : 0;
        var head = $"{_texts[new TextKey($"phone.app.{newest.App.ToString().ToLowerInvariant()}")]} · {_texts[newest.Sender]}";
        _head.Text = _waiting > 0 ? string.Format(_texts[new TextKey("phone.card_more")], head, _waiting) : head;
        _body.Text = PhoneScreen.Body(_texts, newest);
        _left = Seconds;
        Visible = true;
        ResetSize();
    }

    /// <summary>Marks what is already on the phone as seen, after a save is loaded.</summary>
    public void Forget()
    {
        var list = _phone.Messages(Me);
        (_last, _seen, _left, _waiting, Visible) = (list.Count > 0 ? list[^1] : null, _phone.Version, 0, 0, false);
    }
}
