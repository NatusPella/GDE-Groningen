using System.Text.Json.Nodes;

namespace Gde.Telemetry;

/// <summary>Which program this is. <see cref="Program"/> is "game" or "launcher", each with its own Sentry project.</summary>
public sealed record TelemetryApp(string Program, string Version, string Platform, string Environment = "production", string OsVersion = "", string Gpu = "")
{
    /// <summary>The public keys of the two projects; they can only send.</summary>
    public string Dsn => Program == "launcher"
        ? "https://3bf505b99f6052b1ed015c6e5f2093fb@o4512701195550720.ingest.de.sentry.io/4512701222158416"
        : "https://88c64050d90f6e7350dfbb293ae5eeba@o4512701195550720.ingest.de.sentry.io/4512701231792208";

    public string Release => $"gde-{Program}@{Version}";

    /// <summary>
    /// A null address in place of the real one: without it Sentry places the sender on the map from the connection, also
    /// with infer_ip "never" (seen on 2027-01-01).
    /// </summary>
    public static JsonObject NoAddress() => new() { ["ip_address"] = "0.0.0.0" };

    /// <summary>Tells the server never to take an address from the connection.</summary>
    public JsonObject Sdk() => new() { ["name"] = "gde", ["version"] = "1.0", ["settings"] = new JsonObject { ["infer_ip"] = "never" } };
}

/// <summary>Where a report goes. Tests give their own; only an exported program gets the real one.</summary>
public interface ITelemetryTransport
{
    /// <summary>One POST. Never throws.</summary>
    Task Post(string url, string contentType, byte[] body, string? sentryAuth);
}

/// <summary>Plain HTTPS: no cookies, no redirect, five seconds, and no word about a failure.</summary>
public sealed class HttpTelemetryTransport : ITelemetryTransport
{
    private readonly HttpClient _client = new(new HttpClientHandler { UseCookies = false, AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(5) };

    public async Task Post(string url, string contentType, byte[] body, string? sentryAuth)
    {
        if (url == PostHog.Url && PostHog.Token.Length == 0) return;
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = new ByteArrayContent(body) };
            request.Content.Headers.ContentType = new(contentType);
            if (sentryAuth is not null) request.Headers.Add("X-Sentry-Auth", sentryAuth);
            using var answer = await _client.SendAsync(request).ConfigureAwait(false);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or IOException or InvalidOperationException) { }
    }
}

/// <summary>
/// Per start of a program, so one broken computer cannot use up the free volume that all players share. Timed work is
/// also sampled: only this share of the starts sends it.
/// </summary>
public static class TelemetryLimits
{
    public const int Reports = 10, LogLines = 100, Metrics = 50, Transactions = 10, Events = 500;
    public const double TraceSampleRate = 0.2;
}

/// <summary>
/// Crash reports, technical data (Sentry) and play statistics (PostHog) of one program (AGENTS.md 4k, ADR 0132).
/// The first switch of the consent covers all of Sentry, the second all of PostHog. Nothing without a yes in the consent
/// file, which is read again every time, also just before sending: the other program may have changed it. The caller
/// never waits; the queue is small, and what cannot be sent is gone. Safe from any thread.
/// </summary>
public sealed class TelemetryClient(ITelemetryTransport? transport, TelemetryApp app, string consentFile, double? traceSampleRate = null)
{
    private const int MaxQueued = 64, MaxSeen = 500;

    private readonly Lock _gate = new();
    private readonly List<PlayEvent> _events = [];
    private readonly List<CrashReport> _reports = [];
    private readonly List<LogLine> _logs = [];
    private readonly List<Metric> _metrics = [];
    private readonly List<TimedWork> _work = [];
    private readonly HashSet<string> _texts = [], _sent = [], _lines = [];
    private readonly Guid _session = Guid.NewGuid(), _trace = Guid.NewGuid();
    private readonly bool _traced = Random.Shared.NextDouble() < (traceSampleRate ?? TelemetryLimits.TraceSampleRate);
    private int _logged, _measured, _timed, _tracked;
    private Task _worker = Task.CompletedTask;
    private bool _working;

    /// <summary>Without a transport (development, tests, servers) nothing ever happens.</summary>
    public bool Active => transport is not null;

    /// <summary>Null: not asked yet.</summary>
    public Consent? Consent => ConsentFile.Read(consentFile);

    public void Answer(Consent consent)
    {
        ConsentFile.Write(consentFile, consent);
        Answered?.Invoke(consent);
    }

    /// <summary>Who has to start or stop something when the player changes the answer here.</summary>
    public Action<Consent>? Answered { get; set; }

    /// <summary>The random number of this start of the program.</summary>
    public Guid Session => _session;

    public void Track(string name, params (string Key, object? Value)[] properties)
    {
        if (!Active || Consent is not { Statistics: true }) return;
        lock (_gate)
        {
            if (_events.Count >= MaxQueued || _tracked >= TelemetryLimits.Events) return;
            _tracked++;
            _events.Add(PlayEvent.Make(name, DateTime.UtcNow, properties));
            Start();
        }
    }

    /// <summary>A warning, an error or a milestone for the logs; the same line once.</summary>
    public void Log(string level, string text)
    {
        if (!Active) return;
        lock (_gate)
            if (_logged >= TelemetryLimits.LogLines || _lines.Count >= MaxSeen || !_lines.Add(text)) return;
        if (Consent is not { Crashes: true }) return;
        var line = new LogLine(level, Scrub.Message(text.Split('\n')[0].TrimEnd('\r')), DateTime.UtcNow);
        lock (_gate)
        {
            if (_logged >= TelemetryLimits.LogLines || _logs.Count >= MaxQueued) return;
            _logged++;
            _logs.Add(line);
            Start();
        }
    }

    public void Count(string name, params (string Key, string? Value)[] attributes) => Measure(name, "counter", 1, null, attributes);

    public void Count(string name, int amount) => Measure(name, "counter", amount, null, []);

    public void Sample(string name, double value, string unit, params (string Key, string? Value)[] attributes) =>
        Measure(name, "distribution", value, unit, attributes);

    private void Measure(string name, string type, double value, string? unit, (string Key, string? Value)[] attributes)
    {
        if (!Active || !double.IsFinite(value) || Consent is not { Crashes: true }) return;
        lock (_gate)
        {
            if (_measured >= TelemetryLimits.Metrics || _metrics.Count >= MaxQueued) return;
            _measured++;
            _metrics.Add(new Metric(name, type, value, unit, DateTime.UtcNow,
                [.. attributes.Where(a => Scrub.IsId(a.Value)).Select(a => (a.Key, a.Value!))]));
            Start();
        }
    }

    public void Timed(TimedWork work)
    {
        if (!Active || !_traced || work.End < work.Start || Consent is not { Crashes: true }) return;
        lock (_gate)
        {
            if (_timed >= TelemetryLimits.Transactions) return;
            _timed++;
            _work.Add(work);
            Start();
        }
    }

    public void Error(string text, CrashFrame? origin = null, bool fatal = false)
    {
        if (!Active) return;
        // an error of every frame costs one look-up, no parsing and no reading of the file
        lock (_gate)
            if (_sent.Count >= TelemetryLimits.Reports || _texts.Count >= MaxSeen || !_texts.Add(text)) return;
        if (Consent is not { Crashes: true }) return;
        var report = CrashReport.Parse(text, origin, fatal);
        lock (_gate)
        {
            if (_sent.Count >= TelemetryLimits.Reports || !_sent.Add(report.Key)) return;
            _reports.Add(report);
            Start();
        }
    }

    /// <summary>
    /// The one report a player sends with a button, after seeing what goes and saying yes: that yes covers this report
    /// only, whatever the two switches say. Never in tests or development, which have no transport.
    /// </summary>
    public Task Report(CrashReport report, TelemetryApp about)
    {
        if (transport is null) return Task.CompletedTask;
        var (url, auth) = Sentry(about);
        var sent = transport.Post(url, "application/x-sentry-envelope", report.Envelope(about, Guid.NewGuid(), DateTime.UtcNow), auth);
        lock (_gate) _worker = Task.WhenAll(_worker, sent);
        return sent;
    }

    private static (string Url, string Auth) Sentry(TelemetryApp about)
    {
        var dsn = new Uri(about.Dsn);
        return ($"https://{dsn.Host}/api{dsn.AbsolutePath}/envelope/", $"Sentry sentry_version=7, sentry_key={dsn.UserInfo}, sentry_client=gde/1.0");
    }

    /// <summary>Waits at most this long for what is queued; only for when the program ends.</summary>
    public void Flush(TimeSpan longest)
    {
        Task worker;
        lock (_gate) worker = _worker;
        worker.Wait(longest);
    }

    // under the lock
    private void Start()
    {
        if (_working) return;
        _working = true;
        _worker = Task.Run(Send);
    }

    private async Task Send()
    {
        while (true)
        {
            PlayEvent[] events;
            CrashReport[] reports;
            LogLine[] logs;
            Metric[] metrics;
            TimedWork[] timed;
            lock (_gate)
            {
                (events, reports, logs, metrics, timed) = ([.. _events], [.. _reports], [.. _logs], [.. _metrics], [.. _work]);
                _events.Clear();
                _reports.Clear();
                _logs.Clear();
                _metrics.Clear();
                _work.Clear();
                if (events.Length + reports.Length + logs.Length + metrics.Length + timed.Length == 0)
                {
                    _working = false;
                    return;
                }
            }
            try
            {
                var consent = Consent;
                if (consent is { Crashes: true })
                {
                    var (url, auth) = Sentry(app);
                    List<byte[]> envelopes = [.. reports.Select(r => r.Envelope(app, Guid.NewGuid(), DateTime.UtcNow))];
                    if (logs.Length > 0) envelopes.Add(SentryData.Logs(app, _trace, logs));
                    if (metrics.Length > 0) envelopes.Add(SentryData.Metrics(app, _trace, metrics));
                    envelopes.AddRange(timed.Select(w => SentryData.Transaction(app, _trace, w)));
                    foreach (var envelope in envelopes)
                        await transport!.Post(url, "application/x-sentry-envelope", envelope, auth).ConfigureAwait(false);
                }
                if (events.Length > 0 && consent is { Statistics: true })
                    await transport!.Post(PostHog.Url, "application/json", PostHog.Batch(app, _session, events), null).ConfigureAwait(false);
            }
            catch (Exception)
            {
                // reporting must never break or stop the game, and has nowhere to report itself
            }
        }
    }
}

/// <summary>When a program may report at all: only an exported one that a player started (never tests or servers).</summary>
public static class TelemetryGate
{
    // what a player's own start carries; anything else is a test, a picture run, a bot, a benchmark or the server
    private static readonly HashSet<string> PlayerArguments =
        ["--data", "--world", "--quality", "--phone", "--join", "--host", "--online", "--public", "--name", "--address", "--import", "--vr", "--cheats"];

    public static bool Allows(bool exported, bool headless, IEnumerable<string> arguments, string version) =>
        exported && !headless && version.Length > 0 && char.IsAsciiDigit(version[0]) && arguments.All(a => PlayerArguments.Contains(a.Split('=')[0]));
}
