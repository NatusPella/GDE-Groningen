namespace Gde.Tests;

/// <summary>
/// The sources of the JavaScript game, for the tests that hold a frozen table against it. The game is removed after
/// 0.75.0: from then on the frozen table is the source and these tests are skipped.
/// </summary>
internal static class JavaScriptGame
{
    public static string Folder => Directory.Exists(Path) ? Path : throw new Skip("the JavaScript game (game/js) is gone");

    private static string Path => System.IO.Path.Combine(RulesSource.Repo, "game", "js");

    public static string File(string name) => System.IO.Path.Combine(Folder, name);
}
