using Godot;

namespace Gde.Game.Ui;

/// <summary>A small list to pick from with the number keys: shop counters and the like. All lines are already text.</summary>
public partial class ChoiceMenu : CanvasLayer
{
    private const int PerPage = 8;

    private readonly Label _label = new() { AnchorLeft = 0.34f, AnchorRight = 0.66f, AnchorTop = 0.2f, AnchorBottom = 0.75f };
    private readonly List<(string Line, Action Chosen)> _choices = [];
    private string _title = "", _footer = "";
    private int _page;

    public bool Open => Visible;

    public override void _Ready()
    {
        Visible = false;
        var box = new StyleBoxFlat { BgColor = new Color(0.05f, 0.07f, 0.1f, 0.88f) };
        box.SetContentMarginAll(18);
        _label.AddThemeStyleboxOverride("normal", box);
        _label.AddThemeFontOverride("font", GD.Load<FontFile>("res://fonts/AtkinsonHyperlegible-Bold.ttf"));
        _label.AddThemeFontSizeOverride("font_size", 24);
        AddChild(_label);
    }

    public void Show(string title, string footer, IEnumerable<(string Line, Action Chosen)> choices)
    {
        (_title, _footer, _page, Visible) = (title, footer, 0, true);
        _choices.Clear();
        _choices.AddRange(choices);
        Fill();
    }

    public void Close() => Visible = false;

    /// <summary>Number keys choose, 0 turns the page, E and Escape close. True when the key was used.</summary>
    public bool Press(Key key)
    {
        if (!Visible) return false;
        if (key is Key.Escape or Key.E) Close();
        else if (key == Key.Key0)
        {
            _page = (_page + 1) * PerPage < _choices.Count ? _page + 1 : 0;
            Fill();
        }
        else if (key is >= Key.Key1 and <= Key.Key8 && _page * PerPage + (int)(key - Key.Key1) is var i && i < _choices.Count)
            _choices[i].Chosen();
        return true;
    }

    private void Fill() =>
        _label.Text = _title + "\n\n" + string.Join('\n', _choices.Skip(_page * PerPage).Take(PerPage).Select((c, i) => $"{i + 1}. {c.Line}")) + "\n\n" + _footer;
}
