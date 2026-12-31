using System.Collections.Concurrent;
using System.Net;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Net;
using Gde.Net.Online;
using Gde.World;
using Godot;

namespace Gde.Game.Server;

/// <summary>
/// The dedicated server: the game itself without picture, sound and player, started with
/// <c>godot --headless --path src/Gde.Game -- --server</c> (a package: the program with <c>--headless -- --server</c>).
/// It hosts with the same <see cref="LanGame"/> as a player, so clients meet the same network and encryption.
/// </summary>
public partial class ServerNode : Node
{
    private readonly Dictionary<string, string> _args;
    private readonly ConcurrentQueue<string> _lines = new();
    private ServerTexts _texts = null!;
    private DedicatedServer? _server;
    private ServerConsole _console = null!;
    private PosixSignalRegistration[] _signals = [];
    private volatile bool _stopping;
    private readonly ManualResetEventSlim _stopped = new();
    private double _behind, _unsaved, _saveEvery;
    private string _external = "";
    private Upnp? _upnp;

    public ServerNode(Dictionary<string, string> args) => _args = args;
    public ServerNode() : this([]) { }

    /// <summary>The game's hosting as the network side of the server.</summary>
    private sealed class Side(LanGame lan) : IServerSide
    {
        public HostSession Session => lan.Hosted!;
        public int Port => lan.HostedPort;
        public void Step()
        {
            lan.Update(Simulation.TickSeconds);
            lan.Tick();
        }
        public void End() => lan.EndUnattended();
        public void Dispose() => lan.EndUnattended();
    }

    public override void _Ready()
    {
        Engine.MaxFps = 60;
        System.Console.OutputEncoding = Encoding.UTF8;
        GetTree().AutoAcceptQuit = false;
        _texts = ServerTexts.Load(Path.Combine(GamePaths.Root, "text", "server.nl.json"));
        var code = Start(first: true);
        if (code is { } exit) Finish(exit);
    }

    private void Say(string key, params object[] args) => System.Console.WriteLine(_texts.Get(new TextKey(key), args));

    private int Fail(string key, params object[] args)
    {
        System.Console.Error.WriteLine(_texts.Get(new TextKey(key), args));
        return 1;
    }

    private static string Version()
    {
        var file = Path.Combine(GamePaths.Root, "VERSION");
        return GamePaths.Packaged && File.Exists(file)
            ? File.ReadAllText(file).Trim()
            : ProjectSettings.GetSetting("application/config/version").AsString();
    }

    /// <summary>Null when the server runs; else the exit code.</summary>
    private int? Start(bool first)
    {
        foreach (var name in _args.Keys)
            if (name is not ("--server" or "--config" or "--versie" or "--world" or "--data" or "--game" or "--saves"
                or "--port" or "--bind" or "--max-players" or "--code" or "--save-every" or "--check" or "--help"))
                return Fail("server.bad_argument", name);
        if (_args.ContainsKey("--help"))
        {
            Say("server.usage");
            Say("server.commands");
            return 0;
        }
        if (_args.ContainsKey("--versie"))
        {
            System.Console.WriteLine(Version());
            return 0;
        }

        var given = _args.GetValueOrDefault("--config");
        var file = given is { Length: > 0 }
            ? LaunchFolder.Resolve(given, LaunchFolder.Current)
            : Path.Combine(GamePaths.Root, "server.config.json");
        var errors = new List<ConfigError>();
        var config = new ServerConfig();
        try
        {
            if (given is not null || File.Exists(file)) config = ServerConfig.Parse(File.ReadAllText(file), errors);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return Fail("server.config.unreadable", file);
        }
        if (errors.Count > 0)
        {
            Fail("server.config.invalid");
            foreach (var error in errors) System.Console.Error.WriteLine("- " + _texts.Get(error.Key, error.Detail));
            return 2;
        }

        bool Number(string option, int fallback, int low, int high, out int value)
        {
            value = fallback;
            return !_args.TryGetValue(option, out var text) || int.TryParse(text, out value) && value >= low && value <= high;
        }
        if (!Number("--port", config.Port, ServerConfig.LowestPort, 65535, out var port)) return Fail("server.bad_argument", "--port");
        if (!Number("--max-players", config.MaxPlayers, 2, Protocol.MaxPlayers, out var maxPlayers)) return Fail("server.bad_argument", "--max-players");
        if (!Number("--save-every", 30, 1, 3600, out var saveEvery)) return Fail("server.bad_argument", "--save-every");
        if (!IPAddress.TryParse(_args.GetValueOrDefault("--bind") ?? "0.0.0.0", out var bind)) return Fail("server.bad_argument", "--bind");
        _saveEvery = saveEvery;

        string Folder(string option, string fallback) =>
            LaunchFolder.Resolve(_args.GetValueOrDefault(option) is { Length: > 0 } path ? path : fallback, LaunchFolder.Current);
        var world = _args.GetValueOrDefault("--world") ?? System.Environment.GetEnvironmentVariable("GDE_WORLD");
        world = LaunchFolder.Resolve(world is { Length: > 0 } ? world : GamePaths.Data("wereld"), LaunchFolder.Current);
        if (WorldData.Missing(world, pictures: false) is { } missing) return Fail("server.no_world", Path.Combine(world, missing));
        var saves = Folder("--saves", ProjectSettings.GlobalizePath("user://server-saves"));

        var settings = new ServerSettings(saves)
        {
            MaxPlayers = maxPlayers, Code = _args.GetValueOrDefault("--code") ?? config.Code,
            NewCode = config.Internet ? RoomCipher.NewCode : RoomCode.New,
            ParseCode = config.Internet ? RoomCipher.Parse : ParseLocal,
        };
        try
        {
            var game = new GameSession(world, Folder("--data", GamePaths.DataSource()), saves, Folder("--game", GamePaths.SharedData));
            game.UseProps(GamePaths.Data("wereld"));
            var lan = new LanGame(game, world, new PlayerId(0));
            // the operator's choice in the configuration is the yes to connecting over the internet
            if (config.Internet)
            {
                lan.Consent = new OnlineConsent(Path.Combine(saves, "online-akkoord"));
                lan.Consent.Give();
            }
            // a check contacts nothing outside this machine
            var internet = config.Internet && !_args.ContainsKey("--check");
            _server = DedicatedServer.Open(game.Simulation, settings, (saved, room) =>
                lan.HostUnattended(saved, room, port, bind.ToString(), maxPlayers, internet) ? new Side(lan) : null);
            _console = new ServerConsole(_server, _texts, System.Console.Out, () => (game.Clock.Day, game.Clock.Hour))
            {
                Level = config.Level, LogFile = config.LogFile.Length > 0 ? LaunchFolder.Resolve(config.LogFile, LaunchFolder.Current) : "",
                Address = () => _external.Length > 0 ? _texts.Get(new TextKey("server.address"), _external)
                    : config.Address.Length > 0 ? _texts.Get(new TextKey("server.address"), $"{config.Address}:{port}") : null,
            };
            if (_args.ContainsKey("--check"))
            {
                Say("server.check_ok");
                _server.Dispose();
                _server = null;
                return 0;
            }
            if (config.Public && !lan.MakePublic(config.Name)) _console.Log(LogLevel.Error, lan.Message ?? new TextKey("server.public_failed"));
            _lan = lan;
        }
        catch (ServerException e)
        {
            return Fail(e.Text.Id);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Text.Json.JsonException)
        {
            return Fail("server.load_failed", e.Message);
        }

        if (config.Upnp) OpenRouter(port);
        if (first) Listen();
        if (_server.Recovered) _console.Say(new TextKey("server.recovered"));
        _console.Log(LogLevel.Info, new TextKey(_server.Resumed ? "server.resumed" : "server.new_world"));
        _console.Log(LogLevel.Info, new TextKey(config.Public ? "server.started_public" : "server.started"), _server.Port, _server.MaxPlayers, Version());
        if (config.Internet) _console.Say(new TextKey("server.internet"));
        if (config.ShowInvitation) _console.Invite();
        else _console.Say(new TextKey("server.code_hidden"));
        _console.Say(new TextKey("server.commands"));
        _console.Save(quiet: true);
        (_behind, _unsaved, _lastMessage) = (0, 0, null);
        return null;
    }

    private static string? ParseLocal(string typed)
    {
        var code = RoomCode.Normalize(typed);
        return code.Length == RoomCode.Length && !code.Any(c => c is 'I' or 'O' or '0' or '1') && code.All(char.IsAsciiLetterOrDigit) ? code : null;
    }

    // asks the router to let players in; takes a few seconds
    private void OpenRouter(int port)
    {
        _upnp = new Upnp();
        if (_upnp.Discover() == (int)Upnp.UpnpResult.Success && _upnp.GetGateway()?.IsValidGateway() == true &&
            _upnp.AddPortMapping(port, port, "GDE server", "UDP") == (int)Upnp.UpnpResult.Success)
        {
            _external = $"{_upnp.QueryExternalAddress()}:{port}";
            _console.Log(LogLevel.Info, new TextKey("server.upnp_ok"));
        }
        else
        {
            _upnp = null;
            _console.Log(LogLevel.Error, new TextKey("server.upnp_failed"));
        }
    }

    private void Listen()
    {
        void OnSignal(PosixSignalContext signal)
        {
            signal.Cancel = true;
            _stopping = true;
            // a closing console window ends the process as soon as this returns
            _stopped.Wait(TimeSpan.FromSeconds(8));
        }
        _signals =
        [
            PosixSignalRegistration.Create(PosixSignal.SIGINT, OnSignal), PosixSignalRegistration.Create(PosixSignal.SIGTERM, OnSignal),
            PosixSignalRegistration.Create(PosixSignal.SIGHUP, OnSignal),
        ];
        // without a console (a service) the input just ends and the server runs on
        new Thread(() =>
        {
            while (System.Console.ReadLine() is { } line) _lines.Enqueue(line);
        }) { IsBackground = true }.Start();
    }

    private LanGame? _lan;
    private TextKey? _lastMessage;

    public override void _Process(double delta)
    {
        if (_server is null) return;
        if (_stopping || _console.StopRequested)
        {
            Stop();
            return;
        }
        while (_lines.TryDequeue(out var line)) _console.Run(line);
        if (_console.RestartRequested)
        {
            Restart();
            return;
        }
        // after a stall the world goes on from here instead of catching up
        _behind = Math.Min(_behind + delta, 0.25);
        while (_behind >= Simulation.TickSeconds)
        {
            _behind -= Simulation.TickSeconds;
            _server.Step();
            _console.Report();
        }
        if (_lan!.Message is { } message && message != _lastMessage)
        {
            _lastMessage = message;
            _console.Log(message.Id == "multiplayer.internet_failed" ? LogLevel.Error : LogLevel.Debug, message);
            if (message.Id == "multiplayer.internet_failed") _console.Say(new TextKey("server.internet_failed"));
        }
        if ((_unsaved += delta) >= _saveEvery)
        {
            _unsaved = 0;
            _console.Save(quiet: true);
        }
    }

    public override void _Notification(int what)
    {
        if (what == NotificationWMCloseRequest) Stop();
    }

    private bool Close()
    {
        if (_server is not { } server) return true;
        _server = null;
        if (_upnp is not null)
        {
            _upnp.DeletePortMapping(server.Port, "UDP");
            (_upnp, _external) = (null, "");
        }
        return server.Stop();
    }

    // the whole session again, from the save: the code and the seats stay
    private void Restart()
    {
        _console.Log(LogLevel.Info, new TextKey("server.restarting"));
        if (!Close()) _console.Log(LogLevel.Error, new TextKey("server.save_failed"));
        if (Start(first: false) is { } exit) Finish(exit);
    }

    private void Stop()
    {
        if (_server is null) return;
        var saved = Close();
        _console.Log(saved ? LogLevel.Info : LogLevel.Error, new TextKey(saved ? "server.stopped" : "server.save_failed"));
        Finish(saved ? 0 : 1);
    }

    private void Finish(int code)
    {
        SetProcess(false);
        _stopped.Set();
        foreach (var signal in _signals) signal.Dispose();
        _signals = [];
        System.Console.Out.Flush();
        GetTree().Quit(code);
    }
}
