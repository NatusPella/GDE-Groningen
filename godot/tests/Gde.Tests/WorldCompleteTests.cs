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
            bool Whole(string folder) => WorldData.Missing(folder, pictures: false) is null;
            Check.That(!Whole(Path.Combine(directory, "nowhere")), "no folder");
            foreach (var name in new[] { "facilities.json", "provincie-land.json", "provincie-bus.json" })
                File.WriteAllText(Path.Combine(directory, name), "{}");
            var index = Path.Combine(directory, "index.json");
            File.WriteAllText(index, "not json");
            Check.That(!Whole(directory), "damaged index");
            File.WriteAllText(index, """{"packs":{"p":{"file":"p.gdp"}},"tiles":{"0_0":{"i":0,"j":0,"pack":"p","off":0,"len":1}}}""");
            Check.That(!Whole(directory), "pack missing");
            File.WriteAllBytes(Path.Combine(directory, "p.gdp"), [0]);
            Check.That(Whole(directory), "whole");
        }
        finally
        {
            Directory.Delete(directory, true);
        }
    }
}
