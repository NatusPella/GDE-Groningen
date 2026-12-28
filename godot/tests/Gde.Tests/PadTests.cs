using System.Diagnostics;

namespace Gde.Tests;

public static class PadTests
{
    // the game itself, headless, played with joypad events: GDE_GODOT points at the engine, GDE_WORLD at a baked world
    [Test]
    public static void APadReachesEveryScreenOfTheMenu()
    {
        var godot = System.Environment.GetEnvironmentVariable("GDE_GODOT") is { Length: > 0 } exe ? exe : throw new Skip("GDE_GODOT not set");
        var world = Check.World();
        var folder = Directory.CreateTempSubdirectory("gde-pad").FullName;
        var start = new ProcessStartInfo(godot) { UseShellExecute = false, RedirectStandardOutput = true };
        // nothing of the person who runs the test
        start.Environment["APPDATA"] = folder;
        start.Environment["XDG_DATA_HOME"] = folder;
        foreach (var argument in (string[])["--headless", "--audio-driver", "Dummy", "--path", Path.Combine(RulesSource.Godot, "src", "Gde.Game"), "--",
            $"--data={world}", "--no-films", $"--pad={Path.Combine(RulesSource.Godot, "tests", "Gde.Tests", "pad-walk.pad")}"])
            start.ArgumentList.Add(argument);
        using var game = Process.Start(start)!;
        var reading = game.StandardOutput.ReadToEndAsync();
        if (!game.WaitForExit(900_000))
        {
            game.Kill(true);
            Check.That(false, "the game did not stop");
        }
        var lines = reading.Result.Split('\n');
        var failed = lines.Where(line => line.StartsWith("pad FAIL", StringComparison.Ordinal)).ToList();
        Check.That(failed.Count == 0, "the pad got stuck:\n  " + string.Join("\n  ", failed));
        Check.That(lines.Any(line => line.StartsWith("pad done", StringComparison.Ordinal)), "the walk did not finish");
    }
}
