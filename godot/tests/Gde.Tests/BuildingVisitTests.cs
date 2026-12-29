using Gde.Story;

namespace Gde.Tests;

public static class BuildingVisitTests
{
    [Test]
    public static void StayingCountsAndLeavingFinishes()
    {
        var visit = new BuildingVisit();
        Check.That(!visit.Step(VisitAim.Stay, 2, true, false, false, 1), "outside counts for nothing");
        Check.That(!visit.Step(VisitAim.Stay, 2, true, true, false, 1), "too short");
        Check.That(!visit.Step(VisitAim.Stay, 2, true, true, false, 1.5), "still has to leave");
        Check.That(visit.Leaving, "told to walk out");
        Check.That(visit.Step(VisitAim.Stay, 2, true, false, false, 0.1), "done once outside");
    }

    [Test]
    public static void StandingByTheThingCounts()
    {
        var visit = new BuildingVisit();
        Check.That(!visit.Step(VisitAim.Near, 1, false, true, false, 5), "not by the counter");
        Check.That(visit.Step(VisitAim.Near, 1, false, true, true, 1.1), "by the counter");
    }
}
