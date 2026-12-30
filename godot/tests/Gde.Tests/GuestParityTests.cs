using System.Text.RegularExpressions;
using Gde.Core;
using Gde.Transit;

namespace Gde.Tests;

/// <summary>Nothing is for the host only (ADR 0069): what E offers at home it offers a guest, and shared runs carry over.</summary>
public static class GuestParityTests
{
    private static string Source(params string[] path) =>
        File.ReadAllText(Path.Combine([AppContext.BaseDirectory, "../../../../../src", .. path]));

    // one board serves host and guest (Main.Interact.cs): each thing the host looks up in its own simulation
    // needs the guest's way of knowing the same, from the picture the host sends
    [Test]
    public static void EverythingEOffersIsOfferedToAGuest()
    {
        var board = Source("Gde.Game", "Main.Interact.cs");
        foreach (var (own, guest) in new[]
        {
            ("NearVehicle", "TryGetVehicleNear"), ("MyVehicle", "TryGetMyVehicle"), ("_street.CarToTake", "status?.Near.Car"),
            ("BoardableNear", "status?.Near.Train"), ("buses.Near", "status?.Near.Bus"), ("PoliceAction", "status?.Near.Police"),
            ("Countryside.CopyTo", "status?.Near.Animal"),
        })
        {
            Check.That(board.Contains(own, StringComparison.Ordinal), $"{own} not found");
            Check.That(board.Contains(guest, StringComparison.Ordinal), $"not offered to a guest: {guest}");
        }
        // what the host sends about the surroundings is all offered; how it is taken rides along
        var near = Regex.Match(Source("Gde.Game", "Multiplayer", "Records.cs"), @"record NearBy\(([^)]*)\)").Groups[1].Value;
        var fields = near.Split(',').Select(f => f.Split('=')[0].Trim().Split(' ')[^1]).Where(f => f is not ("Carried" or "AnimalAt")).ToList();
        Check.That(fields.Count >= 7, $"only {fields.Count} fields found");
        var unread = fields.Where(f => !board.Contains($"Near.{f}", StringComparison.Ordinal)).ToList();
        Check.That(unread.Count == 0, "sent to a guest but not offered: " + string.Join(", ", unread));
        // nothing is offered to the own simulation only
        Check.That(!Regex.IsMatch(board, @"if \(!Guest\b|if \((guest is null|!Guest)\) (At|Self)\b"), "an offer for the host only");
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
