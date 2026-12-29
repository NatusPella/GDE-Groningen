using Gde.Economy;
using Gde.Story;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

public static class HomeGrowthTests
{
    private static HomeGrowth After(params string[] steps) => HomeGrowth.Of(steps.Contains);

    [Test]
    public static void TheFlatGrowsInFourStages()
    {
        var bare = After();
        Check.That(bare.Stage == HomeStage.Bare && bare.Pieces.Count == 0 && bare.Paint is null && !bare.Unpacked, "bare");
        var done = After("M03");
        Check.That(done.Stage == HomeStage.DoneUp && done.Unpacked && done.Pieces.Single().Kind == "cabinet", "done up");
        var farm = After("M03", "N3", "A1");
        Check.That(farm.Stage == HomeStage.DoneUp && farm.Pieces.Any(p => p.Kind == "key"), "the farm is next to it");
        var museum = After("M03", "N3", "A1", "F5");
        Check.That(museum.Stage == HomeStage.Museum && museum.Pieces.Count(p => p.Kind == "chair") == 2, "collection");
        Check.That(museum.Pieces.All(p => p.OnWall == (HomeGrowth.Box(p) is null)), "only standing things are in the way");
    }

    [Test]
    public static void ItsStepsAreInTheStory()
    {
        var content = StoryContent.Load(Path.Combine(Root(), "data-src", "story"));
        foreach (var step in new[] { "M03", "N3", "A1", "F5" }) Check.That(content.IndexOf(step) >= 0, step);
    }
}
