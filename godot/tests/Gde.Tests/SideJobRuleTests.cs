using System.Text.Json.Nodes;
using Gde.Core;
using Gde.SideJobs;

namespace Gde.Tests;

public static class SideJobRuleTests
{
    public static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    public static JsonNode Golden() => JsonNode.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "sidejobs", "golden.json")))!;

    public static Dictionary<string, string> Flavor() =>
        System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "sidejobs.flavor.nl.json")))!;

    private static Func<double> Lcg(long seed) => () => (seed = seed * 48271 % 2147483647) / 2147483647.0;

    private sealed record Segment(int N, RuleInput Input, HelpInput? Help);

    // the same scripts as data-src/sidejobs/extract.mjs
    private static readonly Dictionary<string, (int Passes, Segment[] Segments)> Scripts = new()
    {
        ["calm"] = (40, [new(8, new(Speed: 0.3, Dist: 2), null)]),
        ["drive"] = (16, [new(20, new(Speed: 12, Dist: 200), null), new(16, new(Speed: 0.3, Dist: 2), null)]),
        ["wild"] = (6, [new(40, new(Speed: 24, Decel: 6, Lat: 6, Dist: 300, Bump: 0.3), null), new(8, new(Speed: 0, Dist: 2), null)]),
        ["timing"] = (30, [new(6, new(Dist: 2), null), new(1, new(Dist: 2, Act: true), null), new(12, new(Dist: 2), null)]),
        ["slow"] = (1, [new(500, new(Speed: 1, Dist: 100), null)]),
        ["harbour"] = (8, [new(24, new(Speed: 6, Dist: 50, Harbour: true), null), new(8, new(Speed: 0.5, Dist: 2), null)]),
        ["help"] = (30, [new(4, new(Dist: 2), new HelpInput(0, 2, 2))]),
    };

    [Test]
    public static void RulesMatchTheJavaScriptGame()
    {
        var texts = Flavor();
        var runs = Golden()["rules"]!.AsArray();
        Check.That(runs.Count >= 140, "golden runs missing");
        foreach (var g in runs)
        {
            var (id, level, script) = (g!["id"]!.GetValue<string>(), g["level"]!.GetValue<int>(), g["script"]!.GetValue<string>());
            var name = $"{id} {level} {script}";
            var rules = JobRules.Create(id, level, Lcg(level * 1000 + 7));
            var (passes, segments) = Scripts[script];
            var events = new List<string>();
            var helped = new List<int>();
            var steps = 0;
            for (var pass = 0; pass < passes && !rules.Over; pass++)
                foreach (var seg in segments)
                    for (var k = 0; k < seg.N && !rules.Over; k++)
                    {
                        if (seg.Help is { } h && k == 0) helped.Add(rules.Help(h).Ok ? steps : -1);
                        steps++;
                        rules.Step(seg.Input, 0.25);
                        foreach (var e in rules.Events)
                            if (e is not (RuleEvent.Knoei or RuleEvent.HarbourSpeed or RuleEvent.Tehard or RuleEvent.Hardremmen))
                                events.Add(e.ToString().ToLowerInvariant());
                    }
            var result = rules.Result();
            Check.Equal(g["steps"]!.GetValue<int>(), steps, name + " steps");
            Check.Equal(string.Join(',', g["events"]!.AsArray().Select(e => e!.GetValue<string>().ToLowerInvariant())), string.Join(',', events), name + " events");
            Check.Equal(string.Join(',', g["helped"]!.AsArray().Select(e => e!.GetValue<int>())), string.Join(',', helped), name + " helped");
            Check.Equal(g["base"]!.GetValue<int>(), result.Base, name + " base");
            Check.Equal(g["tip"]!.GetValue<int>(), result.Tip, name + " tip");
            Check.Equal(g["flawless"]!.GetValue<bool>(), result.Flawless, name + " flawless");
            Check.Equal(g["failed"]!.GetValue<bool>(), result.Failed, name + " failed");
            Check.Equal(g["text"]!.GetValue<string>(), texts.GetValueOrDefault(result.Text.Id, result.Text.Id).Replace("{0}", result.Value.ToString()), name + " text");
        }
    }
}

public static class SideJobFlavorTests
{
    private static SideJobData Data() => SideJobData.Load(Path.Combine(SideJobRuleTests.Root(), "data-src", "sidejobs"));

    [Test]
    public static void EveryJobHasItsBossAndEveryLineExists()
    {
        var data = Data();
        var texts = SideJobRuleTests.Flavor();
        Check.Equal("", string.Join(",", data.Jobs.Keys.Where(j => j != "rondvaarttour" && data.FlavorOf(j).Intro is not { Length: > 0 })), "without intro");
        Check.Equal(26, data.Flavor.Jobs.Values.Count(j => j.Card is not null), "rule cards");
        Check.Equal(10, data.Flavor.Jobs.Values.Count(j => j.Beat is not null), "beats");
        var keys = data.Flavor.Jobs.Values.SelectMany(j => j.TextKeys()).Concat(data.Flavor.Milestones.Select(m => m.Text));
        Check.Equal("", string.Join(",", keys.Where(k => !texts.ContainsKey(k)).Take(5)), "missing texts");
    }

    [Test]
    public static void EveryLiteralTheCodeNamesExists()
    {
        var texts = SideJobRuleTests.Flavor();
        var missing = new List<string>();
        foreach (var file in Directory.GetFiles(Path.Combine(SideJobRuleTests.Root(), "src"), "*.cs", SearchOption.AllDirectories))
            foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(File.ReadAllText(file),
                @"(?:Lit|Nothing|Failed)\(""([a-z0-9_]+)""\)"))
                if (!texts.ContainsKey("sidejobs.lit." + m.Groups[1].Value)) missing.Add(m.Groups[1].Value);
        Check.Equal("", string.Join(",", missing.Distinct()), "missing literals");
    }
}
