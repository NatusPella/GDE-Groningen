using Gde.Ui;

namespace Gde.Tests;

public static class MouseGrabTests
{
    [Test]
    public static void OnlyTheHelperTouchesTheMouseMode()
    {
        var src = Path.Combine(SideJobRuleTests.Root(), "src");
        var touches = new System.Text.RegularExpressions.Regex(@"\bMouseMode\s*=(?!=)|MouseModeEnum\.(Captured|Confined)|\b(MouseSetMode|WarpMouse)\b");
        var found = Directory.GetFiles(src, "*.cs", SearchOption.AllDirectories)
            .Where(f => Path.GetFileName(f) != "MouseGrab.cs" && !f.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}"))
            .Where(f => touches.IsMatch(File.ReadAllText(f)))
            .Select(Path.GetFileName);
        Check.Equal("", string.Join(",", found), "use MouseGrab instead of Input.MouseMode");
    }

    [Test]
    public static void ScriptedRunsAreRecognised()
    {
        foreach (var arg in new[] { "--shots=x", "--shot-at=3", "--bench=10", "--demo", "--bot=1", "--trailer=t.json", "--scenario=dedicated" })
            Check.Equal(true, MouseRules.Automated([arg], [], null), arg);
        Check.Equal(true, MouseRules.Automated([], ["--write-movie", "a.avi"], null), "movie");
        Check.Equal(true, MouseRules.Automated([], [], "1"), "GDE_NO_MOUSE");
        Check.Equal(false, MouseRules.Automated(["--world=w", "--data=d", "--quality=hoog", "--join=ABCD"], ["--path", "p"], ""), "a player");
    }
}
