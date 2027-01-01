using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using Gde.Launcher;
using Gde.Linked.Mobile;

namespace Gde.Tests;

/// <summary>Fetching the data of a phone, against a local release server (ADR 0126).</summary>
public static class DataDownloadTests
{
    private const string Version = "1.2.3", World = "GDE-Groningen-1.2.3-data-1.zip", Tiles = "GDE-Groningen-1.2.3-data-2.zip",
        Audio = "GDE-Groningen-1.2.3-android-audio.zip";

    private sealed class Rig : IDisposable
    {
        private readonly HttpListener _listener = new();
        private readonly string _temp = Directory.CreateTempSubdirectory("gde-fetch-").FullName;
        private readonly Downloads _downloads;
        private readonly string _base;

        public readonly Dictionary<string, byte[]> Files = [];
        public readonly List<(string Path, string? Range)> Requests = [];
        /// <summary>Cut the content of this file off halfway, so many times.</summary>
        public (string Path, int Times) Break;
        public long Free = long.MaxValue;
        /// <summary>Send half of this file and then nothing more.</summary>
        public string? Stall;
        /// <summary>Asked for right before a zip is unpacked.</summary>
        public Func<long>? Room;
        public bool Asked(string path)
        {
            lock (Requests) return Requests.Any(r => r.Path == path);
        }

        public Rig()
        {
            var probe = new TcpListener(IPAddress.Loopback, 0);
            probe.Start();
            var port = ((IPEndPoint)probe.LocalEndpoint).Port;
            probe.Stop();
            _base = $"http://127.0.0.1:{port}/";
            _listener.Prefixes.Add(_base);
            _listener.Start();
            _ = Serve();
            _downloads = new Downloads(new Origin(new Uri(_base), url => url.AbsoluteUri.StartsWith(_base, StringComparison.Ordinal)));
            var needed = DataInstall.Needed;
            Files[World] = Zip(needed.Where(n => n.StartsWith("data/") && !n.EndsWith("manifest.json")));
            Files[Tiles] = Zip(needed.Where(n => n.StartsWith("data/") && n.EndsWith("manifest.json")));
            Files[Audio] = Zip(needed.Where(n => n.StartsWith("game/")));
            Sums();
        }

        public string Root => Path.Combine(_temp, "gde");
        public string Folder => Path.Combine(_temp, "gde-download");
        public DataDownload Download => new(_downloads, new Uri(_base), Version, Root, Folder) { Pause = TimeSpan.Zero };
        public string Base => _base;
        public void Data(string name) => Files[name] = Zip(["data/wereld/" + name + ".gtl"]);

        public DataDownload For(string program) => new(_downloads, new Uri(_base), Version, Root, Folder, program, audio: false) { Pause = TimeSpan.Zero };

        public void Sums() => Files["SHA256SUMS.txt"] = Encoding.UTF8.GetBytes(string.Concat(Files
            .Where(f => f.Key != "SHA256SUMS.txt").Select(f => $"{Convert.ToHexStringLower(SHA256.HashData(f.Value))}  {f.Key}\n")));

        public async Task Run(Action<DataProgress>? progress = null, CancellationToken cancel = default)
        {
            var download = Download;
            await download.Run(await download.Plan(cancel), () => Room?.Invoke() ?? Free, progress, cancel);
        }

        /// <summary>Random bytes, so half a zip is really half of the work.</summary>
        private static byte[] Zip(IEnumerable<string> entries)
        {
            var stream = new MemoryStream();
            using (var archive = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
                foreach (var entry in entries)
                {
                    using var writer = archive.CreateEntry("gde/" + entry).Open();
                    writer.Write(RandomNumberGenerator.GetBytes(300_000));
                }
            return stream.ToArray();
        }

        private async Task Serve()
        {
            while (_listener.IsListening)
            {
                try
                {
                    var context = await _listener.GetContextAsync();
                    var path = context.Request.Url!.AbsolutePath.TrimStart('/');
                    var range = context.Request.Headers["Range"];
                    lock (Requests) Requests.Add((path, range));
                    var answer = context.Response;
                    if (!Files.TryGetValue(path, out var bytes)) answer.StatusCode = 404;
                    else
                    {
                        var from = range is null ? 0 : int.Parse(range["bytes=".Length..].TrimEnd('-'));
                        if (from > 0)
                        {
                            answer.StatusCode = 206;
                            answer.AddHeader("Content-Range", $"bytes {from}-{bytes.Length - 1}/{bytes.Length}");
                        }
                        answer.ContentLength64 = bytes.Length - from;
                        if (Stall == path)
                        {
                            await answer.OutputStream.WriteAsync(bytes.AsMemory(from, (bytes.Length - from) / 2));
                            await answer.OutputStream.FlushAsync();
                            // the answer stays open; the next request is served meanwhile
                            continue;
                        }
                        if (Break.Path == path && Break.Times > 0)
                        {
                            Break.Times--;
                            await answer.OutputStream.WriteAsync(bytes.AsMemory(from, (bytes.Length - from) / 2));
                            await answer.OutputStream.FlushAsync();
                            answer.Abort();
                            continue;
                        }
                        await answer.OutputStream.WriteAsync(bytes.AsMemory(from));
                    }
                    answer.Close();
                }
                // also a client that only wanted the headers and went away
                catch (Exception e) when (e is HttpListenerException or ObjectDisposedException or InvalidOperationException or IOException)
                {
                }
            }
        }

        public void Dispose()
        {
            _downloads.Dispose();
            _listener.Close();
            Directory.Delete(_temp, recursive: true);
        }
    }

    private static string Fails(Func<Task> action)
    {
        try
        {
            action().GetAwaiter().GetResult();
        }
        catch (LauncherException e)
        {
            return e.Reason;
        }
        return "no failure";
    }

    [Test]
    public static void OneRunFetchesEverythingAndKeepsNoZips()
    {
        using var rig = new Rig();
        var files = rig.Download.Plan().GetAwaiter().GetResult();
        Check.Equal($"{World},{Tiles},{Audio}", string.Join(",", files.Select(f => f.Name)));
        Check.Equal((long)rig.Files[World].Length, files[0].Size);
        Check.That(rig.Download.Space(files) > rig.Download.Remaining(files), "room for the unpacked files too");
        var steps = new List<DataProgress>();
        rig.Run(steps.Add).GetAwaiter().GetResult();
        Check.Equal(0, DataInstall.Missing(rig.Root).Count);
        Check.That(!Directory.Exists(rig.Folder), "zips deleted");
        Check.That(steps.Any(s => s.Step == DataStep.Unpack && s.Part == 3), "reported");
        Check.Equal(0, rig.Download.Plan().GetAwaiter().GetResult().Count);
    }

    [Test]
    public static void TheNextZipIsAskedForWhileTheFirstIsUnpacked()
    {
        using var rig = new Rig();
        var calls = 0;
        var overlapped = false;
        rig.Room = () =>
        {
            // the second question is the one before unpacking the first zip: hold it until the next one is asked for
            if (++calls == 2) overlapped = SpinWait.SpinUntil(() => rig.Asked(Tiles), TimeSpan.FromSeconds(10));
            return long.MaxValue;
        };
        var steps = new List<DataProgress>();
        rig.Run(steps.Add).GetAwaiter().GetResult();
        Check.That(overlapped, "the second zip was asked for before the first one was unpacked");
        Check.Equal(steps[^1].Total, steps[^1].Unpacked);
        Check.That(steps.Zip(steps.Skip(1)).All(s => s.Second.Done >= s.First.Done && s.Second.Unpacked >= s.First.Unpacked), "no bar goes back");
    }

    [Test]
    public static void OnlyWhatIsMissingIsFetched()
    {
        using var rig = new Rig();
        DataInstall.Unpack(new MemoryStream(rig.Files[World]), rig.Root);
        DataInstall.Unpack(new MemoryStream(rig.Files[Tiles]), rig.Root);
        Check.Equal(Audio, rig.Download.Plan().GetAwaiter().GetResult().Single().Name);
    }

    [Test]
    public static void ADroppedConnectionGoesOnWhereItWas()
    {
        using var rig = new Rig();
        rig.Break = (World, 2);
        rig.Run().GetAwaiter().GetResult();
        Check.Equal(0, DataInstall.Missing(rig.Root).Count);
        Check.That(rig.Requests.Any(r => r.Path == World && r.Range is not null), "asked for the rest");
    }

    [Test]
    public static void AStoppedDownloadResumesLaterAndSkipsUnpackedParts()
    {
        using var rig = new Rig();
        using var stop = new CancellationTokenSource();
        rig.Stall = Tiles;
        var world = (long)rig.Files[World].Length;
        var half = rig.Files[Tiles].Length / 2;
        try
        {
            // stop while the second part is half in and the first one is unpacked
            rig.Run(p => { if (p.Unpacked >= world && p.Done >= world + half) stop.Cancel(); }, stop.Token).GetAwaiter().GetResult();
            Check.That(false, "expected a stop");
        }
        catch (OperationCanceledException)
        {
        }
        rig.Stall = null;
        rig.Requests.Clear();
        rig.Run().GetAwaiter().GetResult();
        Check.That(rig.Requests.All(r => r.Path != World), "the first part is not fetched again");
        Check.That(rig.Requests.Any(r => r.Path == Tiles && r.Range == $"bytes={half}-"), "the second goes on");
        Check.Equal(0, DataInstall.Missing(rig.Root).Count);
    }

    [Test]
    public static void ADamagedDownloadIsThrownAwayAndTriedAgain()
    {
        using var rig = new Rig();
        var good = rig.Files[World];
        rig.Files[World] = [.. good.Select((b, i) => i == 500 ? (byte)(b ^ 1) : b)];
        Check.Equal("checksum", Fails(() => rig.Run()));
        Check.That(!File.Exists(Path.Combine(rig.Folder, World + ".part")), "damaged file gone");
        Check.That(!File.Exists(Path.Combine(rig.Root, DataInstall.Needed[0])), "nothing installed");
        rig.Files[World] = good;
        rig.Run().GetAwaiter().GetResult();
        Check.Equal(0, DataInstall.Missing(rig.Root).Count);
    }

    [Test]
    public static void TheReasonsForNotStarting()
    {
        using var rig = new Rig();
        rig.Free = 1000;
        Check.Equal("space", Fails(() => rig.Run()));
        Check.That(rig.Requests.All(r => r.Path != World || r.Range is null), "no download");
        rig.Files.Remove(Audio);
        rig.Sums();
        Check.Equal("missing", Fails(() => rig.Run()));
        rig.Files.Remove("SHA256SUMS.txt");
        Check.Equal("missing", Fails(() => rig.Run()));
    }

    [Test]
    public static void ANetworkThatStaysAwayKeepsWhatArrived()
    {
        using var rig = new Rig();
        var download = rig.Download;
        var files = download.Plan().GetAwaiter().GetResult();
        rig.Files.Remove(World);
        Check.Equal("network", Fails(() => download.Run(files, () => rig.Free)));
    }

    [Test]
    public static void DataOfAnotherBuildIsReplacedAndTheSameDataIsReused()
    {
        using var rig = new Rig();
        rig.Run().GetAwaiter().GetResult();
        var program = Directory.CreateTempSubdirectory("gde-program-").FullName;
        try
        {
            var label = Path.Combine(rig.Root, "data", "data.id");
            File.WriteAllText(label, "old\n");
            var old = Path.Combine(rig.Root, "data", "wereld", "old.gtl");
            File.WriteAllText(old, "a tile that is gone in the new world");
            File.WriteAllText(Path.Combine(program, "data.id"), "old\n");
            Check.Equal(0, DataInstall.Missing(rig.Root, program, audio: false).Count);
            File.WriteAllText(Path.Combine(program, "data.id"), "new\n");
            Check.Equal(DataInstall.World.Length, DataInstall.Missing(rig.Root, program, audio: false).Count);
            var download = rig.For(program);
            var files = download.Plan().GetAwaiter().GetResult();
            Check.Equal($"{World},{Tiles}", string.Join(",", files.Select(f => f.Name)));
            // the new zips of the rig carry no label, so afterwards the game still misses it
            Check.Equal("missing", Fails(() => download.Run(files, () => rig.Free)));
            Check.That(!File.Exists(old), "the old world is gone");
            Check.That(File.Exists(Path.Combine(rig.Root, DataInstall.Audio[0])), "the audio stays");
        }
        finally
        {
            Directory.Delete(program, recursive: true);
        }
    }

    [Test]
    public static void AManifestMayPointToAnOlderReleaseAndInstalledZipsAreNotFetchedAgain()
    {
        using var rig = new Rig();
        const string old = "GDE-Groningen-1.0.0-data-2.zip";
        string Sha(string file) => Convert.ToHexStringLower(SHA256.HashData(rig.Files[file]));
        string Entry(string name, string file, string url) => $"{{\"name\":\"{name}\",\"size\":{rig.Files[file].Length},\"sha256\":\"{Sha(file)}\",\"url\":\"{url}\"}}";
        void Manifest(string second) => rig.Files["data.json"] = Encoding.UTF8.GetBytes(
            $"{{\"files\":[{Entry(World, World, rig.Base + World)},{second},{Entry(Audio, Audio, rig.Base + Audio)}]}}");
        rig.Files[old] = rig.Files[Tiles];
        rig.Files.Remove(Tiles);
        Manifest(Entry(old, old, rig.Base + old));
        rig.Run().GetAwaiter().GetResult();
        Check.That(rig.Requests.Any(r => r.Path == old), "from the older release");

        // the next version: only the first part is new
        File.Delete(Path.Combine(rig.Root, DataInstall.World[0]));
        rig.Data(World);
        Manifest(Entry(old, old, rig.Base + old));
        var files = rig.Download.Plan().GetAwaiter().GetResult();
        Check.Equal(World, files.Single().Name);
        Check.That(!files[0].Fresh, "the installed part stays");

        Manifest(Entry(old, old, "http://example.invalid/releases/download/v1.0.0/" + old));
        Check.Equal("address", Fails(() => rig.Download.Plan()));
    }

    [Test]
    public static void TheReleaseOfTheOwnVersionOverHttps()
    {
        var address = DataDownload.Release("0.75.0");
        Check.Equal("https://github.com/NatusPella/GDE-Groningen/releases/download/v0.75.0/", address.AbsoluteUri);
        Check.That(Origin.GitHub.Allows(new Uri(address, "SHA256SUMS.txt")), "allowed");
        Check.That(Origin.GitHub.Allows(new Uri("https://release-assets.githubusercontent.com/x")), "GitHub sends on to there");
        Check.That(!Origin.GitHub.Allows(new Uri("http://github.com/NatusPella/GDE-Groningen/releases/x")), "not over http");
    }
}
