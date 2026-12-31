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

    // the event names of the JavaScript rules
    private static readonly Dictionary<string, string> Original = new() { ["spilled"] = "knoei", ["boarded"] = "ingestapt", ["balelost"] = "baalweg", ["good"] = "goed", ["wrong"] = "fout", ["ride"] = "rit", ["hooked"] = "aangehaakt", ["call"] = "oproep", ["answered"] = "geholpen", ["missed"] = "gemist", ["toofast"] = "tehard", ["hardbrake"] = "hardremmen", ["halt"] = "halte", ["farm"] = "boerderij", ["complaint"] = "klacht", ["closed"] = "dicht", ["shipthrough"] = "bootdoor" };

    // the same scripts the golden runs in data-src/sidejobs/golden.json were recorded with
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
            // rebalanced on purpose (owner, 29-12): see FairPaysAboutWhatATaxiDoes
            if (id == "kermisdraai") continue;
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
                            if (e is not (RuleEvent.Spilled or RuleEvent.HarbourSpeed or RuleEvent.TooFast or RuleEvent.HardBrake))
                            {
                                var name2 = e.ToString().ToLowerInvariant();
                                events.Add(Original.GetValueOrDefault(name2, name2));
                            }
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

public static class SideJobBalanceTests
{
    // a player who presses once in every phase, as soon as the green starts
    [Test]
    public static void FairPaysAboutWhatATaxiDoes()
    {
        const double PayMultiplier = 1.5, LevelBonus = 0.15, Tick = 1.0 / 30;
        foreach (var level in new[] { 1, 5 })
        {
            var rules = (FairRules)JobRules.Create("kermisdraai", level, () => 0.5);
            var seconds = SideJobSystem.NextRoundDelay;
            for (var i = 0; i < 6000 && !rules.Over; i++, seconds += Tick)
                rules.Step(new RuleInput(Act: rules.Clock >= rules.From + 0.2 && rules.Clock < rules.From + 0.3), Tick);
            var result = rules.Result();
            Check.That(!result.Failed && result.Flawless, $"level {level} clean");
            var pay = Math.Round(result.Base * PayMultiplier * (1 + LevelBonus * (level - 1))) + result.Tip;
            var perMinute = pay / seconds * 60;
            Check.That(perMinute is >= 30 and <= 45, $"level {level}: {perMinute:0} euro a minute");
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

public static class MachinistTests
{
    [Test]
    public static void ServicesMatchTheJavaScriptGame()
    {
        Halt[] halts = [new("H1", 650), new("H2", 1900), new("H3", 2350), new("H4", 3900), new("H5", 4600)];
        var golden = SideJobRuleTests.Golden()["machinist"]!.AsArray();
        Check.Equal(4, golden.Count, "services");
        foreach (var g in golden)
        {
            bool disruptions = g!["storingen"]!.GetValue<bool>(), summer = g["zomer"]!.GetValue<bool>(), lazy = g["lazy"]!.GetValue<bool>();
            // the port always plans both kinds of disruption or none
            if (disruptions != summer) continue;
            var service = TrainService.Start(halts, 0, 39, 10, disruptions)!;
            double c = 0, v = 0, time = 10;
            for (var frames = 0; !service.Finished && frames < 40000; frames++)
            {
                var toStop = service.Current!.S - c;
                bool throttle, brake;
                if (lazy) (throttle, brake) = (v < 30, false);
                else
                {
                    var braking = v * v / (2 * TrainService.Brake * 0.8);
                    var limit = service.SpeedLimit(toStop - braking);
                    (throttle, brake) = toStop <= braking + 1 || v > limit + 0.3 ? (false, v > 0.3) : (v < limit - 0.8, false);
                }
                var held = service.DoorsOpen(time);
                v = Math.Max(0, Math.Min(39, v + (held ? (brake ? -TrainService.Brake : 0) : brake ? -TrainService.Brake : throttle ? 0.9 : -0.05) * 0.1));
                c += v * 0.1;
                time += 0.1;
                service.Step(0.1, c, c + 40, v, time);
            }
            var name = $"disruptions {disruptions} lazy {lazy}";
            var want = g["result"]!;
            var got = service.Result!;
            Check.Equal(want["score"]!.GetValue<int>(), got.Score, name + " score");
            Check.Equal(want["medal"]!.GetValue<int>(), got.Medal, name + " medal");
            Check.Equal(want["made"]!.GetValue<int>(), got.Made, name + " made");
            Check.Equal(want["punct"]!.GetValue<int>(), got.Punctual, name + " punctual");
            Check.Equal(want["comfort"]!.GetValue<int>(), got.Comfort, name + " comfort");
            Check.Equal(want["veilig"]!.GetValue<int>(), got.Safe, name + " safe");
            Check.Equal(want["faults"]!.GetValue<int>(), got.Faults, name + " faults");
            Check.Equal(want["faultless"]!.GetValue<bool>(), got.Faultless, name + " faultless");
            Check.Equal(want["reizigers"]!.GetValue<int>(), got.Riders, name + " riders");
            Check.That(Math.Abs(want["kaart"]!.GetValue<double>() - got.Fares) < 0.001, name + " fares");
            Check.Equal(g["pay"]!.GetValue<int>(), service.Pay, name + " pay");
            Check.Equal(string.Join(',', g["scores"]!.AsArray().Select(x => x!.GetValue<int>())), string.Join(',', service.Plan.Select(p => (int)p.Score)), name + " scores");
        }
        foreach (var m in SideJobRuleTests.Golden()["medals"]!.AsArray())
        {
            var (points, medal) = TrainService.ServiceMedal(m!["g"]!.GetValue<double>(), m["o"]!.GetValue<double>(), m["v"]!.GetValue<double>(), m["f"]!.GetValue<int>());
            Check.Equal(m["punten"]!.GetValue<int>(), points, "points");
            Check.Equal(m["index"]!.GetValue<int>(), medal, "service medal");
        }
    }

    [Test]
    public static void TheTaxiClockIsThatOfTheJavaScriptGame()
    {
        var calm = new Gde.SideJobs.Fare("a", "b", ["c"], Careful: true);
        Check.Equal(35.0, Gde.SideJobs.TaxiRun.RideTime(calm, 0, 8, 5), "floor");
        Check.That(Math.Abs(Gde.SideJobs.TaxiRun.RideTime(calm, 750, 0, 1) - 173) < 0.001, "careful");
        Check.That(Math.Abs(Gde.SideJobs.TaxiRun.RideTime(calm, 750, 0, 2) - 173 * 0.97) < 0.001, "a level tightens");
    }

    [Test]
    public static void FreightFinesAndConvoyBonus()
    {
        Check.Equal(0, Gde.SideJobs.FreightRun.SpeedFine(20.8, 19), "ten percent is free");
        Check.Equal(40 + 24, Gde.SideJobs.FreightRun.SpeedFine(22.9, 19), "over");
        Check.Equal(0, Gde.SideJobs.FreightRun.SpeedFine(30, Gde.SideJobs.FreightRun.LoadLimit("cold")), "no limit");
        Check.Equal(0, Gde.SideJobs.FreightRun.Convoy(1000, 29, 30), "too short together");
        Check.Equal(60, Gde.SideJobs.FreightRun.Convoy(1000, 50, 100), "half the time together");
    }

    [Test]
    public static void WaitingAtARedSignalDoesNotAllocate()
    {
        var service = TrainService.Start([new("H1", 1000), new("H2", 2000)], 0, 39, 0)!;
        service.Step(0.01, 400, 440, 0, 1);
        Check.That(service.Ahead?.Text.Id == "sidejobs.lit.sein_op_rood_wacht_nog_0_s", "standing at the signal");
        Check.Equal(0L, Check.Allocated(() => { for (var i = 0; i < 100; i++) service.Step(0.001, 400, 440, 0, 1); }), "bytes");
    }

    [Test]
    public static void TheDoorsOpenOnlyAtAPlatform()
    {
        var service = TrainService.Start([new("H1", 100), new("H2", 900)], 0, 39, 0, false)!;
        service.PressDoors(0, 0);
        Check.Equal("sidejobs.lit.de_deuren_gaan_alleen_open_stilstaand_aan", service.Notices[0].Text.Id);
        service.Step(1, 50, 90, 8, 5);
        service.Step(1, 100, 140, 0, 20);
        Check.That(service.DoorsOpen(21), "open at the halt");
        service.PressDoors(21, 0);
        Check.Equal("sidejobs.lit.wacht_even_er_stappen_nog_reizigers_in", service.Notices[0].Text.Id);
        service.Abandon();
        Check.Equal(0, service.Pay, "abandoned pays nothing");
        Check.That(TrainService.Start([new("H0", 2)], 0, 39, 0) is null, "no halt ahead");
    }

    [Test]
    public static void WhatTheConductorSellsIsNotTheDriversMoney()
    {
        var service = TrainService.Start([new("H1", 100), new("H2", 900), new("H3", 1800)], 0, 39, 0, false)!;
        service.Step(1, 50, 90, 8, 5);
        service.Step(1, 100, 140, 0, 20);
        var (queue, fares) = (service.Ticketless, service.Fares);
        Check.That(queue > 0 && service.DoorsOpen(21), "somebody got on without a ticket");
        Check.That(service.SellTicket(21, toFares: false), "sold");
        Check.Equal(queue - 1, service.Ticketless, "nobody is sold two");
        Check.Equal(fares, service.Fares);
    }
}

public static class FryerRuleTests
{
    [Test]
    public static void ShiftsMatchTheJavaScriptGame()
    {
        var golden = SideJobRuleTests.Golden()["fryer"]!.AsArray();
        Check.Equal(3, golden.Count, "shifts");
        foreach (var g in golden)
        {
            var (level, sloppy) = (g!["level"]!.GetValue<int>(), g["sloppy"]!.GetValue<int>());
            long seed = level * 77 + sloppy + 5;
            var rules = new FryerRules(() => (seed = seed * 48271 % 2147483647) / 2147483647.0) { Level = level, Feast = g["feast"]!.GetValue<bool>() };
            var log = new List<string>();
            void Note()
            {
                foreach (var e in rules.Events)
                    log.Add(e.Kind == FryerRules.Kind.Served
                        ? string.Create(System.Globalization.CultureInfo.InvariantCulture, $"served {e.Base:0.0} {e.Tip} {(e.Flawless ? "true" : "false")}")
                        : e.Kind.ToString().ToLowerInvariant());
            }
            for (var step = 1; step <= 2400; step++)
            {
                rules.Step(0.1);
                Note();
                if (sloppy > 0 && step % (sloppy * 10) == 0) { rules.Press(step % 5); Note(); }
                if (step % 3 != 0) continue;
                for (var snack = 0; snack < FryerRules.Kinds; snack++)
                {
                    var (frying, ready) = snack == FryerRules.Sauce ? (false, false) : rules.Frying(snack);
                    if (rules.Missing(snack) <= 0 || frying && !ready) continue;
                    rules.Press(snack);
                    Note();
                    break;
                }
            }
            Check.Equal(g["served"]!.GetValue<int>(), rules.Served, $"served at level {level}");
            Check.Equal(string.Join(';', g["log"]!.AsArray().Select(x => x!.GetValue<string>())), string.Join(';', log), $"level {level}");
        }
    }
}

public static class SnackCateringTests
{
    [Test]
    public static void OffersMatchTheJavaScriptGame()
    {
        var rules = Gde.Business.BusinessCatalog.Load(Path.Combine(SideJobRuleTests.Root(), "data-src", "business")).Catering;
        var golden = SideJobRuleTests.Golden()["catering"]!.AsArray();
        for (var day = 0; day < golden.Count; day++)
            Check.Equal(string.Join(';', golden[day]!.AsArray().Select(x => x!.GetValue<string>())),
                string.Join(';', Gde.Business.SnackCatering.Offers(rules, day).Select(o => $"{o.Feast} {o.Kg} {o.Days} {o.Pay}")), $"day {day}");
    }
}
