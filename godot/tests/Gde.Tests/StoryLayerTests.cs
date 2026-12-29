using System.Text.Json;
using Gde.Core;
using Gde.Story;

namespace Gde.Tests;

public static class StoryLayerTests
{
    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        return dir.FullName;
    }

    private static StoryContent Data() => StoryContent.Load(Path.Combine(Root(), "data-src", "story"));

    [Test]
    public static void LayersBelongToMissionsAndStagesThatExist()
    {
        var content = Data();
        var layers = content.Layers;
        var texts = Directory.GetFiles(Path.Combine(Root(), "text"), "story*.nl.json")
            .SelectMany(f => JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(f))!).ToDictionary();
        Check.Equal(0, content.Validate(texts).Count, string.Join("; ", content.Validate(texts).Take(5)));
        foreach (var set in layers.Dressing)
        {
            var i = content.IndexOf(set.Mission);
            Check.That(i >= 0 && set.FirstStage <= set.LastStage && set.LastStage < content.Steps[i].Stages.Length, "no such stages: " + set.Mission);
            foreach (var item in set.Props)
                Check.That(item.Text is null || texts.ContainsKey(item.Text), "banner without words: " + item.Text);
        }
        Check.That(layers.Dressing.Any(s => s.Mission == "M02") && layers.Dressing.Any(s => s.Mission == "M30"), "layer not loaded");
        foreach (var (step, figures) in layers.Figures)
        {
            Check.That(content.IndexOf(step) >= 0, "figures without step: " + step);
            foreach (var f in figures) Check.That(texts.ContainsKey(f.Speaker), "nameless figure: " + f.Speaker);
        }
        foreach (var scene in layers.Scenes)
        {
            Check.That(content.IndexOf(scene.Id["fail:".Length..]) >= 0 && content.Scene(scene.Id) is not null, "stray failure talk: " + scene.Id);
            foreach (var line in scene.Lines)
                Check.That(line.Clip is null || File.Exists(Path.Combine(Root(), "..", "game", line.Clip)), "no recording: " + line.Clip);
        }
        // the newer missions have no sign in the JavaScript game either (missionicons.js)
        foreach (var id in (string[])["M01", "M06", "M12", "M16", "M21", "M24", "M26", "stkaasweger", "wkvlieger"])
            Check.That(layers.Icons.TryGetValue(id, out var sign) && sign.Contains("<path"), "mission without its sign: " + id);
    }

    [Test]
    public static void AnOffRoadSetMovesAsOnePieceToFreeGround()
    {
        var set = new Gde.Places.Dressing("M07", 1, 1, 0, 0, [new("kraam", -8, 9), new("spandoek", -17, 0)], [new("kijker", -11, 1)]) { OffRoad = true };
        // two streets cross on the drawn spot
        static bool Free(double x, double y) => Math.Abs(x) > 6 && Math.Abs(y) > 6;
        var at = set.Square(Free)!.Value;
        foreach (var item in set.Props.Concat(set.People))
        {
            var (x, y) = Gde.Places.Dressing.Turned(at.X, at.Y, at.Turn, item);
            Check.That(Free(x, y), item.Kind);
        }
        Check.That(set.Square((_, _) => false) is null, "no room");
    }

    [Test]
    public static void TheMapShowsWhatTheMissionAsks()
    {
        var content = Data();
        var run = content.Steps[content.IndexOf("M15")].Stages[2];
        var guide = new StoryGuide();
        for (var i = 0; i < 12; i++) guide.Spots.Add(new TaskSpot(100 + i, 0, 5));
        guide.Movers.Add(new Mover(MoverKind.Pursuer, 10, 0, 0));
        var map = new MissionMap();
        PointDef[] garages = [new(2000, 0), new(50, 0)];
        map.Build(run, guide, null, garages, 0, 0);
        Check.Equal(MissionMap.MaxMarks, map.Marks.Count);
        Check.That(map.Marks[0].Kind == MissionMarkKind.Threat && map.Marks[1] == new MissionMark(MissionMarkKind.Ring, 100, 0), "order");
        Check.Equal(1, map.Danger.Count);
        guide.Spots.Clear();
        map.Build(run, guide, null, garages, 0, 0);
        Check.That(map.Marks[^1] == new MissionMark(MissionMarkKind.Aid, 50, 0), "nearest garage");
        map.Build(null, guide, null, garages, 0, 0);
        Check.That(map.Marks.Count == 0 && map.Danger.Count == 0, "nothing without a mission");
    }
}
