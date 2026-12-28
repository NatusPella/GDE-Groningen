using Gde.Core;
using Gde.Game.Controls;

namespace Gde.Game.Menu;

/// <summary>
/// The list of keys (game/js toetsenoverzicht), made from the action table and the player's own bindings, so it can
/// never fall behind: a new action is on it by itself. Engine free.
/// </summary>
public static class KeyOverview
{
    /// <summary>Per situation: its name, and every action with what the player's device shows for it.</summary>
    public static List<(string Title, List<(string Name, string Sign)> Actions)> Build(ActionCatalog catalog, Glyphs glyphs, Func<TextKey, string> texts)
    {
        string Word(string key) => texts(new TextKey(key));
        return [.. catalog.Actions.GroupBy(a => a.Context).Select(group => (Word($"input.context.{group.Key}"),
            group.Select(a => (Word(a.LabelKey), glyphs.Of(a.Id) is { } glyph ? Glyphs.Word(glyph, Word) : Word("input.key.none"))).ToList()))];
    }
}
