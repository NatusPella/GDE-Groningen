namespace Gde.Ui;

/// <summary>Whether a run is driven by a script: such a run never captures the mouse and its window takes no focus.</summary>
public static class MouseRules
{
    // user arguments of tests, bots, probes, screenshots and recordings; a player starts the game without them
    private static readonly HashSet<string> ScriptArguments =
    [
        "--shots", "--shot-at", "--bench", "--demo", "--bot", "--bot-seconds", "--gcstress", "--press", "--open", "--at", "--hud",
        "--cam", "--eye", "--look", "--goto", "--film", "--film-shots", "--trailer", "--trailer-report", "--figures", "--riders",
        "--catalogue", "--lineup", "--scenario", "--role", "--check", "--server", "--report", "--touch", "--no-error-log", "--pad",
        "--points", "--shot-size", "--tap",
    ];

    public static bool Automated(IEnumerable<string> userArgs, IEnumerable<string> engineArgs, string? noMouse) =>
        noMouse == "1"
        || userArgs.Any(a => ScriptArguments.Contains(a.Split('=', 2)[0]))
        || engineArgs.Any(a => a.Split('=', 2)[0] is "--write-movie" or "--quit-after");
}
