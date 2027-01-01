using System.Text;
using System.Text.Json.Nodes;
using Gde.Telemetry;

namespace Gde.Tests;

/// <summary>Crash reports and play statistics (ADR 0132). Nothing here goes on the wire: the transport is a list.</summary>
public static class TelemetryTests
{
    private sealed class Wire : ITelemetryTransport
    {
        public readonly List<(string Url, string Body, string? Auth)> Posts = [];

        public Task Post(string url, string contentType, byte[] body, string? sentryAuth)
        {
            lock (Posts) Posts.Add((url, Encoding.UTF8.GetString(body), sentryAuth));
            return Task.CompletedTask;
        }
    }

    private static readonly TelemetryApp Game = new("game", "0.75.0", "Windows", "test", "10.0", "Proefkaart");
    private static readonly TimeSpan Long = TimeSpan.FromSeconds(10);

    private static void WithFile(Action<string> test)
    {
        var folder = Directory.CreateTempSubdirectory("gde-privacy-");
        try { test(Path.Combine(folder.FullName, ConsentFile.Name)); }
        finally { folder.Delete(true); }
    }

    private static void Everything(TelemetryClient client, string mark)
    {
        client.Track("step_completed", ("step", "M01"));
        client.Error($"System.InvalidOperationException: {mark}\n   at Gde.Game.Main.Tick()");
        client.Log("warn", "waarschuwing " + mark);
        client.Count("game.hitches", 2);
        client.Sample("game.load_time", 3.5, "second");
        client.Timed(new TimedWork("save.load", DateTime.UtcNow.AddSeconds(-1), DateTime.UtcNow, []));
        client.Flush(Long);
    }

    [Test]
    public static void NothingIsSentWithoutAYes() => WithFile(file =>
    {
        var wire = new Wire();
        var client = new TelemetryClient(wire, Game, file, 1);
        Check.That(client.Consent is null, "asked already");
        Everything(client, "voor het antwoord");
        Check.Equal(0, wire.Posts.Count);
        client.Answer(new Consent());
        Everything(client, "na nee");
        Check.Equal(0, wire.Posts.Count);
        File.WriteAllText(file, "kapot");
        Everything(client, "kapot bestand");
        Check.Equal(0, wire.Posts.Count);
        var silent = new TelemetryClient(null, Game, file, 1);
        silent.Answer(new Consent(true, true));
        Everything(silent, "zonder verzender");
        Check.Equal(0, wire.Posts.Count);
    });

    [Test]
    public static void EachSwitchOnlyOpensItsOwnService() => WithFile(file =>
    {
        var wire = new Wire();
        var client = new TelemetryClient(wire, Game, file, 1);
        client.Answer(new Consent(Statistics: true));
        Everything(client, "cijfers");
        Check.That(wire.Posts.Count > 0 && wire.Posts.All(p => p.Url == "https://eu.i.posthog.com/batch/" && p.Auth is null), "only PostHog");
        wire.Posts.Clear();
        client.Answer(new Consent(Crashes: true));
        Everything(client, "fouten");
        Check.That(wire.Posts.Count > 0 && wire.Posts.All(p => p.Url == "https://o4512701195550720.ingest.de.sentry.io/api/4512701231792208/envelope/"
            && p.Auth!.Contains("sentry_key=88c64050d90f6e7350dfbb293ae5eeba")), "only Sentry");
        var all = string.Concat(wire.Posts.Select(p => p.Body));
        foreach (var type in new[] { "\"type\":\"event\"", "\"type\":\"log\"", "\"type\":\"trace_metric\"", "\"type\":\"transaction\"" })
            Check.That(all.Contains(type), type);
        Check.That(!all.Contains("server_name") && !all.Contains("\"username\"") && !all.Contains("\"email\""), "a person or machine");
        Check.That(all.Split("\"ip_address\":").Skip(1).All(a => a.StartsWith("\"0.0.0.0\"}", StringComparison.Ordinal)), "an address");
    });

    [Test]
    public static void APlayEventCarriesIdsAndNoProfile()
    {
        var body = JsonNode.Parse(Encoding.UTF8.GetString(PostHog.Batch(Game, Guid.Empty,
            [PlayEvent.Make("step_completed", DateTime.UtcNow, ("step", "M01"), ("name", "Jan de Vries"), ("score", 3), ("none", null))])))!;
        Check.Equal(PostHog.Token, body["api_key"]!.GetValue<string>());
        var happened = body["batch"]![0]!;
        var properties = happened["properties"]!.AsObject();
        Check.Equal("step_completed", happened["event"]!.GetValue<string>());
        Check.Equal("M01", properties["step"]!.GetValue<string>());
        Check.Equal(3, properties["score"]!.GetValue<int>());
        Check.That(!properties.ContainsKey("name") && !properties.ContainsKey("none"), "free text went along");
        Check.Equal(false, properties["$process_person_profile"]!.GetValue<bool>());
        Check.Equal(true, properties["$geoip_disable"]!.GetValue<bool>());
        Check.Equal(Guid.Empty.ToString(), properties["distinct_id"]!.GetValue<string>());
    }

    [Test]
    public static void ACrashReportHasTheStackAndNothingOfThePlayer()
    {
        const string text = "System.IO.FileNotFoundException: Could not find 'Jan de Vries' at C:\\Users\\user\\Games\\save.json for jan@example.org on 192.168.1.20\r\n"
            + "   at Gde.Game.Main.Load(String path) in C:\\Users\\user\\src\\Main.cs:line 12\r\n"
            + "   at Godot.Bridge.CSharpInstanceBridge.Call(IntPtr a)";
        var report = CrashReport.Parse(text, names: ["jan", "DESKTOP-JAN"]);
        Check.Equal("System.IO.FileNotFoundException", report.Type);
        Check.Equal(2, report.Frames.Count);
        Check.Equal("Main.cs", report.Frames[0].File!);
        Check.Equal(12, report.Frames[0].Line);
        var envelope = Encoding.UTF8.GetString(report.Envelope(Game, Guid.Empty, DateTime.UtcNow));
        var lines = envelope.Split('\n');
        Check.Equal(Encoding.UTF8.GetByteCount(lines[2]), JsonNode.Parse(lines[1])!["length"]!.GetValue<int>());
        var payload = JsonNode.Parse(lines[2])!;
        Check.Equal("gde-game@0.75.0", payload["release"]!.GetValue<string>());
        Check.Equal("never", payload["sdk"]!["settings"]!["infer_ip"]!.GetValue<string>());
        // Sentry wants the oldest call first
        Check.Equal("Gde.Game.Main.Load(String path)", payload["exception"]!["values"]![0]!["stacktrace"]!["frames"]![1]!["function"]!.GetValue<string>());
        foreach (var secret in new[] { "Jan", "jan", "Users", "192.168", "example.org", "save.json" })
            Check.That(!envelope.Contains(secret), secret);
    }

    [Test]
    public static void TheBacktraceOfGodotsLoggerIsNotPartOfTheStack()
    {
        // what Godot 4.8 hands the logger for an exception in a callback
        const string text = "System.InvalidOperationException: proef\n   at Gde.Game.Main.Tick() in C:\\a\\Main.cs:line 5\n"
            + "\nC# backtrace (most recent call first):\n    [0] void Godot.NativeInterop.ExceptionUtils.LogException(System.Exception) (/root/godot/ExceptionUtils.cs:118)";
        var report = CrashReport.Parse(text, names: []);
        Check.Equal("proef", report.Message);
        Check.Equal("Gde.Game.Main.Tick()", report.Frames.Single().Function);
    }

    [Test]
    public static void PathsAndNamesAreScrubbed()
    {
        Check.Equal("kan <pad>", Scrub.Message("kan /home/user/.local/share/godot/x.log", ["piet"]));
        Check.Equal("kan <pad>", Scrub.Message("kan \\\\server\\deel\\piet.txt", []));
        Check.Equal("map <url>", Scrub.Message("map user://saves/1.json", []));
        Check.Equal("hallo <naam> op <naam>", Scrub.Message("hallo Piet op LAPTOP-7", ["piet", "laptop-7"]));
        Check.Equal("can't open '…' now", Scrub.Message("can't open \"Piet z'n groep\" now", []));
        Check.Equal(Scrub.MaxMessage, Scrub.Message(new string('a', 900), []).Length);
        var godot = CrashReport.Parse("System.Exception: x\n    [0] void Gde.Game.Main._Process(double) (C:\\a b\\Main.cs:7)", names: []);
        Check.Equal("Main.cs", godot.Frames.Single().File!);
        var engine = CrashReport.Parse("Condition \"p\" is true.", new CrashFrame("_Process", "C:\\src\\node.cpp", 5), names: []);
        Check.Equal("GodotError", engine.Type);
        Check.Equal("node.cpp", engine.Frames.Single().File!);
    }

    [Test]
    public static void TestsEditorAndServerNeverReport()
    {
        Check.That(TelemetryGate.Allows(true, false, [], "0.75.0"), "a player");
        Check.That(TelemetryGate.Allows(true, false, ["--quality=laag", "--join=ABC"], "0.75.0"), "a player who joins");
        Check.That(!TelemetryGate.Allows(false, false, [], "0.75.0"), "the editor");
        Check.That(!TelemetryGate.Allows(true, true, [], "0.75.0"), "headless");
        foreach (var argument in new[] { "--server", "--shots=x", "--demo", "--bench=10", "--playbot=x", "--no-error-log", "--trailer=a.json" })
            Check.That(!TelemetryGate.Allows(true, false, [argument], "0.75.0"), argument);
        Check.That(!TelemetryGate.Allows(true, false, [], "dev"), "no version");
    }

    [Test]
    public static void OneBrokenComputerStaysWithinItsShare() => WithFile(file =>
    {
        var wire = new Wire();
        var client = new TelemetryClient(wire, Game, file, 1);
        client.Answer(new Consent(true, true));
        for (var i = 0; i < 2000; i++)
        {
            client.Error($"System.Exception: {i}");
            client.Log("error", "regel " + i);
            client.Count("game.hitches", 1);
            client.Timed(new TimedWork("frame.hitch", DateTime.UtcNow, DateTime.UtcNow, []));
            client.Track("activity_started", ("activity", "padel"));
            if (i % 50 == 0) client.Flush(Long);
        }
        client.Flush(Long);
        int Items(string type) => wire.Posts.Sum(p => p.Body.Split('\n').Count(l => l.StartsWith("{\"type\":\"" + type + "\"", StringComparison.Ordinal)));
        int Counted(string type) => wire.Posts.Where(p => p.Body.Contains("\"type\":\"" + type + "\""))
            .Sum(p => JsonNode.Parse(p.Body.Split('\n')[1])!["item_count"]!.GetValue<int>());
        Check.That(Items("event") <= TelemetryLimits.Reports && Items("transaction") <= TelemetryLimits.Transactions, "events or traces");
        Check.That(Counted("log") <= TelemetryLimits.LogLines && Counted("trace_metric") <= TelemetryLimits.Metrics, "logs or metrics");
        Check.That(wire.Posts.Where(p => p.Auth is null).Sum(p => JsonNode.Parse(p.Body)!["batch"]!.AsArray().Count) <= TelemetryLimits.Events, "play events");
        var untraced = new Wire();
        var none = new TelemetryClient(untraced, Game, file, 0);
        none.Timed(new TimedWork("save.load", DateTime.UtcNow, DateTime.UtcNow, []));
        none.Flush(Long);
        Check.Equal(0, untraced.Posts.Count);
    });

    [Test]
    public static void FramesGiveAMedianAndASlowestFew()
    {
        var window = new FrameWindow();
        for (var i = 0; i < 94; i++) window.Add(0.010);
        for (var i = 0; i < 6; i++) window.Add(0.200);
        var report = window.Take()!;
        Check.Equal(100, report.FpsMedian);
        Check.Equal("60_plus", report.Bucket);
        Check.Equal(200.0, report.P95Ms);
        Check.Equal(6, report.Hitches);
        Check.That(window.Take() is null, "starts over");
    }

    [Test]
    public static void PlaytimeAddsUpAndGoesWithTheNo()
    {
        var folder = Directory.CreateTempSubdirectory("gde-playtime").FullName;
        var path = Path.Combine(folder, "playtime.json");
        var first = new Playtime(path);
        first.Add(60, "a");
        first.Add(30, "b");
        first.Save();
        var again = new Playtime(path);
        Check.Equal(90L, again.Total);
        Check.Equal(60L, again.Of("a"));
        Check.Equal(0L, again.Of(null));
        again.Forget();
        Check.That(!File.Exists(path), "gone");
        Directory.Delete(folder, true);
    }

    [Test]
    public static void HardwareNamesAreTheOnlyWordsAnEventCarries()
    {
        var made = PlayEvent.Make("performance", DateTime.UtcNow, ("gpu", new DeviceText("NVIDIA GeForce RTX 3080 <x>\n\"")),
            ("note", "free text here"), ("fps", 59.5), ("odd", double.NaN));
        Check.Equal("gpu,fps", string.Join(',', made.Properties.Select(p => p.Key)));
        Check.Equal("NVIDIA GeForce RTX 3080 x", (string)made.Properties[0].Value);
    }
}
