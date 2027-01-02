using Gde.Core;
using Gde.Game;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;

namespace Gde.Cutscenes;

/// <summary>The words of a film, each on its own plate: who is in the picture, and the key that skips.</summary>
public sealed partial class FilmPlates : Control
{
    // the design of 1280x720 at one and a half: the name sign (.bordje) and the key block
    private const int NameSize = 52, LongNameSize = 44, LineSize = 33, SkipSize = 18, CreditSize = 34, LongName = 36;

    private readonly Texts _texts;
    private readonly Label _name = UiTheme.Label("", NameSize, true), _line = UiTheme.Label("", LineSize);
    private readonly HBoxContainer _skip = UiTheme.Row(12);
    private Control _hint = null!;
    private readonly ProgressBar _held = new() { MaxValue = 1, Step = 0, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 6), Modulate = new Color(1, 1, 1, 0) };
    private PanelContainer _sign = null!;
    private ColorRect _wait = null!;
    private string _key = "";
    // the opening credits: a small line high at the left, clear of the subtitle and the skip key
    private readonly Label _credit = UiTheme.Label("", CreditSize, true);

    public FilmPlates() => throw new NotSupportedException();

    public FilmPlates(Texts texts) => _texts = texts;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Ignore;
        Theme = UiTheme.Theme;

        // what stands where black would be while the world of the film is still on its way: the start-up picture
        _wait = new ColorRect { Color = UiTheme.Paper, MouseFilter = MouseFilterEnum.Ignore, Visible = false };
        _wait.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var mark = new TextureRect { Texture = GD.Load<Texture2D>("res://branding/splash.png"), StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, MouseFilter = MouseFilterEnum.Ignore };
        mark.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        (mark.AnchorLeft, mark.AnchorTop, mark.AnchorRight, mark.AnchorBottom) = (0.3f, 0.2f, 0.7f, 0.8f);
        _wait.AddChild(mark);
        AddChild(_wait);

        UiTheme.OverGround(_credit, CreditSize);
        (_credit.AnchorLeft, _credit.AnchorTop, _credit.AnchorRight, _credit.AnchorBottom) = (0.05f, 0.15f, 0.05f, 0.15f);
        _credit.Modulate = Colors.Transparent;
        AddChild(_credit);

        var words = UiTheme.Column(6);
        _name.HorizontalAlignment = _line.HorizontalAlignment = HorizontalAlignment.Center;
        words.AddChild(_name);
        words.AddChild(_line);
        _sign = UiTheme.Card(words);
        _sign.MouseFilter = MouseFilterEnum.Ignore;
        _sign.GrowHorizontal = _sign.GrowVertical = GrowDirection.Both;
        _sign.Visible = false;
        AddChild(_sign);

        var hint = UiTheme.Column(2);
        _skip.Alignment = BoxContainer.AlignmentMode.End;
        hint.AddChild(_skip);
        hint.AddChild(_held);
        hint.MouseFilter = MouseFilterEnum.Ignore;
        // small and quiet in the lower black bar, at the right: the subtitle stands in the middle
        hint.Modulate = new Color(1, 1, 1, 0.7f);
        (hint.AnchorLeft, hint.AnchorTop, hint.AnchorRight, hint.AnchorBottom) = (1, 1, 1, 1);
        (hint.OffsetLeft, hint.OffsetTop, hint.OffsetRight, hint.OffsetBottom) = (-20, -8, -20, -8);
        (hint.GrowHorizontal, hint.GrowVertical) = (GrowDirection.Begin, GrowDirection.Begin);
        AddChild(hint);
        _hint = hint;
    }

    /// <summary>The skip hint goes while something stands over the film: a menu, the creator, a loading picture.</summary>
    public void Offer(bool skip) => _hint.Visible = skip;

    /// <summary>How much of the waiting picture lies over the film.</summary>
    public void Wait(double alpha)
    {
        _wait.Visible = alpha > 0;
        _wait.Modulate = new Color(1, 1, 1, (float)Math.Clamp(alpha, 0, 1));
    }

    /// <summary>How far the skip key has been held, 0 to 1.</summary>
    public void Hold(double progress)
    {
        _held.Value = progress;
        _held.Modulate = new Color(1, 1, 1, progress > 0 ? 1 : 0);
    }

    /// <summary>A line of the opening credits, as far faded in as this; "" keeps the line that fades out.</summary>
    public void Credit(string line, double alpha)
    {
        if (line.Length > 0) _credit.Text = line;
        _credit.Modulate = new Color(1, 1, 1, (float)Math.Clamp(alpha, 0, 1));
    }

    /// <summary>A card of the film: what stands before the first full stop is its head.</summary>
    public void Show(string card, bool title)
    {
        var stop = card.IndexOf(". ", StringComparison.Ordinal);
        _name.Text = stop < 0 ? card.TrimEnd('.') : card[..stop];
        _line.Text = stop < 0 ? "" : card[(stop + 2)..];
        _line.Visible = _line.Text.Length > 0;
        UiTheme.SetSize(_name, _name.Text.Length > LongName ? LongNameSize : NameSize);
        // a name stays off the faces
        (_sign.AnchorLeft, _sign.AnchorRight) = (0.5f, 0.5f);
        (_sign.AnchorTop, _sign.AnchorBottom) = title ? (0.5f, 0.5f) : (0.3f, 0.3f);
        (_sign.OffsetLeft, _sign.OffsetTop, _sign.OffsetRight, _sign.OffsetBottom) = (0, 0, 0, 0);
        _sign.ResetSize();
    }

    /// <summary>Every frame of a film; the key follows the device in the player's hands.</summary>
    public void Update(bool card)
    {
        _sign.Visible = card;
        if (GameInput.Shared is not { } input) return;
        // a finger has its own button for this (Touch/TouchControls), with these words on it
        _skip.Visible = !input.Touching;
        if (input.Glyphs.Of("dialogue_skip") is not { } glyph) return;
        var key = Gde.Game.Controls.Glyphs.Word(glyph, k => _texts[new TextKey(k)]);
        if (key == _key) return;
        _key = key;
        foreach (var child in _skip.GetChildren()) child.QueueFree();
        var cap = UiTheme.KeyCap(key);
        cap.CustomMinimumSize = new Vector2(30, 30);
        _skip.AddChild(cap);
        _skip.AddChild(UiTheme.Label(_texts[new TextKey("ui.l.skip")], SkipSize, color: UiTheme.Paper));
    }
}
