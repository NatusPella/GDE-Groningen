using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using Gde.Launcher;

namespace Gde.Tests;

/// <summary>The choices of the Android launcher (ADR 0131) and the place of the window on a desktop.</summary>
public static class PhoneLauncherTests
{
    private static readonly Origin GitHub = Origin.GitHub;

    private static string Asset(string tag, string name, bool digest = true) =>
        $"{{\"name\":\"{name}\",\"size\":10,{(digest ? $"\"digest\":\"sha256:{new string('a', 64)}\"," : "")}" +
        $"\"browser_download_url\":\"https://github.com/NatusPella/GDE-Groningen/releases/download/{tag}/{name}\"}}";

    private static string Release(string tag, params string[] assets) => $"{{\"tag_name\":\"{tag}\",\"draft\":false,\"assets\":[{string.Join(',', assets)}]}}";

    private static IReadOnlyList<Release> Read(params string[] releases) => ReleaseList.Read($"[{string.Join(',', releases)}]", Platform.Android, GitHub);

    private static string Godot(string v) => Release("v" + v, Asset("v" + v, $"GDE-Groningen-{v}-android.apk"), Asset("v" + v, "SHA256SUMS.txt"));

    private static string Js(string v) => Release("v" + v, Asset("v" + v, $"GDE-Groningen-{v}-android-debug.apk"));

    [Test]
    public static void ListsTheReleasesWithAnApk()
    {
        var found = Read(
            Godot("0.76.0"),
            // without the key of the releases: a debug build never stands in for the real one
            Release("v0.75.1", Asset("v0.75.1", "GDE-Groningen-0.75.1-android-debug.apk"), Asset("v0.75.1", "SHA256SUMS.txt")),
            // no APK at all
            Release("v0.75.0", Asset("v0.75.0", "GDE-Groningen-0.75.0-windows.zip"), Asset("v0.75.0", "SHA256SUMS.txt")),
            Js("0.74.1"), Js("0.38.1"),
            // no checksum
            Release("v0.38.0", Asset("v0.38.0", "GDE-Groningen-0.38.0-android-debug.apk", digest: false)));
        Check.Equal("0.76.0,0.74.1,0.38.1", string.Join(",", found.Select(r => r.Version.ToString(3))));
        Check.That(found.All(r => r.Data.Count == 0 && r.Program.Name.EndsWith(".apk")), "the APK is the whole release");
    }

    [Test]
    public static void OffersTheLauncherApk()
    {
        var page = $"[{Release("v0.76.0", Asset("v0.76.0", "GDE-Groningen-Launcher-1.4.0-android.apk"), Asset("v0.76.0", "SHA256SUMS.txt"))}]";
        Check.Equal(new Version(1, 4, 0), ReleaseList.Launcher([page], Platform.Android, GitHub)!.Version);
        Check.That(ReleaseList.Launcher([page], Platform.Linux, GitHub) is null, "only for Android");
    }

    [Test]
    public static void OnlyUpwardsBetweenSignedVersionsKeepsTheSaves()
    {
        var releases = Read(Godot("0.76.0"), Godot("0.75.0"), Js("0.74.1"), Js("0.74.0"));
        PhonePlan Plan(string choice, string? installed) => Phone.Plan(releases, choice, installed is null ? null : Version.Parse(installed));
        Check.Equal(PhoneStep.Install, Plan("", null).Step);
        Check.Equal(new Version(0, 76, 0), Plan("", null).Target);
        Check.Equal(PhoneStep.Open, Plan("", "0.76.0").Step);
        Check.Equal(PhoneStep.Update, Plan("", "0.75.0").Step);
        Check.Equal(PhoneStep.Replace, Plan("0.75.0", "0.76.0").Step);
        // the debug builds have another signature, upwards too
        Check.Equal(PhoneStep.Replace, Plan("", "0.74.1").Step);
        Check.Equal(PhoneStep.Replace, Plan("0.74.1", "0.74.0").Step);
        // a newer game than the list knows is not turned back
        Check.Equal(PhoneStep.Open, Plan("", "0.77.0").Step);
        Check.Equal(new Version(0, 77, 0), Plan("", "0.77.0").Target);
        // offline there is only the installed game
        Check.Equal(PhoneStep.Open, Phone.Plan([], "", new Version(0, 75, 0)).Step);
        Check.That(Phone.Plan([], "", null).Release is null, "nothing to install");
    }

    [Test]
    public static void FetchesChecksAndKeepsOneApk()
    {
        var probe = new TcpListener(IPAddress.Loopback, 0);
        probe.Start();
        var port = ((IPEndPoint)probe.LocalEndpoint).Port;
        probe.Stop();
        var address = $"http://127.0.0.1:{port}/";
        using var listener = new HttpListener();
        listener.Prefixes.Add(address);
        listener.Start();
        var apk = RandomNumberGenerator.GetBytes(50_000);
        var sums = Encoding.UTF8.GetBytes($"{Convert.ToHexStringLower(SHA256.HashData(apk))}  game.apk\n{new string('0', 64)}  bad.apk\n");
        var asked = new List<string>();
        _ = Task.Run(async () =>
        {
            while (listener.IsListening)
            {
                try
                {
                    var context = await listener.GetContextAsync();
                    var name = context.Request.Url!.AbsolutePath.TrimStart('/');
                    lock (asked) asked.Add(name);
                    var bytes = name == "SHA256SUMS.txt" ? sums : apk;
                    context.Response.ContentLength64 = bytes.Length;
                    await context.Response.OutputStream.WriteAsync(bytes);
                    context.Response.Close();
                }
                catch (Exception e) when (e is HttpListenerException or ObjectDisposedException or InvalidOperationException)
                {
                }
            }
        });
        var folder = Directory.CreateTempSubdirectory("gde-apk-").FullName;
        try
        {
            using var downloads = new Downloads(new Origin(new Uri(address), url => url.AbsoluteUri.StartsWith(address, StringComparison.Ordinal)));
            ReleaseFile File_(string name) => new(name, new Uri(address + name), apk.Length, null);
            string Fetch(string name) => Phone.Fetch(downloads, File_(name), File_("SHA256SUMS.txt"), false, folder).GetAwaiter().GetResult();
            File.WriteAllText(Path.Combine(folder, "older.apk"), "x");
            var path = Fetch("game.apk");
            Check.That(File.ReadAllBytes(path).SequenceEqual(apk), "the file");
            Check.Equal(1, Directory.GetFiles(folder).Length);
            Fetch("game.apk");
            Check.Equal(1, asked.Count(a => a == "game.apk"));
            try
            {
                Fetch("bad.apk");
                Check.That(false, "expected a wrong checksum");
            }
            catch (LauncherException e)
            {
                Check.Equal("checksum", e.Reason);
            }
            Check.Equal(0, Directory.GetFiles(folder).Length);
        }
        finally
        {
            Directory.Delete(folder, true);
        }
    }

    [Test]
    public static void TheWindowComesBackWhereItWasAndNeverOutOfReach()
    {
        Area[] screens = [new(0, 0, 1920, 1040), new(1920, 0, 1280, 984)];
        WindowPlace Fit(WindowPlace? saved) => WindowPlace.Fit(saved, screens, 1100, 660, 400, 560);
        Check.Equal(new WindowPlace(410, 190, 1100, 660), Fit(null));
        Check.Equal(new WindowPlace(2000, 100, 800, 600), Fit(new(2000, 100, 800, 600)));
        // the second screen is gone
        Check.Equal(410, WindowPlace.Fit(new(2000, 100, 800, 600), screens[..1], 1100, 660, 400, 560).X);
        Check.Equal(410, Fit(new(100, -500, 800, 600)).X);
        // too small and too big
        Check.Equal((400, 984), (Fit(new(1950, 0, 100, 2000)).Width, Fit(new(1950, 0, 100, 2000)).Height));
        // a small screen with a large scale
        var small = WindowPlace.Fit(null, [new(0, 0, 1366, 728)], 1650, 990, 600, 840);
        Check.Equal((1366, 688, 40), (small.Width, small.Height, small.Y));
        var file = Path.GetTempFileName();
        new WindowPlace(1, 2, 3, 4, true).Save(file);
        Check.Equal(new WindowPlace(1, 2, 3, 4, true), WindowPlace.Load(file));
        File.WriteAllText(file, "nonsense");
        Check.That(WindowPlace.Load(file) is null, "an unreadable file");
        File.Delete(file);
    }
}
