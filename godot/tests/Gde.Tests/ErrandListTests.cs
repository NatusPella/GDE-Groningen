using Gde.Core;
using Gde.Story;

namespace Gde.Tests;

public static class ErrandListTests
{
    [Test]
    public static void DoneLeavesAndTheRestIsSortedByDistance()
    {
        StepDef Step(string id, double? x, bool optional = true) => new()
        {
            Id = id, Kind = StepKind.Activity, Title = id, Optional = optional,
            Stages = x is { } at ? [new StageDef { Kind = StageKind.Goto, At = new AreaDef(at, 0, 5) }] : [],
        };
        var list = ErrandList.Of([Step("nowhere", null), Step("far", 900), Step("done", 1), Step("main", 2, false), Step("near", 10), Step("later", 1)],
            4, id => id == "done", default);
        Check.Equal("near,far,nowhere", string.Join(",", list.Select(e => e.Step.Id)));
        Check.Equal(10d, list[0].Metres!.Value);
    }
}
