using Gde.Core;
using Gde.Story;

namespace Gde.Cutscenes;

/// <summary>Stages a return scene: the two at the table or on the couch, the camera on whoever speaks.</summary>
public static class ReturnFilm
{
    private const double Lead = 0.8, Tail = 1.3, Gap = 0.2;

    public static string SceneId(ReturnScene scene) => "return." + scene.Id;

    public static (CutsceneDef Film, SceneDef Spoken) Build(ReturnScene scene, Func<TextKey, string> texts)
    {
        var id = SceneId(scene);
        var kitchen = scene.Set == "keuken";
        double[] tessa = kitchen ? [-0.82, 0] : [1.95, 0.55], tammo = kitchen ? [0.82, 0.02] : [1.95, -0.55];
        var lines = new LineDef[scene.Speakers.Length];
        var cues = new LineCue[lines.Length];
        var shots = new List<ShotDef> { Wide(0) };
        var at = Lead;
        for (var i = 0; i < lines.Length; i++)
        {
            var seconds = ReturnScenes.Seconds(texts(scene.Line(i)));
            var tammoSpeaks = scene.Speakers[i] == '1';
            lines[i] = new LineDef(scene.Speaker(i).Id, scene.Line(i).Id, "", null, seconds);
            cues[i] = new LineCue(id, i, at, seconds, tammoSpeaks ? "tammo" : "tessa");
            // a two-shot now and then, else the speaker
            shots.Add(i % 3 == 2 ? Wide(at) : new ShotDef
            {
                T = at,
                Shot = "cut",
                At = new Ref(null, null, kitchen ? [tammoSpeaks ? -1.45 : 1.45, -0.62, 1.36] : [0.3, tammoSpeaks ? 0.2 : -0.2, 1.36]),
                Look = new Ref(null, tammoSpeaks ? "tammo" : "tessa", null),
                Fov = 32,
            });
            at += seconds + Gap;
        }
        var film = new CutsceneDef
        {
            Id = id,
            Scenes = [id],
            Duration = at + Tail,
            Set = scene.Set,
            Ambience = "binnen:woning",
            Music = "laag",
            Lines = cues,
            Actors =
            [
                new ActorDef("tessa", tessa, new Ref(kitchen ? 0 : 180, null, null), "idle", 0.46, null, "#b23a48", false, true),
                new ActorDef("tammo", tammo, new Ref(180, null, null), "idle", 0.46, null, "#2f6f9f", false),
            ],
            Props = [],
            Cues = [],
            Shots = [.. shots],
        };
        return (film, new SceneDef(id, lines));

        ShotDef Wide(double t) => new()
        {
            T = t,
            Shot = "cut",
            At = new Ref(null, null, kitchen ? [0, -1.38, 1.24] : [-0.2, 0, 1.4]),
            Look = new Ref(null, "mid:tessa,tammo", null),
            Fov = 46,
        };
    }
}
