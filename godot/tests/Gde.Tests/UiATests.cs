using System.Globalization;
using System.Text.RegularExpressions;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>The sizes of the design and the menu frame (the design prototype of 21-12, one and a half times 1280 by 720).</summary>
public static class UiATests
{
    private static string Read(string file) => File.ReadAllText(Path.Combine(RulesSource.Godot, "src/Gde.Game/Ui", file));

    // UiTheme needs the engine, so its constants are read from the source
    private static int Size(string name) =>
        int.Parse(Regex.Match(Read("UiTheme.cs"), $@"\b{name} = (\d+)").Groups[1].Value, CultureInfo.InvariantCulture);

    [Test]
    public static void TypeScaleAndThemeAgree()
    {
        Check.Equal(21, Size("HelpSize"));
        Check.Equal(24, Size("TextSize"));
        Check.Equal(33, Size("ButtonSize"));
        Check.Equal(60, Size("HeadingSize"));
        var theme = Read("gde_theme.tres");
        Check.That(theme.Contains($"default_font_size = {Size("TextSize")}"), "text size of the theme");
        foreach (var (type, size) in new[] { ("Button", "ButtonSize"), ("OptionButton", "ButtonSize"), ("TabBar", "TileSize"), ("TabContainer", "TileSize") })
            Check.That(theme.Contains($"\n{type}/font_sizes/font_size = {Size(size)}"), $"font size of {type}");
    }

    [Test]
    public static void ThemeHasTheEdgesOfTheDesign()
    {
        var theme = Read("gde_theme.tres");
        Check.That(!Regex.IsMatch(theme, @"border_width_\w+ = 2\b"), "a border of 2 is left");
        Check.That(theme.Contains($"border_width_left = {Size("Edge")}") && theme.Contains($"corner_radius_top_left = {Size("Corner")}"), "edge and corner");
    }

    [Test]
    public static void MenuIsNeverWiderThanTheDesign()
    {
        Check.Equal((1.0, 0.0, 1920.0, 1080.0), ScreenLayout.Stage(1920, 1080, 1600, 900));
        // 2560 by 1080 and 1920 by 800 stretch to these
        Check.Equal((1.0, 320.0, 1920.0, 1080.0), ScreenLayout.Stage(2560, 1080, 1600, 900));
        Check.Equal((1.0, 336.0, 1920.0, 1080.0), ScreenLayout.Stage(2592, 1080, 1600, 900));
        // a large interface size leaves less room: scaled down, still nothing cut off
        var (scale, left, width, height) = ScreenLayout.Stage(1280, 720, 1600, 900);
        Check.Equal((0.8, 0.0, 1600.0, 900.0), (scale, left, width, height));
    }
}
