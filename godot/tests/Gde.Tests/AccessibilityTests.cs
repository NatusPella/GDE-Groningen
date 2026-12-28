using System.Diagnostics;
using Gde.Ui;

namespace Gde.Tests;

public static class AccessibilityTests
{
    [Test]
    public static void AControlIsCalledByWhatItShows()
    {
        Check.Equal("Doorgaan", AccessNames.Name("Doorgaan", [], "iets anders"));
        Check.Equal("Kaart, 3 nieuw", AccessNames.Name("", ["Kaart", "3 nieuw", "Kaart"], null));
        Check.Equal("Melden", AccessNames.Name("", ["", " "], "Melden"));
        Check.Equal("Volume", AccessNames.Name(null, [], "", "Volume"));
        Check.Equal("", AccessNames.Name(null, [], null));
    }

    [Test]
    public static void MarkupAndArrowsAreNotReadAloud()
    {
        Check.Equal("Tessa: hoi, en [straks]", AccessNames.Clean("[b][color=#ffcc00]Tessa:[/color][/b] hoi\n[font_size=20]en [lb]straks][/font_size]"));
        Check.Equal("Hoog", AccessNames.Clean("‹ Hoog ›"));
    }

    [Test]
    public static void ATooltipIsOnlyRepeatedWhenItSaysMore()
    {
        Check.Equal("", AccessNames.Description("Melden", "melden"));
        Check.Equal("Opent de browser", AccessNames.Description("Melden", "Opent de browser"));
    }

    // every screen of the game itself, headless: GDE_GODOT points at the engine, GDE_WORLD at a baked world
    [Test]
    public static void EveryFocusableControlHasAName()
    {
        var godot = System.Environment.GetEnvironmentVariable("GDE_GODOT") is { Length: > 0 } exe ? exe : throw new Skip("GDE_GODOT not set");
        var world = Check.World();
        var texts = RulesSource.Texts().ToDictionary(text => text.Key, text => text.Value);
        var title = Audit(godot, world, ["--title"], [$"press:{texts["title.new"]}", $"press:{texts["ui.part.instellingen"]}", "quit"]);
        string[] screens =
        [
            "menu:nu", "menu:nu/meldingen", "menu:kaart", "menu:spelen/alles", "menu:spelen/verhaal", "menu:spelen/vervoer", "menu:spelen/werk",
            "menu:spelen/sport", "menu:spelen/album", "menu:bedrijven", "menu:spullen/bij_je", "menu:spullen/kleding", "menu:spullen/garage",
            "menu:samen/samen", "menu:samen/spelers", "menu:samen/uitnodigen", "menu:samen/sessie", "menu:systeem/opslaan", "menu:systeem/instellingen",
            "menu:systeem/moeilijkheid", "menu:systeem/besturing", "menu:systeem/cheats", "menu:systeem/over", "sheet:closet", "sheet:barber",
            "sheet:clothes", "sheet:business", "sheet:farm", "sheet:career", "sheet:album", "sheet:errands", "sheet:pets", "sheet:help",
            "sheet:playlists", "sheet:cheats", "sheet:journal", "counter:kleding", "counter:kapper", "sheet:failed", "wheel", "counter:garage", "rebind", "map", "pause", "licences", "quit",
        ];
        var game = Audit(godot, world, ["--no-films"], screens);
        var findings = title.Concat(game).Where(line => !line.StartsWith("checked ", StringComparison.Ordinal)).Distinct().ToList();
        Check.That(findings.Count == 0, "controls without a name, screens without focus or out of reach:\n  " + string.Join("\n  ", findings));
    }

    private static string[] Audit(string godot, string world, string[] extra, string[] screens)
    {
        var folder = Directory.CreateTempSubdirectory("gde-a11y").FullName;
        var report = Path.Combine(folder, "a11y.txt");
        var start = new ProcessStartInfo(godot) { UseShellExecute = false };
        // nothing of the person who runs the test
        start.Environment["APPDATA"] = folder;
        start.Environment["XDG_DATA_HOME"] = folder;
        var open = string.Join(",", screens.Select((screen, i) => $"{screen}@{4 + 1.5 * i:0}"));
        foreach (var argument in (string[])["--headless", "--audio-driver", "Dummy", "--path", Path.Combine(RulesSource.Godot, "src", "Gde.Game"), "--",
            $"--data={world}", $"--a11y={report}", $"--open={open}", .. extra])
            start.ArgumentList.Add(argument);
        using var game = Process.Start(start)!;
        if (!game.WaitForExit(600_000))
        {
            game.Kill(true);
            Check.That(false, "the game did not stop");
        }
        Check.That(File.Exists(report), "the game wrote no report");
        var lines = File.ReadAllLines(report);
        Console.WriteLine($"a11y {string.Join(' ', extra)}: {lines[0]}, {lines.Length - 1} finding(s)");
        foreach (var line in lines.Skip(1)) Console.WriteLine("  " + line);
        return lines;
    }
}
