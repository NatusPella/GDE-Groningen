using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Countryside;
using Gde.Pedestrians;
using Gde.World;

namespace Gde.Tests;

public static class CountrysideTests
{
    private sealed class Env : ICountrysideEnvironment
    {
        public double Hour { get; set; } = 14;
        public int Day { get; set; } = 1;
        public double Wetness { get; set; }
    }

    private sealed class Surroundings : ICountrysideSurroundings
    {
        public readonly HashSet<PlayerId> Driving = [];
        public CountryVehicle? Car;
        public bool InVehicle(PlayerId player) => Driving.Contains(player);
        public int CopyVehicles(Span<CountryVehicle> buffer)
        {
            if (Car is not { } car) return 0;
            buffer[0] = car;
            return 1;
        }
    }

    /// <summary>Tile (0, 0) with one big meadow and one field.</summary>
    private sealed class Map(bool meadow = true) : ICountrysideMap
    {
        public CountryTile? Read(int i, int j)
        {
            if (i != 0 || j != 0) return null;
            var tile = new CountryTile();
            if (meadow)
                for (var k = 0; k < 12; k++) tile.Parcels.Add(new Parcel(Square(400 + k % 4 * 110, 150 + k / 4 * 110, 100), ParcelUse.Meadow));
            for (var k = 0; k < 12; k++) tile.Parcels.Add(new Parcel(Square(400 + k % 4 * 110, 500 + k / 4 * 110, 100), ParcelUse.Field));
            return tile;
        }
    }

    private static Point[] Square(double x, double y, double side) => [new(x, y), new(x + side, y), new(x + side, y + side), new(x, y + side)];

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir!.FullName, "Gde.slnx"))) dir = dir.Parent;
        return dir.FullName;
    }

    private static CountrysideData Data() => CountrysideData.Load(Path.Combine(Root(), "data-src", "countryside"));

    private sealed class Rig
    {
        public readonly Env Env = new();
        public readonly Surroundings Around = new();
        public readonly Simulation Sim = new(7);
        public readonly CountrysideSystem System;
        public readonly List<IEvent> Events = [];
        public readonly PlayerId Me = new(1);

        public Rig(double x = 600, double y = 300, bool meadow = true)
        {
            System = new CountrysideSystem(Data(), new Map(meadow), Env, Around);
            Sim.Add(System);
            Sim.Join(Me, "a");
            Move(Me, x, y);
        }

        public void Move(PlayerId id, double x, double y) => Sim.Enqueue(new MoveCommand(id, new WorldPos(x, y), 0));

        public void Run(double seconds)
        {
            for (var i = 0; i < seconds / Simulation.TickSeconds; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public AnimalView[] Animals()
        {
            var buffer = new AnimalView[512];
            return buffer[..System.CopyTo(buffer)];
        }
    }

    [Test]
    public static void HerdsStandOnMeadowsAndLeaveWhenNobodyIsNear()
    {
        var rig = new Rig();
        rig.Run(3);
        var herd = rig.Animals().Where(a => a.Kind is AnimalKind.Cow or AnimalKind.RedCow or AnimalKind.Sheep or AnimalKind.Horse).ToArray();
        Check.That(herd.Length > 4, $"expected livestock, got {herd.Length}");
        rig.Run(30);
        foreach (var a in rig.Animals().Where(a => a.Kind is AnimalKind.Cow or AnimalKind.RedCow or AnimalKind.Sheep or AnimalKind.Horse))
            Check.That(a.Y < 481 && a.Y > 149, $"{a.Kind} left the meadows: {a.X}, {a.Y}");
        rig.Move(rig.Me, 5000, 5000);
        rig.Run(3);
        Check.Equal(0, rig.Animals().Length, "no animals far from everyone");
    }

    [Test]
    public static void ATileThatStreamsInIsNoticed()
    {
        var rig = new Rig();
        var before = rig.System.Revision;
        rig.Run(3);
        Check.That(rig.System.Revision > before, "the fences would keep the picture from before the tile");
        var settled = rig.System.Revision;
        rig.Run(3);
        Check.Equal(settled, rig.System.Revision, "nothing streams when nobody moves");
    }

    [Test]
    public static void SameWorldSameHerds()
    {
        Rig a = new(), b = new();
        a.Run(5);
        b.Run(5);
        Check.That(a.Animals().SequenceEqual(b.Animals()), "not deterministic");
    }

    [Test]
    public static void AnimalsRunFromACar()
    {
        var rig = new Rig();
        rig.Run(2);
        var cow = rig.Animals().First();
        rig.Around.Car = new CountryVehicle(cow.X + 4, cow.Y, 8);
        rig.Run(0.5);
        Check.Equal(AnimalState.Flee, rig.Animals().First(a => a.Id == cow.Id).State);
    }

    [Test]
    public static void GunfireScaresTheHerd()
    {
        var rig = new Rig();
        rig.Run(2);
        var cow = rig.Animals().First();
        rig.Sim.Publish(new PedestrianDisturbance(DisturbanceKind.Gunshot, new WorldPos(cow.X + 20, cow.Y), 40));
        rig.Run(0.2);
        Check.Equal(AnimalState.Flee, rig.Animals().First(a => a.Id == cow.Id).State);
    }

    [Test]
    public static void SecondPlayerJoinsAndLeaves()
    {
        var rig = new Rig();
        rig.Run(2);
        var near = rig.Animals().Length;
        var other = new PlayerId(2);
        rig.Sim.Join(other, "b");
        rig.Move(other, 5000, 5000);
        rig.Run(1);
        Check.Equal(near, rig.Animals().Length, "a far player changes nothing here");
        rig.Sim.Leave(rig.Me);
        rig.Run(3);
        Check.Equal(0, rig.Animals().Length, "herds go with the last player near them");
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var rig = new Rig();
        rig.Run(20);
        rig.System.Tick(new SimContext(rig.Sim));
        var context = new SimContext(rig.Sim);
        // ticks between the slow rounds (herd streaming, wild spawning)
        while (rig.Sim.TickCount % 75 != 2) rig.Sim.Step();
        var bytes = Check.Allocated(() =>
        {
            for (var i = 0; i < 100; i++) rig.System.Tick(context);
        });
        Check.Equal(0L, bytes, "allocation per tick");
    }

    [Test]
    public static void CropsFollowTheSummer()
    {
        var fields = new Fields(Data());
        var parcel = new Parcel(Square(600, 600, 120), ParcelUse.Field);
        Check.That(fields.CropOf(parcel) != "gras" && fields.CropOf(parcel) == fields.CropOf(parcel), "arable crop");
        var stages = Enumerable.Range(4, 90).Select(d => fields.StageOf(parcel, d)).Distinct().Count();
        Check.That(stages >= 2, "the field changes over the summer");
        var meadow = new Parcel(Square(600, 600, 120), ParcelUse.Meadow);
        Check.Equal("gras", fields.CropOf(meadow));
    }

    [Test]
    public static void FarmersWorkByDayInDryWeather()
    {
        var rig = new Rig(600, 600);
        rig.Run(2);
        var buffer = new FarmerView[64];
        var day = Enumerable.Range(1, 60).First(d =>
        {
            rig.Env.Day = d;
            rig.Env.Hour = 10;
            return rig.System.CopyFarmers(600, 600, buffer) > 0;
        });
        var first = buffer[0];
        Check.That(first.Machine && first.Task != FieldTask.None, "a machine with a job");
        rig.Env.Hour = 11;
        rig.System.CopyFarmers(600, 600, buffer);
        Check.That(buffer[0].Progress > first.Progress, "the work goes on");
        rig.Env.Wetness = 1;
        Check.Equal(0, rig.System.CopyFarmers(600, 600, buffer), "not in the rain");
        (rig.Env.Wetness, rig.Env.Hour) = (0, 23);
        Check.Equal(0, rig.System.CopyFarmers(600, 600, buffer), $"not at night on day {day}");
    }

    [Test]
    public static void WolfIsHeardTracksBitesAndIsDrivenOff()
    {
        var rig = new Rig(900, 900, meadow: false);
        rig.Env.Hour = 23;
        rig.Run(1);
        rig.System.SummonWolf(940, 900, new SimContext(rig.Sim));
        rig.Run(30);
        Check.That(rig.Events.OfType<WolfHowled>().Any(), "howl");
        Check.That(rig.Events.OfType<CountrysideNotice>().Any(n => n.Text.Id == "countryside.wolf.tracks"), "tracks");
        var wolf = rig.Animals().Single(a => a.Kind == AnimalKind.Wolf);
        rig.Move(rig.Me, wolf.X - 20, wolf.Y);
        rig.Run(0.5);
        wolf = rig.Animals().Single(a => a.Kind == AnimalKind.Wolf);
        Check.Equal(AnimalState.Watch, wolf.State);
        rig.Move(rig.Me, wolf.X - 5, wolf.Y);
        rig.Run(12);
        var bites = rig.Events.OfType<DamagePlayer>().ToArray();
        Check.Equal(3, bites.Length, "it gives up after three bites");
        Check.That(bites.All(b => b.Player == rig.Me && b.Amount == CountrysideSystem.WolfBite), "bite");
        rig.Run(30);
        Check.That(rig.Animals().All(a => a.Kind != AnimalKind.Wolf), "gone");
    }

    [Test]
    public static void ACarScaresTheWolfAndItCannotBiteIntoIt()
    {
        var rig = new Rig(900, 900, meadow: false);
        rig.Run(1);
        rig.System.SummonWolf(906, 900, new SimContext(rig.Sim));
        rig.Around.Driving.Add(rig.Me);
        rig.Run(5);
        Check.Equal(0, rig.Events.OfType<DamagePlayer>().Count());
    }

    [Test]
    public static void PetsArePerPlayerFollowAndAreSaved()
    {
        var rig = new Rig();
        var other = new PlayerId(2);
        rig.Sim.Join(other, "b");
        rig.Move(other, 700, 300);
        rig.Sim.Enqueue(new AdoptPetCommand(rig.Me, AnimalKind.Dog));
        rig.Run(1);
        var dog = rig.Animals().Single(a => a.Kind == AnimalKind.Dog);
        Check.Equal<PlayerId?>(rig.Me, dog.Owner);
        Check.Equal(-1, rig.System.CareOf(other, AnimalKind.Dog));
        rig.Move(rig.Me, 620, 300);
        rig.Run(10);
        dog = rig.Animals().Single(a => a.Kind == AnimalKind.Dog);
        Check.That(Math.Abs(dog.X - 620) < 4 && Math.Abs(dog.Y - 300) < 4, $"dog stayed behind at {dog.X}, {dog.Y}");
        Check.Equal(CountrysideSystem.NewPetCare + 10, rig.System.CareOf(rig.Me, AnimalKind.Dog), "stroked once a day");

        var saved = JsonNode.Parse(rig.System.Save().ToJsonString())!;
        var fresh = new Rig();
        fresh.System.Load(saved);
        Check.Equal(70, fresh.System.CareOf(fresh.Me, AnimalKind.Dog));
        fresh.Run(1);
        Check.Equal(1, fresh.Animals().Count(a => a.Kind == AnimalKind.Dog));

        rig.Env.Day = 6;
        rig.Run(1);
        Check.Equal(20, rig.System.CareOf(rig.Me, AnimalKind.Dog));
        Check.That(rig.Animals().All(a => a.Kind != AnimalKind.Dog), "a neglected pet stays at home");
        rig.Sim.Enqueue(new CarePetCommand(rig.Me, AnimalKind.Dog));
        rig.Run(1);
        Check.Equal(1, rig.Animals().Count(a => a.Kind == AnimalKind.Dog));
        rig.Sim.Leave(rig.Me);
        rig.Run(0.2);
        Check.That(rig.Animals().All(a => a.Kind != AnimalKind.Dog), "pets leave with their owner");
    }

    [Test]
    public static void ModelsDecodeToAnimalsOfRealSize()
    {
        var folder = Path.Combine(Root(), "..", "game", "models", "dieren");
        foreach (var (file, min, max) in new[] { ("koe", 1.3f, 2.2f), ("hond", 0.4f, 0.9f), ("wolf", 0.8f, 1.5f), ("paard", 1.7f, 2.8f), ("varken", 0.7f, 1.4f) })
        {
            var model = AnimalModel.Load(Path.Combine(folder, file + ".json"));
            var pose = model.RestPose();
            var low = pose.Min(p => p.Y);
            var high = pose.Max(p => p.Y);
            Check.That(Math.Abs(low) < 0.15f, $"{file}: feet at {low}");
            Check.That(high > min && high < max, $"{file}: height {high}");
            Check.That(pose.Max(p => p.X) - pose.Min(p => p.X) > pose.Max(p => p.Z) - pose.Min(p => p.Z), $"{file}: nose along X");
            Check.That(model.Clips.ContainsKey("idle") && model.Clips["idle"].Tracks.All(t => t.Values.Length == t.Times.Length * (t.Kind == TrackKind.Rotation ? 4 : 3)), $"{file}: clips");
        }
    }

    [Test]
    public static void HorsesAreBuiltFromTheModelWithCoatsTackAndTrot()
    {
        var source = AnimalModel.Load(Path.Combine(Root(), "..", "game", "models", "dieren", "paard.json"));
        var bay = Horses.Build(source, Horses.Field[0], false);
        var grey = Horses.Build(source, Horses.Field[3], false);
        var police = Horses.Build(source, Horses.Police[0], true);
        foreach (var horse in (Horses.Horse[])[bay, grey, police])
        {
            var model = horse.Model;
            var pose = model.RestPose();
            Check.That(pose.Min(p => p.Y) > -0.15f && pose.Max(p => p.Y) is > 1.7f and < 2.5f, $"height {pose.Min(p => p.Y)} to {pose.Max(p => p.Y)}");
            Check.That(horse.Seat is > 1.3f and < 1.7f, $"back {horse.Seat}");
            Check.That(model.Indices.All(i => i >= 0 && i < model.Positions.Length) && model.Indices.Length % 3 == 0, "indices");
            Check.That(model.Bones4.Length == model.Positions.Length * 4 && model.Colors.Length == model.Positions.Length, "one skin and colour per vertex");
            Check.That(model.Positions.All(p => float.IsFinite(p.X + p.Y + p.Z)), "finite");
        }
        Check.That(bay.Model.Colors.Contains(Horses.Field[0].Body) && !bay.Model.Colors.Contains(Horses.Field[3].Body), "bay coat");
        Check.That(grey.Model.Colors.Contains(Horses.Field[3].Body), "grey coat");
        Check.That(police.Model.Colors.Contains(Horses.Saddlecloth) && !bay.Model.Colors.Contains(Horses.Saddlecloth), "only the police horse has tack");

        // in the trot the diagonal pairs land together and the other pair is in the air
        var trot = police.Model.Clips["trot"];
        var names = police.Model.Bones.Select(b => b.Name).ToArray();
        float Forward(string hoof, float at) => police.Model.WorldBones(trot, trot.Length * at)[Array.IndexOf(names, hoof)].Translation.X;
        float Phase(string hoof) => Enumerable.Range(0, 48).MaxBy(i => Forward(hoof, i / 48f)) / 48f;
        float Apart(string a, string b) => MathF.Abs(MathF.IEEERemainder(Phase(a) - Phase(b), 1));
        Check.That(Apart("FFL", "FFBR") < 0.1f && Apart("FFR", "FFBL") < 0.1f && Apart("FFL", "FFR") > 0.4f,
            $"diagonals {Apart("FFL", "FFBR")} {Apart("FFR", "FFBL")} {Apart("FFL", "FFR")}");
        Check.Equal("walk", Horses.Gait(1.2).Clip);
        Check.Equal("trot", Horses.Gait(3).Clip);
        Check.Equal("run", Horses.Gait(7.5).Clip);
    }

    [Test]
    public static void ProvinceWorldHasHerdsAndFarmers()
    {
        var folder = Check.World();
        var map = WorldCountrysideMap.Load(folder);
        var env = new Env();
        var system = new CountrysideSystem(Data(), map, env);
        var sim = new Simulation(3);
        sim.Add(system);
        sim.Join(new PlayerId(1), "a");
        var buffer = new AnimalView[512];
        var farmers = new FarmerView[64];
        // stand in the biggest meadow of the Westerkwartier
        var best = Enumerable.Range(-20, 12).SelectMany(i => Enumerable.Range(0, 10).Select(j => map.Read(i, j)))
            .SelectMany(t => t?.Parcels ?? []).Where(p => p.Use == ParcelUse.Meadow).OrderByDescending(p => p.Area).Take(8).ToArray();
        int animals = 0, working = 0;
        foreach (var parcel in best)
        {
            sim.Enqueue(new MoveCommand(new PlayerId(1), new WorldPos(parcel.CentreX, parcel.CentreY), 0));
            for (var i = 0; i < 150; i++) sim.Step();
            animals = Math.Max(animals, system.CopyTo(buffer));
            for (env.Day = 1; env.Day < 30; env.Day++) working = Math.Max(working, system.CopyFarmers(parcel.CentreX, parcel.CentreY, farmers));
            env.Day = 1;
        }
        Check.That(animals > 5 && working > 0, $"animals {animals}, farmers {working}");
        Console.WriteLine($"  province: up to {animals} animals, {working} farmers at once");
    }
}
