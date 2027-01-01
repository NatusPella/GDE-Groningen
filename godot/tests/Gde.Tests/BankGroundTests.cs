using Gde.Core;
using Gde.Moves;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>The bank of a raised road or railway is ground: one walks and drives up it, and never into it.</summary>
public static class BankGroundTests
{
    private const double High = 5, Y = 500, Half = 5.3, End = 600;

    private static TerrainWorld World()
    {
        var heights = new Table(2);
        heights.Columns["gid"] = [1.0, 2.0];
        heights.Columns["z"] = [new[] { High, High }, new[] { High, High }];
        heights.Columns["st"] = [new[] { 2.0 }, new[] { 1.0 }];
        // a bank, the viaduct it leads to, a street under that and a street at the foot of the bank
        (double Gid, double Width, bool Bridge, string Cat, Point[] Points)[] ways =
        [
            (1, 10, false, "major", [new(400, Y), new(End, Y)]), (2, 10, true, "major", [new(End, Y), new(700, Y)]),
            (3, 6, false, "normal", [new(650, 400), new(650, 600)]), (4, 6, false, "normal", [new(400, Y + 12), new(480, Y + 12)]),
        ];
        var roads = new Table(ways.Length);
        roads.Columns["gid"] = [.. ways.Select(r => (object)r.Gid)];
        roads.Columns["width"] = [.. ways.Select(r => (object)r.Width)];
        roads.Columns["bridge"] = [.. ways.Select(r => (object)r.Bridge)];
        roads.Columns["cat"] = [.. ways.Select(r => (object)r.Cat)];
        roads.Columns["pts"] = [.. ways.Select(r => (object)r.Points)];
        // a railway on a bank that crosses a street
        var rails = new Table(1);
        rails.Columns["pts"] = [new Point[] { new(900, 400), new(900, 480), new(900, 520), new(900, 600) }];
        rails.Columns["z"] = [new[] { High, High, High, High }];
        var street = ways.Length;
        var all = new Table(street + 1);
        foreach (var (name, column) in roads.Columns) all.Columns[name] = [.. column, name switch { "gid" => 9.0, "width" => 6.0, "bridge" => false, "cat" => "normal", _ => new Point[] { new(850, Y), new(950, Y) } }];
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, new Dictionary<int, Table> { [TerrainTile.Heights] = heights, [TerrainTile.Roads] = all, [TerrainTile.Railways] = rails }));
        return world;
    }

    private static WalkerBody Walk(TerrainWorld world, double x, double y, double z, double dx, double dy, double seconds, Action<WalkerBody>? each = null)
    {
        var body = new WalkerBody(world, new Stance());
        body.Place(x, y, z);
        for (var i = 0; i < seconds * 60; i++)
        {
            body.Step(1 / 60.0, new WalkInput(Math.Atan2(dx, dy), 3, false, false, false, false), []);
            each?.Invoke(body);
        }
        return body;
    }

    [Test]
    public static void AWalkerClimbsTheSlopeOntoTheRoad()
    {
        var world = World();
        var last = 0.0;
        var body = Walk(world, 550, Y + 20, 0, 0, -1, 6, b =>
        {
            Check.That(b.Z >= last - 0.01 && b.Z < last + 0.2, $"from {last} to {b.Z} at {b.Y}");
            last = b.Z;
        });
        Check.That(Math.Abs(body.Z - High) < 0.1 && Math.Abs(body.Y - Y) < 5, $"on the road: {body.X} {body.Y} {body.Z}");
        // and down the other side without a fall
        body = Walk(world, 550, Y, High, 0, -1, 7, b => Check.That(b.Z <= High + 0.01 && b.Z > High - (Math.Max(0, Y - b.Y - Half) / 1.4) - 0.1, $"{b.Y} {b.Z}"));
        Check.That(body.Z < 0.05, $"down in the meadow: {body.Z}");
    }

    [Test]
    public static void TheAbutmentStopsAWalkerUnderTheDeck()
    {
        var world = World();
        foreach (var off in new[] { 0.0, 4, -7 })
        {
            var body = Walk(world, End + 12, Y + off, 0, -1, 0, 8);
            Check.That(body.X > End && body.X < End + 1.5 && body.Z < 0.05, $"at the wall, {off}: {body.X} {body.Z}");
        }
        // the street under the deck stays open, and so does the deck
        Check.That(Walk(world, 650, 420, 0, 0, 1, 40).Y > 530, "through under the viaduct");
        Check.That(Walk(world, 580, Y, High, 1, 0, 15, b => Check.That(Math.Abs(b.Z - High) < 0.1, $"{b.X} {b.Z}")).X > 620, "over the joint");
    }

    [Test]
    public static void ACarDrivesUpTheSlopeAndStopsAtTheAbutment()
    {
        var world = World();
        Vehicle Drive(double x, double y, double heading, double speed, double seconds, Action<Vehicle>? each = null)
        {
            var me = new PlayerId(1);
            var sim = new Simulation(seed: 7);
            var vehicles = new VehicleSystem(VehicleTests.Catalog(), world);
            sim.Add(vehicles);
            sim.Join(me, "een");
            var car = vehicles.Spawn("roestbak", x, y, heading);
            sim.Find(me)!.Position = car.Position;
            sim.Enqueue(new EnterVehicle(me, car.Id));
            sim.Step();
            car.Speed = speed;
            for (var i = 0; i < seconds / Simulation.TickSeconds; i++)
            {
                sim.Enqueue(new DriveCommand(me, Throttle: 1));
                sim.Step();
                each?.Invoke(car);
            }
            return car;
        }
        // up one side, over the road and down the other, on the surface all the way
        var over = Drive(550, Y + 30, -Math.PI / 2, 10, 6, car =>
        {
            var surface = Math.Clamp(High - (Math.Abs(car.Y - Y) - Half) / 1.4, 0, High);
            Check.That(Math.Abs(car.Z - surface) < 0.35, $"at {car.Y}: {car.Z}, not {surface}");
        });
        Check.That(over.Y < Y - 20, $"over it: {over.Y}");
        foreach (var off in new[] { 0.0, 7 })
        {
            var stopped = Drive(650, Y + off, Math.PI, 15, 5);
            Check.That(stopped.X > End && stopped.Z < 0.5, $"at the abutment: {stopped.X} {stopped.Z}");
        }
        var under = Drive(650, 410, Math.PI / 2, 15, 6);
        Check.That(under.Y > 530 && under.Z < 0.1, $"under the viaduct: {under.Y} {under.Z}");
    }

    [Test]
    public static void ALowerStreetKeepsItsLanes()
    {
        var world = World();
        // the foot of the bank reaches over the lanes of the street beside it
        for (var x = 405.0; x < 475; x += 5)
            foreach (var y in new[] { Y + 9.5, Y + 12, Y + 14.5 })
                Check.That(world.GroundHeight(x, y, 0) < 0.05 && world.GroundHeight(x, y) < 0.05, $"street at {x} {y}: {world.GroundHeight(x, y, 0)}");
        Check.That(Math.Abs(world.GroundHeight(550, Y + Half + 3.5, 2) - (High - 2.5)) < 0.1, "the slope elsewhere");
    }

    [Test]
    public static void ARailwayBankIsGroundAndItsBridgeHasADeck()
    {
        var world = World();
        var top = Walk(world, 915, 430, 0, -1, 0, 5).Z;
        Check.That(Math.Abs(top - High) < 0.2, $"up on the track: {top}");
        Check.That(Walk(world, 900, 450, High + 0.06, 0, 1, 33, b => Check.That(b.Z > High - 0.1, $"fell at {b.Y}: {b.Z}")).Y > 540, "over the bridge");
        Check.That(Walk(world, 860, Y, 0, 1, 0, 26, b => Check.That(b.Z < 0.05, $"{b.X} {b.Z}")).X > 930, "through under the track");
        Check.That(world.InBank(900, 440, 0) && !world.InBank(900, 500, 0), "bank and bridge");
    }

    // the Europaweg, whose bank one could walk into, and the railway south of the ring
    [Test]
    public static void NobodyGetsIntoARealBank()
    {
        var root = Check.World();
        var world = TerrainWorld.Open(root);
        var climbed = 0;
        foreach (var (x, y) in new[] { (3340.0, 1662.0), (3360, 1665), (3420, 1650), (-433, -1601), (-469, -1424), (-895, 1665) })
            for (var k = 0; k < 24; k++)
            {
                var angle = k * Math.Tau / 24;
                double fromX = x + Math.Cos(angle) * 35, fromY = y + Math.Sin(angle) * 35;
                var z = world.GroundHeight(fromX, fromY);
                if (!world.CanStand(fromX, fromY, z)) continue;
                var highest = z;
                Walk(world, fromX, fromY, z, -Math.Cos(angle), -Math.Sin(angle), 20, b =>
                {
                    highest = Math.Max(highest, b.Z);
                    Check.That(!world.InBank(b.X, b.Y, b.Z + 0.01), $"in the bank at {b.X:0.0} {b.Y:0.0} {b.Z:0.0}, towards {x} {y} from {k}");
                });
                if (highest > z + 3) climbed++;
            }
        Check.That(climbed > 25, $"only {climbed} walks went up");
    }

    // the cycle path of the Eikenlaan crossed a corner of a segment of the track: the bank lay over it
    [Test]
    public static void EveryWayUnderARealTrackIsOpen()
    {
        var world = TerrainWorld.Open(Check.World());
        foreach (var off in new[] { 0.0, 2, 4, 6, 8, 10 })
            Check.That(!world.InBank(-458.5 + off * 0.2, -1482 - off, 0), $"a bank over the path at {off}: {world.BankTop(-458.5 + off * 0.2, -1482 - off)}");
    }

    // the slope of one piece of the Europaweg came out from under the abutment at the end of the next
    [Test]
    public static void NoSlopeComesOutUnderARealViaduct()
    {
        var world = TerrainWorld.Open(Check.World());
        for (var t = 0.0; t <= 1; t += 0.1)
            for (var off = -5.0; off <= 5; off++)
            {
                double x = 3332.6 - 27 * t + off * 0.38, y = 1663.2 + 11 * t + off * 0.92;
                Check.That(world.BankTop(x, y) is null, $"a bank of {world.BankTop(x, y)} under the deck at {x:0.0} {y:0.0}");
            }
        var body = Walk(world, 3318, 1669, 0, 15.6, -6.2, 10);
        Check.That(body.Z < 0.5 && body.X < 3334, $"past the abutment: {body.X} {body.Y} {body.Z}");
    }
}
