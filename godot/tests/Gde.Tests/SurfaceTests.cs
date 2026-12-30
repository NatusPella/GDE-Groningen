using Gde.Baker;
using Gde.Baker.Models;
using Gde.World;

namespace Gde.Tests;

/// <summary>
/// The surface code of every triangle of every landmark model. building.gdshader draws rooms behind a triangle by its
/// code alone, so a builder that numbers its material groups in another order shows rooms on brick walls and leaves its
/// windows flat black.
/// </summary>
public static class SurfaceTests
{
    [Test]
    public static void NoBrickWallShowsRoomsAndNoWindowGlassIsBrick()
    {
        var path = Path.Combine(Repo(), "godot", "data-src", "landmarks", "landmarks.bin");
        var frozen = Heroes.FrozenModels(path);
        using var inputs = ModelRegistry.Inputs(path)!;
        var registry = ModelRegistry.All;
        var wrong = new SortedDictionary<string, (int Walls, int Panes)>(StringComparer.Ordinal);
        for (var m = 0; m < frozen.Count; m++)
        {
            var input = inputs.RootElement[m];
            var key = ModelRegistry.KeyOf(input);
            var model = registry.Has(key) ? registry.Build(key, input) : frozen[m];
            int walls = 0, panes = 0;
            for (var t = 0; t < model.Col.Count; t++)
            {
                // lamps and other bits too small to show a room are left out
                if (Area(model.Pos, t * 9) < 0.5) continue;
                var colour = model.Col[t];
                int r = (int)(colour & 255), g = (int)((colour >> 8) & 255), b = (int)((colour >> 16) & 255);
                var surface = (int)(colour >> 24) & 15;
                var brick = r > g + 35 && r > b + 35 && r < 200;
                // the blue greys the builders paint their windows with (slate and lead are greyer)
                var glass = b > r + 22 && b >= g && b < 170;
                if (brick && surface is Surface.GlassPlain or Surface.Pane or Surface.ShopPane or Surface.Glass) walls++;
                if (glass && surface == Surface.Brickwork) panes++;
            }
            if (walls + panes == 0) continue;
            var (w, p) = wrong.GetValueOrDefault(key);
            wrong[key] = (w + walls, p + panes);
        }
        Check.That(wrong.Count == 0, $"{wrong.Count} models with swapped surfaces: "
            + string.Join("; ", wrong.Take(20).Select(e => $"{e.Key} walls {e.Value.Walls} panes {e.Value.Panes}")));
    }

    private static double Area(List<double> p, int at)
    {
        double ax = p[at + 3] - p[at], ay = p[at + 4] - p[at + 1], az = p[at + 5] - p[at + 2];
        double bx = p[at + 6] - p[at], by = p[at + 7] - p[at + 1], bz = p[at + 8] - p[at + 2];
        double cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
        return Math.Sqrt(cx * cx + cy * cy + cz * cz) / 2;
    }

    private static string Repo()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        return Path.GetDirectoryName(dir.FullName)!;
    }
}
