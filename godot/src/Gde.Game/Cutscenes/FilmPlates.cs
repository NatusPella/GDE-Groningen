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
    private const int NameSize = 52, LongNameSize = 44, LineSize = 33, SkipSize = 25, LongName = 36;

    private readonly Texts _texts;
    private readonly Label _name = UiTheme.Label("", NameSize, true), _line = UiTheme.Label("", LineSize);
    private readonly HBoxContainer _skip = UiTheme.Row(12);
    private Control _hint = null!;
    private readonly ProgressBar _held = new() { MaxValue = 1, Step = 0, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 6), Modulate = new Color(1, 1, 1, 0) };
    private PanelContainer _sign = null!;
    private ColorRect _wait = null!;
    private string _key = "";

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

        var words = UiTheme.Column(6);
        _name.HorizontalAlignment = _line.HorizontalAlignment = HorizontalAlignment.Center;
        words.AddChild(_name);
        words.AddChild(_line);
        _sign = UiTheme.Card(words);
        _sign.MouseFilter = MouseFilterEnum.Ignore;
        _sign.GrowHorizontal = _sign.GrowVertical = GrowDirection.Both;
        _sign.Visible = false;
        AddChild(_sign);

        var hint = UiTheme.Column(4);
        _skip.Alignment = BoxContainer.AlignmentMode.Center;
        hint.AddChild(_skip);
        hint.AddChild(_held);
        var plate = UiTheme.Card(hint);
        plate.MouseFilter = MouseFilterEnum.Ignore;
        // top right, in the black bar: at the bottom a long subtitle ran under it on a small screen
        (plate.AnchorLeft, plate.AnchorTop, plate.AnchorRight, plate.AnchorBottom) = (1, 0, 1, 0);
        (plate.OffsetLeft, plate.OffsetTop, plate.OffsetRight, plate.OffsetBottom) = (-24, 8, -24, 8);
        (plate.GrowHorizontal, plate.GrowVertical) = (GrowDirection.Begin, GrowDirection.End);
        AddChild(plate);
        _hint = plate;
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
        if (GameInput.Shared is not { } input || input.Glyphs.Of("dialogue_skip") is not { } glyph) return;
        var key = Gde.Game.Controls.Glyphs.Word(glyph, k => _texts[new TextKey(k)]);
        if (key == _key) return;
        _key = key;
        foreach (var child in _skip.GetChildren()) child.QueueFree();
        _skip.AddChild(UiTheme.KeyCap(key));
        _skip.AddChild(UiTheme.Label(_texts[new TextKey("ui.l.skip")], SkipSize));
    }
}
