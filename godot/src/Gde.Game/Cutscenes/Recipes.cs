namespace Gde.Cutscenes;

/// <summary>What a recipe does on one line of a film.</summary>
public enum Take : byte { Group, Duo, Close, Show, React, Step, Anim }

/// <param name="Line">The line of the film it happens on.</param>
/// <param name="Who">The actors (comma separated) or the prop it is about.</param>
/// <param name="To">Who is walked towards (step) or the clip (anim).</param>
public readonly record struct Recipe(Take Take, int Line, string Who, string To = "", double Far = 0);

/// <summary>
/// The hand-made direction of the key scenes (#1659, #1325), after the director's notes of
/// game/storydata/script.json: what those describe is put on screen on the line it belongs to.
/// </summary>
public static class Recipes
{
    private static Recipe Group(int line, string who) => new(Take.Group, line, who);
    private static Recipe Duo(int line, string a, string b) => new(Take.Duo, line, a + "," + b);
    private static Recipe Close(int line, string who) => new(Take.Close, line, who);
    private static Recipe Show(int line, string prop) => new(Take.Show, line, prop);
    private static Recipe React(int line, string who) => new(Take.React, line, who);
    private static Recipe Step(int line, string who, string to, double far = 0.45) => new(Take.Step, line, who, to, far);
    private static Recipe Anim(int line, string who, string clip) => new(Take.Anim, line, who, clip);

    public static readonly IReadOnlyDictionary<string, Recipe[]> All = new Dictionary<string, Recipe[]>
    {
        // Berend by his cargo bike, the arm in plaster and the clipboard
        ["M01.intro"] = [Group(2, "berend,tammo,tessa"), Close(4, "berend"), Show(5, "kladblok"), Close(9, "berend"),
            Step(13, "tessa", "berend"), Anim(13, "berend", "point"), Group(14, "tammo,tessa")],
        // Berend walks round the cargo bike (in the staging already)
        ["M01.outro"] = [Show(2, "bakkie"), Group(4, "berend,tammo,tessa"), Duo(7, "tammo", "tessa")],
        // the tanker on the yard
        ["M07.intro"] = [Show(1, "tank"), Duo(2, "tessa", "tammo"), Group(6, "tammo,tessa")],
        // the limo, the two drivers at its nose and the golden case
        ["M10.intro"] = [Show(0, "limo"), Group(3, "durk,douwe"), Close(4, "jelle"), Duo(7, "tessa", "tammo"), Show(8, "koffer")],
        ["M12.intro"] = [Group(2, "dijkstra,tammo,tessa"), Show(3, "koeltas"), Duo(12, "tessa", "tammo"), Step(12, "tessa", "tammo", 0.25), React(12, "tammo")],
        // the dodgems, the phone at arm's length, the faces a hand apart, the bench where the act turns
        ["M16.outro"] = [Show(0, "botsauto1"), Anim(4, "durk", "phone"), Close(4, "durk"), Step(17, "tessa", "tammo", 0.3), Duo(17, "tessa", "tammo"),
            Close(21, "tessa"), Duo(22, "tessa", "tammo"), React(24, "tammo"), Close(26, "durk"), Close(28, "durk")],
        ["M17.intro"] = [Show(1, "bord"), Group(3, "wubbo,tammo,tessa"), Step(11, "wubbo", "tammo", -1.6)],
        // the case between the candles, the shot on Jelle, his way to the door
        ["M20.3"] = [Group(0, "mem,trijntje,berend,jelle"), Show(1, "koffer"), Close(15, "mem"), React(15, "jelle"), Step(17, "jelle", "berend", 1.2)],
        ["M22.intro"] = [Group(0, "tinus,henk,tammo,tessa"), Show(1, "doos"), Duo(3, "tammo", "tessa")],
        // far apart in the barn, then the long hug
        ["M22.4"] = [Group(0, "tammo,tessa"), Duo(1, "tammo", "tessa"), Close(7, "tessa"), Close(16, "tessa"),
            Step(19, "tessa", "tammo", 0.45), Step(19, "tammo", "tessa", 0.25), Duo(19, "tessa", "tammo")],
        ["M25.outro"] = [Group(0, "trijntje,mem,tammo,tessa"), Close(3, "trijntje"), Group(8, "anneke,lieke,vader"), Duo(15, "tessa", "tammo"),
            Anim(19, "vader", "nod"), Close(19, "vader")],
        // Wolthuis steps forward, the two old women come together, Jelle takes off his glasses
        ["M26.13"] = [Group(0, "berend,jelle,tammo,tessa,hilda"), Step(3, "hilda", "tammo", 0.8), Close(12, "jelle"), Step(14, "trijntje", "mem", 0.5),
            Duo(14, "trijntje", "mem"), Step(15, "mem", "trijntje", 0.4), Close(21, "jelle")],
        ["M26.outro"] = [Group(0, "berend,tammo,tessa,mem,trijntje"), Close(6, "jelle"), Group(9, "edzo,geesje"), Group(17, "tinus,bert"),
            Group(25, "tammo,tessa,berend"), React(26, "tessa"), Duo(27, "tammo", "tessa"), Close(30, "berend")],
        ["M27.intro"] = [Group(0, "willemien,tammo,tessa"), Step(6, "willemien", "tammo"), Show(7, "doos"), Close(10, "willemien")],
        // slowly round the table: the friends one by one
        ["M30.intro"] = [Group(0, "berend,lammert,klaas,roelfien,wubbo,tinus,geesje,bert,durk,douwe,tammo,tessa"), Show(1, "bord"), Close(2, "lammert"),
            Close(3, "klaas"), Close(4, "roelfien"), Close(5, "wubbo"), Close(6, "tinus"), Close(7, "geesje"), Close(8, "bert"), Duo(9, "durk", "douwe"),
            Group(11, "tammo,tessa,berend"), Step(14, "tessa", "berend")],
        ["M30.5"] = [Close(0, "berend"), Group(7, "berend,jelle,tammo,tessa")],
        ["M30.outro"] = [Show(0, "bus"), Close(3, "jelle"), Duo(4, "tessa", "tammo")],
    };
}
