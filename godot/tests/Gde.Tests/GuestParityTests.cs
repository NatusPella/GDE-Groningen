using System.Text.RegularExpressions;
using Gde.Core;
using Gde.Transit;

namespace Gde.Tests;

/// <summary>Nothing is for the host only (ADR 0069): what E offers at home it offers a guest, and shared runs carry over.</summary>
public static class GuestParityTests
{
    private static string Source(params string[] path) =>
        File.ReadAllText(Path.Combine([AppContext.BaseDirectory, "../../../../../src", .. path]));

    // the body of a method, up to its closing brace at class level
    private static string Body(string source, string signature)
    {
        var start = source.IndexOf(signature, StringComparison.Ordinal);
        Check.That(start >= 0, $"{signature} not found");
        var end = Regex.Match(source[start..], @"\r?\n    \}\r?\n");
        Check.That(end.Success, $"{signature} does not end");
        return source.Substring(start, end.Index);
    }

    [Test]
    public static void EverythingEOffersIsOfferedToAGuest()
    {
        var own = Body(Source("Gde.Game", "Main.Input.cs"), "(string Prompt, Action Do)? Action()");
        var guest = Body(Source("Gde.Game", "Main.Lan.cs"), "(string Prompt, Action Do)? GuestAction()");
        own = own[(own.IndexOf("if (Guest)", StringComparison.Ordinal) is var at and >= 0 ? own.IndexOf('\n', at) : 0)..];
        // a guest reads these from what the host sees near them instead of from the own simulation
        // and the folk prompts are asked before GuestAction is
        string[] otherwise = ["TakeAction", "NearVehicle", "BoardableNear", "FolkAction"];
        var offered = Regex.Matches(own, @"\b(\w+Action|GarageStore|Fuel|Respray|RideSkip)\(|T\(""([\w.]+)""\)")
            .Select(m => m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value)
            .Where(name => !otherwise.Contains(name)).Distinct().ToList();
        Check.That(offered.Count > 10, $"only {offered.Count} offers found");
        var missing = offered.Where(name => !guest.Contains(name, StringComparison.Ordinal)).ToList();
        Check.That(missing.Count == 0, "not offered to a guest: " + string.Join(", ", missing));
    }

    [Test]
    public static void TheRulesNeverAskWhoIsTheHost()
    {
        var root = Path.Combine(AppContext.BaseDirectory, "../../../../../src/Gde.Simulation");
        var found = Directory.EnumerateFiles(root, "*.cs", SearchOption.AllDirectories)
            // an old save had one player, who becomes the first
            .Where(file => Path.GetFileName(file) != "SaveStore.cs")
            .Where(file => Regex.IsMatch(File.ReadAllText(file), @"\bIsHost\b|\bHostOnly\b|\bLocalPlayer\b|new PlayerId\(1\)"))
            .Select(Path.GetFileName).ToList();
        Check.That(found.Count == 0, "host checks in " + string.Join(", ", found));
    }
}
