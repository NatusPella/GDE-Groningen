using System.Runtime.CompilerServices;
using System.Text.Json;
using Gde.World;

namespace Gde.Tests;

/// <summary>The exported films of data-src/cutscenes against the story data they play, read as plain JSON.</summary>
public static class CutsceneTests
{
    private static string Root([CallerFilePath] string here = "") => Path.GetFullPath(Path.Combine(here, "..", "..", ".."));

    private static JsonElement Json(params string[] path) =>
        JsonDocument.Parse(File.ReadAllText(Path.Combine([Root(), .. path]))).RootElement;

    private static string Text(this JsonElement e, string name) => e.GetProperty(name).GetString()!;

    private static IEnumerable<JsonElement> List(this JsonElement e, string name) =>
        e.TryGetProperty(name, out var list) ? list.EnumerateArray() : [];

    private static JsonElement[] Films() =>
        [.. Enumerable.Range(0, 7).SelectMany(n => Json("data-src", "cutscenes", $"cutscenes.act{n}.json").List("cutscenes"))];

    /// <summary>Line count per scene of the story data.</summary>
    private static Dictionary<string, int> Scenes() => Enumerable.Range(1, 6)
        .SelectMany(n => Json("data-src", "story", $"dialogue.act{n}.json").List("scenes"))
        .ToDictionary(s => s.Text("id"), s => s.GetProperty("lines").GetArrayLength());

    private static string[] Ids(JsonElement e, string name) => [.. e.List(name).Select(s => s.GetString()!)];

    [Test]
    public static void EveryStorySceneIsFilmedOrDeliberatelySpoken()
    {
        var filmed = Films().SelectMany(f => Ids(f, "scenes")).ToArray();
        var only = Json("data-src", "cutscenes", "dialogue-only.json");
        var spoken = only.List("scenes").Select(s => s.Text("scene")).ToHashSet();
        foreach (var s in only.List("scenes"))
            Check.That(only.GetProperty("reasons").TryGetProperty(s.Text("reason"), out _), $"{s.Text("scene")}: unknown reason");
        Check.Equal(filmed.Length, filmed.Distinct().Count(), "a scene is in two films:");
        var scenes = Scenes().Keys.ToHashSet();
        var missing = scenes.Where(id => !filmed.Contains(id) && !spoken.Contains(id)).ToArray();
        Check.That(missing.Length == 0, "neither film nor dialogue: " + string.Join(' ', missing));
        Check.That(!spoken.Overlaps(filmed), "both film and dialogue");
        Check.That(filmed.Concat(spoken).All(scenes.Contains), "a scene that is not in the story data");
    }

    [Test]
    public static void FilmsStartWhereTheStoryCuesTheirScenes()
    {
        // the director plays a film only when its scenes are queued together, in this order
        var cued = new List<string[]>();
        foreach (var step in Enumerable.Range(1, 6).SelectMany(n => Json("data-src", "story", $"act{n}.json").List("steps")))
        {
            foreach (var stage in step.List("stages"))
            {
                cued.Add(Ids(stage, "scenes"));
                cued.AddRange(stage.List("scenesByTag").Select(a => new[] { a.Text("scene") }));
            }
            cued.Add(Ids(step, "outro"));
        }
        foreach (var film in Films().Where(f => !f.Text("id").StartsWith("opening-", StringComparison.Ordinal)))
        {
            var scenes = Ids(film, "scenes");
            var key = string.Join(' ', scenes);
            Check.That(cued.Any(c => $" {string.Join(' ', c)} ".Contains($" {key} ", StringComparison.Ordinal)), $"{film.Text("id")}: the story never cues {key} together");
        }
    }

    [Test]
    public static void FilmsAreCompleteForThePlayer()
    {
        var scenes = Scenes();
        var texts = Json("text", "cutscenes.nl.json");
        string[] shots = ["cut", "dolly", "crane", "handheld", "orbit", "follow", "tracking", "close", "reaction", "ots", "insert", "push", "black", "seat"];
        var ids = new HashSet<string>();
        foreach (var film in Films())
        {
            var id = film.Text("id");
            Check.That(ids.Add(id), $"{id}: twice");
            var lines = film.List("lines").Select(l => (Scene: l.Text("scene"), Line: l.GetProperty("line").GetInt32())).ToHashSet();
            var wanted = Ids(film, "scenes").SelectMany(s => Enumerable.Range(0, scenes[s]).Select(i => (s, i))).ToArray();
            Check.That(lines.SetEquals(wanted), $"{id}: does not speak exactly the lines of its scenes");
            var duration = film.GetProperty("duration").GetDouble();
            var list = film.List("shots").ToArray();
            Check.That(list.Length > 0 && list[0].GetProperty("t").GetDouble() == 0, $"{id}: no shot at 0");
            foreach (var shot in list)
            {
                Check.That(shots.Contains(shot.Text("shot")), $"{id}: unknown shot {shot.Text("shot")}");
                Check.That(shot.GetProperty("t").GetDouble() < duration, $"{id}: a shot after the end");
                if (shot.Text("shot") is "dolly" or "crane" or "handheld")
                    Check.That(shot.TryGetProperty("from", out _) && shot.TryGetProperty("to", out _), $"{id}: dolly without from and to");
            }
            var actors = film.List("actors").Select(a => a.Text("id")).ToHashSet();
            var props = film.List("props").Select(p => p.Text("id")).ToHashSet();
            foreach (var cue in film.List("cues"))
            {
                // a cue for someone who is not in this film is ignored by the player, so it must name something
                Check.That(cue.TryGetProperty("actor", out var a) ? actors.Contains(a.GetString()!) : props.Contains(cue.Text("prop")),
                    $"{id}: cue for an unknown actor or prop {cue}");
            }
            foreach (var fx in film.List("fx"))
                if (fx.TryGetProperty("text", out var key)) Check.That(texts.TryGetProperty(key.GetString()!, out _), $"{id}: card without text");
        }
    }

    [Test]
    public static void CamerasOfPlacedFilmsStandOutsideBuildings()
    {
        var index = WorldIndex.Open(Check.World());
        var films = Films().ToDictionary(f => f.Text("id"));
        var tiles = new Dictionary<(int, int), Point[][]>();
        Point[][] Buildings((int I, int J) at)
        {
            if (!tiles.TryGetValue(at, out var list))
                tiles[at] = list = index.Tiles.TryGetValue(at, out var tile) ? WorldIndex.Read(tile).Buildings : [];
            return list;
        }

        var bad = new SortedDictionary<string, int>(StringComparer.Ordinal);
        var cameras = Json("data-src", "cutscenes", "cameras.json").GetProperty("cameras");
        foreach (var film in cameras.EnumerateObject())
        {
            Check.That(films[film.Name].TryGetProperty("place", out _), $"{film.Name}: camera track without a place");
            foreach (var sample in film.Value.EnumerateArray())
            {
                // above the eaves the footprint says nothing; the director only corrects below this height as well
                if (sample[2].GetDouble() >= 6) continue;
                var (x, y) = (sample[0].GetDouble(), sample[1].GetDouble());
                var (i, j) = WorldIndex.TileOf(x, y);
                var inside = false;
                for (var di = -1; di <= 1 && !inside; di++)
                    for (var dj = -1; dj <= 1 && !inside; dj++)
                        inside = Buildings((i + di, j + dj)).Any(ring => Contains(ring, x, y));
                if (inside) bad[film.Name] = bad.GetValueOrDefault(film.Name) + 1;
            }
        }
        // the films of the opening are written by opening.mjs, which keeps no tracks: their cameras are sampled here
        foreach (var film in Gde.Cutscenes.CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All)
        {
            if (!film.Id.StartsWith("opening-", StringComparison.Ordinal) || film.Place is not { } place) continue;
            var staged = new Gde.Cutscenes.Choreography(film);
            var (sin, cos) = Math.SinCos(place.Facing);
            for (var t = 0.0; t < film.Duration; t += 0.5)
            {
                var at = staged.Camera(t).At;
                if (at.H >= 6) continue;
                var (x, y) = (place.X + at.F * cos - at.S * sin, place.Y + at.F * sin + at.S * cos);
                var (i, j) = WorldIndex.TileOf(x, y);
                var inside = false;
                for (var di = -1; di <= 1 && !inside; di++)
                    for (var dj = -1; dj <= 1 && !inside; dj++)
                        inside = Buildings((i + di, j + dj)).Any(ring => Contains(ring, x, y));
                if (inside) bad[film.Id] = bad.GetValueOrDefault(film.Id) + 1;
            }
        }
        Check.Equal(films.Values.Count(f => f.TryGetProperty("place", out _) && !f.Text("id").StartsWith("opening-", StringComparison.Ordinal)), cameras.EnumerateObject().Count(), "placed films without a camera track:");
        Check.That(bad.Count == 0, "camera in a building (film: samples): " + string.Join(", ", bad.Select(b => $"{b.Key}: {b.Value}")));
    }

    private static bool Contains(Point[] ring, double x, double y)
    {
        var odd = false;
        for (int a = 0, b = ring.Length - 1; a < ring.Length; b = a++)
            if ((ring[a].Y > y) != (ring[b].Y > y) && x < (ring[b].X - ring[a].X) * (y - ring[a].Y) / (ring[b].Y - ring[a].Y) + ring[a].X)
                odd = !odd;
        return odd;
    }
}
