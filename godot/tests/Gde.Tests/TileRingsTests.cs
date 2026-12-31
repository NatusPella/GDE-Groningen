using Gde.World;

namespace Gde.Tests;

/// <summary>A computer holds the same tiles whatever its graphics level; a phone holds less and can choose more.</summary>
public static class TileRingsTests
{
    [Test]
    public static void ComputerKeepsItsRings()
    {
        for (var level = 0; level < 4; level++)
            Check.That(TileRings.Of(false, level) == new TileRings(1600, 1900, 750, 1000, 450, 500, 300, 260, 1), $"level {level} changed on a computer");
    }

    [Test]
    public static void PhoneRingsGrowWithTheLevel()
    {
        for (var level = 1; level < 4; level++)
            Check.That(TileRings.Of(true, level).Load > TileRings.Of(true, level - 1).Load, $"level {level} reaches no further");
        Check.That(TileRings.Of(true, 3) == TileRings.Desktop, "Ultra on a phone is not the set of a computer");
    }

    // full facades and parts are only there for tiles within the detail reach: drawn further, buildings would be missing
    [Test]
    public static void DetailReachesFurtherThanWhatIsDrawnOfIt()
    {
        for (var level = 0; level < 4; level++)
        {
            var rings = TileRings.Of(true, level);
            Check.That(rings.Detail >= rings.Facades && rings.Detail >= rings.Parts && rings.Detail >= rings.Trim, $"level {level}: detail too close");
            Check.That(rings.Unload > rings.Load && rings.DetailUnload > rings.Detail, $"level {level}: no room between loading and dropping");
        }
    }
}
