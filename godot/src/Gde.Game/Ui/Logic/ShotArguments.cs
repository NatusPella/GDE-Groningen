using System.Globalization;

namespace Gde.Ui;

/// <summary>How the command line of a screenshot run is read.</summary>
public static class ShotArguments
{
    /// <summary>--open=screen@seconds,... in order of time; without a time a screen opens as soon as the world is there.</summary>
    public static List<(double At, string Screen)> Opens(string? value) =>
    [
        .. (value?.Split(',') ?? []).Select(open => open.Split('@'))
            .Select(parts => (At: parts.Length > 1 ? double.Parse(parts[1], CultureInfo.InvariantCulture) : 0, Screen: parts[0]))
            .OrderBy(open => open.At),
    ];

    /// <summary>
    /// Whether the run is played by the simulation, with its HUD and screens. A plain benchmark or screenshot run
    /// only follows the measured route.
    /// </summary>
    public static bool Played(bool bench, bool shots, bool demo, bool opens, bool at, bool presses, bool title) =>
        !bench && !shots || demo || opens || at || presses || title;
}
