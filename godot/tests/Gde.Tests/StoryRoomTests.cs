using Gde.Core;
using Gde.Story;

namespace Gde.Tests;

public static class StoryRoomTests
{
    [Test]
    public static void EveryRoomStageExistsAndOpensAtItsPlaceOnly()
    {
        var data = Path.Combine(RulesSource.Godot, "data-src");
        var rooms = StoryRooms.Load(Path.Combine(data, "home"));
        var content = StoryContent.Load(Path.Combine(data, "story"));
        Check.That(rooms.Stages.Count >= 10, "stages with a room");
        foreach (var (key, name) in rooms.Stages)
        {
            var parts = key.Split(':');
            var step = content.Steps.First(s => s.Id == parts[0]);
            var stage = int.Parse(parts[1]);
            Check.That(rooms.Rooms.ContainsKey(name), name);
            var area = step.Stages.Take(stage + 1).Reverse().Select(s => s.At).FirstOrDefault(a => a is not null) ?? step.Start!;
            var place = rooms.At(step, stage, area.X, area.Y);
            Check.That(place is { } p && p.Holds(area.X, area.Y), $"{key} holds its own place");
            Check.That(rooms.At(step, stage, area.X + 200, area.Y) is null, $"{key} is left by walking away");
        }
    }
}
