using Gde.Vehicles;

namespace Gde.Tests;

public static class ModelPackTests
{
    // the two vehicles of the register that the JavaScript game does not have are still built in code
    private static readonly string[] CodeBuilt = ["kipper", "speedboot", "lijnvliegtuig"];

    private static ModelPack Read()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        using var file = File.OpenRead(Path.Combine(dir.FullName, "data-src/vehicles/models.bin.gz"));
        return ModelPack.Read(file);
    }

    [Test]
    public static void BakedModelsCoverTheVehicleRegister()
    {
        var pack = Read();
        var missing = VehicleTests.Catalog().All.Select(v => v.Id).Where(id => !pack.Models.ContainsKey(id)).Except(CodeBuilt);
        Check.Equal("", string.Join(" ", missing));
    }

    [Test]
    public static void BakedModelsAreWholeAndTheSizeOfTheVehicle()
    {
        var pack = Read();
        foreach (var spec in VehicleTests.Catalog().All)
        {
            if (!pack.Models.TryGetValue(spec.Id, out var entry)) continue;
            var (near, far) = (pack.Triangles(entry.Near), pack.Triangles(entry.Far));
            Check.That(near > 100 && far > 50 && far <= near, $"{spec.Id}: {near}/{far} triangles");
            float min = float.MaxValue, max = float.MinValue;
            var painted = false;
            for (var t = 0; t < near; t++)
            {
                var triangle = pack[entry.Near, t];
                painted |= triangle.Surface == 0;
                for (var i = 0; i < 3; i++)
                {
                    var z = triangle.Corner(i).Z;
                    (min, max) = (MathF.Min(min, z), MathF.Max(max, z));
                }
            }
            // a cart has its axle at the origin and a drawbar ahead; a bus trails its rear part, oars and rotors stick out
            Check.That(max - min > spec.Length * 0.6 && max - min < spec.Length * 1.8, $"{spec.Id}: {max - min:0.0} m for {spec.Length} m");
            if (spec.Id is "mug" or "statig" or "klusbus" or "stadsfiets" or "sloep") Check.That(painted, $"{spec.Id}: no paint");
        }
    }

    [Test]
    public static void BakedWheelsTurnAndWindowsAreSeeThrough()
    {
        var pack = Read();
        var car = pack.Models["mug"].Near;
        int wheels = 0, glass = 0;
        for (var t = 0; t < pack.Triangles(car); t++)
        {
            var triangle = pack[car, t];
            if (triangle.Motion is 1 or 2) wheels++;
            if (triangle.Surface == 2 && triangle.Color.A < 255) glass++;
        }
        Check.That(wheels > 100 && glass > 10, $"wheels {wheels}, glass {glass}");
    }
}
