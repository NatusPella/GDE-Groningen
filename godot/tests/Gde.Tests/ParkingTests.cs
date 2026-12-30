using System.IO.Compression;
using Gde.Core;
using Gde.Parking;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class ParkingTests
{
    private static int Full(BayClass kind, double hour, int weekday, int day = 10) =>
        Enumerable.Range(1, 2000).Count(k => ParkingOccupancy.Roll(k, day) < ParkingOccupancy.Chance(kind, hour, weekday, day));

    [Test]
    public static void TheHoursOfAPlaceFollowItsKind()
    {
        Check.That(Full(BayClass.Home, 2, 3) > 1750 && Full(BayClass.Home, 13, 3) is > 950 and < 1250, "homes full at night");
        Check.That(Full(BayClass.Office, 11, 3) > 1600 && Full(BayClass.Office, 2, 3) < 200, "offices full by day");
        Check.That(Full(BayClass.Shop, 19.5, 4) > Full(BayClass.Shop, 19.5, 3), "late shopping on Thursday");
        Check.That(Full(BayClass.Centre, 22, 6) > Full(BayClass.Centre, 22, 2), "going out on Saturday");
        Check.That(Full(BayClass.Office, 11, 3, 2) < Full(BayClass.Office, 11, 3), "the holiday empties offices");
        Check.That(ParkingOccupancy.Chance(BayClass.ParkAndRide, 11, 3, 10, 0) < ParkingOccupancy.Chance(BayClass.ParkAndRide, 11, 3, 10, 1), "a quiet road, a quiet P+R");
        Check.That(Enumerable.Range(1, 500).All(k => ParkingOccupancy.Roll(k, 3) < ParkingOccupancy.Chance(BayClass.Home, 2, 3, 3)
            || ParkingOccupancy.Roll(k, 3) >= ParkingOccupancy.Chance(BayClass.Home, 13, 3, 3)), "cars only leave during the day");
    }

    [Test]
    public static void ACarStandsInsideItsBayIfNotStraight()
    {
        for (var k = 1; k < 3000; k++)
        {
            var (turn, along, across) = ParkingOccupancy.Imperfect(k, BayClass.Shop, 4.4, 1.8, 5, 2.5, alone: false);
            var width = 0.9 * Math.Cos(turn) + 2.2 * Math.Abs(Math.Sin(turn));
            var length = 2.2 * Math.Cos(turn) + 0.9 * Math.Abs(Math.Sin(turn));
            Check.That(Math.Abs(across) + width <= 1.25 + 0.121 && Math.Abs(along) + length <= 2.5 + 0.121, $"place {k}");
        }
    }

    private static ParkingMap Map()
    {
        var file = Path.Combine(Path.GetTempPath(), "gde-parking-" + Guid.NewGuid().ToString("n") + ".json.gz");
        using (var gzip = new GZipStream(File.Create(file), CompressionMode.Compress))
        using (var writer = new StreamWriter(gzip))
            writer.Write("""
                {"zones":[{"cent":450,"introMin":0,"introCent":0,"maxMin":120,"dagMax":0,"vergunning":false,"klasse":"schil","tijden":[[9,19],null,null,null,null,null,null]}],
                 "cellen":{"0,0":[1000,56,0,0,0, 1000,300,90,18,-1]},
                 "automaten":[[1000,80,0,450]],
                 "terreinen":[[1000,300,2,0,1,0,0,0,0,0,[-50,-50,50,-50,50,50,-50,50]]],
                 "verboden":[[2000,0,3000,0]]}
                """);
        var map = ParkingMap.Load(file);
        File.Delete(file);
        return map;
    }

    [Test]
    public static void TheFileGivesBaysZonesCarParksAndBans()
    {
        var map = Map();
        Check.Equal(2, map.Count);
        var zone = map.ZoneNear(100, 30, 30) ?? throw new InvalidOperationException("no zone beside a free bay");
        Check.Equal(BayClass.InnerRing, zone.Class);
        var lot = map.LotAt(101, 31) ?? throw new InvalidOperationException("no car park");
        Check.Equal(6, lot.Bill(100, null), "two hours in a garage");
        Check.Equal(18, lot.Bill(1440, null), "a day");
        Check.That(map.Banned(250, 3, 6) && !map.Banned(250, 10, 6), "the ban");
        Check.That(map.MeterNear(100, 8, 1), "the meter");
    }

    [Test]
    public static void ACarParkAsksOnLeaving()
    {
        var zone = new Zone(450, 0, 0, 120, 0, false, new int[]?[7]);
        var garage = new Lot(0, 0, 2, 2, 0, false, false, []);
        var field = new Lot(0, 0, 0, 2, 0, false, false, []);
        Check.Equal(6, garage.Bill(61, null), "two started hours at 2,50");
        Check.Equal(4, field.Bill(90, zone), "unknown fee inside a paid zone");
        Check.Equal(0, field.Bill(90, null), "unknown fee outside one");
        Check.Equal(0, new Lot(0, 0, 0, 2, 4, false, false, []).Bill(90, zone), "private");
    }

    [Test]
    public static void LogicFixALentVehicleIsNobodysOwnAlsoAfterALoad()
    {
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Open());
        var parking = new ParkingSystem(new ParkingMap(), vehicles, new Purse(), _ => false);
        var lent = vehicles.Spawn("mug", 0, 0, lent: true);
        Check.That(!parking.Owns(lent), "a lent car can be put in a garage");
        Check.That(parking.Owns(vehicles.Spawn("mug", 9, 0)), "an own car");
        var again = new VehicleSystem(VehicleTests.Catalog(), new Open());
        again.Load(vehicles.Save());
        Check.That(again.Find(lent.Id)!.Lent, "forgotten by the save");
    }

    [Test]
    public static void TheWardenDoesNotWalkThroughAWall()
    {
        var (sim, vehicles) = (new Simulation(), new VehicleSystem(VehicleTests.Catalog(), new Open()));
        var map = new ParkingMap();
        map.Add(new ParkingMap.Bay(0, 0, BayGroup.Loading, null));
        var parking = new ParkingSystem(map, vehicles, new Purse(), _ => false) { Blocked = (x, _) => x > 3 };
        sim.Add(vehicles);
        sim.Add(parking);
        sim.Add(new Gde.Environment.ClockSystem());
        var player = new PlayerId(1);
        sim.Join(player, "one");
        var v = vehicles.Spawn("mug", 0, 0);
        sim.Enqueue(new MoveCommand(player, v.Position, 0));
        sim.Enqueue(new EnterVehicle(player, v.Id));
        for (var i = 0; i < 60; i++) sim.Step();
        sim.Enqueue(new ExitVehicle(player));
        sim.Step();
        sim.Enqueue(new MoveCommand(player, new WorldPos(-200, 0), 0));
        var seen = false;
        for (var i = 0; i < 30 * 45; i++)
        {
            sim.Step();
            foreach (var warden in parking.Walking)
            {
                seen = true;
                Check.That(warden.Position.X <= 3.01, $"through the wall at {warden.Position.X}");
            }
        }
        Check.That(seen, "a warden came");
    }

    private sealed class Purse : IWallet
    {
        public long Balance(PlayerId player) => 1000;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) { }
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => true;
    }

    private sealed class Open : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
    }

    [Test]
    public static void CarsStandInTheBaysOfTheData()
    {
        var map = new ParkingMap();
        // a free bay beside the road, one in the middle of it and one of the municipality in the strip
        map.Add(new ParkingMap.Bay(100, 5, BayGroup.Disabled, null, 0, 0, 0, 1));
        map.Add(new ParkingMap.Bay(200, 0.3, BayGroup.Paid, null, 0, 0, 0, 2));
        map.Add(new ParkingMap.Bay(300, 1.6, BayGroup.Loading, null, 0, 0, 0, 3));
        var graph = new NavGraph();
        NavNode a = new(0, 0), b = new(1000, 0);
        graph.AddEdge(a, b, 1000, 8.3, Access.Car);
        var (i, j) = WorldIndex.TileOf(200, 0);
        var tile = new TileContent(new WorldTile("t", i, j, "", 0, 0), [], [], null);
        var bays = new ParkingBays(graph, [tile], null, map);
        var found = new List<Bay>();
        bays.Near(200, 0, 250, found);
        var real = found.Where(x => x.Real).OrderBy(x => x.X).ToArray();
        Check.Equal(2, real.Length, "the bay in the middle of the road is gone");
        Check.That(real[0].Kind == BayClass.Disabled && Math.Abs(real[0].Y - 5) < 1e-9, "kept as it is");
        Check.That(real[1].Kind == BayClass.Loading && Math.Abs(real[1].Y - 2.4) < 1e-9, $"to the verge: {real[1].Y}");
        Check.That(found.Where(x => !x.Real).All(x => Math.Abs(x.X - 100) > 15), "no kerb car beside a real bay");
    }
}
