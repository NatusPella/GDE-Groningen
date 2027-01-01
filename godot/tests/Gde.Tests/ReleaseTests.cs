using Gde.Net;

namespace Gde.Tests;

public static class ReleaseTests
{
    private const string Page = "https://github.com/NatusPella/GDE-Groningen/releases/tag/v0.74.0";

    private sealed class Fake(string? manifest) : IReleaseSource
    {
        public int Asked;
        public readonly List<string> Counted = [];
        public Task<string?> Manifest()
        {
            Asked++;
            return Task.FromResult(manifest);
        }
        public Task Count(string url)
        {
            Counted.Add(url);
            return Task.CompletedTask;
        }
    }

    private static string Manifest(string version, string? mac = null, string page = Page) =>
        $$"""{"schema":1,"versie":"{{version}}","datum":"2026-12-28","pagina":"{{page}}","downloads":{ {{(mac is null ? "" : $"\"mac\":\"{mac}\"")}} } }""";

    [Test]
    public static void OnlyANewerVersionWithOurOwnLinksCounts()
    {
        var file = "https://github.com/NatusPella/GDE-Groningen/releases/download/v0.74.0/x.dmg";
        Check.Equal(file, ReleaseNotice.Read(Manifest("0.74.0", file), "0.73.0", "mac")!.Link);
        Check.Equal(Page, ReleaseNotice.Read(Manifest("0.74.0", "https://elders.example/x.dmg"), "0.73.0", "mac")!.Link);
        Check.That(ReleaseNotice.Read(Manifest("0.73.0"), "0.73.0", "mac") is null, "the same version");
        Check.That(ReleaseNotice.Read(Manifest("0.74.0", page: "https://elders.example/"), "0.73.0", "mac") is null, "a foreign page");
        Check.That(ReleaseNotice.Read("niet te lezen", "0.73.0", "mac") is null, "garbage");
        Check.That(ReleaseNotice.Read(Manifest("0.74.0"), "dev", "mac") is null, "a development build");
    }

    [Test]
    public static void AndroidTakesTheApkAndOthersTheirDownload()
    {
        var apk = "https://github.com/NatusPella/GDE-Groningen/releases/download/v0.74.0/x.apk";
        var manifest = $$"""{"schema":1,"versie":"0.74.0","pagina":"{{Page}}","downloads":{"android":"{{Page}}"},"apk":"{{apk}}"}""";
        Check.Equal(apk, ReleaseNotice.Read(manifest, "0.73.0", "android")!.Link);
        Check.Equal(Page, ReleaseNotice.Read(manifest, "0.73.0", "windows")!.Link);
        var foreign = manifest.Replace(apk, "https://elders.example/x.apk");
        Check.Equal(Page, ReleaseNotice.Read(foreign, "0.73.0", "android")!.Link);
    }

    [Test]
    public static void EveryPlatformIsCountedWithAnAgentTheCounterAccepts()
    {
        foreach (var channel in new[] { "windows", "macos", "linux", "android" })
        {
            var url = ReleaseNotice.CountUrl(channel)!;
            var agent = ReleaseNotice.CountAgent(url);
            // the counter's robot rules: shorter than 10, no space, no slash or calling itself a robot
            Check.That(agent.Length >= 10 && agent.Contains(' ') && agent.Contains('/'), agent);
            foreach (var word in new[] { "bot", "crawler", "spider" })
                Check.That(!agent.Contains(word, StringComparison.OrdinalIgnoreCase), agent);
        }
        Check.Equal("https://natuspella.goatcounter.com/count?p=/android&t=GDE%20Groningen", ReleaseNotice.CountUrl("android"));
        Check.That(ReleaseNotice.CountAgent(ReleaseNotice.CountUrl("android")!).Contains("Android", StringComparison.Ordinal), "the counter's systems list");
    }

    [Test]
    public static void OneQuestionAndOneCountPerStartAndTheSwitchesStopThem()
    {
        var source = new Fake(Manifest("0.74.0"));
        var session = new ReleaseSession(source, "0.73.0", "mac");
        var off = new ReleaseChoices(false, false);
        session.Count(off);
        Check.That(session.Update(off) is null && source.Asked == 0 && source.Counted.Count == 0, "asked while off");
        for (var i = 0; i < 3; i++)
        {
            session.Count(new ReleaseChoices());
            Check.Equal("0.74.0", session.Update(new ReleaseChoices())!.Version);
        }
        Check.Equal(1, source.Asked);
        Check.Equal("https://natuspella.goatcounter.com/count?p=/desktop/macos&t=GDE%20Groningen", source.Counted.Single());
        Check.That(session.Update(off) is null, "shown while off");
    }

    [Test]
    public static void DevelopmentAndTestRunsNeverAsk()
    {
        Check.That(!ReleaseNotice.Active(false, false, "0.73.0"), "the editor asks");
        Check.That(!ReleaseNotice.Active(true, true, "0.73.0"), "a test run asks");
        Check.That(!ReleaseNotice.Active(true, false, "dev"), "no version asks");
        Check.That(ReleaseNotice.Active(true, false, "0.73.0"), "an exported build does not ask");
        var session = new ReleaseSession(null, "0.73.0", "mac");
        session.Count(new ReleaseChoices());
        Check.That(!session.Active && session.Update(new ReleaseChoices()) is null, "no source, yet active");
    }
}
