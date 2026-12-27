namespace Gde.Game.Activities;

/// <summary>Turns a "board" cue of a match (Gde.Football.MatchSheet) into the rows of the card. Engine-free.</summary>
public static class MatchBoard
{
    /// <summary>Seconds a panel stays during play; the last one stays with the result.</summary>
    public const double Seconds = 7;

    /// <summary>Adds the rows of this cue; returns whether it is the panel of the final whistle.</summary>
    public static bool Rows(string detail, Func<string, string> text, Func<string, object[], string> format, List<CardRow> into)
    {
        into.Clear();
        var parts = detail.Split('|');
        if (parts.Length < 5) return false;
        var (home, away) = (text("football.club." + parts[1]), text("football.club." + parts[2]));
        if (parts[0] == "lineup")
        {
            foreach (var (club, lines) in new[] { (home, parts[3]), (away, parts[4]) })
            {
                into.Add(new CardRow(club, "users-three"));
                foreach (var line in lines.Split(';'))
                    if (line.Length > 0) into.Add(new CardRow(line.Replace(",", " · ")));
            }
            return false;
        }
        if (parts.Length < 9) return false;
        var full = parts[0] == "full";
        into.Add(new CardRow(format(full ? "activitiesui.board.full" : "activitiesui.board.half", [home, parts[3], parts[4], away]), "soccer-ball"));
        into.Add(new CardRow(format("activitiesui.board.shots", [parts[5], parts[6]])));
        into.Add(new CardRow(format("activitiesui.board.possession", [parts[7], parts[8]])));
        if (!full || parts.Length < 15) return full;
        into.Add(new CardRow(format("activitiesui.board.best", [parts[9], parts[10] == "0" ? home : away]), "trophy"));
        var deeds = new List<string>(4);
        for (var i = 0; i < 4; i++)
            if (parts[11 + i] != "0") deeds.Add(format("activitiesui.board.deed." + i + (parts[11 + i] == "1" ? ".one" : ""), [parts[11 + i]]));
        if (deeds.Count > 0) into.Add(new CardRow(string.Join(" · ", deeds)));
        return true;
    }
}
