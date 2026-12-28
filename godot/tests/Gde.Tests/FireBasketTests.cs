using Gde.Combat;
using Gde.Core;
using Gde.Gathering;
using Gde.Linked;
using Gde.World;

namespace Gde.Tests;

public static class FireBasketTests
{
    [Test]
    public static void ItBurnsOnADrySummerEveningOnly()
    {
        Check.That(FirePlan.Lit(21, 0), "evening");
        Check.That(FirePlan.Lit(0.5, 0.1), "just after midnight");
        Check.That(!FirePlan.Lit(14, 0), "afternoon");
        Check.That(!FirePlan.Lit(21, 0.6), "rain");
    }

    [Test]
    public static void TablesThatStandTogetherMakeOneTerrace()
    {
        Point[] furniture = [new(10, 10), new(12, 11), new(15, 12), new(300, 300), new(500, 10), new(503, 10)];
        var found = FirePlan.Terraces(furniture);
        Check.Equal(2, found.Count);
        // the order of the tiles does not matter: every player finds the same
        Check.That(found.SequenceEqual(FirePlan.Terraces(furniture.Reverse())), "same");
    }

    [Test]
    public static void AFarmIsAFewBuildingsInOpenLand()
    {
        var village = Enumerable.Range(0, 40).Select(i => new Point(1000 + i % 8 * 20, 1000 + i / 8 * 20));
        List<Point> buildings = [new(0, 0), new(25, 10), new(30, -20), new(5000, 5000), .. village];
        var farms = FirePlan.Farms(buildings);
        Check.Equal(1, farms.Count);
        Check.That(farms[0].X < 100, "the farm, not the lone shed or the village");
    }

    [Test]
    public static void TheCompanyIsTheSameForEveryoneAndDiffersFromEveningToEvening()
    {
        var key = FirePlan.KeyOf(120, 45);
        var tonight = FirePlan.Guests(key, 3);
        Check.That(tonight.Length is >= 3 and <= 6, "three to six");
        Check.That(tonight.SequenceEqual(FirePlan.Guests(key, 3)), "same for all");
        Check.That(!tonight.SequenceEqual(FirePlan.Guests(key, 4)), "another lot tomorrow");
        Check.That(tonight.All(g => g.Distance is > 1 and < 2), "round the fire, not in it");
        for (var i = 0; i < tonight.Length; i++)
            Check.That(tonight[i].Sits == (FirePlan.Doing(tonight[i], key, i, 40) is Deed.Sit or Deed.SitTalk), "who sits, stays sitting");
    }

    // as the picture does it, until the background reading is done
    private static List<FireSpot> SpotsNear(GameSession session, WorldPos at)
    {
        var found = new List<FireSpot>();
        for (var i = 0; i < 600; i++)
        {
            session.World.Terrain!.TakeRequested();
            session.Fires.Around(at.X, at.Y);
            if (i > 200 && i % 20 == 0)
            {
                session.Fires.Near(at.X, at.Y, 250, found);
                if (found.Count > 0) break;
            }
            Thread.Sleep(10);
        }
        session.Fires.Near(at.X, at.Y, 250, found);
        return [.. found.OrderBy(f => f.Key)];
    }

    [Test]
    public static void AGuestWhoJoinsLaterFindsTheSameFiresAndHearsTheBangs()
    {
        var table = new GuestActionTests.Table();
        table.Game.UseProps(Check.World());
        table.Mine.UseProps(Check.World());
        var total = 0;
        // the city centre and two villages
        foreach (var at in (WorldPos[])[new(213, 10), new(8500, -6100), new(-9000, 4000)])
        {
            table.Walk(at);
            // the host has been there for a while before the guest looks
            var hosts = SpotsNear(table.Game, at);
            table.Run(2);
            var guests = SpotsNear(table.Mine, at);
            Check.That(hosts.SequenceEqual(guests), $"at {at.X},{at.Y}: {string.Join(" ", hosts)} on the host, {string.Join(" ", guests)} on the guest");
            total += hosts.Count;
        }
        Check.That(total > 0, "no fire basket anywhere");
        Check.Equal(table.Game.Clock.Day, table.Mine.Clock.Day);
        Check.That(Math.Abs(table.Game.Clock.Hour - table.Mine.Clock.Hour) < 0.1, "clock");
        table.Game.Simulation.Publish(new Explosion(table.Guest, new WorldPos(220, 12), true));
        table.Run(1);
        Check.That(table.Heard<Explosion>(e => e.Carbid && Math.Abs(e.Where.X - 220) < 0.1), "the guest did not hear the bang");
    }
}
