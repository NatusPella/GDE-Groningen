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
            "Main.Figures", "Main.Riders", "Main.World", "RemotePlayers", "FlatScene", "HomeRoomView", "TrainRideView", "VehicleSheet", "FigurePreview", "Portraits",
            "CharacterRenderer"];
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
