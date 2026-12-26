namespace Gde.Tests;

/// <summary>
/// Long play on the real city with every system at once. GDE_SOAK_MINUTES sets the game time per
/// scenario (default 8, so the empty server and several saves and loads come by).
/// </summary>
public static class SoakTests
{
    private static int Ticks() =>
        (int)(30 * 60 * (double.TryParse(System.Environment.GetEnvironmentVariable("GDE_SOAK_MINUTES"), System.Globalization.CultureInfo.InvariantCulture, out var m) ? m : 8));

    private static void Play(int players, int seed)
    {
        using var rig = new SoakRig(players, seed);
        var stats = rig.Run(Ticks(), saveEvery: 2700);
        Console.WriteLine($"soak {players}p seed {seed}: {stats}");
        Console.WriteLine(rig.CostTable());
        Console.WriteLine("  " + string.Join(", ", rig.Seen.OrderBy(s => s.Key, StringComparer.Ordinal).Select(s => $"{s.Key.Replace("Gde.", "")}={s.Value}")));
        foreach (var expected in new[]
                 {
                     "Gde.Vehicles.VehicleEntered", "Gde.Police.WantedChanged", "Gde.Story.StepCompleted", "Gde.Core.MoneyChanged",
                     "Gde.Environment.TimeSkipped", "Gde.Core.PlayerLeft",
                 })
            Check.That(rig.Seen.GetValueOrDefault(expected) > 0, $"the run never produced {expected}");
    }

    [Test]
    public static void SoakOnePlayer() => Play(1, seed: 1);

    [Test]
    public static void SoakFourPlayers() => Play(4, seed: 2);

    /// <summary>Same seed, same commands: the authoritative game must not differ between runs.</summary>
    [Test]
    public static void SameSeedSameGame()
    {
        static string Run()
        {
            using var rig = new SoakRig(4, seed: 5);
            for (var i = 0; i < 2400; i++) rig.Step();
            return rig.Session.Simulation.Save().ToJsonString();
        }
        var (first, second) = (Run(), Run());
        Check.That(first == second, $"runs differ {SoakRig.Around(first, second)}");
    }
}
