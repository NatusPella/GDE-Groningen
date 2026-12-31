using System.Reflection;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Tests;

public static class VehicleTests
{
    internal sealed class TestWorld : IVehicleWorld
    {
        public readonly List<Obstacle> Walls = [];
        public double WaterFromX = double.PositiveInfinity, Price;
        public bool AllWater, AllRunway;
        /// <summary>Lowered arms of level crossings; a snapped one is taken out.</summary>
        public readonly List<Obstacle> Arms = [];
        public int Snapped;

        public int Booms(double x, double y, double radius, Span<Obstacle> found, Span<int> arms)
        {
            var n = 0;
            for (var i = 0; i < Arms.Count && n < found.Length; i++) (arms[n], found[n++]) = (i, Arms[i]);
            return n;
        }

        public void SnapBoom(int arm)
        {
            Arms.RemoveAt(arm);
            Snapped++;
        }

        public int Obstacles(double x, double y, double radius, Span<Obstacle> found)
        {
            var n = 0;
            for (var i = 0; i < Walls.Count && n < found.Length; i++) found[n++] = Walls[i];
            return n;
        }

        public Surface SurfaceAt(double x, double y) =>
            AllRunway ? Surface.Runway : AllWater || x > WaterFromX ? Surface.OpenWater : Surface.Road;

        public double FuelPrice(double x, double y) => Price;
    }

    private sealed class Wallet : IWallet
    {
        public long Money = 1000;
        public long Balance(PlayerId player) => Money;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (amount > Money) return false;
            Money -= amount;
            return true;
        }
    }

    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        return dir.FullName;
    }

    internal static VehicleCatalog Catalog() => VehicleCatalog.Parse(File.ReadAllText(Path.Combine(Root(), "data-src/vehicles/vehicles.json")));

    /// <summary>A retired parked car is used again: nothing of the old one may show, whatever fields a vehicle gets later.</summary>
    [Test]
    public static void AReusedVehicleIsAsNew()
    {
        const BindingFlags All = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
        var (_, vehicles) = New();
        var (_, others) = New();
        var old = vehicles.Spawn("mug", 0, 0);
        foreach (var field in typeof(Vehicle).GetFields(All))
        {
            var type = Nullable.GetUnderlyingType(field.FieldType) ?? field.FieldType;
            if (type == typeof(bool)) field.SetValue(old, !(bool)(field.GetValue(old) ?? false));
            else if (type == typeof(double)) field.SetValue(old, 7.5);
            else if (type == typeof(float)) field.SetValue(old, 2.5f);
            else if (type == typeof(int)) field.SetValue(old, 7);
            else if (type == typeof(byte)) field.SetValue(old, (byte)3);
            else if (type.IsEnum) field.SetValue(old, Enum.GetValues(type).GetValue(1));
            else if (type == typeof(PlayerId)) field.SetValue(old, Two);
            else if (type == typeof(EntityId) && !field.Name.Contains("<Id>")) field.SetValue(old, new EntityId(999));
            else if (type == typeof(DriveBoost)) field.SetValue(old, new DriveBoost(2, 2, 2, 2, true));
            else if (type == typeof(DriveInput)) field.SetValue(old, new DriveInput { Throttle = 1, Horn = true });
            else if (type == typeof(AirFault)) field.SetValue(old, new AirFault { PowerLoss = 1 });
            else if (type == typeof(VehicleDents)) field.SetValue(old, new VehicleDents { Front = 2 });
            else if (type == typeof(BikeTricks)) field.SetValue(old, new BikeTricks { Pitch = 1 });
            else Check.That(type == typeof(EntityId) || type == typeof(VehicleSpec) || type == typeof(PlayerId?[]), $"no other value for {field.Name}");
        }
        old.Occupants[0] = Two;
        typeof(VehicleSystem).GetMethod("Retire", All)!.Invoke(vehicles, [old.Id]);
        var again = vehicles.Spawn("mug", 3, 4, 1, foreign: true);
        others.Spawn("mug", 0, 0);
        var fresh = others.Spawn("mug", 3, 4, 1, foreign: true);
        Check.That(ReferenceEquals(old, again), "not used again");
        foreach (var field in typeof(Vehicle).GetFields(All))
        {
            var (expected, actual) = (field.GetValue(fresh), field.GetValue(again));
            if (expected is PlayerId?[] seats) Check.That(seats.SequenceEqual((PlayerId?[])actual!), "occupants");
            else Check.That(Equals(expected, actual), $"{field.Name}: {actual} instead of {expected}");
        }
    }

    [Test]
    public static void GunfireWrecksAVehicle()
    {
        var (sim, vehicles) = New();
        var v = vehicles.Spawn("mug", 0, 0);
        var whole = v.Health;
        sim.Publish(new Gde.Combat.VehicleStruck(One, v.Id, 5));
        sim.Step();
        Check.Equal(whole - 5, v.Health);
        sim.Publish(new Gde.Combat.VehicleStruck(One, v.Id, 10_000));
        sim.Step();
        Check.That(v.Wrecked, "not wrecked");
    }

    // passive mode covers property: what others shoot or blow up leaves a guarded vehicle as it is
    [Test]
    public static void AGuardedVehicleIsNotShotOrBlownUp()
    {
        var (sim, vehicles) = New();
        var v = vehicles.Spawn("mug", 0, 0);
        var whole = v.Health;
        var other = new PlayerId(2);
        vehicles.Guarded = (attacker, _) => attacker == other;
        sim.Publish(new Gde.Combat.VehicleStruck(other, v.Id, 10_000));
        sim.Publish(new Gde.Combat.Explosion(other, new WorldPos(0, 0), true));
        sim.Step();
        Check.Equal(whole, v.Health);
        sim.Publish(new Gde.Combat.VehicleStruck(One, v.Id, 5));
        sim.Step();
        Check.Equal(whole - 5, v.Health);
    }

    private static (Simulation Sim, VehicleSystem Vehicles) New(TestWorld? world = null, IWallet? wallet = null)
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(Catalog(), world ?? new TestWorld(), wallet);
        sim.Add(vehicles);
        sim.Join(One, "een");
        return (sim, vehicles);
    }

    private static Vehicle Drive(Simulation sim, VehicleSystem vehicles, string id, double x = 0)
    {
        var v = vehicles.Spawn(id, x, 0);
        sim.Find(One)!.Position = new WorldPos(x, 0);
        sim.Enqueue(new EnterVehicle(One, v.Id));
        sim.Step();
        Check.Equal((PlayerId?)One, v.Driver, id);
        return v;
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < seconds / Simulation.TickSeconds; i++) sim.Step();
    }

    [Test]
    public static void ACrossingArmStopsASlowCarAndSnapsOffAFastOne()
    {
        foreach (var (speed, snaps) in ((double, int)[])[(6, 0), (16, 1)])
        {
            var world = new TestWorld();
            world.Arms.Add(new Obstacle(12, -4, 12, 4, 0.05));
            var (sim, vehicles) = New(world);
            var car = Drive(sim, vehicles, "mug");
            car.Speed = speed;
            sim.Enqueue(new DriveCommand(One, Throttle: 1));
            Run(sim, 3);
            Check.Equal(snaps, world.Snapped, $"snapped at {speed}");
            Check.That(snaps == 1 ? car.X > 12 : car.X < 12, $"at {speed} the car is at x={car.X:0.0}");
        }
    }

    [Test]
    public static void EveryFamilyHasAModelAndEveryModelADutchName()
    {
        var catalog = Catalog();
        foreach (var family in Enum.GetValues<VehicleFamily>())
            Check.That(catalog.All.Any(s => s.Family == family), $"no {family}");
        var text = JsonNode.Parse(File.ReadAllText(Path.Combine(Root(), "text/vehicles.nl.json")))!.AsObject();
        foreach (var spec in catalog.All) Check.That(text.ContainsKey(spec.Name.Id), "no name for " + spec.Id);
    }

    [Test]
    public static void EveryModelReachesItsTopSpeed()
    {
        foreach (var spec in Catalog().All.Where(s => s.Family is not (VehicleFamily.Trailer or VehicleFamily.Helicopter)))
        {
            var (sim, vehicles) = New(new TestWorld { AllWater = spec.Family == VehicleFamily.Boat, AllRunway = spec.Family == VehicleFamily.Plane });
            var v = Drive(sim, vehicles, spec.Id);
            sim.Enqueue(new DriveCommand(One, Throttle: 1, Assist: false));
            var fastest = 0.0;
            for (var i = 0; i < 3600; i++)
            {
                v.Fuel = spec.TankLitres;
                sim.Step();
                fastest = Math.Max(fastest, v.Speed);
            }
            var top = spec.Family == VehicleFamily.Plane ? 58 : spec.TopSpeed * 0.93;
            Check.That(fastest >= top && fastest <= spec.TopSpeed + 1e-6, $"{spec.Id}: {fastest:0.0} of {spec.TopSpeed}");
        }
    }

    [Test]
    public static void CarBrakesFromHundredInTheExpectedDistance()
    {
        var (sim, vehicles) = New();
        var v = Drive(sim, vehicles, "statig");
        v.Speed = 27.8;
        var start = v.X;
        sim.Enqueue(new DriveCommand(One, Throttle: -1));
        for (var i = 0; i < 600 && v.Speed > 0; i++) sim.Step();
        var distance = v.X - start;
        var ideal = 27.8 * 27.8 / (2 * v.Spec.Brake);
        Check.That(distance > ideal && distance < ideal * 1.3, $"{distance:0.0} m, ideal {ideal:0.0}");
    }

    [Test]
    public static void TurningCircleFollowsTheRegisterAndWidensWithSpeed()
    {
        static double Diameter(string id, double speed)
        {
            var (sim, vehicles) = New();
            var v = Drive(sim, vehicles, id);
            v.Speed = speed;
            v.Steer = 1;
            sim.Enqueue(new DriveCommand(One, Steer: 1));
            double min = 0, max = 0;
            for (var i = 0; i < 900; i++)
            {
                v.Speed = speed;
                sim.Step();
                (min, max) = (Math.Min(min, v.Y), Math.Max(max, v.Y));
            }
            return max - min;
        }
        var radius = Catalog()["statig"].TurnRadius;
        var slow = Diameter("statig", 4);
        Check.That(Math.Abs(slow - 2 * radius) < 0.4, $"slow {slow:0.0}, expected {2 * radius:0.0}");
        Check.That(Diameter("statig", 30) > slow * 3, "no wider at speed");
        Check.That(Diameter("stadsbus", 4) > slow, "a bus turns wider than a car");
    }

    [Test]
    public static void TwoPlayersShareOneVehicle()
    {
        var (sim, vehicles) = New();
        var v = Drive(sim, vehicles, "mug");
        sim.Join(Two, "twee").Position = new WorldPos(0, 2);
        sim.Enqueue(new EnterVehicle(Two, v.Id));
        sim.Step();
        Check.Equal(1, v.SeatOf(Two));
        sim.Enqueue(new DriveCommand(Two, Throttle: -1));
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 2);
        Check.That(v.X > 5, "driver did not move the car");
        Check.Equal(v.SeatPosition(1), sim.Find(Two)!.Position);

        // the driver drops out: the passenger takes over, a late joiner fills the free seat
        sim.Leave(One);
        sim.Step();
        sim.Step();
        Check.Equal((PlayerId?)null, v.Driver);
        sim.Enqueue(new SwitchSeat(Two, 0));
        sim.Enqueue(new DriveCommand(Two, Brake: 1));
        Run(sim, 4);
        Check.Equal((PlayerId?)Two, v.Driver);
        Check.Equal(0.0, v.Speed);
        sim.Enqueue(new ExitVehicle(Two));
        sim.Step();
        Check.That(v.SeatOf(Two) < 0 && sim.Find(Two)!.Position.DistanceTo(v.Position) > v.Spec.Radius, "not outside");
    }

    [Test]
    public static void GettingOutTakesTheFreeSideNotTheWall()
    {
        var world = new TestWorld();
        var (sim, vehicles) = New(world);
        var v = Drive(sim, vehicles, "mug");
        // a wall close along the left (north, the car faces east): nearer than the spot beside that door
        world.Walls.Add(new Obstacle(-10, v.Spec.Radius + 0.2, 10, v.Spec.Radius + 0.2));
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        var at = sim.Find(One)!.Position;
        Check.That(v.SeatOf(One) < 0 && at.Y < -v.Spec.Radius, $"not on the free side: {at.X} {at.Y}");
    }

    [Test]
    public static void GettingOutNeverLandsInAnotherVehicle()
    {
        var (sim, vehicles) = New();
        var v = Drive(sim, vehicles, "mug");
        var side = v.Spec.Radius * 2 + 0.3;
        var left = vehicles.Spawn("mug", 0, side);
        var right = vehicles.Spawn("mug", 0, -side);
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        var at = sim.Find(One)!.Position;
        Check.That(v.SeatOf(One) < 0 && Math.Abs(at.X) > v.Spec.Length / 2 && Math.Abs(at.Y) < 0.1,
            $"behind or in front, not in {left.Y} or {right.Y}: {at.X} {at.Y}");
    }

    [Test]
    public static void ALateMoveFromTheSeatDoesNotUndoGettingOut()
    {
        var (sim, vehicles) = New();
        var v = Drive(sim, vehicles, "mug");
        var seat = sim.Find(One)!.Position;
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        var spot = sim.Find(One)!.Position;
        // a guest that has not heard of it yet
        sim.Enqueue(new MoveCommand(One, seat, 0));
        sim.Step();
        Check.Equal(spot, sim.Find(One)!.Position);
        sim.Enqueue(new MoveCommand(One, new WorldPos(v.X, v.Y + 4), 0));
        sim.Step();
        Check.Equal(new WorldPos(v.X, v.Y + 4), sim.Find(One)!.Position);
    }

    [Test]
    public static void NoEnteringFromAfarAndNoLeavingAtSpeed()
    {
        var (sim, vehicles) = New();
        var far = vehicles.Spawn("mug", 100, 0);
        sim.Enqueue(new EnterVehicle(One, far.Id));
        sim.Step();
        Check.Equal((PlayerId?)null, far.Driver);
        var v = Drive(sim, vehicles, "mug");
        v.Speed = 20;
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        Check.Equal((PlayerId?)One, v.Driver);
    }

    [Test]
    public static void OnlyACrashIntoAPoliceCarCountsAsOne()
    {
        int Reports(string id)
        {
            var (sim, vehicles) = New();
            var v = Drive(sim, vehicles, "mug");
            vehicles.Spawn(id, v.X + 8, v.Y);
            var reports = 0;
            v.Speed = 12;
            for (var i = 0; i < 60; i++)
            {
                sim.Step();
                reports += sim.LastEvents.OfType<Gde.Police.PoliceOffence>().Count(o => o.Player == One && o.Kind == Gde.Police.Offence.CopBump);
            }
            return reports;
        }

        Check.That(Reports("politie") > 0, "the police car");
        Check.Equal(0, Reports("mug"), "another car");
    }

    [Test]
    public static void TakingSomebodyElsesCarIsTheft()
    {
        var (sim, vehicles) = New();
        var v = vehicles.Spawn("mug", 0, 0, foreign: true);
        sim.Enqueue(new EnterVehicle(One, v.Id));
        sim.Step();
        Check.That(sim.LastEvents.OfType<CrimeCommitted>().Any(c => c.Player == One && c.Kind == CrimeKind.Theft), "no theft");
    }

    [Test]
    public static void AWallStopsAFastCarAndRepeatedCrashesBlowItUp()
    {
        var world = new TestWorld();
        world.Walls.Add(new Obstacle(50, -20, 50, 20));
        var (sim, vehicles) = New(world);
        var v = Drive(sim, vehicles, "raket");
        v.Speed = 60;
        for (var i = 0; i < 60; i++)
        {
            sim.Step();
            Check.That(v.X < 50, "went through the wall");
        }
        Check.That(v.Health < 100, "no damage");
        for (var i = 0; i < 40 && !v.Disabled; i++)
        {
            (v.X, v.Heading, v.Speed, v.Spin) = (45, 0, 30, 0);
            Run(sim, 0.5);
        }
        Check.That(v.Disabled, "still healthy");
        Run(sim, 12);
        Check.That(v.Wrecked, "did not explode");
    }

    [Test]
    public static void VehiclesPushEachOther()
    {
        var (sim, vehicles) = New();
        var v = Drive(sim, vehicles, "statig");
        var parked = vehicles.Spawn("mug", 15, 0);
        v.Speed = 15;
        Run(sim, 2);
        Check.That(parked.X > 16, "parked car did not move");
        Check.That(v.X < parked.X - 3, "drove through");
        Check.That(parked.Health < 100, "no damage");
    }

    [Test]
    public static void BoatStaysOnTheWaterAndACarGoingFastSinks()
    {
        var world = new TestWorld { WaterFromX = 20 };
        var (sim, vehicles) = New(world);
        var v = Drive(sim, vehicles, "statig");
        v.Speed = 5;
        sim.Enqueue(new DriveCommand(One, Throttle: 0.2));
        Run(sim, 8);
        Check.That(!v.Wrecked && v.X < 20, "a slow car stays on the quay");
        v.X = 0;
        v.Speed = 30;
        Run(sim, 2);
        Check.That(v.Wrecked, "did not sink");

        var boat = vehicles.Spawn("sloep", 30, 0, Math.PI);
        sim.Join(Two, "twee").Position = new WorldPos(30, 0);
        sim.Enqueue(new EnterVehicle(Two, boat.Id));
        sim.Enqueue(new DriveCommand(Two, Throttle: 1));
        Run(sim, 10);
        Check.That(boat.X > 20, "boat went ashore");
    }

    [Test]
    public static void ACarOverTheEdgeFallsFloatsAndSinks()
    {
        var (sim, vehicles) = New(new TestWorld { WaterFromX = 5 });
        var v = Drive(sim, vehicles, "statig");
        v.Speed = 25;
        var splashed = false;
        for (var i = 0; i < 90 && !splashed; i++)
        {
            sim.Step();
            splashed = sim.LastEvents.OfType<PlayerPlunged>().Any(p => p.Player == One);
        }
        Check.That(splashed && v.Sink == SinkPhase.Floating && v.Wrecked, "no splash");
        Check.That(v.Z < -2.3 && v.Z > -3.2, $"floats at the water, not on it at street height: {v.Z}");
        Check.Equal((PlayerId?)One, v.Driver, "still inside while it floats");
        Run(sim, 6);
        Check.Equal(SinkPhase.Sunk, v.Sink);
        Check.That(v.Z < -4.5, $"not under: {v.Z}");
        Check.Equal((PlayerId?)null, v.Driver);
        Check.Equal(-2.3, sim.Find(One)!.Position.Height, "let out at the surface");
        sim.Enqueue(new EnterVehicle(One, v.Id));
        sim.Step();
        Check.Equal((PlayerId?)null, v.Driver, "a sunk car cannot be entered");
    }

    [Test]
    public static void TheExitKeyGetsOutOfASinkingCarAndABikeLetsGoAtOnce()
    {
        var (sim, vehicles) = New(new TestWorld { WaterFromX = 5 });
        var v = Drive(sim, vehicles, "statig");
        v.Speed = 25;
        Run(sim, 1.5);
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        Check.Equal((PlayerId?)null, v.Driver, "still inside");
        Check.Equal(-2.3, sim.Find(One)!.Position.Height, "into the water, not onto it at street height");
        var saved = sim.Save();
        sim.Load(saved);
        Check.That(vehicles.Vehicles[0].Sink != SinkPhase.None, "sinking was not saved");

        var (other, bikes) = New(new TestWorld { WaterFromX = 5 });
        var bike = Drive(other, bikes, bikes.Catalog.All.First(s => s.TwoWheeled).Id);
        bike.Speed = 15;
        Run(other, 2);
        Check.That(bike.Sink != SinkPhase.None, "bike stayed dry");
        Check.Equal((PlayerId?)null, bike.Driver, "stayed on the bike");
    }

    [Test]
    public static void DieselRunsOutAndIsBoughtBack()
    {
        var world = new TestWorld { Price = 2 };
        var wallet = new Wallet();
        var (sim, vehicles) = New(world, wallet);
        var v = Drive(sim, vehicles, "trekker-klein");
        v.Fuel = 0.2;
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 10);
        Check.Equal(0.0, v.Fuel);
        Run(sim, 10);
        Check.Equal(0.0, v.Speed);
        sim.Enqueue(new Refuel(One, 10));
        sim.Step();
        Check.That(v.Fuel > 9, "not filled");
        Check.Equal(980L, wallet.Money);
    }

    [Test]
    public static void TrailerFollowsAroundACorner()
    {
        var (sim, vehicles) = New();
        var v = Drive(sim, vehicles, "bakwagen");
        var trailer = vehicles.Spawn("zeiloplegger", -1.6 - (13.6 / 2 - 0.8), 0);
        sim.Enqueue(new ToggleTrailer(One));
        sim.Step();
        Check.Equal((EntityId?)trailer.Id, v.Towing);
        sim.Enqueue(new DriveCommand(One, Throttle: 0.5, Steer: 0.6));
        Run(sim, 6);
        Check.That(Math.Abs(trailer.Heading - v.Heading) > 0.1, "trailer is rigid");
        Check.That(trailer.Position.DistanceTo(v.Position) < 9, "trailer got lost");
        sim.Enqueue(new DriveCommand(One, Brake: 1));
        Run(sim, 5);
        sim.Enqueue(new ToggleTrailer(One));
        sim.Step();
        Check.Equal((EntityId?)null, v.Towing);
    }

    [Test]
    public static void HelicopterClimbsFliesAndLands()
    {
        var (sim, vehicles) = New();
        var v = Drive(sim, vehicles, "wiekenwubbo");
        sim.Enqueue(new DriveCommand(One, Pitch: 1));
        Run(sim, 8);
        Check.That(v.Z > 30, $"height {v.Z:0}");
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        Check.Equal((PlayerId?)One, v.Driver);
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 8);
        Check.That(v.Speed > 28, $"speed {v.Speed:0}");
        sim.Enqueue(new DriveCommand(One, Pitch: -1));
        Run(sim, 40);
        Check.That(v.OnGround && !v.Wrecked && v.Health == 100, "no soft landing");
    }

    [Test]
    public static void PlaneTakesOffAndRelaxedModeNeverCrashes()
    {
        var (sim, vehicles) = New();
        var v = Drive(sim, vehicles, "kist");
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 15);
        Check.That(!v.OnGround && v.Z > 10, "did not take off");
        sim.Enqueue(new DriveCommand(One, Pitch: -1));
        Run(sim, 60);
        Check.That(!v.Wrecked && !v.Disabled, "crashed with assist");
        sim.Enqueue(new DriveCommand(One, Pitch: -1, Assist: false));
        Run(sim, 30);
        Check.That(v.Disabled || v.Wrecked, "no crash without assist");
    }

    [Test]
    public static void CrosswindCarriesAFlyingPlaneSidewaysButNotInRelaxedMode()
    {
        (double X, double Y) Fly(bool assist, double windX, double windY)
        {
            var (sim, vehicles) = New(new TestWorld { AllRunway = true });
            vehicles.Wind = (_, _) => (windX, windY);
            var v = Drive(sim, vehicles, "kist");
            sim.Enqueue(new DriveCommand(One, Throttle: 1, Assist: true));
            Run(sim, 15);
            sim.Enqueue(new DriveCommand(One, Throttle: 1, Assist: assist));
            var (x, y) = (v.X, v.Y);
            Run(sim, 4);
            return (v.X - x, v.Y - y);
        }

        var still = Fly(false, 0, 0);
        var length = Math.Sqrt(still.X * still.X + still.Y * still.Y);
        var (ax, ay) = (still.X / length, still.Y / length);
        // 2 m/s straight across: after 4 s about 4 m beside the still air track
        var across = Fly(false, -ay * 2, ax * 2);
        var side = (across.Y - still.Y) * ax - (across.X - still.X) * ay;
        Check.That(side > 3 && side < 5, $"sideways {side:0.0} m");
        var tail = Fly(false, ax * 2, ay * 2);
        Check.That(Math.Abs(tail.X - still.X) + Math.Abs(tail.Y - still.Y) < 0.5, "a tail wind changes nothing");
        Check.Equal(Fly(true, -ay * 2, ax * 2), Fly(true, 0, 0));
        Check.Equal(across, Fly(false, -ay * 2, ax * 2));
    }

    [Test]
    public static void SaveAndLoadContinueIdentically()
    {
        var (a, vehiclesA) = New();
        var v = Drive(a, vehiclesA, "raket");
        a.Enqueue(new DriveCommand(One, Throttle: 1, Steer: 0.4));
        Run(a, 3);
        var (b, vehiclesB) = New();
        b.Load((JsonObject)JsonNode.Parse(a.Save().ToJsonString())!);
        var w = vehiclesB.Find(v.Id)!;
        Check.Equal(v.Position, w.Position);
        Check.Equal(v.Speed, w.Speed);
        Check.Equal((PlayerId?)One, w.Driver);
        b.Join(One, "een");
        foreach (var sim in new[] { a, b })
        {
            sim.Enqueue(new DriveCommand(One, Throttle: 1, Steer: -0.4));
            Run(sim, 2);
        }
        Check.Equal(v.Position, w.Position);
        Check.Equal(v.Heading, w.Heading);
    }

    [Test]
    public static void DrivingDoesNotAllocate()
    {
        var world = new TestWorld { AllRunway = true };
        world.Walls.Add(Obstacle.Circle(1000, 1000, 1));
        var (sim, vehicles) = New(world);
        Drive(sim, vehicles, "bakwagen");
        vehicles.Spawn("mug", 50, 10);
        sim.Enqueue(new DriveCommand(One, Throttle: 1, Steer: 0.3));
        Run(sim, 2);
        Check.Equal(0L, Check.Allocated(() => sim.Step()));
    }

    [Test]
    public static void AJumpReachesSixtyCentimetresAndLands()
    {
        var stance = new Gde.Moves.Stance();
        Check.That(stance.Jump() && !stance.Jump(), "one jump at a time");
        double highest = 0;
        for (var i = 0; i < 60; i++)
        {
            stance.Step(1.0 / 60, true);
            highest = Math.Max(highest, stance.Height);
        }
        Check.That(highest is > 0.5 and < 0.7 && stance.Height == 0, $"top {highest}");
        Check.That(stance.Crouching && stance.Eye == Gde.Moves.Stance.CrouchEye, "crouches after landing");
    }

    [Test]
    public static void AManualBoxRunsOutInItsGearAndRefusesAnOverRevvingDownshift()
    {
        var (sim, vehicles) = New();
        sim.Join(One, "a");
        var v = vehicles.Spawn("mug", 0, 0);
        Sit(sim, One, v);
        sim.Enqueue(new SetGearbox(One, true));
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 15);
        Check.That(v.Gear == 1 && v.Speed < 0.2 * v.Spec.TopSpeed, $"first gear runs out, {v.Speed}");
        for (var gear = 2; gear <= 5; gear++)
        {
            sim.Enqueue(new ShiftGear(One, 1));
            Run(sim, 8);
        }
        Check.That(v.Gear == 5 && v.Speed > 0.8 * v.Spec.TopSpeed, $"top gear, {v.Speed}");
        sim.Enqueue(new ShiftGear(One, -1));
        sim.Enqueue(new ShiftGear(One, -1));
        sim.Enqueue(new ShiftGear(One, -1));
        Run(sim, 0.1);
        Check.That(v.Gear >= 3, $"no over-revving, gear {v.Gear}");
        sim.Enqueue(new SetGearbox(One, false));
        sim.Enqueue(new ToggleHighBeam(One));
        sim.Enqueue(new ToggleHazards(One));
        Run(sim, 0.1);
        Check.That(!v.Manual && v.HighBeam && v.Hazards, "lamps and automatic");
        sim.Enqueue(new ToggleIndicator(One, -1));
        Run(sim, 0.1);
        Check.Equal(-1, v.Indicator);
        sim.Enqueue(new ToggleIndicator(One, 1));
        Run(sim, 0.1);
        Check.Equal(1, v.Indicator, "the other side takes over");
        sim.Enqueue(new ToggleIndicator(One, 1));
        Run(sim, 0.1);
        Check.Equal(0, v.Indicator, "the same side again puts it off");
        var copy = New();
        copy.Vehicles.Load(vehicles.Save());
        Check.That(copy.Vehicles.Vehicles[0] is { HighBeam: true, Hazards: true }, "saved");
    }

    [Test]
    public static void NitroFillsOnNearMissesAndEmptiesOnShift()
    {
        var (sim, vehicles) = New();
        sim.Join(One, "a");
        var v = vehicles.Spawn("mug", 0, 0);
        Sit(sim, One, v);
        sim.Publish(new NearMiss(One, v.Id));
        sim.Publish(new NearMiss(One, v.Id));
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 4);
        Check.Equal(28.0, v.Nitro);
        sim.Enqueue(new DriveCommand(One, Throttle: 1, Sprint: true));
        Run(sim, 0.2);
        Check.That(v.Boosting && v.Nitro < 28, "fires");
        Run(sim, 2);
        Check.That(!v.Boosting && v.Nitro == 0, "empty");
    }

    [Test]
    public static void ASpikeStripFlattensATyreAndDisappears()
    {
        var (sim, vehicles) = New();
        sim.Join(One, "a");
        var v = vehicles.Spawn("mug", 0, 0);
        Sit(sim, One, v);
        sim.Publish(new SpikesDropped(new WorldPos(15, 0), 0));
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 5);
        Check.That(v.FlatTyre, "punctured");
        Run(sim, 60);
        Check.Equal(0, vehicles.Spikes.Count);
    }

    [Test]
    public static void SpeedHoldKeepsTheSpeedAndLetsGoOnTheBrake()
    {
        var hold = new SpeedHold();
        Check.That(!hold.Toggle(1) && hold.Toggle(10), "needs speed");
        Check.Equal(1.0, hold.Throttle(0, 0, 8));
        Check.Equal(0.0, hold.Throttle(0, 0, 11));
        hold.Throttle(1, 0, 14);
        Check.Equal(14.0, hold.Target);
        hold.Throttle(0, 1, 14);
        Check.That(!hold.On, "brake lets go");
    }

    private static void Sit(Simulation sim, PlayerId player, Vehicle v)
    {
        sim.Find(player)!.Position = v.Position;
        sim.Enqueue(new EnterVehicle(player, v.Id));
        sim.Step();
    }

    [Test]
    public static void ParkingRulesChargeAndFineAsTheMunicipalityDoes()
    {
        var hours = Enumerable.Repeat<int[]?>([9, 19], 7).ToArray();
        var zone = new Gde.Parking.Zone(270, 0, 0, 120, 0, false, hours);
        Check.Equal(135, Gde.Parking.ParkingRules.Cost(zone, 30));
        Check.Equal(Gde.Parking.Ticket.None, Gde.Parking.ParkingRules.Assess(Gde.Parking.BayGroup.Paid, zone, 2, 12, 30, 0, 100));
        Check.Equal(Gde.Parking.Ticket.ChargeLow, Gde.Parking.ParkingRules.Assess(Gde.Parking.BayGroup.Paid, zone, 2, 12, 70, 0, 100));
        Check.Equal(Gde.Parking.Ticket.None, Gde.Parking.ParkingRules.Assess(Gde.Parking.BayGroup.Paid, zone, 2, 12, 70, 200, 100));
        Check.Equal(Gde.Parking.Ticket.BlueZone, Gde.Parking.ParkingRules.Assess(Gde.Parking.BayGroup.Paid, zone, 2, 22, 130, 0, 100));
        Check.Equal(Gde.Parking.Ticket.Loading, Gde.Parking.ParkingRules.Assess(Gde.Parking.BayGroup.Loading, zone, 2, 22, 25, 0, 100));
        var map = Gde.Parking.ParkingMap.Load(Gde.World.SharedData.File(Path.Combine(Root(), ".."), "data", "parkeren_groningen.json.gz"));
        Check.That(map.Meters.Count > 100, "meters read");
        var meter = map.Meters[0];
        Check.That(map.Near(meter.X, meter.Y, 200) is not null, "bays read");
    }

    [Test]
    public static void AWardenFinesAnOwnCarAndAGarageKeepsIt()
    {
        var (sim, vehicles) = New();
        var purse = new Wallet();
        var map = new Gde.Parking.ParkingMap();
        map.Add(new Gde.Parking.ParkingMap.Bay(0, 0, Gde.Parking.BayGroup.Loading, null));
        var parking = new Gde.Parking.ParkingSystem(map, vehicles, purse, _ => false);
        sim.Add(parking);
        sim.Add(new Gde.Environment.ClockSystem());
        var v = vehicles.Spawn("mug", 0, 0);
        Sit(sim, One, v);
        Run(sim, 2);
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        sim.Enqueue(new MoveCommand(One, new WorldPos(200, 0), 0));
        Run(sim, 45);
        Check.Equal(965L, purse.Money);

        sim.Enqueue(new Gde.Parking.SetParkingRules(One, false));
        var free = vehicles.Spawn("mug", 0, 0);
        Sit(sim, One, free);
        Run(sim, 2);
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        sim.Enqueue(new MoveCommand(One, new WorldPos(200, 0), 0));
        Run(sim, 45);
        Check.Equal(965L, purse.Money, "no warden with the rules off");
        sim.Enqueue(new Gde.Parking.SetParkingRules(One, true));

        var site = Gde.Parking.ParkingSystem.Garages[0];
        var own = vehicles.Spawn("mug", site.X, site.Y);
        Sit(sim, One, own);
        sim.Enqueue(new Gde.Parking.StoreInGarage(One));
        sim.Step();
        Check.That(vehicles.Find(own.Id) is null && parking.StoredAt(One, site.Id) == 1, "stored");
        sim.Enqueue(new Gde.Parking.FetchFromGarage(One));
        sim.Step();
        Check.That(parking.StoredAt(One, site.Id) == 0 && vehicles.Vehicles.Count == 3, "fetched");
    }
}
