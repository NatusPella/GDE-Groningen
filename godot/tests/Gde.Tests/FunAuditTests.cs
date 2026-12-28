using System.Text.Json;
using Gde.Core;
using Gde.Economy;
using Gde.Linked;
using Gde.Linked.Multiplayer;
using Gde.Progress;

namespace Gde.Tests;

/// <summary>The rest of the fun audit (#1597): the trip from 3 km, what a level brings, the card of an opened trade, houses of a guest.</summary>
public static class FunAuditTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Data()
    {
        var at = new DirectoryInfo(AppContext.BaseDirectory);
        while (at is not null && !Directory.Exists(Path.Combine(at.FullName, "data-src"))) at = at.Parent;
        return Path.Combine(at?.FullName ?? throw new InvalidOperationException("data-src not found"), "data-src");
    }

    [Test]
    public static void ATripToTheNextStepIsOfferedFromThreeKilometres()
    {
        var home = new WorldPos(0, 0);
        Check.That(!Gde.Atlas.MapSystem.OffersStoryTrip(home, 2999, 0), "too near");
        Check.That(Gde.Atlas.MapSystem.OffersStoryTrip(home, 3000, 0), "three kilometres");
        Check.That(Gde.Atlas.MapSystem.OffersStoryTrip(home, 0, 6600), "far");
    }

    [Test]
    public static void ALevelNamesWhatItReallyOpens()
    {
        Check.Equal("career.gain.trein", CareerGains.Of("trein", 3)?.Id);
        Check.Equal("career.gain.landbouw", CareerGains.Of("landbouw", FarmSystem.ShopLevel)?.Id);
        Check.That(CareerGains.Of("trein", 2) is null && CareerGains.Of("taxi", 3) is null, "a promise without a gate");
    }

    [Test]
    public static void AnOpenedWorldIsToldOnceAndNotToAnOldSave()
    {
        var reached = 0;
        var data = new UnlockData([new GateWorld("klus", "a"), new GateWorld("bus", "b")], [], [], []);
        StoryGate Make() => new(data, step => step == "a" ? 1 : 2) { Reached = _ => reached };
        var told = new List<WorldOpened>();
        void Run(Simulation sim, int ticks)
        {
            for (var i = 0; i < ticks; i++)
            {
                sim.Step();
                told.AddRange(sim.LastEvents.OfType<WorldOpened>());
            }
        }
        var sim = new Simulation();
        var gate = Make();
        sim.Add(gate);
        sim.Join(One, "een");
        Run(sim, 60);
        Check.Equal(0, told.Count, "at the start");
        reached = 1;
        Run(sim, 90);
        Check.Equal("klus", string.Join(",", told.Select(t => t.World)));

        var again = new Simulation();
        var loaded = Make();
        loaded.Load(gate.Save());
        again.Add(loaded);
        again.Join(One, "een");
        told.Clear();
        Run(again, 60);
        Check.Equal(0, told.Count, "told twice");
        reached = 2;
        // an old save has nothing about what was told
        var old = Make();
        var third = new Simulation();
        third.Add(old);
        third.Join(Two, "twee");
        Run(third, 60);
        Check.Equal(0, told.Count, "an old save got every card at once");
    }

    [Test]
    public static void TheSafehousesOfAGuestAreMirrored()
    {
        var game = new GameSession(Check.World(), Data(), Path.GetTempPath());
        var property = game.Economy.Property;
        var area = game.PlaceCatalog.HouseAreas().First().Area;
        property.MirrorHouses(Two, [area]);
        Check.That(property.OwnsHouse(Two, area) && !property.OwnsHouse(One, area), "mirror");
        var sent = JsonSerializer.Deserialize<WorkState>(JsonSerializer.Serialize(
            new WorkState(null, [], null, null, null, null, Houses: [.. property.HousesOf(Two)]), WorkState.Json), WorkState.Json)!;
        Check.Equal(area, string.Join(",", sent.Houses!));
        property.MirrorHouses(Two, []);
        Check.That(!property.OwnsHouse(Two, area), "gone");
    }
}
