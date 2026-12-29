namespace Gde.Game.Map;

/// <summary>
/// "Wat kan ik doen" does not give away areas the player has not seen (game/js/todofilter.js): what lies in the fog is left
/// out, except the ways into a new area (the viewpoints) and the tribute at the western edge. The map keeps the same rule.
/// </summary>
public static class TodoFilter
{
    public static bool NeverHidden(string key) =>
        key.StartsWith("uitkijkpunten/", StringComparison.Ordinal) || key.Contains("beppe", StringComparison.Ordinal);

    /// <summary><paramref name="revealed"/> null: no fog, so everything shows.</summary>
    public static bool Shows(string key, double x, double y, Func<double, double, bool>? revealed) =>
        revealed is null || NeverHidden(key) || revealed(x, y);
}
