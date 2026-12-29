using System.Diagnostics;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Police;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class FarmMachineTests
{
    private sealed class Env : ICountrysideEnvironment
    {
        public double Hour { get; set; } = 10;
        public int Day { get; set; } = 60;
        public double Wetness { get; set; }
    }

    private sealed class Nobody : ICountrysideSurroundings
    {
        public bool InVehicle(PlayerId player) => false;
        public int CopyVehicles(Span<CountryVehicle> buffer) => 0;
    }

    /// <summary>Tile (0, 0) with forty fields of 150 m.</summary>
    private sealed class Map : ICountrysideMap
    {
        public CountryTile? Read(int i, int j)
        {
            if (i != 0 || j != 0) return null;
            var tile = new CountryTile();
            for (var k = 0; k < 40; k++)
                tile.Parcels.Add(new Parcel(Square(300 + k % 8 * 160, 300 + k / 8 * 160, 150), ParcelUse.Field));
            return tile;
        }
    }

    private static Point[] Square(double x, double y, double side) => [new(x, y), new(x + side, y), new(x + side, y + side), new(x, y + side)];

    private static CountrysideData Data()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir!.FullName, "Gde.slnx"))) dir = dir.Parent;
        return CountrysideData.Load(Path.Combine(dir.FullName, "data-src", "countryside"));
    }

    private sealed class Rig
    {
        public readonly Env Env = new();
        public readonly Simulation Sim = new(5);
        public readonly CountrysideSystem Country;
        public readonly VehicleSystem Vehicles = new(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        public readonly FarmMachineSystem Machines;
        public readonly List<IEvent> Events = [];
        public readonly Player Me;

        public Rig()
        {
            Country = new CountrysideSystem(Data(), new Map(), Env, new Nobody());
            Machines = new FarmMachineSystem(Country, Vehicles, Env);
            Country.Machines = Machines;
            Sim.Add(Vehicles);
            Sim.Add(Country);
            Sim.Add(Machines);
            Me = Sim.Join(new PlayerId(1), "een");
            Me.Position = new WorldPos(700, 700);
            Run(2);
        }

        public void Run(double seconds)
        {
            for (var i = 0; i < seconds / Simulation.TickSeconds; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        /// <summary>A day with a machine at work near the player, who stands a little off.</summary>
        public Vehicle Working()
        {
            var views = new FarmerView[64];
            for (var day = 50; day < 100; day++)
            {
                Env.Day = day;
                var n = Country.CopyFarmers(700, 700, views);
                for (var i = 0; i < n; i++)
                {
                    if (!views[i].Machine) continue;
                    Me.Position = new WorldPos(views[i].X, views[i].Y + 30);
                    Run(2);
                    if (Vehicles.Vehicles.FirstOrDefault(v => v.Manned) is { } working) return working;
                }
            }
            throw new InvalidOperationException("no machine at work");
        }
    }

    [Test]
    public static void ANearMachineIsARealVehicleThatWorks()
    {
        var rig = new Rig();
        var v = rig.Working();
        Check.That(v.Spec.Family == VehicleFamily.Tractor && v.Foreign && v.Passing && v.Work > 0, "rig");
        Check.That(v.Speed <= Fields.TopPace + 0.01, $"too fast to step in: {v.Speed}");
        var (x, y) = (v.X, v.Y);
        rig.Env.Hour += 0.1;
        rig.Run(5);
        Check.That(Math.Abs(v.X - x) + Math.Abs(v.Y - y) > 3, "drives its rows");
        var views = new FarmerView[64];
        var n = rig.Country.CopyFarmers(v.X, v.Y, views);
        Check.That(views.Take(n).Any(f => f.State == MachineState.Real && Math.Abs(f.X - v.X) < 0.5), "the drawn one stands aside");
        Check.That(rig.Vehicles.Save()["list"]!.AsArray().Count == 0, "not saved while it is the farmer's");

        // somebody beside it: the farmer waits, so they can step in
        rig.Me.Position = new WorldPos(v.X + 2.5, v.Y);
        rig.Run(1);
        (x, y) = (v.X, v.Y);
        rig.Env.Hour += 0.05;
        rig.Run(3);
        Check.That(v.Speed == 0 && Math.Abs(v.X - x) < 0.3 && Math.Abs(v.Y - y) < 0.3, "drove on");
    }

    [Test]
    public static void TakingItIsTheftAndItStaysTaken()
    {
        var rig = new Rig();
        var v = rig.Working();
        rig.Me.Position = new WorldPos(v.X + 2, v.Y);
        rig.Run(1);
        rig.Events.Clear();
        rig.Sim.Enqueue(new EnterVehicle(rig.Me.Id, v.Id));
        rig.Run(1);
        Check.That(v.Driver == rig.Me.Id && v.StolenBy == rig.Me.Id, "not taken");
        Check.That(rig.Events.OfType<CrimeCommitted>().Any(c => c.Kind == CrimeKind.Theft), "no theft");
        Check.That(rig.Events.OfType<VehicleNotice>().Any(), "the farmer says nothing");
        Check.That(!v.Passing && !v.Manned, "still the farmer's");
        var views = new FarmerView[64];
        var n = rig.Country.CopyFarmers(v.X, v.Y, views);
        Check.That(views.Take(n).Any(f => !f.Machine), "no farmer on foot");
        Check.That(views.Take(n).Any(f => f.Machine && f.State == MachineState.Gone), "the clock draws it again");
        Check.That(rig.Vehicles.Save()["list"]!.AsArray().Count == 1, "a stolen one is saved");
        rig.Run(40);
        n = rig.Country.CopyFarmers(v.X, v.Y, views);
        Check.That(!views.Take(n).Any(f => !f.Machine), "the farmer stays for ever");
    }

    [Test]
    public static void RealMachinesAreCappedAndLeaveWithThePlayers()
    {
        var rig = new Rig();
        rig.Working();
        for (var k = 0; k < 40; k++)
        {
            rig.Me.Position = new WorldPos(375 + k % 8 * 160, 375 + k / 8 * 160);
            rig.Run(1);
            Check.That(rig.Machines.Count <= FarmMachineSystem.MaxReal, $"{rig.Machines.Count} real machines");
        }
        rig.Me.Position = new WorldPos(9000, 9000);
        rig.Run(2);
        Check.That(rig.Machines.Count == 0 && rig.Vehicles.Vehicles.Count == 0, "left behind");
    }

    [Test]
    public static void NobodyWorksThePlayersLandOrInTheRain()
    {
        var rig = new Rig();
        rig.Machines.Owned = _ => true;
        for (var day = 50; day < 70; day++)
        {
            rig.Env.Day = day;
            rig.Run(2);
        }
        Check.Equal(0, rig.Machines.Count);
        rig = new Rig();
        var v = rig.Working();
        rig.Env.Wetness = 1;
        rig.Run(1);
        Check.That(rig.Vehicles.Find(v.Id) is null, "works in the rain");
    }

    [Test]
    public static void ASteadyTickCostsNextToNothing()
    {
        var rig = new Rig();
        rig.Working();
        var context = new SimContext(rig.Sim);
        var allocated = Check.Allocated(() => rig.Machines.Tick(context));
        Check.That(allocated == 0, $"{allocated} bytes a tick");
        var watch = Stopwatch.StartNew();
        for (var i = 0; i < 20_000; i++) rig.Machines.Tick(context);
        var micro = watch.Elapsed.TotalMilliseconds * 1000 / 20_000;
        Console.WriteLine($"    farm machines: {rig.Machines.Count} real, {micro:F1} us a tick");
        Check.That(micro < 500, $"{micro} us");
    }

    [Test]
    public static void TheRowsKeepARealPaceAndTurnOnTheHeadland()
    {
        var fields = new Fields(Data());
        var parcel = new Parcel(Square(600, 600, 200), ParcelUse.Field);
        var last = fields.Pose(parcel, 1, Fields.WorkFrom);
        for (var second = 1; second <= 600; second++)
        {
            var next = fields.Pose(parcel, 1, Fields.WorkFrom + second / 60.0);
            var step = Math.Sqrt((next.X - last.X) * (next.X - last.X) + (next.Y - last.Y) * (next.Y - last.Y));
            Check.That(step <= Fields.TopPace + 0.01, $"jump of {step} m at {second} s");
            Check.That(parcel.Contains(next.X, next.Y), "off the field");
            last = next;
        }
    }

    [Test]
    public static void EachCropHasItsMachine()
    {
        Check.That(FarmRigs.RigFor("graan", FieldTask.Harvest) == FarmRig.Combine, "grain");
        Check.That(FarmRigs.RigFor("bieten", FieldTask.Harvest) == FarmRig.BeetHarvester, "beets");
        Check.That(FarmRigs.RigFor("aardappelen", FieldTask.Harvest) == FarmRig.Tractor, "potatoes");
        Check.That(FarmRigs.RigFor("graan", FieldTask.Plough) == FarmRig.Tractor, "ploughing");
        var spray = FarmRigs.InField(1, FieldTask.Spray, FarmRig.Tractor, 0.1);
        Check.That(spray.Pto && !spray.Lowered && spray.Load > 0.5f, "sprayer");
        var plough = FarmRigs.InField(1, FieldTask.Plough, FarmRig.Tractor, 0.1);
        Check.That(plough.Lowered && !plough.Pto, "plough");
        Check.That(Enumerable.Range(0, 30).Any(p => FarmRigs.InField(p, FieldTask.Mow, FarmRig.Tractor, 0).Work == VehicleWear.Mower), "mower");
        Check.Equal(VehicleWear.Mower, (byte)VehicleWear.Implement(VehicleWear.ImplementCode(VehicleWear.Mower, 0.5, false)).Work);
        for (var variant = 0; variant < 200; variant++)
        {
            var early = FarmRigs.OnRoad(variant, 0);
            Check.That(!FarmDriveSystem.IsHarvester(early.Spec), "a harvester before the harvest");
        }
    }

    [Test]
    public static void WideMachinesKeepOffVillageStreets()
    {
        static List<PolderRoad> Roads(double speed) => PolderRoad.From(
            [.. Enumerable.Range(0, 60).Select(r => new NavRow(new(400, 100 + r * 40), new(1300, 100 + r * 40), 900, speed, Access.Car, false, false, r, 1, false))], 0, 0);
        Check.That(Roads(16.7).Any(r => r.At(1000) is { Kind: PolderKind.Tractor }), "no tractors in the country");
        Check.That(!Roads(8.3).Any(r => r.At(1000) is { Kind: PolderKind.Tractor }), "a tractor in a 30 street");
    }
}
