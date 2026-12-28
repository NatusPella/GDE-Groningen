using System.Text.Json;
using Gde.Places;

namespace Gde.Story;

/// <summary>Somebody who waits at the start of a mission (missionstory.js); <see cref="Action"/> names the pose.</summary>
public sealed record FigureDef(string Speaker, string Action, double Along, double Side);

/// <summary>
/// What the JavaScript game lays over its mission definitions (layers.json, made by tools/story/layers.mjs):
/// more set dressing, the people at a start, the talk after a failed mission and a sign per mission.
/// </summary>
public sealed record StoryLayers(
    Dressing[] Dressing, IReadOnlyDictionary<string, FigureDef[]> Figures, SceneDef[] Scenes, IReadOnlyDictionary<string, string> Icons)
{
    private sealed record LayerFile(int Format, Dressing[] Dressing, Dictionary<string, FigureDef[]> Figures, SceneDef[] Scenes, Dictionary<string, string> Icons);

    public static readonly StoryLayers None = new(Places.Dressing.All, new Dictionary<string, FigureDef[]>(), [], new Dictionary<string, string>());

    /// <summary>The scene that plays the first time this player fails the mission.</summary>
    public static string FailScene(string step) => "fail:" + step;

    public static StoryLayers Parse(string json)
    {
        var file = JsonSerializer.Deserialize<LayerFile>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
            ?? throw new InvalidDataException("empty layers file");
        if (file.Format != 1) throw new InvalidDataException("unknown layers format");
        return new StoryLayers([.. Places.Dressing.All, .. file.Dressing], file.Figures, file.Scenes, file.Icons);
    }
}
