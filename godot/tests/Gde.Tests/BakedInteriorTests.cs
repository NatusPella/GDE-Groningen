using Gde.Linked.Interiors;
using Gde.Interiors;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

/// <summary>The baked rooms of the JavaScript game. Those on the data skip when nothing was baked.</summary>
public static class BakedInteriorTests
{
    [Test]
    public static void FlatDoorsAnswerAsTheJavaScriptGame()
    {
        Check.Equal(DoorAnswer.Open, FlatAccess.Ring(12345, 1, 101, 10), "open");
        Check.Equal(DoorAnswer.Open, FlatAccess.Ring(999999, 2, 203, 15), "open");
        Check.Equal(DoorAnswer.Empty, FlatAccess.Ring(4000000000, 3, 302, 21), "empty");
        Check.Equal(DoorAnswer.Night, FlatAccess.Ring(77, 1, 102, 23), "night");
        Check.Equal(DoorAnswer.Busy, FlatAccess.HotelRoom(77, 1, 102), "hotel");
    }

    [Test]
    public static void AHallIsEnteredThroughItsDoorOnly()
    {
        var halls = new HallSet([new Hall("h", 0, 0,
            [new HallRoom(0, 0, 1, 0, 5, 5, 3, false, ""), new HallRoom(0, -6, 1, 0, 1, 2, 3, true, "")], [], [])]);
        Check.That(halls.Indoors(0, 0) && !halls.Indoors(0, -6) && !halls.Indoors(20, 0), "indoors is a room, not its door");
        Check.Equal((bool?)null, halls.Step(0, -12, 0, -11), "outside");
        Check.Equal((bool?)true, halls.Step(0, -8.2, 0, -7), "into the door");
        Check.Equal((bool?)null, halls.Step(-8, 0, -4, 0), "not through a wall");
        Check.Equal((bool?)true, halls.Step(0, -4, 0, -3), "inside");
        Check.Equal((bool?)false, halls.Step(4, 0, 6, 0), "not out through a wall");
        Check.Equal((bool?)true, halls.Step(0, -7.8, 0, -9), "out through the door");
    }

    [Test]
    public static void BakedRoomsCanBeWalkedAndDrawn()
    {
        var directory = Path.Combine(Root(), "data", "wereld", "interiors");
        var store = BakedStore.Open(directory);
        if (store is null) return;
        var random = new Gde.Core.DeterministicRandom(5);
        var rooms = 0;
        var shut = new List<string>();
        foreach (var file in Directory.GetFiles(directory, "*.gin").OrderByDescending(f => new FileInfo(f).Length).ThenBy(f => f).Take(12))
        {
            var name = Path.GetFileNameWithoutExtension(file);
            Check.That(store.ReadTile(name), name);
            foreach (var id in Ids(file).Where(_ => random.Below(10) == 0))
            {
                var interior = store.Get(id)!;
                rooms++;
                foreach (var level in interior.Levels)
                {
                    var layout = level.Layout;
                    Check.That(layout.Hall.Width > 1 && layout.Hall.Depth > 1 && layout.Height > 1.9, $"{name}/{id}: hall");
                    var boxes = BakedBoxes.Build(interior, level, store.Shape);
                    Check.That(boxes.Count is > 5 and < 6000, $"{name}/{id}: {boxes.Count} boxes");
                    foreach (var item in layout.Items)
                        Check.That(item.Rect.U0 > layout.Hall.U0 - 0.5 && item.Rect.U1 < layout.Hall.U1 + 0.5, $"{name}/{id}: {item.Type} outside");
                    if (level.Floor == 0 && !layout.Grid().Reached.Any(x => x)) shut.Add($"{interior.Kind}/{interior.Variant}");
                }
            }
        }
        Check.That(rooms > 20, $"rooms {rooms}");
        Check.That(shut.Count <= rooms / 100, $"no way in: {shut.Count} of {rooms} ({string.Join(",", shut.Distinct())})");
    }

    [Test]
    public static void BuildingsNorthOfTheOriginKeepTheirOwnId()
    {
        Check.Equal(unchecked((long)0x00000064_FFFFFF9C), BakedStore.IdOf(1, -1), "as the bake writes it");
        Check.That(BakedStore.IdOf(5, -10) != BakedStore.IdOf(5, -20), "two buildings");
    }

    private static List<long> Ids(string file)
    {
        using var zipped = new System.IO.Compression.GZipStream(File.OpenRead(file), System.IO.Compression.CompressionMode.Decompress);
        using var r = new BinaryReader(zipped);
        r.ReadUInt32();
        var ids = new long[r.ReadUInt32()];
        for (var i = 0; i < ids.Length; i++)
        {
            ids[i] = r.ReadInt64();
            r.ReadInt64();
        }
        return [.. ids];
    }
}
