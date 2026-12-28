using System.Globalization;

namespace Gde.Football;

/// <summary>
/// The panels of a broadcast as cue strings "board:kind|home|away|...": the lineup at the kickoff (per team the lines
/// of the formation separated by ';'), the figures at half time and at the end, with the man of the match.
/// </summary>
public static class MatchSheet
{
    public static string Lineup(Match match, string home, string away) =>
        $"board:lineup|{home}|{away}|{Team(match, 0)}|{Team(match, 1)}";

    public static string HalfTime(Match match, string home, string away) => $"board:half|{home}|{away}|{Figures(match)}";

    public static string FullTime(Match match, string home, string away)
    {
        var best = match.Players[match.ManOfTheMatch()];
        return string.Create(CultureInfo.InvariantCulture,
            $"board:full|{home}|{away}|{Figures(match)}|{best.Name}|{best.Team}|{best.Goals}|{best.Assists}|{best.Saves}|{best.Tackles}");
    }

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
