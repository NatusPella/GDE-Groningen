using Gde.Activities;

namespace Gde.Tests;

public static class NextMedalTests
{
    [Test]
    public static void NamesTheFirstMedalNotReached()
    {
        var more = new ActivityDefinition { Id = "x", Category = "x", Rules = "x", Medals = [10, 20, 30] };
        Check.Equal((2, 5.0), more.NextMedal(15, 1.0)!.Value);
        Check.That(more.NextMedal(30, 1.0) is null, "gold has nothing left to ask");
        var less = new ActivityDefinition { Id = "y", Category = "y", Rules = "y", LowerIsBetter = true, Medals = [90, 60, 45] };
        Check.Equal((3, 5.0), less.NextMedal(50, 1.0)!.Value);
    }
}
