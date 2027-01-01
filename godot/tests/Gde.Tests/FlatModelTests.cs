using Gde.Economy;
using Gde.Rooms;

namespace Gde.Tests;

/// <summary>The baked flat of Tammo and Tessa and the rules that go with it.</summary>
public static class FlatModelTests
{
    private static string Data(params string[] parts) => Path.Combine([RulesSource.Godot, "data-src", .. parts]);

    [Test]
    public static void TheBakedFlatHasItsShellAndFurniture()
    {
        var flat = FlatModel.Load(Data("home", "flat.bin.gz"));
        foreach (var part in (string[])["base", "facade", "door", "replace:bed", "replace:bank", "replace:tv"])
            Check.That(flat.TryGetValue(part, out var v) && v.Length > 0 && v.Length % 3 == 0, part);
        Check.That(flat["base"].Length > 30_000, "walls, floors and furniture, not a few blocks");
        Check.That(flat.Values.All(p => p.All(v => v.X is > -2 and < 40 && v.Y is > -5 and < 8 && v.Z is > -3 and < 40)), "in flat metres");
    }

    [Test]
    public static void EveryThingInTheFlatCanBeWalkedTo()
    {
        var plan = HomeCatalog.Load(Data("home")).Plans["toren"];
        WalkedTo(plan, plan.Solids, FlatFill.Furnished);
        // just moved in: only the kitchen, the mattress and the boxes stand in the way
        WalkedTo(plan, [.. FlatModel.FixedSolids(plan.Solids), FlatModel.Mattress, FlatModel.ClothesBox, .. FlatModel.SeatBoxes], FlatFill.Bare);
        WalkedTo(plan, FlatModel.FixedSolids(plan.Solids), FlatFill.Empty);
    }

    private static void WalkedTo(HomePlan plan, IEnumerable<float[]> solids, FlatFill fill)
    {
        var walk = new RoomWalk(plan.W, plan.D, plan.Walls, [.. solids.Select(s => new FloorBox(s[0], s[1], s[2], s[3]))]);
        // a flood fill from the lift door over a fine grid
        const double step = 0.1;
        var seen = new HashSet<(int, int)>();
        var open = new Stack<(int, int)>([((int)Math.Round(FlatModel.Entry.X / step), (int)Math.Round(FlatModel.Entry.Z / step))]);
        var reached = new HashSet<string>();
        while (open.TryPop(out var cell))
        {
            var (x, z) = (cell.Item1 * step, cell.Item2 * step);
            if (!walk.Free(x, z) || !seen.Add(cell)) continue;
            if (FlatModel.UseAt(x, z, fill) is { } use) reached.Add(use);
            foreach (var (dx, dz) in new[] { (1, 0), (-1, 0), (0, 1), (0, -1) }) open.Push((cell.Item1 + dx, cell.Item2 + dz));
        }
        Check.Equal("", string.Join(", ", FlatModel.UsesOf(fill).Select(u => u.Id).Except(reached)), "out of reach, " + fill);
    }

    [Test]
    public static void AFlatWithoutFurnitureKeepsItsFloorsAndKitchen()
    {
        var shell = FlatModel.Load(Data("home", "flat.bin.gz"))["base"];
        var bare = FlatModel.Unfurnished(shell);
        Check.That(bare.Length % 3 == 0 && bare.Length < shell.Length * 0.8, $"the furniture is out: {bare.Length} of {shell.Length}");
        static bool Loose(FlatVertex v) => v.X is > 0.3f and < 6.5f && v.Z is > 0.4f and < 4.8f && v.Y > 0.1f;
        Check.That(shell.Any(Loose), "the living room had furniture");
        Check.That(!bare.Any(Loose), "and has none left");
        Check.That(bare.Any(v => v.X > 10.1f && v.Z is > 1.3f and < 1.9f && v.Y > 1.2f), "the fridge stays");
        Check.That(bare.Chunk(3).Any(t => t.All(v => v.Y is > 0 and < 0.025f) && t.Min(v => v.X) < 3 && t.Max(v => v.X) > 3 && t.Min(v => v.Z) < 2 && t.Max(v => v.Z) > 2), "the floor stays");
    }

    [Test]
    public static void TheTalkInTheFlatNeverGoesThroughAWall()
    {
        // every flat one can start in
        foreach (var id in new[] { "toren", "galerij", "hoek", "dak" }) Walked(id);
    }

    private static void Walked(string id)
    {
        var plan = HomeCatalog.Load(Data("home")).Plans[id];
        var walk = new RoomWalk(plan.W, plan.D, plan.Walls, [.. plan.Solids.Select(s => new FloorBox(s[0], s[1], s[2], s[3]))]);
        var (tammo, tessa) = (new FlatActor(FlatStaging.TammoStart), new FlatActor(FlatStaging.TessaStart));
        foreach (var beat in FlatStaging.Beats)
        {
            (tammo.Looks, tessa.Looks) = (beat.TammoLooks, beat.TessaLooks);
            tammo.Walk(beat.Tammo);
            tessa.Walk(beat.Tessa);
            for (var t = 0.0; t < 2; t += 0.05)
            {
                tammo.Step(0.05, FlatStaging.Pace);
                tessa.Step(0.05, FlatStaging.Pace);
                Check.That(walk.Free(tammo.At.X, tammo.At.Z), $"Tammo in {id} at {tammo.At}");
                Check.That(walk.Free(tessa.At.X, tessa.At.Z), $"Tessa in {id} at {tessa.At}");
            }
        }
        tammo.Arrive();
        tessa.Arrive();
        Check.Equal(FlatStaging.TammoEnd, tammo.At, "ends where play starts");
        Check.Equal(FlatStaging.TessaEnd, tessa.At);
    }

    [Test]
    public static void TheTalkHasAShotForEveryLine() =>
        Check.Equal(File.ReadAllText(Data("story", "dialogue.act1.json")).Split("\"id\": \"h1x-flat\"")[1].Split("\"id\":")[0].Split("\"speaker\"").Length - 1, FlatStaging.Beats.Length);

    [Test]
    public static void OnlyAWallBetweenCameraAndPlayerSinks()
    {
        float[] wall = [0, 5.2f, 6, 5.2f];
        Check.That(FlatModel.Blocks(wall, 3, 8, 3, 3), "between them");
        Check.That(!FlatModel.Blocks(wall, 3, 4, 3, 3), "behind the camera");
    }

    [Test]
    public static void TheRoomsOfTheOpeningAreBaked()
    {
        var sets = FlatModel.Load(Data("cutscenes", "sets.bin.gz"));
        foreach (var name in (string[])["keuken", "omakeuken", "kantoor", "serverkamer", "loket", "woonkamer"])
            Check.That(sets.TryGetValue(name, out var v) && v.Length > 300 && v.Length % 3 == 0, name);
    }
}
