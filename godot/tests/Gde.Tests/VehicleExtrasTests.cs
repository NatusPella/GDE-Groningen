using Gde.Combat;
using Gde.Core;
using Gde.Cutscenes;
using Gde.Economy;
using Gde.Interiors;
using Gde.Moves;
using Gde.Progress;
using Gde.Story;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;
using Point = Gde.World.Point;

namespace Gde.Tests;

public static class VehicleExtrasTests
{
    private const double Tick = 1.0 / 30, East = Math.PI / 2;
    private static readonly PlayerId One = new(1);

    private static string Root()
    {
        var dir = AppContext.BaseDirectory;
        while (dir is not null && !Directory.Exists(Path.Combine(dir, "data-src"))) dir = Path.GetDirectoryName(dir);
        return dir ?? throw new InvalidOperationException("no data-src");
    }

    [Test]
    public static void HardHitsKnockPartsOffTheSideThatWasHit()
    {
        var spec = VehicleCatalog.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "vehicles", "vehicles.json")))["mug"];
        var dents = new VehicleDents();
        dents.Add(0, -1, 0, 2);
        Check.Equal(LooseParts.None, dents.Loose(spec), "a tap");
        dents.Add(0, -1, 0, 14);
        Check.Equal(LooseParts.Grille, dents.Loose(spec));
        dents.Add(0, 0, 1, 14);
        Check.Equal(LooseParts.Grille | LooseParts.Mirrors, dents.Loose(spec));
        dents.Add(0, 1, 0, 14);
        dents.Add(0, 1, 0, 14);
        Check.That((dents.Loose(spec) & LooseParts.Exhaust) != 0, "rear");
    }

    [Test]
    public static void ThePartsCarNeedsAllFiveAndTheAchievementCounts()
    {
        var mask = 0;
        for (var i = 0; i < PartsCarSystem.Parts.Count; i++)
        {
            var part = PartsCarSystem.Parts[i];
            Check.Equal(part, PartsCarSystem.Within(mask, part.X + 5, part.Y));
            Check.That(!PartsCarSystem.CanBuild(mask), "too early");
            mask |= 1 << i;
            Check.That(PartsCarSystem.Within(mask, part.X, part.Y) is null, "once");
        }
        Check.That(PartsCarSystem.CanBuild(mask), "all five");
        Check.That(!PartsCarSystem.CanBuild(mask | PartsCarSystem.BuiltBit), "one car");
        var achievements = File.ReadAllText(Path.Combine(Root(), "data-src", "progress", "achievements.json"));
        Check.That(achievements.Contains($"\"key\":\"{PartsCarSystem.Set}\"") || achievements.Contains($"\"key\": \"{PartsCarSystem.Set}\""), "no achievement on the set");
        var names = File.ReadAllText(Path.Combine(Root(), "text", "progress.nl.json"));
        foreach (var part in PartsCarSystem.Parts) Check.That(names.Contains(part.Name.Id), part.Id);
    }

    [Test]
    public static void ABicycleWheeliesHopsAndStoppies()
    {
        var bike = new BikeTricks();
        for (var i = 0; i < 30; i++) bike.Step(true, 1, 0, 4, 8, Tick);
        Check.That(bike.Pitch > 0.4, "wheelie");
        for (var i = 0; i < 90; i++) bike.Step(true, 1, 0, 4, 8, Tick);
        Check.That(bike.Pitch < 0.05, "balance lost after a while");
        bike = new BikeTricks();
        bike.Step(true, 0, 1, 4, 8, Tick);
        bike.Step(true, 0, 0, 4, 8, Tick);
        var high = 0.0;
        for (var i = 0; i < 30; i++) { bike.Step(false, 0, 0, 4, 8, Tick); high = Math.Max(high, bike.Lift); }
        Check.That(high > 0.3 && !bike.Airborne, $"hop {high}");
        for (var i = 0; i < 30; i++) bike.Step(true, 0, 1, 6, 8, Tick);
        Check.That(bike.Pitch < -0.25, "stoppie");
    }

    private static Point[] Rect(double x0, double y0, double x1, double y1) => [new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1)];

    private static TerrainWorld Ditch()
    {
        var table = new Table(1);
        foreach (var (key, value) in new (string, object)[] { ("pts", Rect(500, 100, 504, 900)), ("kind", "kanaal"), ("dp", 2.0), ("lv", -1.0) })
            table.Columns[key] = [value];
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, new Dictionary<int, Table> { [TerrainTile.Water] = table }));
        return world;
    }

    [Test]
    public static void ThePoleTakesYouOverADitchButNotIntoIt()
    {
        var path = new List<(double X, double Y, double Z)>();
        var ground = Ditch();
        Check.That(PoleVault.Plan(ground, 499, 300, 0, East, 1, path), "a full charge clears it");
        Check.That(path[^1].X > 504, "other side");
        Check.That(!PoleVault.Plan(ground, 495, 300, 0, East, 0.5, path), "short lands in the water");
        var body = new WalkerBody(ground, new Stance());
        body.Place(499, 300, 0);
        body.Step(Tick, new WalkInput(East, 1, false, false, false, false), []);
        body.Step(Tick, new WalkInput(East, 0, false, false, false, false, 1), []);
        Check.That(body.Vaulting, "in the air");
        for (var i = 0; i < 90; i++) body.Step(Tick, new WalkInput(East, 0, false, false, false, false), []);
        Check.That(!body.Vaulting && body.X > 504 && body.Water == WaterState.Dry, $"landed at {body.X} {body.Water}");
    }

    [Test]
    public static void TheWheelPicksTheFittingBite()
    {
        (string, int, int)[] bag = [("broodje", 25, 1), ("maaltijd", 60, 1), ("ehbo", 100, 1), ("op", 90, 0)];
        Check.Equal("ehbo", QuickEat.Pick(bag, 30));
        Check.Equal("broodje", QuickEat.Pick(bag, 80));
        Check.Equal("maaltijd", QuickEat.Pick(bag, 60));
        Check.Equal("broodje", QuickEat.Pick(bag, 100));
        Check.That(QuickEat.Pick([], 10) is null, "empty bag");
    }

    [Test]
    public static void ReturnScenesFollowTheStoryAndDoNotRepeat()
    {
        Check.Equal(0, ReturnScenes.Phase(_ => false));
        Check.Equal(2, ReturnScenes.Phase(s => s is "M00" or "M12"));
        var texts = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "return.nl.json")))!;
        foreach (var scene in ReturnScenes.All)
        {
            Check.That(ReturnScenes.Pick(scene.Phase, scene.Id, 0)!.Id != scene.Id, "not twice in a row");
            var (film, spoken) = ReturnFilm.Build(scene, k => texts[k.Id]);
            Check.Equal(spoken.Lines.Length, film.Lines.Length);
            Check.Equal(spoken.Id, film.Scenes[0]);
            Check.That(film.Duration > film.Lines[^1].At + film.Lines[^1].Dur && film.Shots[0].T == 0, "timing");
        }
    }

    [Test]
    public static void ShopWindowsBreakOnAHitAndAreWholeAgain()
    {
        var interior = new BakedInterior("winkel", null, "", "", 0, new DoorFrame(100, 200, 1, 0, 0, -1), 1, 2.2,
            [new Window(1, 3, 0.4, 2.4, true), new Window(4, 4.5, 1, 2, false)], []);
        var pane = ShopWindowSystem.Find(7, interior, 102, 200.2) ?? throw new InvalidOperationException("no pane");
        Check.That(ShopWindowSystem.Find(7, interior, 102, 204) is null, "too far");
        var system = new ShopWindowSystem((_, _) => pane);
        var sim = new Core.Simulation(1);
        sim.Add(system);
        sim.Publish(new VehicleImpact(new EntityId(1), new WorldPos(102, 200), 0.2));
        sim.Step();
        Check.Equal(0, system.Count, "a tap");
        sim.Publish(new WeaponHit(One, "knuppel", HitSurface.Wall, new WorldPos(102, 200)));
        sim.Step();
        Check.Equal(1, system.Count);
        for (var i = 0; i < 30 * (ShopWindowSystem.BrokenFor + 2); i++) sim.Step();
        Check.Equal(0, system.Count, "repaired");
    }
}
