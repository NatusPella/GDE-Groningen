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
}
