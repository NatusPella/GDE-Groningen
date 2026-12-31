using System.Text;
using Gde.Core;
using Gde.Net;
using Gde.Linked.Multiplayer;
using Gde.Linked.Server;

namespace Gde.Tests;

/// <summary>
/// The logic of the dedicated server over links in memory. The server itself runs headless in Godot; that is
/// tested end to end by scripts/server_test.sh.
/// </summary>
public static class ServerTests
{
    private const string Code = "ABC23456";

    private sealed class Side(HostSession session) : IServerSide
    {
        public HostSession Session => session;
        public int Port => 1;
        public void Step() => session.Step();
        public void End() => session.End();
        public void Dispose() { }
    }

    private sealed class Run : IDisposable
    {
        public readonly NetSide World = new();
        public readonly DedicatedServer Server;
        private readonly List<MemoryLink> _links = [];

        public Run(string saves, string code = Code)
        {
            var settings = new ServerSettings(saves)
            {
                Code = code, NewCode = () => "NEW" + Random.Shared.Next(10000, 100000),
                ParseCode = typed => typed.Length == 8 ? typed : null,
            };
            Server = DedicatedServer.Open(World.Sim, settings, (saved, room) =>
            {
                var options = new HostOptions(NetRig.Info) { Password = room, NewPassword = () => "XYZ98765" };
                return new Side(saved is null
                    ? new HostSession(World.Sim, World.Registry, options)
                    : HostSession.Resume(saved, World.Sim, World.Registry, options, localPlayer: null));
            });
        }

        public ClientSession Join(string name, string token = "", string code = Code)
        {
            var link = new MemoryLink(0.02, 0, 0, (ulong)_links.Count + 7);
            _links.Add(link);
            Server.Session.Accept(link.B);
            return new ClientSession(link.A, NetSide.NewRegistry(), new ClientOptions(NetRig.Info) { Name = name, Token = token, Password = code });
        }

        public void Until(Func<bool> done, string what, params ClientSession[] clients)
        {
            for (var i = 0; i < 600; i++)
            {
                foreach (var link in _links) link.Advance(Simulation.TickSeconds);
                Server.Step();
                foreach (var c in clients) c.Update(Simulation.TickSeconds);
                if (done()) return;
            }
            throw new InvalidOperationException("did not happen: " + what);
        }

        public void Dispose() => Server.Dispose();
    }

    private static string Temporary() => Directory.CreateTempSubdirectory("gde-server").FullName;

    [Test]
    public static void RestartKeepsWorldAndSeats()
    {
        var saves = Temporary();
        string token, session;
        PlayerId player;
        using (var run = new Run(saves))
        {
            Check.That(!run.Server.Resumed, "a first start is new");
            var guest = run.Join("een");
            run.Until(() => guest.Status == ClientStatus.Joined, "join", guest);
            guest.Submit(new NetCountCommand(guest.Player, 5));
            run.Until(() => run.World.Tally.Counts.GetValueOrDefault(guest.Player.Value) == 5, "command", guest);
            (token, player, session) = (guest.Token, guest.Player, guest.SessionId);
            Check.That(run.Server.Stop(), "saved on stop");
        }
        var file = File.ReadAllText(Path.Combine(saves, "slot-1.json"));
        Check.That(!file.Contains(token), "no session token in the save");

        // no code given: the saved one stays
        using (var run = new Run(saves, code: ""))
        {
            Check.That(run.Server.Resumed, "resumed");
            Check.Equal(Code, run.Server.Code, "code");
            Check.Equal(5, run.World.Tally.Counts[player.Value], "world");
            var stranger = run.Join("twee");
            var again = run.Join("een", token);
            run.Until(() => again.Status == ClientStatus.Joined && stranger.Status == ClientStatus.Joined, "rejoin", again, stranger);
            Check.Equal(player, again.Player, "same seat");
            Check.That(again.Resumed, "known seat");
            Check.That(stranger.Player != player, "a newcomer gets another seat");
            Check.Equal(session, again.SessionId, "same session");
        }
    }

    [Test]
    public static void PrivateByDefault()
    {
        using var run = new Run(Temporary(), code: "");
        Check.Equal(8, run.Server.Code.Length, "a code without asking");
        var guest = run.Join("een", code: "ZZZZ9999");
        run.Until(() => guest.Status == ClientStatus.Rejected, "rejected", guest);
        Check.Equal(RejectReason.Password, guest.Rejection, "reason");
    }

    [Test]
    public static void OperatorRemovesAndTextsExist()
    {
        using var run = new Run(Temporary());
        var guest = run.Join("een");
        run.Until(() => guest.Status == ClientStatus.Joined, "join", guest);
        var output = new StringWriter();
        var texts = ServerTexts.Load(Path.Combine(RulesSource.Godot, "text", "server.nl.json"));
        var console = new ServerConsole(run.Server, texts, output, () => (1, 12.5));
        console.Run("status");
        console.Run("spelers");
        console.Run("opslaan");
        console.Run("blokkeer speler-" + guest.Player.Value);
        run.Until(() => guest.Status == ClientStatus.Ended, "removed", guest);
        Check.Equal(ByeReason.Kicked, guest.Farewell!.Value, "farewell");
        Check.That(run.Server.Code != Code, "the old code stops working");
        var back = run.Join("een", guest.Token, run.Server.Code);
        run.Until(() => back.Status == ClientStatus.Rejected, "banned", back);
        Check.Equal(RejectReason.Banned, back.Rejection, "reason");
        console.Run("stop");
        Check.That(console.StopRequested, "stop");
        Check.That(!output.ToString().Contains("server."), "every key has a text:\n" + output);
    }

    [Test]
    public static void BrokenSaveIsLeftAlone()
    {
        var saves = Temporary();
        var path = Path.Combine(saves, "slot-1.json");
        File.WriteAllText(path, "{ half");
        try
        {
            using var run = new Run(saves);
            throw new InvalidOperationException("started over a broken save");
        }
        catch (ServerException e)
        {
            Check.Equal("server.save_broken", e.Text.Id);
        }
        Check.Equal("{ half", File.ReadAllText(path), "untouched");
    }

    [Test]
    public static void RoomCodeAndSeatsAreNotShared()
    {
        Func<string, bool> shared = HostRules.Shared;
        Check.That(!shared("server.seats"), "seats");
        Check.That(!shared("traffic") && !shared("pedestrians"), "the streets come with the snapshots");
        Check.That(shared("economy.wallet"), "money");
    }

    [Test]
    public static void RelativePathsCountFromTheFolderTheServerWasStartedIn()
    {
        var shell = Temporary();
        // macOS moves the working directory into the app bundle: the folder of the shell wins
        Check.Equal(Path.Combine(shell, "server.config.json"), LaunchFolder.Resolve("server.config.json", shell), "relative");
        var absolute = Path.Combine(Directory.GetCurrentDirectory(), "x.json");
        Check.Equal(absolute, LaunchFolder.Resolve(absolute, shell), "absolute stays");
        Check.Equal(Path.GetFullPath("x.json"), LaunchFolder.Resolve("x.json", null), "no shell folder");
        Check.Equal(Path.GetFullPath("x.json"), LaunchFolder.Resolve("x.json", "not/rooted"), "unusable shell folder");
    }

    [Test]
    public static void ConfigurationIsPrivateAndCheckedPerField()
    {
        var errors = new List<ConfigError>();
        var config = ServerConfig.Parse("{}", errors);
        Check.That(errors.Count == 0 && !config.Public && !config.Internet && !config.Upnp, "private by default");

        // the example file of the server of the JavaScript game loads, apart from nothing
        config = ServerConfig.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "tests", "Gde.Tests", "fixtures", "server.config.json")), errors);
        Check.That(errors.Count == 0, "the old example: " + string.Join(", ", errors.Select(e => e.Key.Id + " " + e.Detail)));
        Check.Equal(41234, config.Port, "port");

        ServerConfig.Parse("""{"wachtwoord":"geheim","poort":9,"raar":1,"openbaar":true,"staatBestand":"x.json"}""", errors);
        var keys = errors.Select(e => e.Key.Id).Order().ToArray();
        Check.That(keys.SequenceEqual(new[] { "server.config.no_name", "server.config.password", "server.config.state_file", "server.config.unknown", "server.config.wrong" }),
            "errors: " + string.Join(", ", keys));

        var texts = ServerTexts.Load(Path.Combine(RulesSource.Godot, "text", "server.nl.json"));
        foreach (var error in errors) Check.That(!texts.Get(error.Key, error.Detail).StartsWith("server."), "a text for " + error.Key.Id);

        errors.Clear();
        Check.That(ServerConfig.Parse("""{"openbaar":true,"sessienaam":"Zomeravond"}""", errors).Internet && errors.Count == 0, "public means over the internet");
    }
}
