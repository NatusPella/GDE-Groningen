using Gde.Game.Ui;
using Gde.Net;
using Gde.Privacy;
using Gde.Telemetry;
using Godot;

namespace Gde.Game.Privacy;

/// <summary>
/// Crash reports and play statistics in the running game (AGENTS.md 4k, ADR 0132). One node under the root, so it lives
/// as long as the program: it asks for consent on the title screen, measures how fluent the game was and says when the
/// session ends. Only an exported program a player started sends anything (<see cref="TelemetryGate"/>).
/// </summary>
public partial class GameTelemetry : Node
{
    private static GameTelemetry? _node;
    private static TelemetryClient? _client;

    private readonly ulong _startedAt = Time.GetTicksMsec();
    private ulong _frameAt;
    private double _seconds;
    private long _frames;
    private int _hitches;
    // the heartbeat, so a session that ends without a goodbye is still known, and the frames since the last one
    private const double FirstBeat = 60, BeatEvery = 300;
    private readonly FrameWindow _window = new();
    private Playtime? _playtime;
    private double _nextBeat = FirstBeat, _played, _uncounted, _loadSeconds;
    private bool _wasPlaying;
    private bool _asked, _ended, _loaded;

    /// <summary>For the switches in the settings; writes the answer, also in a build that never sends.</summary>
    public static TelemetryClient Client => _client ??= new TelemetryClient(null, new TelemetryApp("game", "dev", ""), ConsentPath);

    private static string ConsentPath => Path.Combine(OS.GetUserDataDir(), ConsentFile.Name);

    /// <summary>The title screen of the game when it is up: the moment to ask.</summary>
    public static Func<bool>? AtTitle { get; set; }

    /// <summary>Whether the player is playing now (not loading, not in a menu).</summary>
    public static Func<bool>? Playing { get; set; }

    /// <summary>The id of the story step the player is at.</summary>
    public static Func<string?>? Step { get; set; }

    public static Texts? Texts { get; set; }

    /// <summary>The identity of the game being played; it stays here, only the seconds played in it are sent.</summary>
    public static Func<string?>? Game { get; set; }

    /// <summary>Playing together or not, and with how many.</summary>
    public static Func<(bool Together, int Players)>? Group { get; set; }

    public static Func<string?>? Quality { get; set; }

    /// <param name="arguments">The user arguments of this start.</param>
    public static void Install(Node main, IReadOnlyList<string> arguments)
    {
        if (_node is not null) return;
        var version = ReleaseVersion.Read(GamePaths.Root);
        if (!TelemetryGate.Allows(OS.HasFeature("template") && GamePaths.Packaged, DisplayServer.GetName() == "headless", arguments, version)) return;
        var app = new TelemetryApp("game", version, OS.GetName(), OS.IsDebugBuild() ? "debug" : "production", OS.GetVersion(),
            RenderingServer.GetVideoAdapterName());
        var client = _client = new TelemetryClient(new HttpTelemetryTransport(), app, ConsentPath);
        // crashes the logger never sees: on now if the answer was yes, and with every later answer
        client.Answered = consent => NativeCrashes.Set(consent.Crashes, app, client.Session);
        NativeCrashes.Set(client.Consent is { Crashes: true }, app, client.Session);
        ErrorLog.Warned = text => client.Log("warn", text);
        ErrorLog.Reported = (text, origin, fatal) =>
        {
            client.Log("error", text);
            client.Error(text, origin, fatal);
            // the program ends after this one
            if (fatal) client.Flush(TimeSpan.FromSeconds(2));
        };
        _node = new GameTelemetry { Name = "GameTelemetry", ProcessMode = ProcessModeEnum.Always };
        main.GetTree().Root.CallDeferred(Node.MethodName.AddChild, _node);
        Hardware.Start();
        client.Track("game_started");
        client.Log("info", "game.started");
    }

    /// <summary>A saved game was read and is on screen.</summary>
    public static void SaveLoaded(DateTime start)
    {
        var end = DateTime.UtcNow;
        _client?.Sample("game.save_load_time", (end - start).TotalMilliseconds, "millisecond");
        _client?.Timed(new TimedWork("save.load", start, end, []));
    }

    public static void Track(string name, params (string Key, object? Value)[] properties) => _client?.Track(name, properties);

    public override void _Process(double delta)
    {
        var now = Time.GetTicksUsec();
        var gap = _frameAt == 0 ? 0 : (now - _frameAt) / 1e6;
        _frameAt = now;
        var playing = Playing?.Invoke() == true;
        // the first frame of play is not a hitch: the gap before it is the loading
        if (playing && _wasPlaying && gap > 0)
        {
            _frames++;
            _seconds += gap;
            if (gap > 0.1) _hitches++;
            _window.Add(gap);
            _played += gap;
            _uncounted += gap;
            if (gap > 0.25)
            {
                var end = DateTime.UtcNow;
                _client?.Timed(new TimedWork("frame.hitch", end.AddSeconds(-gap), end, []));
            }
        }
        _wasPlaying = playing;
        if (_uncounted >= 30) Count();
        if ((Time.GetTicksMsec() - _startedAt) / 1000.0 >= _nextBeat)
        {
            _nextBeat += BeatEvery;
            Beat();
        }
        if (!_loaded && (playing || AtTitle?.Invoke() == true))
        {
            _loaded = true;
            var end = DateTime.UtcNow;
            var seconds = _loadSeconds = Time.GetTicksMsec() / 1000.0;
            _client?.Sample("game.load_time", seconds, "second");
            _client?.Timed(new TimedWork("app.start", end.AddSeconds(-seconds), end, []));
            _client?.Log("info", "world.loaded");
        }
        if (_asked || Texts is null || AtTitle?.Invoke() != true) return;
        _asked = true;
        if (Client.Consent is not null) return;
        AddChild(new ConsentDialog(Texts, consent =>
        {
            Client.Answer(consent);
            Client.Track("game_started");
            Client.Log("info", "game.started");
        }));
    }

    public override void _Notification(int what)
    {
        // a phone may never come back after this
        if (what == NotificationApplicationPaused && !_ended) Beat();
    }

    /// <summary>Adds what was played to the totals on this computer; only with a yes for statistics.</summary>
    private void Count()
    {
        var seconds = _uncounted;
        _uncounted = 0;
        if (_client is not { Active: true } client) return;
        _playtime ??= new Playtime(Path.Combine(OS.GetUserDataDir(), "playtime.json"));
        if (client.Consent is not { Statistics: true })
        {
            _playtime.Forget();
            return;
        }
        _playtime.Add(seconds, Game?.Invoke());
        _playtime.Save();
    }

    private (string, object?)[] Session((string, object?) first)
    {
        var (together, players) = Group?.Invoke() ?? (false, 1);
        return
        [
            first, ("played_s", (long)_played), ("total_s", _playtime?.Total), ("save_s", _playtime?.Of(Game?.Invoke())),
            ("mode", together ? "multiplayer" : "solo"), ("players", players), ("last_step", Step?.Invoke()),
        ];
    }

    private void Performance()
    {
        // a handful of frames says nothing
        if (_window.Seconds < 10 || _window.Take() is not { } report) return;
        var (together, players) = Group?.Invoke() ?? (false, 1);
        _client?.Track("performance",
        [
            ("window_s", (long)report.Seconds), ("frames", report.Frames), ("fps_median", report.FpsMedian), ("fps_bucket", report.Bucket),
            ("frame_ms_median", report.MedianMs), ("frame_ms_p95", report.P95Ms), ("hitches", report.Hitches), ("load_s", Math.Round(_loadSeconds, 1)),
            ("quality", Quality?.Invoke()), ("mode", together ? "multiplayer" : "solo"), ("players", players), .. Hardware.Facts(),
        ]);
    }

    private void Beat()
    {
        Count();
        _client?.Track("heartbeat", Session(("session_s", (long)((Time.GetTicksMsec() - _startedAt) / 1000))));
        Performance();
    }

    public override void _ExitTree()
    {
        if (_ended) return;
        _ended = true;
        Count();
        Performance();
        if (_seconds > 30)
        {
            var fps = _frames / _seconds;
            Client.Sample("game.fps", fps, "none", ("bucket", Bucket(fps)));
            Client.Count("game.hitches", _hitches);
        }
        Client.Track("session_ended", Session(("duration_s", (long)((Time.GetTicksMsec() - _startedAt) / 1000))));
        // the one wait, while the window is already closing
        Client.Flush(TimeSpan.FromSeconds(1.5));
    }

    private static string Bucket(double fps) => fps switch { < 20 => "under_20", < 30 => "20-30", < 45 => "30-45", < 58 => "45-60", _ => "60_plus" };
}
