using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>
/// The look comes from the theme and <c>UiTheme</c> (DESIGN_SYSTEM.md). A view never overrides a style or makes a
/// world label itself: it asks UiTheme (Panel, State, Tint, Face, SetSize) or uses WorldSign. A view that draws a box
/// with its own fill (<c>PrintBox</c>) is counted; the counts in data-src/ui/own-styles.txt only go down.
/// </summary>
public static partial class DesignStyleTests
{
    [GeneratedRegex("""new StyleBox\w+|AddTheme(FontSize|Color|Font|Stylebox)Override|new Label3D(?!\[)""")]
    private static partial Regex Raw();

    [GeneratedRegex("""new PrintBox\b""")]
    private static partial Regex Own();

    // where the styles of the game are made
    private static readonly string[] Makers = ["Ui/UiTheme.cs", "Ui/UiKit.cs", "Ui/WorldText.cs"];

    [Test]
    public static void NoViewGetsNewStylesOfItsOwn()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Directory.Build.props"))) root = root.Parent;
        var game = Path.Combine(root!.FullName, "src", "Gde.Game");
        var allowed = File.ReadAllLines(Path.Combine(root.FullName, "data-src", "ui", "own-styles.txt"))
            .Where(l => l.Length > 0 && l[0] != '#').Select(l => l.Split(' ')).ToDictionary(p => p[0], p => int.Parse(p[1]));
        var over = new List<string>();
        foreach (var file in Directory.EnumerateFiles(game, "*.cs", SearchOption.AllDirectories))
        {
            var name = Path.GetRelativePath(game, file).Replace('\\', '/');
            if (name.StartsWith("obj/") || name.StartsWith(".godot/") || Makers.Contains(name)) continue;
            var code = File.ReadAllText(file);
            if (Raw().IsMatch(code)) over.Add($"{name} overrides a style or makes a label itself");
            var found = Own().Count(code);
            if (found > allowed.GetValueOrDefault(name)) over.Add($"{name} {found} (allowed {allowed.GetValueOrDefault(name)})");
        }
        Check.That(over.Count == 0, "styles outside the theme: " + string.Join(", ", over));
    }
}
