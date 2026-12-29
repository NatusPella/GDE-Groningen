using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Controls;

/// <summary>One drawn key or button, for hints and inside buttons. At least 28 px high.</summary>
public partial class KeyCap : Godot.Control
{
    private const int Size_ = 28, FontSize = 16;
    private static readonly Color Back = new(0.08f, 0.1f, 0.13f, 0.95f), Edge = new(1, 1, 1, 0.65f), Ink = Colors.White;

    private Glyph _glyph;
    private string _word = "";

    private (FontFile Font, string Char)? _kenney;

    public void Show(Glyph glyph, Func<string, string> words, PadLayout layout = PadLayout.Letters)
    {
        _kenney = KenneyFonts.Get(glyph, layout);
        _glyph = glyph;
        _word = Glyphs.Word(glyph, words);
        TooltipText = _word;
        var width = IsRound || _kenney is not null ? Size_ : Math.Max(Size_, (int)ThemeDB.FallbackFont.GetStringSize(_word, HorizontalAlignment.Left, -1, FontSize).X + 14);
        CustomMinimumSize = new Vector2(width, Size_);
        QueueRedraw();
    }

    private bool IsRound => _glyph.Shape is GlyphShape.Face or GlyphShape.Stick;

    public override void _Draw()
    {
        var centre = Size / 2;
        // the font draws the whole key, outline and all
        if (_kenney is var (kenney, character))
        {
            var drawn = kenney.GetStringSize(character, HorizontalAlignment.Left, -1, Size_);
            DrawString(kenney, new Vector2(centre.X - drawn.X / 2, centre.Y + kenney.GetAscent(Size_) - drawn.Y / 2), character,
                HorizontalAlignment.Left, -1, Size_, Gde.Game.Ui.UiTheme.Ink);
            return;
        }
        if (IsRound)
        {
            DrawCircle(centre, Size_ / 2f, Back);
            DrawArc(centre, Size_ / 2f - 1, 0, Mathf.Tau, 32, Edge, 1.5f, true);
        }
        else
        {
            var box = new PrintBox { BgColor = Back, BorderColor = Edge };
            box.SetBorderWidthAll(1);
            box.BorderWidthBottom = 3;
            box.SetCornerRadiusAll(6);
            DrawStyleBox(box, new Rect2(Vector2.Zero, Size));
        }
        // shape buttons are drawn, so no font has to carry the signs
        if (_glyph is { Shape: GlyphShape.Face, Mark: "" })
        {
            const float r = 6;
            if (_glyph.Name == "cross")
            {
                DrawLine(centre + new Vector2(-r, -r), centre + new Vector2(r, r), Ink, 2, true);
                DrawLine(centre + new Vector2(-r, r), centre + new Vector2(r, -r), Ink, 2, true);
            }
            else if (_glyph.Name == "circle") DrawArc(centre, r + 1, 0, Mathf.Tau, 24, Ink, 2, true);
            else if (_glyph.Name == "square") DrawRect(new Rect2(centre - new Vector2(r, r), new Vector2(2 * r, 2 * r)), Ink, false, 2);
            else DrawPolyline([centre + new Vector2(0, -r - 1), centre + new Vector2(r + 1, r - 1), centre + new Vector2(-r - 1, r - 1), centre + new Vector2(0, -r - 1)], Ink, 2, true);
            return;
        }
        var text = _glyph.Shape == GlyphShape.Stick ? (_glyph.Name == "rstick" ? "R" : "L") : _word;
        var font = ThemeDB.FallbackFont;
        var size = font.GetStringSize(text, HorizontalAlignment.Left, -1, FontSize);
        DrawString(font, new Vector2(centre.X - size.X / 2, centre.Y + font.GetAscent(FontSize) - size.Y / 2), text, HorizontalAlignment.Left, -1, FontSize, Ink);
    }
}
