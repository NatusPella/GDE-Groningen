using Gde.Economy;

namespace Gde.Tests;

public static class TowerTests
{
    [Test]
    public static void EveryFloorOfTheTowerHasItsApartments()
    {
        for (var floor = 1; floor <= Tower.Floors; floor++)
            Check.Equal(floor == Tower.Floors ? Tower.PerFloor - 1 : Tower.PerFloor, Tower.OnFloor(floor).Count());
        Check.Equal(Tower.All.Count, Tower.All.Select(f => f.Number).Distinct().Count());
        foreach (var flat in Tower.All)
        {
            Check.That(Tower.Parse(flat.Key) == flat, flat.Key);
            var offer = Tower.Offer(flat);
            Check.That(offer.ForRent && offer.RentPerDay > 0 && offer.Rooms > 0, flat.Key);
        }
        Check.That(Tower.Parse("tower:1301") is null && Tower.Parse("start:toren") is null, "no apartment");
    }

    [Test]
    public static void TheFlatsOfTheStartKeepTheirFloorRoomsAndRent()
    {
        var catalog = HomeCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "home"));
        foreach (var start in catalog.StartHomes)
        {
            var flat = Tower.Find(Tower.NumberOfStart(start.Id))!;
            Check.Equal(start.Floor, flat.Floor);
            Check.Equal(start.Rooms, flat.Rooms);
            Check.Equal(start.Rent, flat.RentPerDay);
        }
    }
}
