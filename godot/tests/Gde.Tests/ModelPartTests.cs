using Gde.Vehicles;

namespace Gde.Tests;

public static class ModelPartTests
{
    [Test]
    public static void ACarModelMarksThePartsThatCanComeOff()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        using var file = File.OpenRead(Path.Combine(dir.FullName, "data-src/vehicles/models.bin.gz"));
        var pack = ModelPack.Read(file);
        var found = LooseParts.None;
        var index = pack.Models["mug"].Near;
        for (var t = 0; t < pack.Triangles(index); t++)
        {
            var part = pack[index, t].Motion / 16;
            if (part > 0) found |= (LooseParts)(1 << (part - 1));
        }
        Check.Equal(LooseParts.Grille | LooseParts.Mirrors | LooseParts.Hubcaps | LooseParts.Exhaust, found);
    }
}
