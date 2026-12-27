using System.Net;
using Gde.Transit;

namespace Gde.Game.Transit;

/// <summary>
/// The open OVapi feeds (CC0), fetched with a plain GET: a fixed address, a neutral user agent and nothing about a
/// player, no cookies and no account (constitution 4f). Any failure just means the own timetable.
/// </summary>
public sealed class HttpLiveSource : ILiveSource
{
    private readonly System.Net.Http.HttpClient _client = new(new System.Net.Http.HttpClientHandler
    {
        UseCookies = false, UseDefaultCredentials = false, AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate,
    }) { Timeout = TimeSpan.FromSeconds(8) };

    public HttpLiveSource() => _client.DefaultRequestHeaders.UserAgent.ParseAdd("OpenDataLezer/1");

    public Task<LiveResponse> Fetch(LiveFeed feed) => Task.Run(async () =>
    {
        var (file, limit) = feed == LiveFeed.BusPositions ? ("vehiclePositions", 3 << 20) : ("trainUpdates", 8 << 20);
        try
        {
            using var response = await _client.GetAsync($"https://gtfs.ovapi.nl/nl/{file}.pb", System.Net.Http.HttpCompletionOption.ResponseHeadersRead);
            if (!response.IsSuccessStatusCode) return new LiveResponse([], "status", (int)response.StatusCode);
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(8));
            using var body = await response.Content.ReadAsStreamAsync(timeout.Token);
            using var target = new MemoryStream();
            var buffer = new byte[65536];
            for (int read; (read = await body.ReadAsync(buffer, timeout.Token)) > 0;)
            {
                if (target.Length + read > limit) return new LiveResponse([], "te-groot");
                target.Write(buffer, 0, read);
            }
            return new LiveResponse(target.ToArray());
        }
        catch (OperationCanceledException)
        {
            return new LiveResponse([], "time-out");
        }
        catch (Exception e) when (e is System.Net.Http.HttpRequestException or IOException)
        {
            return new LiveResponse([], "netwerk");
        }
    });
}
