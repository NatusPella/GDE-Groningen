using Gde.Core;

namespace Gde.Game.Business;

/// <summary>A button: a command for the simulation, or something local to the screen (selection).</summary>
public sealed record Choice(string Label, ICommand? Command = null, bool Enabled = true, Action? Local = null, bool Chosen = false);

/// <summary><paramref name="Meter"/>, from 0 to 1, is drawn as a ring before the line: how far, without a percentage.</summary>
public sealed record Row(string Text, bool Heading, IReadOnlyList<Choice> Choices, double? Meter = null, string? Figure = null, Func<string, Choice>? Entry = null);

/// <summary>What one tab of a screen shows. Built from the simulation, drawn by SheetScreen.</summary>
public sealed class Sheet
{
    private readonly List<Row> _rows = [];

    public IReadOnlyList<Row> Rows => _rows;

    public void Heading(string text) => _rows.Add(new Row(text, true, []));
    /// <summary>A person of the story, shown turning round.</summary>
    public void Portrait(string person) => _rows.Add(new Row("", false, [], Figure: person));
    /// <summary>A line with a field to type in; what is typed becomes the choice.</summary>
    public void Entry(string text, Func<string, Choice> typed) => _rows.Add(new Row(text, false, [], Entry: typed));
    public void Line(string text, params Choice[] choices) => _rows.Add(new Row(text, false, choices));
    public void Meter(double share, string text, params Choice[] choices) => _rows.Add(new Row(text, false, choices, Math.Clamp(share, 0, 1)));
}

/// <summary>
/// The content of a screen. Engine free: it reads the simulation and offers commands, it never changes state itself.
/// </summary>
public abstract class Pages(Func<TextKey, string> texts)
{
    /// <summary>Whose screen it is.</summary>
    public PlayerId Me { get; set; }

    public abstract string Title { get; }
    /// <summary>The sign beside the title.</summary>
    public virtual string Icon => "flag";
    public abstract IReadOnlyList<string> Tabs { get; }
    public abstract Sheet Build(int tab);

    /// <summary>Called when the screen opens: forget selections.</summary>
    public virtual void Opened() { }

    /// <summary>What to send when the screen closes, if anything.</summary>
    public virtual ICommand? Closing() => null;

    protected string T(TextKey key) => texts(key);
    protected string T(string key) => texts(new TextKey(key));
    protected string F(string key, params object[] args) => string.Format(Gde.Core.DutchCulture.Culture, T(key), args);
}
