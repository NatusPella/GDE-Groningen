using Gde.Story;

namespace Gde.Cutscenes;

/// <summary>
/// A film for a talk that has none, staged where the player stands: Tammo and Tessa, whoever they talk with across
/// from them, and the camera on who speaks. A voice on the phone or the radio and the narrator are heard but not seen.
/// </summary>
public static class TalkFilm
{
    private const double Lead = 0.8, Tail = 1.3, Gap = 0.2, LongLine = 6;
    private const string Tammo = "tammo", Tessa = "tessa";
    private static readonly string[] Gestures = ["talk", "shrug", "talk", "point", "talk", "hips"];
    private static readonly double[][] Across = [[2.3, 0.3], [2.5, -1], [2, 1.5], [3, 1], [3.1, -0.3]];

    private static string Who(LineDef line) => line.Speaker.StartsWith("speaker.", StringComparison.Ordinal) ? line.Speaker[8..] : line.Speaker;

    private static bool Phone(LineDef line) => line.Channel is "telefoon" or "radio";

    private static bool Apart(LineDef line) => Phone(line) || line.Speaker == "speaker.verteller";

    /// <summary>Which talks can be staged: something said and no more people than there is room for.</summary>
    public static bool Fits(SceneDef scene) => scene.Lines.Length >= 1
        && scene.Lines.Where(l => !Apart(l)).Select(Who).Where(w => w is not (Tammo or Tessa)).Distinct().Count() <= Across.Length;

    public static CutsceneDef Build(SceneDef scene, Func<string, bool> female)
    {
        var others = scene.Lines.Where(l => !Apart(l)).Select(Who).Where(w => w is not (Tammo or Tessa)).Distinct().ToArray();
        // alone the two face each other, else they stand side by side towards the others
        var alone = others.Length == 0;
        var actors = new List<ActorDef>
        {
            Actor(Tessa, alone ? [1.6, 0] : [0, -0.6], alone ? "actor:tammo" : "actor:" + others[0], "#b23a48", true),
            Actor(Tammo, alone ? [0, 0] : [0, 0.6], alone ? "actor:tessa" : "actor:" + others[0], "#2f6f9f", false),
        };
        for (var i = 0; i < others.Length; i++)
            actors.Add(Actor(others[i], Across[i], "actor:" + (i % 2 == 0 ? Tessa : Tammo), "#7a8a5a", female(others[i])));

        var lines = new LineCue[scene.Lines.Length];
        var cues = new List<CueDef>();
        var shots = new List<ShotDef> { Wide(0) };
        var at = Lead;
        var listener = Tammo;
        var ots = 0;
        for (var i = 0; i < scene.Lines.Length; i++)
        {
            var line = scene.Lines[i];
            var seconds = line.Seconds > 0 ? line.Seconds : 2.5;
            var who = Who(line);
            var seen = !Apart(line);
            lines[i] = new LineCue(scene.Id, i, at, seconds, seen ? who : null);
            if (seen)
            {
                cues.Add(new CueDef { T = at, Actor = who, Anim = Gestures[i % Gestures.Length] });
                if (listener == who) listener = who == Tessa ? Tammo : Tessa;
                cues.Add(new CueDef { T = at + 0.15, Actor = listener, Anim = i % 2 == 0 ? "nod" : "idle" });
                // never more than three over the shoulder in a row
                if (ots < 3)
                {
                    shots.Add(new ShotDef { T = at, Shot = "ots", From = listener, Target = new Ref(null, who, null), Dist = 1.7, Side = ots % 2 == 0 ? 0.55 : -0.55, Fov = 36 });
                    ots++;
                }
                else
                {
                    shots.Add(new ShotDef { T = at, Shot = "reaction", Target = new Ref(null, listener, null), Fov = 34 });
                    ots = 0;
                }
                if (seconds > LongLine)
                {
                    shots.Add(new ShotDef { T = at + seconds / 2, Shot = "close", Target = new Ref(null, who, null), Dist = 1.3, Side = 0.35, Fov = 30 });
                    ots = 0;
                }
                listener = who;
            }
            else if (!Phone(line))
            {
                // the narrator: the two who hear it, or the whole place
                shots.Add(i % 2 == 0 ? Wide(at) : new ShotDef { T = at, Shot = "close", Target = new Ref(null, i % 4 == 1 ? Tessa : Tammo, null), Dist = 1.5, Side = 0.4, Fov = 32 });
                ots = 0;
            }
            else
            {
                // the one who holds the phone
                var holder = i % 4 < 2 ? Tammo : Tessa;
                cues.Add(new CueDef { T = at, Actor = holder, Anim = "phone" });
                shots.Add(new ShotDef { T = at, Shot = "close", Target = new Ref(null, holder, null), Dist = 1.5, Side = 0.4, Fov = 32 });
                (listener, ots) = (holder, 0);
            }
            at += seconds + Gap;
        }
        return new CutsceneDef
        {
            Id = "talk." + scene.Id,
            Scenes = [scene.Id],
            Duration = at + Tail,
            Music = "laag",
            Lines = lines,
            Actors = [.. actors],
            Props = [],
            Cues = [.. cues],
            Shots = [.. shots],
        };

        ShotDef Wide(double t) => new()
        {
            T = t,
            Shot = "cut",
            At = new Ref(null, null, alone ? [0.8, 3.4, 1.7] : [-2.6, 2.8, 2.2]),
            Look = new Ref(null, "mid:tammo," + (alone ? Tessa : others[0]) + "@1.3", null),
            Fov = 48,
        };

        static ActorDef Actor(string id, double[] spot, string face, string shirt, bool woman) =>
            new(id, spot, new Ref(null, face, null), "idle", 0, new Ref(null, "speaker", null), shirt, false, woman);
    }
}
