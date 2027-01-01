using Gde.World;

namespace Gde.Tests;

public static class MemoryRoomTests
{
    [Test]
    public static void AComputerWithRoomLoadsEverything()
    {
        Check.Equal(MemoryRoom.Ample, MemoryRooms.Of(18000, 16253), "16 GB with room");
        Check.Equal(MemoryRoom.Ample, MemoryRooms.Of(9000, 8100), "8 GB with a page file");
        Check.Equal(MemoryRoom.Ample, MemoryRooms.Of(0, 16253), "not known what is free");
    }

    [Test]
    public static void WithLittleRoomLessIsLoadedAndWithAlmostNoneThePlayerIsTold()
    {
        Check.Equal(MemoryRoom.Tight, MemoryRooms.Of(6000, 16253), "other programs hold most of it");
        Check.Equal(MemoryRoom.Tight, MemoryRooms.Of(12000, 6000), "a small computer");
        Check.Equal(MemoryRoom.Tight, MemoryRooms.Of(0, 6000), "a small computer, free unknown");
        Check.Equal(MemoryRoom.Scarce, MemoryRooms.Of(3000, 16253), "the commit limit of #2047");
    }

    [Test]
    public static void TheFreeMemoryOfLinuxIsMemoryAndSwapTogether()
    {
        Check.Equal(3072L, MemoryRooms.FreeOfMemInfo(["MemTotal: 16000000 kB", "MemAvailable:    2097152 kB", "SwapFree:  1048576 kB"]), "together");
        Check.Equal(0L, MemoryRooms.FreeOfMemInfo(["MemTotal: 16000000 kB"]), "no figure");
    }

    [Test]
    public static void SpareTileMeshesStayWithinTheirBudget()
    {
        var before = BakedTileFile.SpareBudget;
        try
        {
            BakedTileFile.SpareBudget = BakedTileFile.SpareBytes + 100_000;
            for (var i = 0; i < 20; i++)
            {
                var mesh = new BakedMesh { Kind = MeshKind.Ground, Positions = new(1000) };
                BakedTileFile.Recycle(mesh);
            }
            Check.That(BakedTileFile.SpareBytes <= BakedTileFile.SpareBudget, $"{BakedTileFile.SpareBytes} bytes kept");
        }
        finally
        {
            BakedTileFile.SpareBudget = before;
        }
    }
}
