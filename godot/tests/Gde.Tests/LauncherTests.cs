using System.Formats.Tar;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Gde.Launcher;

namespace Gde.Tests;

/// <summary>The launcher against a local release server (ADR 0115).</summary>
public static class LauncherTests
{
    private sealed class Server : IDisposable
    {
        private readonly HttpListener _listener = new();
        public readonly Dictionary<string, byte[]> Files = [];
        public readonly List<(string Path, string? Range)> Requests = [];
        /// <summary>Cut the answer of this path off after so many bytes, once.</summary>
        public (string Path, int After)? Break;
        /// <summary>Answer everything with this status instead.</summary>
        public int? Status;
        /// <summary>Another answer for a query, such as a next page.</summary>
        public Func<string, byte[]?>? Answer;
        public readonly string Base;

        public Server()
        {
            var probe = new TcpListener(IPAddress.Loopback, 0);
            probe.Start();
            var port = ((IPEndPoint)probe.LocalEndpoint).Port;
            probe.Stop();
            Base = $"http://127.0.0.1:{port}/";
            _listener.Prefixes.Add(Base);
            _listener.Start();
            _ = Serve();
        }

        public Origin Origin => new(new Uri(Base + "releases"), url => url.AbsoluteUri.StartsWith(Base, StringComparison.Ordinal));

        private async Task Serve()
        {
            while (_listener.IsListening)
            {
                try
                {
                    var context = await _listener.GetContextAsync();
                    var path = context.Request.Url!.AbsolutePath.TrimStart('/');
                    var range = context.Request.Headers["Range"];
                    Requests.Add((path, range));
                    var answer = context.Response;
                    if (path == "away")
                    {
                        answer.StatusCode = 302;
                        answer.RedirectLocation = "http://example.invalid/x";
                    }
                    else if (Status is { } status) answer.StatusCode = status;
                    else if ((Answer?.Invoke(context.Request.Url.Query) ?? Files.GetValueOrDefault(path)) is not { } bytes) answer.StatusCode = 404;
                    else
                    {
                        var from = range is null ? 0 : int.Parse(range["bytes=".Length..].TrimEnd('-'));
                        if (from > 0)
                        {
                            answer.StatusCode = 206;
                            answer.AddHeader("Content-Range", $"bytes {from}-{bytes.Length - 1}/{bytes.Length}");
                        }
                        answer.ContentLength64 = bytes.Length - from;
                        if (Break is { } cut && cut.Path == path)
                        {
                            Break = null;
                            await answer.OutputStream.WriteAsync(bytes.AsMemory(from, cut.After));
                            await answer.OutputStream.FlushAsync();
                            answer.Abort();
                            continue;
                        }
                        await answer.OutputStream.WriteAsync(bytes.AsMemory(from));
                    }
                    answer.Close();
                }
                catch (Exception e) when (e is HttpListenerException or ObjectDisposedException or InvalidOperationException or IOException)
                {
                }
            }
        }

        /// <summary>Publishes a Linux release; data with the same content gives the same zip.</summary>
        public void Publish(string version, string data = "world", bool badSum = false, string? tag = null, bool uploading = false)
        {
            var files = new Dictionary<string, byte[]>
            {
                [$"GDE-Groningen-{version}-linux.tar.gz"] = Program(version),
                [$"GDE-Groningen-{version}-data-1.zip"] = Zip(data),
                ["launcher.json"] = Encoding.UTF8.GetBytes("""{"schema":1,"protocol":15}"""),
            };
            var sums = string.Concat(files.Select(f => $"{(badSum && f.Key.Contains("data") ? new string('0', 64) : Sha(f.Value))}  {f.Key}\n"));
            // the second data part is listed but not attached yet
            if (uploading) sums += $"{new string('1', 64)}  GDE-Groningen-{version}-data-2.zip\n";
            files["SHA256SUMS.txt"] = Encoding.UTF8.GetBytes(sums);
            foreach (var (name, bytes) in files) Files[$"{version}/{name}"] = bytes;
            _releases.Add(new
            {
                tag_name = tag ?? "godot-v" + version,
                published_at = "2026-12-28T10:00:00Z",
                draft = false,
                assets = files.Select(f => new { name = f.Key, size = f.Value.Length, browser_download_url = $"{Base}{version}/{f.Key}" }).ToArray(),
            });
            Files["releases"] = JsonSerializer.SerializeToUtf8Bytes(_releases);
        }

        private readonly List<object> _releases = [];

        /// <summary>Publishes a release of the JavaScript game: an archive with one folder in it and the checksums.</summary>
        public void PublishOld(string version, bool sums = true)
        {
            var bytes = new MemoryStream();
            using (var gzip = new GZipStream(bytes, CompressionLevel.Fastest, true))
            using (var tar = new TarWriter(gzip))
                tar.WriteEntry(new PaxTarEntry(TarEntryType.RegularFile, $"gde-groningen-{version}/gde-groningen") { DataStream = new MemoryStream([1]) });
            var name = $"GDE-Groningen-{version}-linux.tar.gz";
            var files = new Dictionary<string, byte[]> { [name] = bytes.ToArray() };
            if (sums) files["SHA256SUMS.txt"] = Encoding.UTF8.GetBytes($"{Sha(files[name])}  {name}\n");
            foreach (var (file, content) in files) Files[$"{version}/{file}"] = content;
            _releases.Add(new
            {
                tag_name = "v" + version,
                published_at = "2026-12-20T10:00:00Z",
                draft = false,
                assets = files.Select(f => new { name = f.Key, size = f.Value.Length, browser_download_url = $"{Base}{version}/{f.Key}" }).ToArray(),
            });
            Files["releases"] = JsonSerializer.SerializeToUtf8Bytes(_releases);
        }

        /// <summary>The oldest releases: one Windows program, no checksum list, only the digest of GitHub.</summary>
        public void PublishPortable(string version, string? tag = null, bool wrongDigest = false)
        {
            var name = $"GDE-Groningen-{version}-windows-portable.exe";
            var bytes = Encoding.UTF8.GetBytes("portable " + version);
            Files[$"{version}/{name}"] = bytes;
            var digest = "sha256:" + (wrongDigest ? new string('0', 64) : Sha(bytes));
            _releases.Add(new
            {
                tag_name = tag ?? "v" + version,
                published_at = "2026-07-01T10:00:00Z",
                draft = false,
                assets = new[] { new { name, size = bytes.Length, digest, browser_download_url = $"{Base}{version}/{name}" } },
            });
            Files["releases"] = JsonSerializer.SerializeToUtf8Bytes(_releases);
        }

        /// <summary>A Godot release that only matters for its launcher: an archive with the program and one library.</summary>
        public void PublishLauncher(string game, string launcher, bool badSum = false, bool complete = true)
        {
            var bytes = new MemoryStream();
            using (var gzip = new GZipStream(bytes, CompressionLevel.Fastest, true))
            using (var tar = new TarWriter(gzip))
            {
                tar.WriteEntry(new PaxTarEntry(TarEntryType.Directory, "./"));
                tar.WriteEntry(new PaxTarEntry(TarEntryType.Directory, "./data/"));
                tar.WriteEntry(new PaxTarEntry(TarEntryType.RegularFile, "./data/lib") { DataStream = new MemoryStream(Encoding.UTF8.GetBytes(launcher)) });
                var program = complete ? "./gde-groningen-launcher" : "./something-else";
                tar.WriteEntry(new PaxTarEntry(TarEntryType.RegularFile, program) { DataStream = new MemoryStream(Encoding.UTF8.GetBytes(launcher)) });
            }
            var linux = $"GDE-Groningen-Launcher-{launcher}-linux.tar.gz";
            var setup = $"GDE-Groningen-Launcher-{launcher}-windows-setup.exe";
            var files = new Dictionary<string, byte[]> { [linux] = bytes.ToArray(), [setup] = Encoding.UTF8.GetBytes("setup " + launcher) };
            files["SHA256SUMS.txt"] = Encoding.UTF8.GetBytes(string.Concat(files.Select(f => $"{(badSum ? new string('0', 64) : Sha(f.Value))}  {f.Key}\n")));
            foreach (var (name, content) in files) Files[$"{game}/{name}"] = content;
            _releases.Add(new
            {
                tag_name = "v" + game,
                draft = false,
                assets = files.Select(f => new { name = f.Key, size = f.Value.Length, browser_download_url = $"{Base}{game}/{f.Key}" }).ToArray(),
            });
            Files["releases"] = JsonSerializer.SerializeToUtf8Bytes(_releases);
        }

        private static byte[] Program(string version)
        {
            var bytes = new MemoryStream();
            using (var gzip = new GZipStream(bytes, CompressionLevel.Fastest, true))
            using (var tar = new TarWriter(gzip))
            {
                // as `tar czf x .` writes it, with the folder itself first
                tar.WriteEntry(new PaxTarEntry(TarEntryType.Directory, "./"));
                tar.WriteEntry(new PaxTarEntry(TarEntryType.RegularFile, "./gde-groningen") { DataStream = new MemoryStream(Encoding.UTF8.GetBytes(version)) });
            }
            return bytes.ToArray();
        }

        private static byte[] Zip(string content)
        {
            var bytes = new MemoryStream();
            using (var zip = new ZipArchive(bytes, ZipArchiveMode.Create, true))
            {
                var entry = zip.CreateEntry("gde/data/wereld/index.json", CompressionLevel.NoCompression);
                entry.LastWriteTime = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
                var random = new byte[200_000];
                new Random(content.Length).NextBytes(random);
                using var stream = entry.Open();
                stream.Write(Encoding.UTF8.GetBytes(content));
                stream.Write(random);
            }
            return bytes.ToArray();
        }

        private static string Sha(byte[] bytes) => Convert.ToHexStringLower(SHA256.HashData(bytes));

        public void Dispose() => _listener.Close();
    }

    private sealed class Rig : IDisposable
    {
        private readonly string _root = Directory.CreateTempSubdirectory("gde-launcher-").FullName;
        public readonly Server Server = new();
        public LauncherCore Core;
        public string Home => Path.Combine(_root, "home");
        public string UserData => Path.Combine(_root, "user");
        /// <summary>A made-up profile of the JavaScript game, never the real one.</summary>
        public string OldGame => Path.Combine(_root, "profile", "GDE Groningen");

        public Rig() => Core = Open();

        public LauncherCore Open() => new(Home, UserData, Platform.Linux, Server.Origin, OldGame);

        public void Install(string version)
        {
            Core.Refresh().GetAwaiter().GetResult();
            Core.Installer.Install(Core.Releases.Single(r => r.Version == Version.Parse(version))).GetAwaiter().GetResult();
        }

        public void Dispose()
        {
            Core.Dispose();
            Server.Dispose();
            Directory.Delete(_root, true);
        }
    }

    private static string Fails(Action action)
    {
        try
        {
            action();
        }
        catch (LauncherException e)
        {
            return e.Reason;
        }
        return "";
    }

    [Test]
    public static void ListsGodotReleasesNewestFirst()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.74.0");
        rig.Server.Publish("0.75.0");
        rig.Server.Publish("0.76.0");
        rig.Server.Publish("0.77.0", tag: "godot-v0.77.0-proef.1");
        rig.Core.Refresh().GetAwaiter().GetResult();
        Check.Equal("0.76.0 0.75.0", string.Join(' ', rig.Core.Releases.Select(r => r.Version.ToString(3))));
    }

    [Test]
    public static void ReadsAReleaseListOfSeveralMegabytes()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        rig.Server.Files["releases"] = [.. rig.Server.Files["releases"], .. Enumerable.Repeat((byte)' ', 3 * 1024 * 1024)];
        rig.Core.Refresh().GetAwaiter().GetResult();
        Check.Equal(1, rig.Core.Releases.Count);
    }

    [Test]
    public static void InstallsVersionsSideBySideAndSharesEqualData()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        rig.Server.Publish("0.76.0");
        rig.Install("0.75.0");
        rig.Server.Requests.Clear();
        rig.Install("0.76.0");
        Check.That(rig.Server.Requests.All(r => !r.Path.EndsWith("data-1.zip")), "equal data is not downloaded twice");
        Check.Equal(2, rig.Core.Installer.Installed().Count);
        Check.Equal(15, rig.Core.Installer.Installed()[0].Record.Protocol);
        var data = Path.Combine(rig.Core.Installer.FolderOf(new(0, 75, 0)), "gde/data/wereld/index.json");
        Check.That(File.ReadAllText(data).StartsWith("world"), "data");
        rig.Core.Installer.Remove(new(0, 75, 0));
        Check.That(File.Exists(Path.Combine(rig.Core.Installer.FolderOf(new(0, 76, 0)), "gde/data/wereld/index.json")), "the other keeps its files");
        Check.Equal(1, rig.Core.Installer.Installed().Count);
    }

    [Test]
    public static void BothProgressBarsEndFull()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        rig.Core.Refresh().GetAwaiter().GetResult();
        var steps = new List<InstallProgress>();
        rig.Core.Installer.Install(rig.Core.Releases[0], p => { lock (steps) steps.Add(p); }).GetAwaiter().GetResult();
        Check.Equal(steps[^1].Total, steps[^1].Done);
        Check.Equal(steps[^1].Total, steps[^1].Unpacked);
        Check.That(steps.Zip(steps.Skip(1)).All(s => s.Second.Done >= s.First.Done && s.Second.Unpacked >= s.First.Unpacked), "no bar goes back");
    }

    [Test]
    public static void RefusesAWrongChecksumAndKeepsThePreviousVersion()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        rig.Install("0.75.0");
        rig.Server.Publish("0.76.0", "other", badSum: true);
        Check.Equal("checksum", Fails(() => rig.Install("0.76.0")));
        var plan = rig.Core.Plan();
        Check.Equal(new Version(0, 76, 0), plan.Target);
        Check.That(!plan.Installed, "the bad version is not installed");
        Check.Equal(new Version(0, 75, 0), plan.Fallback);
    }

    [Test]
    public static void ResumesABrokenDownload()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        rig.Server.Break = ("0.75.0/GDE-Groningen-0.75.0-data-1.zip", 50_000);
        Check.Equal("network", Fails(() => rig.Install("0.75.0")));
        Check.Equal(0, rig.Core.Installer.Installed().Count);
        rig.Server.Requests.Clear();
        rig.Install("0.75.0");
        var range = rig.Server.Requests.Single(r => r.Path.EndsWith("data-1.zip")).Range;
        Check.That(range is not null && range != "bytes=0-", "resumed with a range, got " + range);
        Check.Equal(1, rig.Core.Installer.Installed().Count);
    }

    [Test]
    public static void RecoversFromAnInterruptedSwap()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        rig.Install("0.75.0");
        var folder = rig.Core.Installer.FolderOf(new(0, 75, 0));
        Directory.Move(folder, Path.Combine(Path.GetDirectoryName(folder)!, ".old-0.75.0"));
        Directory.CreateDirectory(Path.Combine(Path.GetDirectoryName(folder)!, ".staging-0.75.0"));
        rig.Core.Dispose();
        rig.Core = rig.Open();
        Check.Equal(1, rig.Core.Installer.Installed().Count);
        Check.Equal(1, Directory.GetDirectories(Path.GetDirectoryName(folder)!).Length);
    }

    [Test]
    public static void RemembersTheChoiceAndPlaysOffline()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        rig.Server.Publish("0.76.0");
        rig.Install("0.75.0");
        rig.Core.Choose(new(0, 75, 0));
        rig.Core.Dispose();
        rig.Core = rig.Open();
        Check.Equal(new Version(0, 75, 0), rig.Core.Plan().Target);
        rig.Core.Choose(null);
        rig.Server.Dispose();
        Check.Equal("network", Fails(() => rig.Core.Refresh().GetAwaiter().GetResult()));
        var plan = rig.Core.Plan();
        Check.That(plan.Installed && plan.Target == new Version(0, 75, 0), "offline the newest installed version");
    }

    // after a crash the player is asked for the files in the game folder (#2047)
    [Test]
    public static void ACrashLeavesSomethingToSend()
    {
        using var rig = new Rig();
        Check.Equal(rig.UserData, rig.Core.GameFolder);
        var settings = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "project.godot"));
        Check.That(settings.Contains("run/flush_stdout_on_print=true"), "without this a crash loses the end of godot.log");
        Check.That(settings.Contains("worker_pool/max_threads.windows=1"), "more threads crash at the start on Windows (#1993)");
    }

    [Test]
    public static void OnlyOneLauncherPerFolder()
    {
        using var rig = new Rig();
        Check.Equal("running", Fails(() => rig.Open().Dispose()));
    }

    [Test]
    public static void AnOlderVersionGetsItsOwnSaves()
    {
        var user = Directory.CreateTempSubdirectory("gde-saves-").FullName;
        try
        {
            var slot = Path.Combine(user, "saves", "slot-1.json");
            Directory.CreateDirectory(Path.GetDirectoryName(slot)!);
            File.WriteAllText(slot, "new");
            var (old, kept) = SaveGuard.Prepare(user, new(0, 75, 0), new(0, 76, 0), new(0, 76, 0));
            Check.Equal(new Version(0, 76, 0), kept);
            File.WriteAllText(Path.Combine(old!, "slot-1.json"), "changed by the old version");
            Check.Equal("new", File.ReadAllText(slot));
            var (shared, now) = SaveGuard.Prepare(user, new(0, 77, 0), kept, new(0, 77, 0));
            Check.That(shared is null && now == new Version(0, 77, 0), "a newer version plays on the shared saves");
            Check.Equal("new", File.ReadAllText(Path.Combine(user, "saves-backups", "voor-0.77.0", "slot-1.json")));
            // saves of an unknown past belong to the newest version there is
            var (unknown, _) = SaveGuard.Prepare(user, new(0, 75, 1), null, new(0, 77, 0));
            Check.That(unknown is not null, "own copy");
        }
        finally
        {
            Directory.Delete(user, true);
        }
    }

    private static void Write(string folder, string file, string text)
    {
        var path = Path.Combine(folder, file);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, text);
    }

    private static string Read(string folder, string file) => File.ReadAllText(Path.Combine(folder, file));

    [Test]
    public static void TakesTheNewsFromTheReleaseNotes()
    {
        var news = ReleaseList.News("## Kop\n- boven\n## Installeren\n- zo\n## Wijzigingen in deze versie\n\n- **Nieuw:** een [kaart](http://x) met `M`.\r\n  - onderdeel\n- " + string.Concat(Enumerable.Repeat("lang ", 80)));
        Check.Equal(2, news.Count);
        Check.Equal("Nieuw: een kaart met M.", news[0]);
        Check.That(news[1].Length <= 240 && news[1].EndsWith("..."), "cut off on a word");
        Check.Equal("boven", ReleaseList.News("- boven\n## Installeren\n- zo").Single());
        Check.Equal(0, ReleaseList.News("").Count);
        Check.Equal(new string('x', 237) + "...", ReleaseList.News("- " + new string('x', 500)).Single());
        var pairs = ReleaseList.News("- " + string.Concat(Enumerable.Repeat("\ud83d\ude00", 200))).Single();
        Check.That(pairs.Length == 239 && !char.IsHighSurrogate(pairs[^4]), "no half character");
    }

    [Test]
    public static void ListsOldVersionsButNeverAsNewest()
    {
        using var rig = new Rig();
        rig.Server.PublishOld("0.60.1");
        rig.Server.PublishOld("0.60.2");
        rig.Server.PublishOld("0.74.1");
        rig.Core.Refresh().GetAwaiter().GetResult();
        // on Linux a version before 0.60.2 cannot be kept away from the real profile
        Check.Equal("0.74.1 0.60.2", string.Join(' ', rig.Core.Releases.Select(r => r.Version.ToString(3))));
        Check.That(rig.Core.Plan().Target is null, "an old version is only played when picked");
        rig.Server.Publish("0.75.0");
        rig.Core.Refresh().GetAwaiter().GetResult();
        Check.Equal(new Version(0, 75, 0), rig.Core.Plan().Target);
        var json = Encoding.UTF8.GetString(rig.Server.Files["releases"]);
        Check.That(ReleaseList.Read(json, Platform.MacOS, rig.Server.Origin).All(r => !r.Old), "no disk images on macOS");
    }

    [Test]
    public static void ListsEveryOldWindowsVersionBackToTheFirst()
    {
        using var server = new Server();
        server.PublishPortable("0.0.0");
        server.PublishPortable("0.55.0", tag: "0.55.0");
        server.PublishPortable("0.75.0", tag: "0.75.0");
        var json = Encoding.UTF8.GetString(server.Files["releases"]);
        var windows = ReleaseList.Read(json, Platform.Windows, server.Origin);
        Check.Equal("0.55.0 0.0.0", string.Join(' ', windows.Select(r => r.Version.ToString(3))));
        Check.Equal(0, ReleaseList.Read(json, Platform.Linux, server.Origin).Count);
    }

    [Test]
    public static void ReadsEveryPageOfTheReleaseList()
    {
        using var rig = new Rig();
        for (var i = 0; i < ReleaseList.PageSize; i++) rig.Server.PublishOld($"0.61.{i}");
        // the server looks at the path only: page 2 is empty
        rig.Server.Answer = query => query == "?page=2" ? "[]"u8.ToArray() : null;
        rig.Server.Requests.Clear();
        rig.Core.Refresh().GetAwaiter().GetResult();
        Check.Equal(2, rig.Server.Requests.Count(r => r.Path == "releases"));
        Check.Equal(ReleaseList.PageSize, rig.Core.Releases.Count);
    }

    [Test]
    public static void AVeryOldVersionPlaysOnAnEmptyProfileOfItsOwn()
    {
        var root = Directory.CreateTempSubdirectory("gde-oldest-").FullName;
        using var server = new Server();
        try
        {
            var real = Path.Combine(root, "profile", "GDE Groningen");
            Write(real, "save", "real");
            server.PublishPortable("0.0.0");
            server.PublishPortable("0.1.0", wrongDigest: true);
            using var core = new LauncherCore(Path.Combine(root, "home"), Path.Combine(root, "user"), Platform.Windows, server.Origin, real);
            core.Refresh().GetAwaiter().GetResult();
            Check.Equal("checksum", Fails(() => core.Installer.Install(core.Releases[0]).GetAwaiter().GetResult()));
            core.Installer.Install(core.Releases[1]).GetAwaiter().GetResult();
            var version = new Version(0, 0, 0);
            System.Diagnostics.ProcessStartInfo? started = null;
            core.Launch = start =>
            {
                started = start;
                return Ended();
            };
            core.Acknowledge(version);
            core.Redirectable = () => false;
            Check.Equal("isolation", Fails(() => core.Start(version)));
            Check.That(started is null, "not without isolation");
            core.Redirectable = () => true;
            core.Start(version);
            var own = core.OldProfile.Own(version);
            foreach (var name in new[] { "USERPROFILE", "APPDATA", "LOCALAPPDATA" })
                Check.That(started!.Environment[name]!.StartsWith(own + Path.DirectorySeparatorChar), name);
            Check.Equal("--user-data-dir=" + Path.Combine(own, "profile"), started!.ArgumentList.Single());
            Check.That(core.OldProfile.List().Count == 0 && Directory.GetFiles(own, "*", SearchOption.AllDirectories).Length == 0,
                "nothing of the real profile is read or copied");
            Check.That(!core.State.ShowOld, "old versions are hidden until asked for");
        }
        finally
        {
            Directory.Delete(root, true);
        }
    }

    [Test]
    public static void AnOldVersionWarnsBacksUpAndPlaysOnACopy()
    {
        using var rig = new Rig();
        Write(rig.OldGame, "Local Storage/leveldb/000003.log", "saves");
        Write(rig.OldGame, "Cache/big", "cache");
        rig.Server.PublishOld("0.74.1");
        rig.Install("0.74.1");
        var version = new Version(0, 74, 1);
        System.Diagnostics.ProcessStartInfo? started = null;
        rig.Core.Launch = start =>
        {
            started = start;
            return Ended();
        };
        var before = System.Environment.GetEnvironmentVariable("GDE_WORLD");
        System.Environment.SetEnvironmentVariable("GDE_WORLD", "elsewhere");
        try
        {
            Check.Equal("warning", Fails(() => rig.Core.Start(version)));
            Check.That(started is null && rig.Core.OldProfile.List().Count == 0, "nothing happens before the warning");
            rig.Core.Acknowledge(version);
            rig.Core.Start(version);
        }
        finally
        {
            System.Environment.SetEnvironmentVariable("GDE_WORLD", before);
        }
        var own = rig.Core.OldProfile.Own(version);
        Check.Equal("1", started!.Environment["GDE_DEV"]);
        Check.Equal(own, started.Environment["GDE_TEST_PROFILE"]);
        Check.That(!started.Environment.ContainsKey("GDE_WORLD"), "no settings of this shell");
        Check.Equal("saves", Read(own, "Local Storage/leveldb/000003.log"));
        Check.That(!Directory.Exists(Path.Combine(own, "Cache")), "caches are left out");
        Check.Equal(1, rig.Core.OldProfile.List().Count);
        // what the old version writes stays in its copy, and the warning comes once
        Write(own, "Local Storage/leveldb/000003.log", "played");
        rig.Core.Start(version);
        Check.Equal("played", Read(own, "Local Storage/leveldb/000003.log"));
        Check.Equal("saves", Read(rig.OldGame, "Local Storage/leveldb/000003.log"));
        Check.Equal(2, rig.Core.OldProfile.List().Count);
        rig.Core.Dispose();
        rig.Core = rig.Open();
        Check.That(!rig.Core.NeedsWarning(version), "remembered");
    }

    [Test]
    public static void RestoresABackupAndKeepsWhatWasThere()
    {
        var root = Directory.CreateTempSubdirectory("gde-old-").FullName;
        try
        {
            var real = Path.Combine(root, "GDE Groningen");
            var profile = new OldProfile(real, Path.Combine(root, "launcher"));
            Write(real, "save", "first");
            profile.Prepare(new(0, 74, 1));
            var first = profile.List().Single();
            Check.That(OldProfile.MadeAt(first) is not null, "date in the name");
            Write(real, "save", "broken");
            Write(real, "extra", "x");
            Thread.Sleep(5);
            profile.Restore(first);
            Check.Equal("first", Read(real, "save"));
            Check.That(!File.Exists(Path.Combine(real, "extra")), "the backup replaces the folder");
            Check.Equal("broken", Read(Path.Combine(root, "launcher", "old-backups", profile.List()[0]), "save"));
            // ten are kept, and the oldest can still be put back although backing up now pushes it out
            for (var i = 0; i < 12; i++) profile.Prepare(new(0, 74, 1));
            Check.Equal(10, profile.List().Count);
            profile.Restore(profile.List()[^1]);
            Check.Equal("first", Read(real, "save"));
            // a running game holds its lock file
            using (new FileStream(Path.Combine(real, "lockfile"), FileMode.Create, FileAccess.ReadWrite, FileShare.None))
            {
                Check.Equal("busy", Fails(() => profile.Restore(profile.List()[0])));
                Check.Equal("busy", Fails(() => profile.Prepare(new(0, 73, 0))));
            }
        }
        finally
        {
            Directory.Delete(root, true);
        }
    }

    [Test]
    public static void BackupsKeepTheOrderTheyWereMadeIn()
    {
        var root = Directory.CreateTempSubdirectory("gde-old-").FullName;
        try
        {
            var real = Path.Combine(root, "GDE Groningen");
            var home = Path.Combine(root, "launcher");
            var profile = new OldProfile(real, home);
            // one from a clock that was ahead: what comes after it is still newer
            Write(home, "old-backups/29990101-000000-000 voor-0.74.1/save", "ahead");
            for (var i = 0; i < 12; i++)
            {
                Write(real, "save", i.ToString());
                profile.Prepare(new(0, 74, 1));
            }
            var kept = profile.List().Select(n => Read(Path.Combine(home, "old-backups", n), "save"));
            Check.Equal("11 10 9 8 7 6 5 4 3 2", string.Join(' ', kept));
        }
        finally
        {
            Directory.Delete(root, true);
        }
    }

    [Test]
    public static void OffersTheLauncherOfTheNewestReleaseOnlyWhenItIsNewer()
    {
        using var rig = new Rig();
        rig.Server.PublishLauncher("0.78.0", "0.78.0");
        rig.Core.Refresh().GetAwaiter().GetResult();
        Check.That(rig.Core.Update(new(1, 0, 0)) is null, "the numbers from before ADR 0129 are lower");
        rig.Server.PublishLauncher("0.80.0", "1.1.0");
        rig.Server.PublishLauncher("0.79.0", "2.0.0");
        rig.Core.Refresh().GetAwaiter().GetResult();
        Check.Equal(new Version(1, 1, 0), rig.Core.Update(new(1, 0, 0))!.Version);
        Check.That(rig.Core.Update(new(1, 1, 0)) is null && rig.Core.Update(null) is null, "the same is not offered");
    }

    [Test]
    public static void UpdatesAnOldLauncherInAThrowawayFolder()
    {
        var root = Directory.CreateTempSubdirectory("gde-self-").FullName;
        try
        {
            using var rig = new Rig();
            var program = Path.Combine(root, "gde-groningen-launcher");
            Write(root, "gde-groningen-launcher", "1.0.0");
            Write(root, "data/lib", "1.0.0");
            Write(root, "own file", "keep");
            var started = new List<System.Diagnostics.ProcessStartInfo>();
            rig.Core.Launch = start =>
            {
                started.Add(start);
                return Ended();
            };
            void Unchanged(string reason, Action act)
            {
                Check.Equal(reason, Fails(act));
                Check.Equal("1.0.0 1.0.0 keep", $"{Read(root, "gde-groningen-launcher")} {Read(root, "data/lib")} {Read(root, "own file")}");
                Check.Equal(0, started.Count);
                Check.Equal(1, Directory.GetDirectories(root).Length);
            }
            void Update()
            {
                rig.Core.Refresh().GetAwaiter().GetResult();
                rig.Core.UpdateLauncher(rig.Core.Update(new(1, 0, 0))!, program).GetAwaiter().GetResult();
            }

            rig.Server.PublishLauncher("0.80.0", "1.1.0", badSum: true);
            Unchanged("checksum", Update);
            rig.Server.PublishLauncher("0.81.0", "1.2.0", complete: false);
            Unchanged("incomplete", Update);
            rig.Server.PublishLauncher("0.82.0", "1.3.0");
            // not while a game runs: this test process plays it
            var running = System.Diagnostics.Process.GetCurrentProcess();
            File.WriteAllText(Path.Combine(rig.Home, "running"), $"0.80.0|{running.Id}|{running.StartTime.ToUniversalTime().Ticks}");
            Unchanged("game", Update);
            File.Delete(Path.Combine(rig.Home, "running"));

            Update();
            Check.Equal("1.3.0 1.3.0 keep", $"{Read(root, "gde-groningen-launcher")} {Read(root, "data/lib")} {Read(root, "own file")}");
            Check.Equal(program, started.Single().FileName);
            // the next start: the new one says nothing, an old one that came back does
            rig.Core.Dispose();
            rig.Core = rig.Open();
            Check.That(rig.Core.UpdateFailed(new(1, 0, 0), program), "still the old one");
            Check.That(!rig.Core.UpdateFailed(new(1, 0, 0), program), "said once");
            Check.Equal(1, Directory.GetDirectories(root).Length);
        }
        finally
        {
            Directory.Delete(root, true);
        }
    }

    [Test]
    public static void OnWindowsRunsTheNewSetupOverTheInstalledFolder()
    {
        var root = Directory.CreateTempSubdirectory("gde-self-").FullName;
        using var server = new Server();
        try
        {
            var program = Path.Combine(root, "program", "GDE Groningen Launcher.exe");
            Write(root, "program/GDE Groningen Launcher.exe", "old");
            server.PublishLauncher("0.80.0", "1.1.0");
            using var core = new LauncherCore(Path.Combine(root, "home"), Path.Combine(root, "user"), Platform.Windows, server.Origin,
                Path.Combine(root, "profile"));
            core.Refresh().GetAwaiter().GetResult();
            var offer = core.Update(new(1, 0, 0))!;
            Check.Equal(UpdateKind.Manual, SelfUpdate.Kind(Platform.Windows, program));
            Check.Equal("update", Fails(() => core.UpdateLauncher(offer, program).GetAwaiter().GetResult()));
            Write(root, "program/unins000.exe", "");
            core.Launch = _ => throw new System.ComponentModel.Win32Exception();
            Check.Equal("update", Fails(() => core.UpdateLauncher(offer, program).GetAwaiter().GetResult()));
            System.Diagnostics.ProcessStartInfo? started = null;
            core.Launch = start =>
            {
                started = start;
                return Ended();
            };
            core.UpdateLauncher(offer, program).GetAwaiter().GetResult();
            Check.Equal("setup 1.1.0", File.ReadAllText(started!.FileName));
            Check.That(started.ArgumentList.Contains("/DIR=" + Path.GetDirectoryName(program)) && started.ArgumentList.Contains("/relaunch=1"),
                "over the installed folder, and start again");
            Check.Equal("old", File.ReadAllText(program));
        }
        finally
        {
            Directory.Delete(root, true);
        }
    }

    [Test]
    public static void OnlyHttpsOfTheProjectIsFollowed()
    {
        var allows = Origin.GitHub.Allows;
        Check.That(allows(new("https://github.com/NatusPella/GDE-Groningen/releases/download/godot-v0.75.0/x.zip")), "own release");
        Check.That(allows(new("https://release-assets.githubusercontent.com/x?token=1")), "file host of GitHub");
        foreach (var bad in new[]
        {
            "http://github.com/NatusPella/GDE-Groningen/releases/download/x", "https://github.com/someone/else/releases/download/x",
            "https://github.com.evil.example/NatusPella/GDE-Groningen/releases/x", "https://evilgithubusercontent.com/x",
        })
            Check.That(!allows(new(bad)), bad);
        using var rig = new Rig();
        using var downloads = new Downloads(rig.Server.Origin);
        Check.Equal("address", Fails(() => downloads.Text(new Uri(rig.Server.Base + "away")).GetAwaiter().GetResult()));
    }

    [Test]
    public static void ChecksTheAndroidPackage()
    {
        using var server = new Server();
        var apk = Encoding.UTF8.GetBytes("package");
        server.Files["v/GDE-Groningen-0.75.0-android.apk"] = apk;
        server.Files["v/SHA256SUMS.txt"] = Encoding.UTF8.GetBytes(Convert.ToHexStringLower(SHA256.HashData(apk)) + "  GDE-Groningen-0.75.0-android.apk\n");
        var folder = Directory.CreateTempSubdirectory("gde-apk-").FullName;
        try
        {
            using var downloads = new Downloads(server.Origin);
            var url = new Uri(server.Base + "v/GDE-Groningen-0.75.0-android.apk");
            var path = ApkUpdate.Fetch(downloads, url, folder).GetAwaiter().GetResult();
            Check.Equal("package", File.ReadAllText(path));
            server.Files["v/GDE-Groningen-0.75.0-android.apk"] = Encoding.UTF8.GetBytes("changed");
            Check.Equal("checksum", Fails(() => ApkUpdate.Fetch(downloads, url, folder).GetAwaiter().GetResult()));
            Check.That(!File.Exists(path), "a wrong package is thrown away");
        }
        finally
        {
            Directory.Delete(folder, true);
        }
    }

    /// <summary>A process that is over already, so no game counts as running.</summary>
    private static System.Diagnostics.Process Ended()
    {
        var start = new System.Diagnostics.ProcessStartInfo(System.Environment.GetEnvironmentVariable("DOTNET_HOST_PATH") is { Length: > 0 } host ? host : "dotnet", "--version")
        {
            UseShellExecute = false,
            RedirectStandardOutput = true,
        };
        var process = System.Diagnostics.Process.Start(start)!;
        process.StandardOutput.ReadToEnd();
        process.WaitForExit();
        return process;
    }

    [Test]
    public static void NotWhileTheGameRuns()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        rig.Server.Publish("0.76.0");
        rig.Install("0.75.0");
        rig.Install("0.76.0");
        // this test process plays the part of the running game
        rig.Core.Launch = _ => System.Diagnostics.Process.GetCurrentProcess();
        rig.Core.Start(new(0, 76, 0));
        // also for a launcher that was closed and opened again
        rig.Core.Dispose();
        rig.Core = rig.Open();
        Check.Equal(new Version(0, 76, 0), rig.Core.Running());
        Check.Equal("game", Fails(() => rig.Core.Start(new(0, 75, 0))));
        Check.Equal("game", Fails(() => rig.Core.Remove(new(0, 76, 0))));
        rig.Core.Remove(new(0, 75, 0));
        // the number of a process that ended, or that another one has now
        File.WriteAllText(Path.Combine(rig.Home, "running"), $"0.76.0|{System.Environment.ProcessId}|1");
        Check.That(rig.Core.Running() is null, "another start time");
        File.WriteAllText(Path.Combine(rig.Home, "running"), "rubbish");
        Check.That(rig.Core.Running() is null, "unreadable");
        rig.Core.Remove(new(0, 76, 0));
        Check.Equal(0, rig.Core.Installer.Installed().Count);
    }

    [Test]
    public static void StartsAgainOnOpenGlAfterAShaderCrash()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.76.0");
        rig.Install("0.76.0");
        var before = DateTime.UtcNow;
        Write(rig.UserData, "logs/godot.log", "Couldn't create Vulkan compute pipelines (VkResult error -1000012000).");
        var facts = rig.Core.Facts(new(0, 76, 0), before, unchecked((int)0xC0000005));
        Check.Equal(CrashCause.VideoDriver, CrashAdvice.Classify(facts));
        Check.Equal(CrashCause.Unknown, CrashAdvice.Classify(rig.Core.Facts(new(0, 76, 0), before.AddHours(1), 1)));
        System.Diagnostics.ProcessStartInfo? started = null;
        rig.Core.Launch = start =>
        {
            started = start;
            return Ended();
        };
        rig.Core.Start(new(0, 76, 0), openGl: true);
        Check.Equal("--rendering-driver opengl3 -- --renderer-trial", string.Join(' ', started!.ArgumentList));
    }

    [Test]
    public static void RefusesAReleaseThatIsStillUploading()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0", uploading: true);
        Check.Equal("incomplete", Fails(() => rig.Install("0.75.0")));
        Check.Equal(0, rig.Core.Installer.Installed().Count);
    }

    [Test]
    public static void SaysWhenGitHubAsksForPatience()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0");
        foreach (var status in new[] { 403, 429 })
        {
            rig.Server.Status = status;
            Check.Equal("limit", Fails(() => rig.Core.Refresh().GetAwaiter().GetResult()));
        }
        rig.Server.Status = 500;
        Check.Equal("network", Fails(() => rig.Core.Refresh().GetAwaiter().GetResult()));
    }

    [Test]
    public static void LeavesNoHalfVersionAndKnowsAFullDisk()
    {
        using var rig = new Rig();
        rig.Server.Publish("0.75.0", badSum: true);
        Check.Equal("checksum", Fails(() => rig.Install("0.75.0")));
        Check.Equal(0, Directory.GetDirectories(Path.Combine(rig.Home, "versions")).Length);
        foreach (var code in new[] { 39, 112, 28 }) Check.That(LauncherException.Full(new IOException("x", unchecked((int)0x80070000) | code)), "full " + code);
        Check.That(!LauncherException.Full(new IOException("x", unchecked((int)0x80070020))), "in use is not full");
    }

    [Test]
    public static void EveryReasonHasAText()
    {
        foreach (var reason in new[] { "network", "address", "checksum", "incomplete", "space", "disk", "busy", "saves", "start", "running", "warning", "game", "limit", "isolation", "update" })
            Check.That(LauncherTexts.Get("launcher.error." + reason) != "launcher.error." + reason, reason);
    }
}
