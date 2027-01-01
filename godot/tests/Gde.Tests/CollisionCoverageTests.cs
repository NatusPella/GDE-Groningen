using System.Text.RegularExpressions;
using Gde.Breakables;
using Gde.Core;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>Nothing that is placed in the street may be driven through (owner, 29-12).</summary>
public static class CollisionCoverageTests
{
    // overhead, flat, a flame, or alive with reactions of its own
    private static readonly string[] NoBody = ["vlaggetjes", "lampjes", "finishboog", "deken", "fire", "hond", "persoon"];

    [Test]
    public static void EveryPlacedThingCanBeHit()
    {
        foreach (var (id, what) in PropTable.Things)
            Check.That(what is not null || NoBody.Contains(id), $"{id}: give it a collision class in PropTable.Things");
    }

    private static string Sources()
    {
        var at = new DirectoryInfo(AppContext.BaseDirectory);
        while (at is not null && !Directory.Exists(Path.Combine(at.FullName, "src", "Gde.Game"))) at = at.Parent;
        Check.That(at is not null, "the sources of the game were not found");
        return Path.Combine(at!.FullName, "src", "Gde.Game");
    }

    [Test]
    public static void EveryClassThatDrawsSaysWhatACarDoesWithIt()
    {
        var draws = new Regex(@"new (Multi)?MeshInstance3D\b|(Multi)?MeshInstance3D\??\s+\w+\s*(=\s*new\b|=>\s*new\(|\{)|(Multi)?MeshInstance3D\s+\w+\([^)]*\)\s*(=>|\r?\n?\s*\{)");
        var named = new Regex(@"^(?:public |internal )?(?:sealed |abstract |static )*(?:partial )?(?:class|record|struct) (\w+)", RegexOptions.Multiline);
        foreach (var file in Directory.EnumerateFiles(Sources(), "*.cs", SearchOption.AllDirectories))
        {
            if (file.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}") || file.EndsWith("StreetSolids.cs")) continue;
            var text = File.ReadAllText(file);
            if (!draws.IsMatch(text)) continue;
            var classes = named.Matches(text).Select(m => m.Groups[1].Value).ToList();
            var known = classes.Any(c => SolidCoverage.Solid.Contains(c) || SolidCoverage.Parts.Contains(c) || SolidCoverage.Exempt.ContainsKey(c));
            // a stage is solid through the class it is built on
            Check.That(known || text.Contains(": ActivityStage"),
                $"{Path.GetFileName(file)} draws meshes: name its class in SolidCoverage, as solid or with why not");
        }
    }

    [Test]
    public static void TheSizeOfAThingDecidesItsCollision()
    {
        Check.That(SolidShapes.Classify(0.1, 0.1, 0, 2.5) == SolidShape.Pole, "a post");
        Check.That(SolidShapes.Classify(3, 3, 0, 0.05) == SolidShape.None, "paint on the ground");
        Check.That(SolidShapes.Classify(8, 0.2, 3, 4) == SolidShape.None, "a banner overhead");
        Check.That(SolidShapes.Classify(2.4, 1.2, 0, 2.3) == SolidShape.Stall, "a stall");
        Check.That(SolidShapes.Classify(6, 3, 0, 3) == SolidShape.Solid, "a stage stops a car");
        var made = SolidShapes.Make(SolidShape.Medium, 10, 10, 0, 0, 0.4, 0.5, 0.9);
        Check.That(made.Class.CarsOnly && made.Class.BreakSpeed < 5, "it breaks, for cars only");
    }

    [Test]
    public static void ACarThrowsOverSomebodyWhoIsOnlyDrawn()
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        var people = new BystanderSystem(vehicles);
        sim.Add(vehicles);
        sim.Add(people);
        var one = new PlayerId(1);
        sim.Join(one, "een");
        var car = vehicles.Spawn("mug", 0, 0);
        sim.Find(one)!.Position = new WorldPos(0, 0);
        sim.Enqueue(new EnterVehicle(one, car.Id));
        sim.Step();
        sim.Enqueue(new DriveCommand(one, Throttle: 1, Assist: false));
        for (var i = 0; i < 300 && !people.TryHit(5, out _); i++)
        {
            people.Present(5, 25, 0);
            sim.Step();
        }
        Check.That(people.TryHit(5, out var hit), "the car drove through somebody");
        Check.That(hit.Speed >= Gde.Pedestrians.PedestrianSystem.HitMinSpeed, "hit at speed, not only shoved");
    }

    [Test]
    public static void EveryViewOfPeopleSaysWhetherCarsReachThem()
    {
        // indoors, aboard, a film, a preview or an activity on its own ground; players have the combat rules
        string[] offRoad = ["ActivityScene", "PortraitPreview", "Catalogue", "CraftView", "CutsceneDirector", "CareerFilms", "InteriorController", "LineUp",
            "Main.Figures", "Main.Riders", "Main.World", "RemotePlayers", "FlatScene", "HomeRoomView", "TowerHallScene", "TrainRideView", "BusRideView", "VehicleSheet", "FigurePreview", "Portraits",
            "CharacterRenderer",
            // the climber is the player's own figure on the wall, drawn for that player alone: a player is no bystander
            "CourseSet"];
        var game = new DirectoryInfo(AppContext.BaseDirectory);
        while (game is not null && !Directory.Exists(Path.Combine(game.FullName, "src", "Gde.Game"))) game = game.Parent;
        Check.That(game is not null, "the sources of the game were not found");
        foreach (var file in Directory.EnumerateFiles(Path.Combine(game!.FullName, "src", "Gde.Game"), "*.cs", SearchOption.AllDirectories))
        {
            var name = Path.GetFileNameWithoutExtension(file);
            if (!offRoad.Contains(name) && !file.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}")
                && File.ReadAllText(file).Contains("CharacterRenderer.Create()"))
                Check.That(false, $"{name}: use CharacterRenderer.CreateStreet, so that cars hit these people");
        }
    }
}
