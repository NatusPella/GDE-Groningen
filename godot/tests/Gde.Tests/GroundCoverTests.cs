using Gde.World;

namespace Gde.Tests;

public static class GroundCoverTests
{
    private static byte[] Gk1(byte[] palette, Func<int, int, byte> cell)
    {
        var bytes = new byte[2 + palette.Length + GroundCover.Cells * GroundCover.Cells];
        (bytes[0], bytes[1]) = (1, (byte)(palette.Length / 4));
        palette.CopyTo(bytes, 2);
        for (var y = 0; y < GroundCover.Cells; y++)
        for (var x = 0; x < GroundCover.Cells; x++)
            bytes[2 + palette.Length + y * GroundCover.Cells + x] = cell(x, y);
        return bytes;
    }

    [Test]
    public static void GroundColourGrowsIntoEmptyCellsButNotOverWater()
    {
        // colour 0 is grass, colour 1 water; only column 10 has grass and column 40 water
        var colour = GroundCover.Colour(Gk1([0, 120, 60, 2, 10, 20, 30, 10], (x, _) => x == 10 ? (byte)0 : x == 40 ? (byte)1 : (byte)255))!;
        byte[] At(int x) => colour.AsSpan(x * 3, 3).ToArray();
        Check.Equal("4,120,60", string.Join(',', At(10)));
        Check.Equal("4,120,60", string.Join(',', At(14)));
        Check.Equal("0,0,0", string.Join(',', At(15)));
        Check.Equal("0,0,0", string.Join(',', At(40)));
        Check.That(GroundCover.Colour(new byte[] { 2, 0 }) is null, "another version is skipped");
    }

    [Test]
    public static void BuildingsShadeTheGroundNextToThemAndTheWindowWraps()
    {
        // a block of 30 m high in the middle of tile (0, 0), which starts at (330, 75)
        Point[] ring = [new(800, 540), new(860, 540), new(860, 600), new(800, 600)];
        var light = GroundCover.Occlusion([(ring, 30)], 0, 0)!;
        byte At(double x, double y) => light[(int)((y - 75) / 8) * GroundCover.Cells + (int)((x - 330) / 8)];
        Check.That(At(790, 570) < 220, "shade at the wall");
        Check.Equal(GroundCover.Open, At(830, 570), "nothing under the roof");
        Check.Equal(GroundCover.Open, At(600, 570), "open far away");
        Check.That(GroundCover.Occlusion([], 0, 0) is null, "no buildings, no layer");

        var cover = GroundCover.Combine(light, null)!;
        var path = Path.GetTempFileName();
        GroundCover.Write(path, cover);
        Check.That(GroundCover.Read(path)!.AsSpan().SequenceEqual(cover), "read back as written");
        File.Delete(path);

        var window = GroundCover.EmptyWindow();
        GroundCover.Place(window, -1, 0, cover);
        // tile -1 lies at the far end of the window
        var cell = ((int)((570 - 75) / 8) * GroundCover.Window + (GroundCover.Window - GroundCover.Cells + (int)((790 - 330) / 8))) * 4;
        Check.Equal(At(790, 570), window[cell]);
        GroundCover.Place(window, -1, 0, null);
        Check.That(window.AsSpan().SequenceEqual(GroundCover.EmptyWindow()), "emptied again");
    }
}
