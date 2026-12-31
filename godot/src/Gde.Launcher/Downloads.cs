using System.Net;
using System.Net.Http.Headers;
using System.Text;

namespace Gde.Launcher;

/// <summary>Something went wrong that the player is told about: the text "launcher.error.{Reason}".</summary>
public sealed class LauncherException(string reason, Exception? inner = null) : Exception(reason, inner)
{
    public string Reason { get; } = reason;

    /// <summary>The disk is full: ERROR_HANDLE_DISK_FULL, ERROR_DISK_FULL or ENOSPC.</summary>
    public static bool Full(IOException e) => (e.HResult & 0xFFFF) is 39 or 112 or 28;
}

/// <summary>Plain GET requests, without cookies or anything about the player. Every address, also after a redirect, is checked.</summary>
public sealed class Downloads(Origin origin) : IDisposable
{
    private const int SmallMax = 2 * 1024 * 1024;
    // the list grows by some 25 kB with every release: at 100 releases it is past 2 MB
    public const int ListMax = 32 * 1024 * 1024;
    private static readonly TimeSpan Silence = TimeSpan.FromSeconds(60);

    private readonly HttpClient _client = Client();

    private static HttpClient Client()
    {
        var client = new HttpClient(new HttpClientHandler { UseCookies = false, AllowAutoRedirect = false }) { Timeout = Timeout.InfiniteTimeSpan };
        // GitHub refuses a request without a name; the same one for everybody
        client.DefaultRequestHeaders.UserAgent.ParseAdd("GDE-Groningen-launcher");
        return client;
    }

    private async Task<HttpResponseMessage> Send(Uri url, long from, CancellationToken cancel)
    {
        for (var hop = 0; hop < 6; hop++)
        {
            if (!origin.Allows(url)) throw new LauncherException("address");
            using var request = new HttpRequestMessage(HttpMethod.Get, url);
            if (from > 0) request.Headers.Range = new RangeHeaderValue(from, null);
            using var wait = CancellationTokenSource.CreateLinkedTokenSource(cancel);
            wait.CancelAfter(Silence);
            var answer = await _client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, wait.Token).ConfigureAwait(false);
            if ((int)answer.StatusCode is < 300 or >= 400 || answer.Headers.Location is not { } next) return answer;
            answer.Dispose();
            url = new Uri(url, next);
        }
        throw new LauncherException("network");
    }

    /// <summary>A small file: the release list, the checksums, launcher.json.</summary>
    public async Task<string> Text(Uri url, CancellationToken cancel = default, int max = SmallMax)
    {
        try
        {
            using var answer = await Send(url, 0, cancel).ConfigureAwait(false);
            // GitHub allows a limited number of questions per hour from one address
            if (answer.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.TooManyRequests) throw new LauncherException("limit");
            answer.EnsureSuccessStatusCode();
            var bytes = new MemoryStream();
            await Copy(answer, bytes, max, null, cancel).ConfigureAwait(false);
            return Encoding.UTF8.GetString(bytes.ToArray());
        }
        catch (Exception e) when (Network(e, cancel))
        {
            throw new LauncherException("network", e);
        }
    }

    /// <summary>How big a file is, from the headers of a GET; its content is not read.</summary>
    public async Task<long> Size(Uri url, CancellationToken cancel = default)
    {
        try
        {
            using var answer = await Send(url, 0, cancel).ConfigureAwait(false);
            answer.EnsureSuccessStatusCode();
            return answer.Content.Headers.ContentLength ?? throw new LauncherException("network");
        }
        catch (Exception e) when (Network(e, cancel))
        {
            throw new LauncherException("network", e);
        }
    }

    /// <summary>A whole file of which the size is not known beforehand; an APK, so never more than 2 GB.</summary>
    public async Task Save(Uri url, string path, Action<long>? progress, CancellationToken cancel)
    {
        try
        {
            using var answer = await Send(url, 0, cancel).ConfigureAwait(false);
            answer.EnsureSuccessStatusCode();
            await using var file = File.Create(path);
            await Copy(answer, file, int.MaxValue, progress, cancel).ConfigureAwait(false);
        }
        catch (Exception e) when (Network(e, cancel))
        {
            throw new LauncherException("network", e);
        }
    }

    /// <summary>
    /// Downloads into <paramref name="part"/> and goes on where an earlier try stopped. The file stays after a
    /// failure, so the next try continues it.
    /// </summary>
    public async Task Fetch(Uri url, string part, long size, Action<long>? progress, CancellationToken cancel)
    {
        try
        {
            var have = File.Exists(part) ? new FileInfo(part).Length : 0;
            if (have > size) (have, _) = (0, Delete(part));
            if (have == size) return;
            using var answer = await Send(url, have, cancel).ConfigureAwait(false);
            if (answer.StatusCode == HttpStatusCode.RequestedRangeNotSatisfiable) Delete(part);
            answer.EnsureSuccessStatusCode();
            // a server that ignores the range sends everything again
            var resumed = answer.StatusCode == HttpStatusCode.PartialContent && answer.Content.Headers.ContentRange?.From == have;
            if (answer.StatusCode == HttpStatusCode.PartialContent && !resumed) throw new LauncherException("network");
            if (!resumed) have = 0;
            await using var file = new FileStream(part, resumed ? FileMode.Append : FileMode.Create, FileAccess.Write);
            var done = have;
            await Copy(answer, file, size - have, n => progress?.Invoke(done + n), cancel).ConfigureAwait(false);
            if (file.Length != size) throw new LauncherException("network");
        }
        catch (Exception e) when (Network(e, cancel))
        {
            throw new LauncherException(e is IOException io && LauncherException.Full(io) ? "space" : "network", e);
        }
    }

    private static async Task Copy(HttpResponseMessage answer, Stream to, long max, Action<long>? progress, CancellationToken cancel)
    {
        await using var from = await answer.Content.ReadAsStreamAsync(cancel).ConfigureAwait(false);
        var buffer = new byte[128 * 1024];
        using var wait = CancellationTokenSource.CreateLinkedTokenSource(cancel);
        for (long done = 0; ;)
        {
            wait.CancelAfter(Silence);
            var read = await from.ReadAsync(buffer, wait.Token).ConfigureAwait(false);
            if (read == 0) return;
            done += read;
            if (done > max) throw new LauncherException("checksum");
            await to.WriteAsync(buffer.AsMemory(0, read), cancel).ConfigureAwait(false);
            progress?.Invoke(done);
        }
    }

    private static bool Network(Exception e, CancellationToken cancel) =>
        e is HttpRequestException or IOException || e is OperationCanceledException && !cancel.IsCancellationRequested;

    private static bool Delete(string path)
    {
        File.Delete(path);
        return true;
    }

    public void Dispose() => _client.Dispose();
}
