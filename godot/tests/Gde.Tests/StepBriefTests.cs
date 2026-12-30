using Gde.Ui;

namespace Gde.Tests;

public static class StepBriefTests
{
    [Test]
    public static void ANewStepShowsForEightSecondsAndCanBeRecalled()
    {
        var brief = new StepBrief();
        brief.Tick("a", 1, false);
        Check.That(brief.Showing, "new step");
        brief.Tick("a", 100, true);
        Check.That(brief.Showing, "held: the clock stands still");
        brief.Tick("a", StepBrief.Seconds + 1, false);
        Check.That(!brief.Showing, "over");
        brief.Recall();
        Check.That(brief.Showing, "recalled");
        brief.Tick(null, 1, false);
        Check.That(!brief.Showing, "no step");
        brief.Recall();
        Check.That(!brief.Showing, "nothing to recall");
    }

    [Test]
    public static void OnlyTheFirstSentence()
    {
        Check.Equal("Eerst dit.", StepBrief.FirstSentence("Eerst dit. Dan dat."));
        Check.Equal("Echt waar?", StepBrief.FirstSentence("Echt waar? Ja."));
        Check.Equal("Om 3.14 uur", StepBrief.FirstSentence("Om 3.14 uur"));
    }
}
