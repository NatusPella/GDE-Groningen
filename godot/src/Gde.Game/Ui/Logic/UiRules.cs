using System.Text.RegularExpressions;

namespace Gde.Ui;

/// <summary>The countable rules of the design (the design prototype of 21-12, "Acht regels om op te toetsen").</summary>
public static partial class UiRules
{
    public const int TileWords = 2, MenuWords = 60;

    /// <summary>Words with a letter in them; amounts, times and key tokens are no words.</summary>
    public static int Words(string text) => Word().Count(Token().Replace(text, " "));

    [GeneratedRegex(@"\p{L}[\p{L}'’-]*")]
    private static partial Regex Word();

    [GeneratedRegex(@"\{[^{}]*\}")]
    private static partial Regex Token();
}
