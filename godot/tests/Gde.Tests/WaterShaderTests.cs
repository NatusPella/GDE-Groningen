using System.Globalization;
using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>Water, grass and crowns move without jumps: no hourly rollover and no phase that depends on a turning wind.</summary>
public static class WaterShaderTests
{
    private static string Shader(string name) =>
        Regex.Replace(File.ReadAllText(Path.Combine(SideJobRuleTests.Root(), "src", "Gde.Game", name)), "//[^\n]*", "");

    [Test]
    public static void EveryWaveRunsOnTheWrappingClock()
    {
        var water = Shader(Path.Combine("Atmosphere", "water.gdshader"));
        Check.Equal(false, Regex.IsMatch(water, @"\bTIME\b"), "TIME rolls over after an hour");
        // CLOCK(n) and TURNS(n) come round exactly at the wrap only for whole n
        var counts = Regex.Matches(water, @"(?<!define )\b(?:CLOCK|TURNS)\(([^)]*)\)").Select(m => m.Groups[1].Value).ToList();
        Check.That(counts.Count > 8, $"clocks found: {counts.Count}");
        Check.Equal("", string.Join(" ", counts.Where(c => !int.TryParse(c, CultureInfo.InvariantCulture, out _))), "whole numbers");
    }

    [Test]
    public static void NoWavePhaseTurnsWithTheWind()
    {
        // a position kilometres out times a direction that wanders gives another phase every frame
        var water = Shader(Path.Combine("Atmosphere", "water.gdshader"));
        Check.Equal(false, Regex.IsMatch(water, @"slope\(world, (gde_wind|wind_dir)"), "water");
        var wind = Shader(Path.Combine("Nature", "wind.gdshaderinc"));
        Check.Equal(false, Regex.IsMatch(wind, @"dot\(world, (gde_wind|dir)\b"), "gusts");
    }

    [Test]
    public static void NoiseCornersAreHashedWithoutRounding()
    {
        // a hash of (i + 1) * 0.1031 far from the origin differs by the last bit from cell to cell: hard-edged squares
        foreach (var file in new[] { Path.Combine("Atmosphere", "atmosphere.gdshaderinc"), Path.Combine("Nature", "ground.gdshaderinc"), "building.gdshader" })
            Check.Equal(false, Shader(file).Contains("gde_fract_hash(i"), file);
        // and it is still the number of WeatherSystem.Puddle: 1031 / 10000 is the factor of gde_fract_hash
        for (var i = -30000; i <= 30000; i += 7)
        {
            var exact = ((long)i % 10000 + 10000) % 10000 * 1031 % 10000 / 10000.0;
            var plain = i * 0.1031 - Math.Floor(i * 0.1031);
            var apart = Math.Abs(exact - plain);
            Check.That(Math.Min(apart, 1 - apart) < 1e-9, $"corner {i}: {exact} and {plain}");
        }
    }
}
