using Gde.Economy;

namespace Gde.Tests;

public static class TowerTests
{
    [Test]
    public static void EveryFloorOfTheTowerHasItsApartments()
    {
        for (var floor = 1; floor <= Tower.Floors; floor++)
            Check.Equal(8, Tower.OnFloor(floor).Count());
        Check.Equal(Tower.All.Count, Tower.All.Select(f => f.Number).Distinct().Count());
        foreach (var flat in Tower.All)
        {
            Check.That(Tower.Parse(flat.Key) == flat, flat.Key);
            var offer = Tower.Offer(flat);
            Check.That(offer.ForRent && offer.RentPerDay > 0 && offer.Rooms > 0, flat.Key);
        }
        Check.Equal(22, Tower.Floors);
        Check.Equal(176, Tower.All.Count);
        Check.That(Tower.Parse("tower:2301") is null && Tower.Parse("start:toren") is null, "no apartment");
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

    // walks the waypoints like a player holding a direction: no jumps, no menu
    private static TowerSpot Walk(TowerSpot at, IEnumerable<(double X, double Z)> route)
    {
        foreach (var (x, z) in route)
            for (var step = 0; step < 400; step++)
            {
                double dx = x - at.X, dz = z - at.Z, far = Math.Sqrt(dx * dx + dz * dz);
                if (far < 0.05) break;
                var next = TowerBuilding.Move(at, dx / far * Math.Min(far, 0.07), dz / far * Math.Min(far, 0.07));
                Check.That(Math.Abs(next.H - at.H) < 0.2, $"a jump at {at}");
                at = next;
            }
        return at;
    }

    [Test]
    public static void TheStairsGoFromTheLobbyToTheRoofAndBack()
    {
        var at = TowerBuilding.AtLift(0, 0);
        at = Walk(at, [(17, 0.6), (18.8, 1.8)]);
        for (var floor = 1; floor <= TowerBuilding.RoofLevel; floor++)
        {
            at = Walk(at, TowerBuilding.UpRoute);
            Check.That(Math.Abs(floor * TowerBuilding.Storey - at.H) < 0.01, $"floor {floor}: {at}");
            if (floor > Tower.Floors) continue;
            // from the stair into the corridor and along every door and both lifts, then back
            at = Walk(at, [(17.5, 1.2)]);
            for (var door = 1; door <= Tower.PerFloor; door++)
            {
                var there = TowerBuilding.AtDoor(floor, door);
                at = Walk(at, [(there.X, 1.2), (there.X, there.Z)]);
                Check.Equal("door:" + door, TowerBuilding.UseAt(at));
                at = Walk(at, [(there.X, 1.2)]);
            }
            for (var lift = 0; lift < TowerBuilding.Lifts; lift++)
            {
                var there = TowerBuilding.AtLift(floor, lift);
                at = Walk(at, [(there.X, 1.2), (there.X, there.Z)]);
                Check.Equal("lift", TowerBuilding.UseAt(at));
                at = Walk(at, [(there.X, 1.2)]);
            }
            at = Walk(at, [(18.8, 1.2)]);
        }
        at = Walk(at, [(18.6, 1.2)]);
        Check.Equal("roof", TowerBuilding.UseAt(at));
        at = Walk(at, [(18.8, 0.6)]);
        for (var floor = TowerBuilding.RoofLevel - 1; floor >= 0; floor--)
        {
            at = Walk(at, TowerBuilding.DownRoute);
            Check.That(Math.Abs(floor * TowerBuilding.Storey - at.H) < 0.01, $"floor {floor}: {at}");
            at = Walk(at, [(18.8, 0.6)]);
        }
        at = Walk(at, [(17, 1.2), (0.6, 1.2)]);
        Check.Equal("street", TowerBuilding.UseAt(at));
    }

    [Test]
    public static void BothLiftsStopOnEveryFloor()
    {
        for (var level = 0; level <= Tower.Floors; level++)
            for (var lift = 0; lift < TowerBuilding.Lifts; lift++)
            {
                var at = TowerBuilding.AtLift(level, lift);
                Check.That(TowerBuilding.Free(at.X, at.Z, at.H, out var h) && Math.Abs(h - at.H) < 0.001, $"lift {lift} on {level}");
                Check.Equal("lift", TowerBuilding.UseAt(at));
            }
    }

    [Test]
    public static void WallsHoldTheWalkerTheCameraAndTheNeighbours()
    {
        var random = new Random(31);
        var at = TowerBuilding.AtLift(5, 0);
        for (var i = 0; i < 20000; i++)
        {
            var angle = random.NextDouble() * Math.Tau;
            at = TowerBuilding.Move(at, Math.Cos(angle) * 0.3, Math.Sin(angle) * 0.3);
            Check.That(at.X is >= 0.26 and <= 23.14 && at.Z is >= 0.26 and <= 2.14, $"through a wall: {at}");
            var eye = TowerBuilding.Eye(at, angle * 3, 2.1);
            Check.That(eye.X is >= 0.1 and <= 23.3 && eye.Z is >= 0.1 and <= 2.3 && eye.Y - at.H < TowerBuilding.Storey, $"camera in a wall: {eye}");
        }
        for (var t = 0.0; t < 200; t += 0.5)
            for (var n = 0; n < 2; n++)
            {
                var (x, z, _) = TowerBuilding.Neighbour(7, n, t);
                Check.That(TowerBuilding.Free(x, z, 7 * TowerBuilding.Storey, out _), "a neighbour in a wall");
            }
    }
}
