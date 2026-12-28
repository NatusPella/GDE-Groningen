using Gde.Core;
using Gde.Interiors;

namespace Gde.Tests;

public static class HomePresenceTests
{
    private static (Simulation Sim, HomePresenceSystem Homes, PlayerId Me) Start()
    {
        var sim = new Simulation();
        var homes = new HomePresenceSystem();
        sim.Add(homes);
        var me = sim.Join(new PlayerId(1), "Tester").Id;
        return (sim, homes, me);
    }

    private static void Do(Simulation sim, ICommand command)
    {
        sim.Enqueue(command);
        sim.Step();
    }

    [Test]
    public static void WhoStandsInAHomeIsThereUntilTheyLeave()
    {
        var (sim, homes, me) = Start();
        Do(sim, new HomeStand(me, "home:toren", 3, 4, 1, 2));
        Check.That(homes.TryGet(me, out var at) && at.Room == "home:toren" && at.X == 3 && at.Z == 4, "inside");
        Do(sim, new HomeStand(me, "", 0, 0, 0, 0));
        Check.That(!homes.TryGet(me, out _), "outside again");
    }

    [Test]
    public static void NonsenseFromAGuestIsNotKept()
    {
        var (sim, homes, me) = Start();
        Do(sim, new HomeStand(me, "home:toren", double.NaN, 4, 1, 2));
        Do(sim, new HomeStand(me, "home:toren", 1e9, 4, 1, 2));
        Do(sim, new HomeStand(me, new string('x', 80), 3, 4, 1, 2));
        Check.That(!homes.TryGet(me, out _), "not inside");
    }
}
