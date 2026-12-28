using System.Security.Cryptography;
using Gde.Core;
using Gde.Net;
using Gde.Saving;

namespace Gde.Game.Server;

/// <summary>
/// The network side of the server: the same hosting as in the game (ENet, encryption, LAN search, internet), given
/// by <c>ServerNode</c>; a test gives one without sockets.
/// </summary>
public interface IServerSide : IDisposable
{
    HostSession Session { get; }
    int Port { get; }
    /// <summary>One fixed tick: receive, simulate, send.</summary>
    void Step();
    /// <summary>Saying goodbye: tells the guests the session is over.</summary>
    void End();
}

public sealed record ServerSettings(string SaveDirectory)
{
    public int MaxPlayers { get; init; } = 8;
    /// <summary>Empty: the code of the saved session, else a new one. There is no session without a code.</summary>
    public string Code { get; init; } = "";
    /// <summary>Makes a code of the kind this server uses (local network or internet).</summary>
    public required Func<string> NewCode { get; init; }
    /// <summary>The code from typed text, or null when it is not one of that kind.</summary>
    public required Func<string, string?> ParseCode { get; init; }
}

/// <summary>Why a server refuses to start; the key names the Dutch message.</summary>
public sealed class ServerException(string key) : Exception(key)
{
    public TextKey Text { get; } = new(key);
}

/// <summary>
/// A session without a player on this machine. The server only runs the simulation: it has no rights in the
/// game, removing a player is a vote of the players. The operator has a technical way out, outside the game.
/// </summary>
public sealed class DedicatedServer : IDisposable
{
    public const int Slot = 1;
    /// <summary>Where the first player of a new world stands: the start of a new game.</summary>
    public static readonly WorldPos Start = new(-1287, -1066);

    private readonly Simulation _sim;
    private readonly SaveStore _saves;
    private readonly IServerSide _side;
    private readonly FileStream _lock;

    private DedicatedServer(Simulation sim, ServerSettings settings, Func<HandoverPackage?, string, IServerSide?> open, FileStream locked)
    {
        (_sim, _lock) = (sim, locked);
        _saves = new SaveStore(settings.SaveDirectory) { Log = Console.Error.WriteLine };
        var state = new ServerState();
        _sim.Add(state);
        _sim.Add(new StartPlace(Start));
        MaxPlayers = settings.MaxPlayers;

        var loaded = _saves.Load(Slot);
        // never start a new world over one that cannot be read
        if (loaded.Status == ReadStatus.Newer) throw new ServerException("server.save_newer");
        if (loaded.Status == ReadStatus.Broken) throw new ServerException("server.save_broken");
        Recovered = loaded.Status == ReadStatus.Recovered;
        HandoverPackage? package = null;
        string code;
        if (loaded.Document is { } document)
        {
            try
            {
                state.Load(document.State["systems"]![state.Key]!);
                package = new HandoverPackage(document.State, state.SessionId, state.NextPlayerId, new Dictionary<string, PlayerId>(state.Seats));
                code = ChooseCode(settings, state.Code);
                _side = open(package, code) ?? throw new ServerException("server.port_busy");
                Resumed = true;
            }
            catch (Exception e) when (e is not ServerException)
            {
                throw new ServerException("server.save_broken");
            }
        }
        else
        {
            code = ChooseCode(settings, "");
            _side = open(null, code) ?? throw new ServerException("server.port_busy");
        }
        (state.Code, state.SessionId, state.Session) = (code, Session.SessionId, () => Session);
    }

    /// <summary>The simulation must have all the systems of the game already.</summary>
    public static DedicatedServer Open(Simulation simulation, ServerSettings settings, Func<HandoverPackage?, string, IServerSide?> open)
    {
        FileStream locked;
        try
        {
            Directory.CreateDirectory(settings.SaveDirectory);
            // two servers on one save would undo each other's progress
            locked = new FileStream(Path.Combine(settings.SaveDirectory, "in-use.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new ServerException("server.save_in_use");
        }
        try
        {
            return new DedicatedServer(simulation, settings, open, locked);
        }
        catch
        {
            locked.Dispose();
            throw;
        }
    }

    public HostSession Session => _side.Session;
    public int Port => _side.Port;
    public int MaxPlayers { get; }
    public string Code => Session.Password;
    public bool Resumed { get; }
    public bool Recovered { get; }
    public IReadOnlyList<Player> Players => _sim.Players;
    public IReadOnlyList<IEvent> LastEvents => _sim.LastEvents;

    private static string ChooseCode(ServerSettings settings, string saved)
    {
        if (settings.Code.Length > 0) return settings.ParseCode(settings.Code) ?? throw new ServerException("server.bad_code");
        // a saved code of the other kind (local network against internet) is of no use
        return settings.ParseCode(saved) ?? settings.NewCode();
    }

    /// <summary>One tick.</summary>
    public void Step() => _side.Step();

    public bool Save() => _saves.Write(Slot, _sim, "server") == WriteStatus.Ok;

    /// <summary>
    /// The operator's way out: the same removal and ten minute ban as a passed vote, started from the console.
    /// </summary>
    public bool Remove(PlayerId player)
    {
        if (_sim.Find(player) is not { Connected: true }) return false;
        _sim.Publish(new PlayerVotedOut(player));
        return true;
    }

    /// <summary>Saves, tells the guests the session is over and closes. False when saving failed.</summary>
    public bool Stop()
    {
        // saved with everybody still in their place
        var saved = Save();
        _side.End();
        Dispose();
        return saved;
    }

    public void Dispose()
    {
        _side.Dispose();
        _lock.Dispose();
    }
}
