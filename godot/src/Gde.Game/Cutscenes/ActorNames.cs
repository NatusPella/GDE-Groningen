namespace Gde.Cutscenes;

/// <summary>
/// The films and the diary name some people shorter than the story does; this is the one list that brings both
/// back to the speaker of the story, whose figure and clothes they wear.
/// </summary>
public static class ActorNames
{
    private static readonly Dictionary<string, string> Speakers = new()
    {
        ["aaltje"] = "tante-aaltje", ["berend"] = "berend-bos", ["bert"] = "duivenmelker-bert", ["dijkstra"] = "dokter-dijkstra",
        ["hindrik"] = "oom-hindrik", ["jelle"] = "jelle-terpstra", ["klaas"] = "kapitein-klaas", ["mem"] = "mem-terpstra",
        ["notaris"] = "de-notaris", ["roelf"] = "boer-roelf", ["rotor"] = "rotor-roelf", ["snackbar"] = "snackbarhouder",
        ["trijntje"] = "oma-trijntje", ["wiebe"] = "wiebe-hazenberg",
    };

    /// <summary>The speaker of the story behind an actor of a film or a name of the diary.</summary>
    public static string Speaker(string actor) => Speakers.GetValueOrDefault(actor, actor);
}
