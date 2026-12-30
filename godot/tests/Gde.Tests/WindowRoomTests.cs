using Gde.Interiors;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

/// <summary>The rooms behind the windows are those one walks into (#1975, ADR 0123).</summary>
public static class WindowRoomTests
{
    private static BurglaryRules Rules => new(Content.Burglary);

    [Test]
    public static void EveryKindThatCanBeEnteredHasItsOwnRoomBehindTheGlass()
    {
        foreach (var key in Content.Kinds.Types.Values)
        {
            var parts = key.Split(':');
            var (room, _) = WindowRooms.Of(parts[0], parts.Length > 1 ? parts[1] : null);
            Check.That(room != WindowRoom.Unknown, key);
        }
        Check.Equal((WindowRoom.Cafe, WindowStyle.Goods), WindowRooms.Of("horeca", null), "a bar behind a cafe front");
        Check.Equal((WindowRoom.Shop, WindowStyle.Goods), WindowRooms.Of("winkel", "supermarkt"), "shelves");
        Check.Equal((WindowRoom.Home, WindowStyle.Goods), WindowRooms.Of("woning", null), "a living room");
        Check.Equal(WindowRoom.Hall, WindowRooms.Of("kerk", "kapel").Room, "no living room in a church");
    }

    [Test]
    public static void ALitWindowMeansSomebodyIsThereAndTheBusinessIsOpen()
    {
        var rules = Rules;
        var lit = 0;
        for (var seed = 1UL; seed <= 400; seed++)
        {
            var awake = rules.NewResident(seed, 20).State == ResidentState.Awake;
            var light = WindowRooms.Light("woning", null, seed, 20, true, rules);
            Check.Equal(awake ? WindowLight.On : WindowLight.Off, light, $"home {seed}");
            if (light == WindowLight.On) lit++;
        }
        Check.That(lit is > 100 and < 390, $"an evening street is partly lit: {lit}");
        Check.Equal(WindowLight.Off, WindowRooms.Light("winkel", "bakker", 3, 23, false, rules), "closed is dark");
        Check.Equal(WindowLight.On, WindowRooms.Light("horeca", "cafe", 3, 22, true, rules), "open is lit");
        Check.Equal(WindowLight.Hour, WindowRooms.Light("woning", "appartement", 3, 22, true, rules), "many households");
    }

    [Test]
    public static void TheGridHoldsTheBuildingInsideItsWallsOnly()
    {
        var data = new byte[WindowRoomGrid.Bytes];
        var front = new WindowFront(WindowRoom.Cafe, WindowStyle.Goods, WindowLight.On, 0x102030, 0, Whole: false);
        WindowRoomGrid.Fill(data, 1000, -2000, [new WindowBuilding([(1010, -1990), (1018, -1990), (1018, -1984), (1010, -1984)], 2, front)]);
        int At(int x, int y, int layer = 0) => ((layer * WindowRoomGrid.Size + y) * WindowRoomGrid.Size + x) * 4;
        Check.Equal((byte)4, data[At(10, 10)], "first texel inside");
        Check.Equal((byte)4, data[At(17, 15)], "last texel inside");
        Check.Equal((byte)0, data[At(18, 10)], "east of it");
        Check.Equal((byte)0, data[At(10, 16)], "north of it");
        Check.Equal((byte)2, data[At(12, 12) + 1], "light");
        Check.Equal(WindowRoomGrid.GroundByte(2), data[At(12, 12) + 2], "ground");
        Check.Equal((byte)0, data[At(12, 12) + 3], "homes above");
        Check.Equal((byte)0x20, data[At(12, 12, 1) + 1], "wall colour");
        Check.Equal((byte)0, data[At(12, 12, 2) + 3], "no accent: the shader picks");
        // a building off the grid is skipped, and the grid is cleared
        WindowRoomGrid.Fill(data, 0, 0, [new WindowBuilding([(1010, -1990), (1018, -1990), (1018, -1984)], 2, front)]);
        Check.Equal((byte)0, data[At(10, 10)], "cleared");
    }
}
