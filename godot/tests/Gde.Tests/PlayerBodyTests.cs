using Gde.Interiors;
using Gde.Combat;
using Gde.Core;
using Gde.Moves;
using Gde.Pedestrians;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class PlayerBodyTests
{
    private const double Tick = 1.0 / 30, East = Math.PI / 2, West = -Math.PI / 2;
    private static readonly PlayerId One = new(1);

    private static Point[] Rect(double x0, double y0, double x1, double y1) => [new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1)];

    private static Table Rows(params (string Key, object? Value)[][] rows)
    {
        var table = new Table(rows.Length);
        for (var r = 0; r < rows.Length; r++)
            foreach (var (key, value) in rows[r])
            {
                if (!table.Columns.TryGetValue(key, out var column)) table.Columns[key] = column = new object?[rows.Length];
                column[r] = value;
            }
        return table;
    }

    // a canal at x 500..540 with a quay to the west and grass to the east, a bridge at y 500, a viaduct at x 800
    private static TerrainWorld Ground()
    {
        var tables = new Dictionary<int, Table>
        {
            [TerrainTile.Water] = Rows([("pts", Rect(500, 100, 540, 900)), ("kind", "kanaal"), ("dp", 4.5), ("lv", -2.3)]),
            [TerrainTile.Green] = Rows([("pts", Rect(540, 100, 690, 900)), ("kind", "grass")]),
            [TerrainTile.Roads] = Rows(
                [("pts", new Point[] { new(400, 500), new(650, 500) }), ("width", 6.0), ("gid", 1.0), ("surf", "asphalt")],
                [("pts", new Point[] { new(800, 300), new(800, 400), new(800, 500), new(800, 600) }), ("width", 6.0), ("gid", 2.0), ("surf", "sett")]),
            [TerrainTile.Heights] = Rows([("gid", 2.0), ("z", new double[] { 0, 6, 6, 0 }), ("st", new double[] { 2, 1, 2 })]),
            [TerrainTile.Buildings] = Rows([("pts", Rect(400, 200, 440, 240)), ("hm", 8.0)]),
        };
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, tables));
        return world;
    }

    /// <summary>Over the built world of GDE_BAKED: a walker who goes at the church door gets close enough to be let in.</summary>
    [Test]
    public static void TheChurchDoorCanBeReachedOnFoot()
    {
        var directory = Environment.GetEnvironmentVariable("GDE_BAKED") is { Length: > 0 } dir ? dir : throw new Skip("GDE_BAKED not set");
        // the front door of the church by the start, and the way out of it
        const double x = -24.5, y = -44.0, nx = 0.53, ny = 0.85;
        var world = TerrainWorld.Open(directory);
        var body = new WalkerBody(world, new Stance());
        body.Place(x + nx * 4, y + ny * 4, world.GroundHeight(x + nx * 4, y + ny * 4));
        Run(body, 6, Math.Atan2(-nx, -ny));
        var out_ = (body.X - x) * nx + (body.Y - y) * ny;
        Check.That(out_ < InteriorPlan.DoorStep - 0.1, $"stopped {out_:0.00} m in front of the door");
    }

    private static WalkerBody Body(double x, double y, double z = 0)
    {
        var body = new WalkerBody(Ground(), new Stance());
        body.Place(x, y, z);
        return body;
    }

    /// <summary>Walks for a while and returns the hardest landing on the way.</summary>
    private static double Run(WalkerBody body, double seconds, double angle, double pace = 2.4, bool jump = false, IReadOnlyList<Vehicle>? vehicles = null)
    {
        var hardest = 0.0;
        for (var i = 0; i < seconds / Tick; i++)
            hardest = Math.Max(hardest, body.Step(Tick, new WalkInput(angle, pace, false, false, jump && i == 0, false), vehicles ?? []));
        return hardest;
    }

    [Test]
    public static void BodyFallsIntoDeepWaterAndSwims()
    {
        var body = Body(498, 300);
        var hurt = Run(body, 4, East);
        Check.Equal(WaterState.Swimming, body.Water, "in the canal");
        Check.That(body.Z == -2.3 && body.X > 502, $"at the surface, {body.X} {body.Z}");
        Check.Equal(0.0, hurt, "water takes the fall");
    }

    [Test]
    public static void SomebodyLetOutOfASunkCarSwims()
    {
        // under the surface, where VehicleSystem puts them when the car has gone down
        var body = Body(520, 300, -3.7);
        Run(body, 1, 0, pace: 0);
        Check.Equal(WaterState.Swimming, body.Water, "in the water");
        Check.That(Math.Abs(body.Z + 2.3) < 0.01, $"at the surface, {body.Z}");
        Check.That(body.Stance.Height < 0.01, $"not above it, {body.Stance.Height}");
    }

    [Test]
    public static void BodyClimbsOutAtTheQuayOnJump()
    {
        var body = Body(498, 300);
        Run(body, 3, East);
        Run(body, 4, West);
        Check.Equal(WaterState.Swimming, body.Water, "a quay is not walked up");
        Check.That(body.CanClimbOut, "within reach");
        Run(body, 1.5, West, 0, jump: true);
        Check.Equal(WaterState.Dry, body.Water);
        Check.That(body.X < 500 && body.Z == 0, $"on the quay, {body.X} {body.Z}");
    }

    [Test]
    public static void BodyWalksOutAtABank()
    {
        var body = Body(536, 300);
        body.Step(Tick, new WalkInput(East, 0, false, false, false, false), []);
        Run(body, 1, West, 0);
        Run(body, 6, East);
        Check.That(body.Water == WaterState.Dry && body.X >= 540, $"{body.Water} {body.X}");
    }

    [Test]
    public static void BodyStaysDryOnABridgeAndOutsideWalls()
    {
        var body = Body(495, 500);
        Run(body, 25, East);
        Check.That(body.Water == WaterState.Dry && body.X > 545, $"over the bridge, {body.Water} {body.X}");
        body.Place(395, 220, 0);
        Run(body, 6, East);
        Check.That(body.X < 400, "stopped by the wall");
    }

    [Test]
    public static void BodyFallsOffAViaductHard()
    {
        var body = Body(800, 450, 6);
        var hurt = Run(body, 4, East);
        Check.That(body.Z == 0 && !body.Stance.Airborne, "on the street");
        Check.That(hurt > 10 && hurt < 12, $"6 m down, {hurt}");
        Check.That(WalkerHazardSystem.FallDamage(hurt) > 10, "it hurts");
        Check.Equal(0.0, WalkerHazardSystem.FallDamage(Stance.JumpSpeed), "a jump does not");
    }

    [Test]
    public static void BodyClimbsOntoACarRoof()
    {
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), Ground(), null!);
        var car = vehicles.Spawn("mug", 453, 500);
        var body = Body(453 - car.Spec.Length / 2 - 0.6, 500);
        Run(body, 0.1, East, 0.1);
        Run(body, 1, East, 0, jump: true, vehicles.Vehicles);
        Check.That(body.OnRoof && body.Stance.Height == 1.5, $"on the roof, {body.Stance.Height}");
        Run(body, 3, East, vehicles: vehicles.Vehicles);
        Check.That(!body.OnRoof && body.Stance.Height == 0, "walked off it");
    }

    [Test]
    public static void BodyStepsDoNotAllocateAndRepeat()
    {
        var a = Body(498, 300);
        var b = Body(498, 300);
        Run(a, 5, East);
        Run(b, 5, East);
        Check.That(a.X == b.X && a.Z == b.Z, "same input, same place");
        var input = new WalkInput(West, 2.4, false, false, false, false);
        Check.Equal(0L, Check.Allocated(() => a.Step(Tick, input, Array.Empty<Vehicle>())), "swimming");
    }

    [Test]
    public static void StuckNetHintsAndFrees()
    {
        var net = new StuckNet();
        int hints = 0, freed = 0;
        for (var i = 0; i < 300; i++)
        {
            var (hint, free) = net.Step(Tick, true, true, 0, i > 200);
            hints += hint ? 1 : 0;
            freed += free ? 1 : 0;
        }
        Check.That(hints == 1 && freed == 1, $"{hints} {freed}");
        Check.That(!net.Step(Tick, true, false, 0, true).Free, "without throttle nobody is stuck");
    }

    [Test]
    public static void BodyWalksAlongAVehicleNotThroughIt()
    {
        var body = Body(470, 300);
        // a car across the way, its side to the west
        Solid[] car = [new(475, 300, Math.PI / 2, 2, 1, 0, 1.6)];
        for (var i = 0; i < 5 * 30; i++) body.Step(Tick, new WalkInput(East, 2.4, false, false, false, false), [], car);
        Check.That(body.X is > 473 and < 473.71, $"against its side, {body.X}");
        // it stops on top of somebody standing
        body.Place(475.5, 300, 0);
        body.Step(Tick, new WalkInput(East, 0, false, false, false, false), [], car);
        Check.That(body.X >= 476.29, $"stepped out of it, {body.X}");
    }

    [Test]
    public static void HazardsHurtALongSwimAndAHardLanding()
    {
        var ground = Ground();
        var sim = new Simulation(3);
        sim.Add(new WalkerHazardSystem(ground, new VehicleSystem(VehicleTests.Catalog(), ground, null!)));
        sim.Join(One, "speler1");
        sim.Enqueue(new MoveCommand(One, new WorldPos(520, 300, -2.3), 0));
        int splashes = 0, tired = 0;
        for (var i = 0; i < 160 * 30; i++)
        {
            sim.Step();
            foreach (var e in sim.LastEvents)
                if (e is PlayerSwimming swim) _ = swim.Exhausted ? tired++ : splashes++;
        }
        Check.That(splashes == 1 && tired == 1, $"one splash and tired once after 150 s, {splashes} {tired}");
        sim.Enqueue(new MoveCommand(One, new WorldPos(450, 300), 0));
        var left = 0;
        for (var i = 0; i < 2; i++)
        {
            sim.Step();
            left += sim.LastEvents.OfType<PlayerLeftWater>().Count();
        }
        Check.Equal(1, left, "out again");
        sim.Enqueue(new HardLanding(One, 11));
        sim.Step();
        Check.That(sim.LastEvents.OfType<DamagePlayer>().Any(d => d.Kind == DamageKind.Fall && Math.Abs(d.Amount - 22.5) < 0.01), "fall damage");
    }

    [Test]
    public static void HazardsSetAWedgedVehicleOnTheRoad()
    {
        var ground = Ground();
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), ground, null!);
        var sim = new Simulation(3);
        sim.Add(new WalkerHazardSystem(ground, vehicles));
        sim.Join(One, "speler1");
        var car = vehicles.Spawn("mug", 450, 520);
        car.Occupants[0] = One;
        sim.Enqueue(new FreeVehicle(One));
        sim.Step();
        Check.That(Math.Abs(car.Y - 500) < 0.01 && car.Speed == 0, $"on the road, {car.X} {car.Y}");
    }

    private static (Simulation Sim, PedestrianSystem Walkers, Vehicle Car, PedestrianView Target) Street(string id, double speed)
    {
        var graph = new NavGraph();
        for (var x = 0; x < 10; x++)
        {
            NavNode a = new(5000 + x * 40, 5000), b = new(5040 + x * 40, 5000);
            graph.AddEdge(a, b, 40, 8, Access.Foot);
            graph.AddEdge(b, a, 40, 8, Access.Foot, againstOneWay: true);
        }
        var sim = new Simulation(7);
        var walkers = new PedestrianSystem(new WalkNetwork(graph), new PedestrianEnvironment(), new PedestrianConfig { Vignettes = false });
        sim.Add(walkers);
        sim.Join(One, "speler1");
        sim.Enqueue(new MoveCommand(One, new WorldPos(5200, 5000), 0));
        for (var i = 0; i < 90; i++) sim.Step();
        var views = new PedestrianView[300];
        var count = walkers.CopyTo(views, sim.TickCount);
        Check.That(count > 0, "somebody is out");
        var target = views[0];
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new TerrainWorld(), null!);
        sim.Add(new RunOverSystem(walkers, vehicles));
        var car = vehicles.Spawn(id, target.X - 1, target.Y);
        car.Occupants[0] = One;
        car.Speed = speed;
        return (sim, walkers, car, target);
    }

    private static (List<PedestrianRunOver> Hits, List<IEvent> Crimes) Drive(Simulation sim)
    {
        List<PedestrianRunOver> hits = [];
        List<IEvent> crimes = [];
        for (var i = 0; i < 4; i++)
        {
            sim.Step();
            hits.AddRange(sim.LastEvents.OfType<PedestrianRunOver>());
            crimes.AddRange(sim.LastEvents.Where(e => e is CrimeCommitted or Gde.Police.PoliceOffence));
        }
        return (hits, crimes);
    }

    [Test]
    public static void RunOverFollowsTheSpeedRules()
    {
        var (sim, walkers, _, target) = Street("mug", 3);
        Check.Equal(0, Drive(sim).Hits.Count, "slower than 4 m/s only pushes");

        (sim, walkers, var car, target) = Street("mug", 5);
        var (hits, crimes) = Drive(sim);
        Check.That(hits.Any(h => h.Target == target.Id && !h.Dead), "floored");
        Check.That(!walkers.IsDead(target.Id) && car.Speed < 5, "survives, the car slows");
        Check.That(crimes.Count == hits.Count && crimes.All(c => c is Gde.Police.PoliceOffence { Kind: Gde.Police.Offence.PedHit } o && o.Player == One), "one report a walker: pedestrian hit");

        (sim, walkers, _, target) = Street("mug", 12);
        (hits, crimes) = Drive(sim);
        Check.That(hits.Any(h => h.Target == target.Id && h.Dead) && walkers.IsDead(target.Id), "a fast car kills");
        Check.That(crimes.Count == hits.Count && crimes.All(c => c is Gde.Police.PoliceOffence { Kind: Gde.Police.Offence.PedKill }), "one report a walker: pedestrian killed");
        for (var i = 0; i < 21 * 30; i++) sim.Step();
        var views = new PedestrianView[300];
        var count = walkers.CopyTo(views, sim.TickCount);
        Check.That(views.Take(count).All(v => v.Id != target.Id), "nothing lasting: gone after twenty seconds");
    }

    [Test]
    public static void RunOverOnABikeIsNoCrime()
    {
        var (sim, _, _, target) = Street("omafiets", 5);
        var (hits, crimes) = Drive(sim);
        Check.That(hits.Any(h => h.Target == target.Id && h.Light && !h.Dead), "a knock");
        Check.Equal(0, crimes.Count);
    }
}
