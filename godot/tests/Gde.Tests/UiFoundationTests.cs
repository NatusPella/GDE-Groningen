using System.Reflection;
using System.Globalization;
using System.Text.RegularExpressions;
using Gde.Settings;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>Scaling, safe area, the one theme and settings that do something.</summary>
public static class UiFoundationTests
{
    [Test]
    public static void SmallestTextStaysReadableOnEveryScreen()
    {
        foreach (var (width, height) in new[] { (1280, 720), (1280, 800), (1920, 1080), (3840, 2160), (3440, 1440) })
        {
            var scale = ScreenLayout.Scale(width, height, 1);
            Check.That(ScreenLayout.MinFont * scale >= ScreenLayout.ReadablePixels - 0.001, $"{width}x{height}: {ScreenLayout.MinFont * scale}");
        }
        Check.Equal(1.0, ScreenLayout.ContentFactor(3840, 2160, 1));
        Check.Equal(2.0, ScreenLayout.Scale(3840, 2160, 1));
        Check.Equal(1.2, ScreenLayout.ContentFactor(1920, 1080, 1.2));
        Check.Equal(1.0, ScreenLayout.ContentFactor(0, 0, 1));
        Check.Equal(2.0, ScreenLayout.TextFactor(1920, 1080, 1, 2));
        Check.Equal(1.5, ScreenLayout.TextFactor(1280, 720, 1, 2));
        Check.Equal(1.3, ScreenLayout.TextFactor(1280, 720, 1, 1.3));
    }

    [Test]
    public static void HudStaysOffTheEdge()
    {
        Check.Equal(54.0, ScreenLayout.HudEdge(1920, 1080, 1));
        Check.Equal(0.0, ScreenLayout.HudExtra(1920, 1080, 1, HudMargin.Normal, true));
        Check.Equal(56.0, ScreenLayout.HudExtra(1920, 1080, 1, HudMargin.Extra, true));
        Check.That(ScreenLayout.HudExtra(3440, 1440, 1.333, HudMargin.Normal, true) > 0, "ultrawide moves in");
        Check.Equal(0.0, ScreenLayout.HudExtra(3440, 1440, 1.333, HudMargin.Normal, false));
    }

    [Test]
    public static void SafeAreaGivesInsets()
    {
        Check.Equal((0d, 40d, 0d, 0d), ScreenLayout.Insets((0, 0, 1000, 800), (0, 40, 1000, 760)));
        Check.Equal((0d, 0d, 0d, 0d), ScreenLayout.Insets((100, 100, 500, 400), (0, 0, 2000, 1200)));
    }

    [Test]
    public static void EverySettingIsReadOutsideTheSettingsPage()
    {
        var code = string.Join('\n', RulesSource.Files("src/Gde.Game", "*.cs")
            .Where(f => Path.GetFileName(f) is not ("SettingsPage.cs" or "GameSettings.cs")).Select(File.ReadAllText));
        foreach (var property in typeof(GameSettings).GetProperties(BindingFlags.Public | BindingFlags.Instance))
        {
            // read through what GameSettings derives from them
            var name = property.Name switch { "Rage" => "RageFactor", "Shake" => "ShakeFactor", var n => n };
            Check.That(Regex.IsMatch(code, $@"\b(settings|Settings|Current|s)\.{name}\b"), $"setting {property.Name} has no reader");
        }
    }

    [Test]
    public static void OneThemeAndNoFontBelowTheMinimum()
    {
        var files = RulesSource.Files("src/Gde.Game", "*.cs").ToList();
        foreach (var file in files)
        {
            var code = File.ReadAllText(file);
            Check.That(!code.Contains("new Theme"), $"{RulesSource.Relative(file)} makes its own theme");
            foreach (Match size in Regex.Matches(code, @"AddThemeFontSizeOverride\(""\w+"", (\d+)\)"))
                Check.That(int.Parse(size.Groups[1].Value, CultureInfo.InvariantCulture) >= ScreenLayout.MinFont, $"{RulesSource.Relative(file)}: {size.Value}");
        }
        var theme = File.ReadAllText(Path.Combine(RulesSource.Godot, "src/Gde.Game/Ui/gde_theme.tres"));
        foreach (Match size in Regex.Matches(theme, @"font_sizes?(?:/font_size)? = (\d+)"))
            Check.That(int.Parse(size.Groups[1].Value, CultureInfo.InvariantCulture) >= ScreenLayout.MinFont, size.Value);
        var variations = Regex.Matches(theme, @"^(\w+)/base_type", RegexOptions.Multiline).Select(m => m.Groups[1].Value).ToHashSet();
        foreach (var file in files)
            foreach (Match used in Regex.Matches(File.ReadAllText(file), @"ThemeTypeVariation = ""(\w+)"""))
                Check.That(variations.Contains(used.Groups[1].Value), $"{RulesSource.Relative(file)}: unknown variation {used.Groups[1].Value}");
    }
}
