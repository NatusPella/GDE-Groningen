using Gde.Game.Ui;
using System.Text.Json;
using Gde.Core;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The end credits of one player after the epilogue (game/js/story.js playCredits): the look back, this player's own
/// numbers, the names and the dedication, as cards over the city. Local; nothing of it goes over the network.
/// </summary>
public partial class CreditsRoll : CanvasLayer
{
    private sealed record Card(string Big, double Seconds, string? Small = null);
    private sealed record EndingFile(int Format, Card Title, Card[] LookBack, Card[] Names, Card[] Closing);

    private readonly EndingFile _file = null!;
    private readonly Func<TextKey, string> _texts = null!;
    private readonly List<(string Big, string Small, double Seconds)> _cards = [];
    private readonly Label _big = new() { HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart };
    private readonly Label _small = new() { HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart };
    private int _at;
    private double _left;

    public bool Playing { get; private set; }

    public CreditsRoll() => throw new NotSupportedException();

    public CreditsRoll(string dataDirectory, Func<TextKey, string> texts)
    {
        _texts = texts;
        _file = JsonSerializer.Deserialize<EndingFile>(File.ReadAllText(Path.Combine(dataDirectory, "story", "ending.json")),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
    }

    public override void _Ready()
    {
        Layer = 90;
        Visible = false;
        var shade = new ColorRect { Color = new Color(UiTheme.Ink, 0.96f) };
        shade.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(shade);
        var box = new VBoxContainer { Alignment = BoxContainer.AlignmentMode.Center };
        box.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        (box.OffsetLeft, box.OffsetRight) = (80, -80);
        AddChild(box);
        UiTheme.SetSize(_big, 40);
        UiTheme.SetSize(_small, UiTheme.HelpSize);
        // paper letters on the dark: the theme writes in ink
        UiTheme.Tint(_big, "font_color", UiTheme.Paper);
        UiTheme.Tint(_small, "font_color", UiTheme.Paper);
        box.AddChild(_big);
        box.AddChild(_small);
        var hint = new Label { Text = _texts(new("credits.end.skip")), HorizontalAlignment = HorizontalAlignment.Center };
        hint.SetAnchorsPreset(Control.LayoutPreset.BottomWide);
        hint.OffsetTop = -40;
        UiTheme.Tint(hint, "font_color", UiTheme.Paper);
        AddChild(hint);
    }

    /// <param name="numbers">Lines about what this player did, shown between the look back and the names.</param>
    public void Play(IEnumerable<(string Big, string Small)> numbers)
    {
        _cards.Clear();
        Add(_file.Title);
        foreach (var card in _file.LookBack) Add(card);
        foreach (var (big, small) in numbers) _cards.Add((big, small, 3.4));
        foreach (var card in _file.Names) Add(card);
        foreach (var card in _file.Closing) Add(card);
        _at = -1;
        Playing = Visible = true;
        Next();

        void Add(Card card) => _cards.Add((_texts(new(card.Big)), card.Small is { } small ? _texts(new(small)) : "", card.Seconds));
    }

    private void Next()
    {
        if (++_at >= _cards.Count)
        {
            Playing = Visible = false;
            return;
        }
        (_big.Text, _small.Text, _left) = _cards[_at];
    }

    public override void _Process(double delta)
    {
        if (Playing && (_left -= delta) <= 0) Next();
    }

    // while the credits roll, a press is for them and not for the game
    public override void _Input(InputEvent happened)
    {
        if (!Playing || happened is InputEventMouseMotion || !happened.IsPressed() || happened.IsEcho()) return;
        if (happened.IsAction("ui_cancel")) Playing = Visible = false;
        else if (happened.IsAction("ui_accept") || happened is InputEventMouseButton) Next();
        else return;
        GetViewport().SetInputAsHandled();
    }
}
