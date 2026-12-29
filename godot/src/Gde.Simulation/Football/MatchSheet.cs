using System.Globalization;

namespace Gde.Football;

/// <summary>A goal or card with its minute, for the banner and the list of scorers.</summary>
public sealed record Incident(string Kind, int Team, string Name, int Minute);

/// <summary>
/// The panels of a broadcast as cue strings "board:kind|home|away|...": the lineup at the kickoff (per team the lines
/// of the formation separated by ';'), the figures at half time and at the end, with the man of the match.
/// </summary>
public static class MatchSheet
{
    public static string Lineup(Match match, string home, string away) =>
        $"board:lineup|{home}|{away}|{Team(match, 0)}|{Team(match, 1)}";

    public static string HalfTime(Match match, string home, string away, IReadOnlyList<Incident>? incidents = null) =>
        $"board:half|{home}|{away}|{Figures(match)}|{Scorers(incidents)}";

    public static string FullTime(Match match, string home, string away, IReadOnlyList<Incident>? incidents = null)
    {
        var best = match.Players[match.ManOfTheMatch()];
        return string.Create(CultureInfo.InvariantCulture,
            $"board:full|{home}|{away}|{Figures(match)}|{best.Name}|{best.Team}|{best.Goals}|{best.Assists}|{best.Saves}|{best.Tackles}|{Scorers(incidents)}");
    }

    /// <summary>The minute on the clock of a real match: two halves of 45.</summary>
    public static int Minute(Match match) => Math.Clamp((int)(match.Played / (2 * match.Pitch.HalfSeconds) * 90) + 1, 1, 90);

    /// <summary>The name of a player, or the shirt number for one without a name (FootballStage draws the same numbers).</summary>
    public static string NameOf(Match match, int index)
    {
        var p = match.Players[index];
        return p.Name.Length > 0 ? p.Name : "nr. " + (p.Role == Role.Keeper ? 1 : index % 11 + 2).ToString(CultureInfo.InvariantCulture);
    }

    // "team:name:minute" per goal, in order; an own goal has no name
    private static string Scorers(IReadOnlyList<Incident>? incidents) => incidents is null ? ""
        : string.Join(';', incidents.Where(i => i.Kind == "goal").Select(i => string.Create(CultureInfo.InvariantCulture, $"{i.Team}:{i.Name}:{i.Minute}")));

    private static string Team(Match match, int team) => string.Join(';', Enum.GetValues<Role>()
        .Select(role => string.Join(',', match.Players.Where(p => p.Team == team && p.Role == role && p.Name.Length > 0).Select(p => p.Name))));

    // goals, shots and possession percentage of both sides
    private static string Figures(Match match)
    {
        int Shots(int team) => match.Players.Where(p => p.Team == team).Sum(p => p.Shots);
        var held = Math.Max(1, match.Possession[0] + match.Possession[1]);
        var share = (int)Math.Round(100.0 * match.Possession[0] / held);
        return string.Create(CultureInfo.InvariantCulture,
            $"{match.Score[0]}|{match.Score[1]}|{Shots(0)}|{Shots(1)}|{share}|{100 - share}");
    }
}
