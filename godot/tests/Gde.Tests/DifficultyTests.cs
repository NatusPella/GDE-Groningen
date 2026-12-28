using System.Text.Json;
using Gde.Activities;
using Gde.Challenge;
using Gde.Core;
using Gde.Linked.Menu;
using Combat = Gde.Combat;

namespace Gde.Tests;

public static class DifficultyTests
{
    private sealed record Option(string Key, string Group, bool World, string[] Steps, string[] Presets);

    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Root()
    {
        var dir = AppContext.BaseDirectory;
        while (dir is not null && !Directory.Exists(Path.Combine(dir, "data-src"))) dir = Path.GetDirectoryName(dir);
        return dir!;
    }

    [Test]
    public static void OptionsMatchTheJavaScriptGame()
    {
        var exported = JsonSerializer.Deserialize<Option[]>(File.ReadAllText(Path.Combine(Root(), "data-src", "difficulty", "options.json")),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        Check.Equal(17, exported.Length, "options");
        // offside is of the Godot game alone (issue 1179)
        var shared = DifficultyOptions.All.Where(o => o.Key != "footballOffside").ToArray();
        Check.Equal(17, shared.Length, "options");
        var text = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "difficulty.nl.json")))!;
        for (var i = 0; i < exported.Length; i++)
        {
            var (js, own) = (exported[i], shared[i]);
            Check.Equal(js.Key, own.Key);
            Check.Equal(js.World, own.World, js.Key);
            Check.Equal(string.Join(" ", js.Steps), string.Join(" ", own.Steps), js.Key);
            Check.Equal(string.Join(" ", js.Presets), string.Join(" ", own.Presets), js.Key);
            foreach (var step in js.Steps) Check.That(text.ContainsKey($"difficulty.{js.Key}.step.{step}"), "no text " + js.Key);
        }
        Check.Equal(DifficultyOptions.Normal, DifficultyOptions.Resolve(1), "normal is neutral");
    }

    // every step of every option must change the resolved options: nothing may be a dead choice
    [Test]
    public static void EveryOptionChangesSomething()
    {
        foreach (var def in DifficultyOptions.All)
        {
            var seen = def.Steps.Select(s => DifficultyOptions.Resolve(1, new Dictionary<string, string> { [def.Key] = s })).Distinct().Count();
            Check.Equal(def.Steps.Length, seen, def.Key);
        }
    }

    [Test]
    public static void OwnOptionsArePerPlayerAndTheWorldNeedsAVote()
    {
        var simulation = new Simulation();
        var profile = new ProfileSystem();
        DifficultyOptions? world = null;
        profile.World = (_, o) => world = o;
        simulation.Add(profile);
        simulation.Join(One, "een");
        simulation.Enqueue(new SetDifficultyOptionCommand(One, "trafficDensity", "0.5"));
        simulation.Step();
        Check.Equal(0.5, world!.TrafficDensity, "alone decides");
        simulation.Join(Two, "twee");
        simulation.Enqueue(new SetDifficultyOptionCommand(Two, "trafficDensity", "1.25"));
        simulation.Enqueue(new SetDifficultyOptionCommand(Two, "fines", "1.5"));
        simulation.Step();
        Check.Equal(0.5, world.TrafficDensity, "no host right: in a group nobody decides alone");
        Check.Equal(1.5, profile.Options(Two).Fines);
        Check.Equal(1.0, profile.Options(One).Fines);

        var again = new ProfileSystem();
        again.Load(profile.Save());
        Check.Equal(1.5, again.Options(Two).Fines, "saved");
        Check.Equal(0.5, again.WorldOptions.TrafficDensity, "world saved");

        simulation.Enqueue(new SetDifficultyCommand(Two, Combat.Difficulty.Ontspannen));
        simulation.Step();
        Check.Equal(0.5, profile.Options(Two).Fines, "a level is a preset again");
        Check.Equal(("trafficDensity", "1"), ProfileSystem.OptionOf(ProfileSystem.Topic("trafficDensity", "1"))!.Value);
        Check.That(ProfileSystem.OptionOf(ProfileSystem.Topic("fines", "1")) is null, "own options are never voted on");
    }

    [Test]
    public static void MedalsFollowTheTargetFactor()
    {
        var higher = new ActivityDefinition { Id = "x", Category = "c", Rules = "r", Medals = [100, 200, 300] };
        Check.Equal(2, higher.MedalFor(200, 1.0));
        Check.Equal(3, higher.MedalFor(240, 1.25), "relaxed targets");
        Check.Equal(1, higher.MedalFor(200, 0.8), "strict targets");
    }
}
