using Gde.World;

namespace Gde.Tests;

public static class WorldCompleteTests
{
    [Test]
    public static void AFolderWithoutItsPacksIsNoWorld()
    {
        var directory = Directory.CreateTempSubdirectory("gde-world").FullName;
        try
        {
            Check.That(!WorldIndex.Complete(Path.Combine(directory, "nowhere")), "no folder");
            var index = Path.Combine(directory, "index.json");
            File.WriteAllText(index, "not json");
            Check.That(!WorldIndex.Complete(directory), "damaged index");
            File.WriteAllText(index, """{"packs":{"p":{"file":"p.gdp"}},"tiles":{"0_0":{"i":0,"j":0,"pack":"p","off":0,"len":1}}}""");
            Check.That(!WorldIndex.Complete(directory), "pack missing");
            File.WriteAllBytes(Path.Combine(directory, "p.gdp"), [0]);
            Check.That(WorldIndex.Complete(directory), "whole");
        }
        finally
        {
            Directory.Delete(directory, true);
        }
    }
}
