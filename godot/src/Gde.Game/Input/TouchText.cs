using System.Text.RegularExpressions;

namespace Gde.Game.Controls;

/// <summary>A sentence as it reads on a touch screen: its own "key~touch" line where there is one, else tapping instead of pressing.</summary>
public static partial class TouchText
{
    [GeneratedRegex(@"\b([Dd])ruk (op )?(?=\{)")]
    private static partial Regex Press();

    public static string Of(IReadOnlyDictionary<string, string> texts, string key) =>
        texts.TryGetValue(key + "~touch", out var own) ? own
        : Press().Replace(texts.GetValueOrDefault(key, key), m => m.Groups[1].Value == "D" ? "Tik op " : "tik op ");
}
