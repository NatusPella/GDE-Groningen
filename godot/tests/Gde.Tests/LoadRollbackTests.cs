using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Tests;

public static class LoadRollbackTests
{
    [Test]
    public static void ABrokenSaveLeavesTheStateFromBefore()
    {
        var sim = new Simulation(1);
        var good = sim.Save().ToJsonString();
        var broken = JsonNode.Parse(good)!.AsObject();
        broken["tick"] = 999L;
        broken.Remove("players");
        var threw = false;
        try { sim.Load(broken); }
        catch (NullReferenceException) { threw = true; }
        Check.That(threw, "the caller hears that loading failed");
        Check.Equal(good, sim.Save().ToJsonString());
    }
}
