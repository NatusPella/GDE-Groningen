using Gde.Core;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class TrailerTests
{
    private static readonly PlayerId One = new(1);

    private sealed class Flat : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
        public double GroundHeight(double x, double y) => 0;
        public Gde.Vehicles.Surface SurfaceAt(double x, double y) => Gde.Vehicles.Surface.Road;
        public double Grip(double x, double y) => 1;
        public bool Floatable(double x, double y) => false;
        public double FuelPrice(double x, double y) => 0;
    }

    private static (Simulation Sim, VehicleSystem Vehicles, Vehicle V, Vehicle T) Combination(string tractor, string trailer)
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Flat());
        sim.Add(vehicles);
        sim.Join(One, "een");
        var v = vehicles.Spawn(tractor, 0, 0);
        sim.Find(One)!.Position = new WorldPos(0, 0);
        sim.Enqueue(new EnterVehicle(One, v.Id));
        sim.Step();
        var spec = vehicles.Catalog[trailer];
        var semi = spec.Coupling == "fifthwheel";
        var t = vehicles.Spawn(trailer, -(semi ? 1.6 + spec.Length / 2 - 0.8 : v.Spec.Length / 2 + 0.15 + spec.Axle), 0);
        sim.Enqueue(new ToggleTrailer(One));
        sim.Step();
        Check.Equal((EntityId?)t.Id, v.Towing, trailer);
        return (sim, vehicles, v, t);
    }

    [Test]
    public static void AQuadGetsAndLosesItsOwnCart()
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Flat());
        sim.Add(vehicles);
        sim.Join(One, "een");
        var quad = vehicles.Spawn("quad", 0, 0);
        sim.Find(One)!.Position = new WorldPos(0, 0);
        sim.Enqueue(new EnterVehicle(One, quad.Id));
        sim.Step();
        sim.Enqueue(new ToggleTrailer(One));
        sim.Step();
        Check.That(quad.Towing is not null, "coupled");
        Check.Equal(2, vehicles.Vehicles.Count);
        sim.Enqueue(new ToggleTrailer(One));
        sim.Step();
        Check.That(quad.Towing is null, "uncoupled");
        Check.Equal(1, vehicles.Vehicles.Count, "the cart is gone");
    }

    [Test]
    public static void EveryRigOfTheTrafficMatchesTheRegister()
    {
        var catalog = VehicleTests.Catalog();
        var seen = new HashSet<string>();
        var trailers = 0;
        for (var i = 0; i < 40000; i++)
        {
            var rig = TrafficRigs.Of(i * 53 + 7);
            var spec = catalog[rig.Model];
            seen.Add(rig.Model);
            Check.That(Math.Abs(spec.Length - rig.Length) < 0.01, $"{rig.Model}: {rig.Length} against {spec.Length}");
            if (rig.Trailer is null) continue;
            trailers++;
            var trailer = catalog[rig.Trailer];
            seen.Add(rig.Trailer);
            Check.Equal(spec.Hitch, trailer.Coupling, rig.Model + " " + rig.Trailer);
            Check.That(Math.Abs(trailer.Length - rig.TrailerLength) < 0.01 && Math.Abs(trailer.Axle - rig.Axle) < 0.01, rig.Trailer);
            Check.Equal(rig, TrafficRigs.Of(i * 53 + 7));
        }
        foreach (var id in new[] { "verhuiswagen", "tankoplegger", "dieplader", "koeloplegger", "zeiloplegger", "oplegger", "bagagekar", "aanhanger-gesloten",
                     "caravan", "boottrailer", "paardentrailer", "klusbus-ladders", "vrachttrekker", "vrachttrekker-slaap", "vrachttrekker-drieas" })
            Check.That(seen.Contains(id), "never in traffic: " + id);
        Check.That(trailers is > 1500 and < 6000, $"{trailers} trailers in 40000 cars");
    }

    [Test]
    public static void BrakingHardInABendJackknifes()
    {
        double Fold(bool brake)
        {
            var (sim, _, v, t) = Combination("vrachttrekker", "oplegger");
            sim.Enqueue(new DriveCommand(One, Throttle: 1, Assist: false));
            for (var i = 0; i < 600; i++) sim.Step();
            sim.Enqueue(new DriveCommand(One, Steer: 1, Brake: brake ? 1 : 0, Throttle: brake ? 0 : 1, Assist: false));
            var most = 0.0;
            for (var i = 0; i < 90; i++)
            {
                sim.Step();
                most = Math.Max(most, Math.Abs(Math.IEEERemainder(v.Heading - t.Heading, Math.Tau)));
            }
            Check.That(most <= 1.66, $"past the cab: {most}");
            return most;
        }
        var (gentle, hard) = (Fold(false), Fold(true));
        Check.That(hard > gentle + 0.1, $"braking folds it: {hard:0.00} against {gentle:0.00}");
    }

    [Test]
    public static void ReversingStopsAgainstTheCab()
    {
        var (sim, _, v, t) = Combination("mug", "caravan");
        sim.Enqueue(new DriveCommand(One, Throttle: -1, Steer: 0.8, Assist: false));
        for (var i = 0; i < 900; i++) sim.Step();
        Check.That(Math.Abs(Math.IEEERemainder(v.Heading - t.Heading, Math.Tau)) <= 1.66, "folded through the car");
    }

    [Test]
    public static void TheLoaderArmFollowsItsKeysAndIsSaved()
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Flat());
        sim.Add(vehicles);
        sim.Join(One, "een");
        var v = vehicles.Spawn("laadmachine", 0, 0);
        sim.Find(One)!.Position = new WorldPos(0, 0);
        sim.Enqueue(new EnterVehicle(One, v.Id));
        sim.Step();
        sim.Enqueue(new DriveCommand(One, Pitch: 1, Yaw: -1));
        for (var i = 0; i < 300; i++) sim.Step();
        Check.Equal(0.75, v.ArmLift);
        Check.Equal(-0.9, v.BucketTilt);
        var saved = vehicles.Save();
        vehicles.Load(saved);
        Check.Equal(0.75, vehicles.Vehicles[0].ArmLift);
    }

    [Test]
    public static void CargoFollowsFromTheNumberAlone()
    {
        var all = new HashSet<Cargo>();
        for (var i = 0; i < 500; i++)
        {
            all.Add(Cargos.Of("dieplader", i));
            Check.That(Cargos.Of("bagagekar", i) is not (Cargo.Pipes or Cargo.Pallets or Cargo.Grain or Cargo.Machine), "too big for a cart");
            Check.Equal(Cargos.Of("dieplader", i), Cargos.Of("dieplader", i + (1L << 40)));
        }
        Check.Equal(12, all.Count);
    }

    [Test]
    public static void TrailersStandWithTheirBackAgainstAHall()
    {
        var tiles = new List<TileContent>();
        var types = new List<string>();
        var halls = new List<Point[]>();
        for (var i = 0; i < 40; i++)
        {
            var x = i * 100.0;
            halls.Add([new(x, 0), new(x + 30, 0), new(x + 30, 20), new(x, 20)]);
            types.Add("warehouse");
        }
        tiles.Add(new TileContent(new WorldTile("t", 0, 0, "", 0, 0, true), [], [.. halls], null, [.. types]));
        var bays = new List<Bay>();
        TrailerYards.Add(tiles, bays);
        Check.That(bays.Count > 5, $"{bays.Count} trailers");
        foreach (var bay in bays)
        {
            Check.That(bay.Y < -6 || bay.Y > 26, $"inside the hall: {bay.Y}");
            Check.Equal("fifthwheel", VehicleTests.Catalog()[bay.Model].Coupling);
        }
    }
}
