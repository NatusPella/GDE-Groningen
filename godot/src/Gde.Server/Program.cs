using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using Gde.Core;
using Gde.Game;
using Gde.Net;
using Gde.Server;

// gde-server --world=DIR [--data=DIR] [--game=DIR] [--saves=DIR] [--port=24640] [--bind=0.0.0.0]
//            [--max-players=8] [--code=ABC123] [--save-every=30] [--check]
const int DefaultPort = 24640;

Console.OutputEncoding = Encoding.UTF8;
var texts = ServerTexts.Load(Path.Combine(AppContext.BaseDirectory, "text", "server.nl.json"));
int Fail(string key, params object[] details)
{
    Console.Error.WriteLine(texts.Get(new TextKey(key), details));
    return 1;
}

var options = new Dictionary<string, string>();
foreach (var argument in args)
{
    var split = argument.Split('=', 2);
    if (split[0] is not ("--world" or "--data" or "--game" or "--saves" or "--port" or "--bind" or "--max-players" or "--code" or "--save-every" or "--check" or "--help"))
        return Fail("server.bad_argument", split[0]);
    options[split[0]] = split.Length > 1 ? split[1] : "";
}
if (options.ContainsKey("--help"))
{
    Console.WriteLine(texts.Get(new TextKey("server.usage")));
    Console.WriteLine(texts.Get(new TextKey("server.commands")));
    return 0;
}

string Folder(string option, string fallback) =>
    Path.GetFullPath(options.GetValueOrDefault(option) is { Length: > 0 } given ? given : Path.Combine(AppContext.BaseDirectory, fallback));

bool Number(string option, int fallback, int low, int high, out int value)
{
    value = fallback;
    return !options.TryGetValue(option, out var text) || int.TryParse(text, out value) && value >= low && value <= high;
}

if (!Number("--port", DefaultPort, 0, 65535, out var port)) return Fail("server.bad_argument", "--port");
if (!Number("--max-players", 8, 2, Protocol.MaxPlayers, out var maxPlayers)) return Fail("server.bad_argument", "--max-players");
if (!Number("--save-every", 30, 1, 3600, out var saveEvery)) return Fail("server.bad_argument", "--save-every");
if (!IPAddress.TryParse(options.GetValueOrDefault("--bind") ?? "0.0.0.0", out var bind)) return Fail("server.bad_argument", "--bind");

var world = options.GetValueOrDefault("--world") ?? Environment.GetEnvironmentVariable("GDE_WORLD");
world = Path.GetFullPath(world is { Length: > 0 } ? world : Path.Combine(AppContext.BaseDirectory, "world"));
var index = Path.Combine(world, "index.json");
if (!File.Exists(index)) return Fail("server.no_world", world);

GameSession game;
ServerSettings settings;
try
{
    game = ServerGame.Load(world, Folder("--data", "data"), Folder("--saves", "saves"), Folder("--game", "gamedata"));
    settings = new ServerSettings(ServerGame.Handshake(world), Folder("--saves", "saves"))
    {
        Address = bind, Port = port, MaxPlayers = maxPlayers, Code = options.GetValueOrDefault("--code") ?? "",
    };
}
catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Text.Json.JsonException)
{
    return Fail("server.load_failed", e.Message);
}

DedicatedServer server;
try
{
    server = ServerGame.Open(game, settings);
}
catch (ServerException e)
{
    return Fail(e.Text.Id);
}

var console = new ServerConsole(server, texts, Console.Out, () => (game.Clock.Day, game.Clock.Hour));
if (options.ContainsKey("--check"))
{
    console.Say(new TextKey("server.check_ok"));
    server.Dispose();
    return 0;
}

var lines = new ConcurrentQueue<string>();
var stopping = false;
using var stopped = new ManualResetEventSlim();
void OnSignal(PosixSignalContext signal)
{
    signal.Cancel = true;
    Volatile.Write(ref stopping, true);
    // a closing console window ends the process as soon as this returns
    stopped.Wait(TimeSpan.FromSeconds(8));
}
using var interrupt = PosixSignalRegistration.Create(PosixSignal.SIGINT, OnSignal);
using var terminate = PosixSignalRegistration.Create(PosixSignal.SIGTERM, OnSignal);
using var hangup = PosixSignalRegistration.Create(PosixSignal.SIGHUP, OnSignal);

// without a console (a service) the input just ends and the server runs on
new Thread(() =>
{
    while (Console.ReadLine() is { } line) lines.Enqueue(line);
}) { IsBackground = true }.Start();

if (server.Recovered) console.Say(new TextKey("server.recovered"));
console.Say(new TextKey(server.Resumed ? "server.resumed" : "server.new_world"));
console.Say(new TextKey("server.started"), server.Port, server.MaxPlayers);
console.Say(new TextKey("server.code"), server.Code);
console.Say(new TextKey("server.commands"));
console.Save(quiet: true);

var time = Stopwatch.StartNew();
double previous = 0, behind = 0, unsaved = 0;
while (!console.StopRequested && !Volatile.Read(ref stopping))
{
    var now = time.Elapsed.TotalSeconds;
    var passed = now - previous;
    previous = now;
    // after a stall the world goes on from here instead of catching up
    behind = Math.Min(behind + passed, 0.25);
    unsaved += passed;
    while (lines.TryDequeue(out var line)) console.Run(line);
    while (behind >= Simulation.TickSeconds)
    {
        behind -= Simulation.TickSeconds;
        server.Step();
        console.Report();
    }
    if (unsaved >= saveEvery)
    {
        unsaved = 0;
        console.Save(quiet: true);
    }
    Thread.Sleep(5);
}

var saved = server.Stop();
console.Say(new TextKey(saved ? "server.stopped" : "server.save_failed"));
stopped.Set();
return saved ? 0 : 1;
