using System.Net;
using System.Security.Cryptography;
using Gde.Core;
using Gde.Net;
using Gde.Saving;

namespace Gde.Server;

public sealed record ServerSettings(HandshakeInfo Info, string SaveDirectory)
{
    public IPAddress Address { get; init; } = IPAddress.Any;
    /// <summary>0 picks a free port.</summary>
    public int Port { get; init; }
    public int MaxPlayers { get; init; } = 8;
    /// <summary>Empty: the code of the saved session, else a new one. There is no session without a code.</summary>
    public string Code { get; init; } = "";
    /// <summary>The save sections guests get for their own screens; see <see cref="HostOptions.Shares"/>.</summary>
    public Func<string, bool>? Shares { get; init; }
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
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private const int CodeLength = 8; // the length the game asks for

    private readonly Simulation _sim;
    private readonly SaveStore _saves;
    private readonly ServerState _state;
    private readonly FileStream _lock;
    private readonly UdpListener _listener;
    private readonly Action? _afterStep;

    private DedicatedServer(Simulation sim, NetRegistry registry, ServerSettings settings, Action? afterStep, FileStream locked)
    {
        (_sim, _afterStep, _lock) = (sim, afterStep, locked);
        _saves = new SaveStore(settings.SaveDirectory);
        _state = new ServerState();
        _sim.Add(_state);
        MaxPlayers = settings.MaxPlayers;

        var loaded = _saves.Load(Slot);
        var options = new HostOptions(settings.Info)
        {
            MaxPlayers = settings.MaxPlayers, Shares = settings.Shares,
            // as with a LAN host: after a kick the old code stops working (ADR 0069)
            NewPassword = NewRoomCode,
        };
        // never start a new world over one that cannot be read
        if (loaded.Status == ReadStatus.Newer) throw new ServerException("server.save_newer");
        if (loaded.Status == ReadStatus.Broken) throw new ServerException("server.save_broken");
        Recovered = loaded.Status == ReadStatus.Recovered;
        if (loaded.Document is { } document)
        {
            try
            {
                _state.Load(document.State["systems"]![_state.Key]!);
                var package = new HandoverPackage(document.State, _state.SessionId, _state.NextPlayerId, new Dictionary<string, PlayerId>(_state.Seats));
                options = options with { Password = ChooseCode(settings.Code, _state.Code) };
                Session = HostSession.Resume(package, _sim, registry, options, localPlayer: null);
                Resumed = true;
            }
            catch (Exception e) when (e is not ServerException)
            {
                throw new ServerException("server.save_broken");
            }
        }
        else
        {
            options = options with { Password = ChooseCode(settings.Code, "") };
            Session = new HostSession(_sim, registry, options);
        }
        (_state.Code, _state.SessionId, _state.Session) = (options.Password, Session.SessionId, () => Session);

        try
        {
            _listener = new UdpListener(settings.Address, settings.Port, Session.Accept);
        }
        catch (System.Net.Sockets.SocketException)
        {
            throw new ServerException("server.port_busy");
        }
    }

    /// <summary>
    /// The simulation must have all its systems already. <paramref name="afterStep"/> runs after every tick.
    /// </summary>
    public static DedicatedServer Open(Simulation simulation, NetRegistry registry, ServerSettings settings, Action? afterStep = null)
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
            return new DedicatedServer(simulation, registry, settings, afterStep, locked);
        }
        catch
        {
            locked.Dispose();
            throw;
        }
    }

    public HostSession Session { get; }
    public int Port => _listener.Port;
    public int MaxPlayers { get; }
    public string Code => Session.Password;
    public bool Resumed { get; }
    public bool Recovered { get; }
    public IReadOnlyList<Player> Players => _sim.Players;
    public IReadOnlyList<IEvent> LastEvents => _sim.LastEvents;

    private static string NewRoomCode() => RandomNumberGenerator.GetString(CodeAlphabet, CodeLength);

    private static string ChooseCode(string given, string saved)
    {
        if (given.Length == 0) return saved.Length > 0 ? saved : NewRoomCode();
        var code = given.ToUpperInvariant();
        return code.Length == CodeLength && code.All(CodeAlphabet.Contains) ? code : throw new ServerException("server.bad_code");
    }

    /// <summary>One tick.</summary>
    public void Step()
    {
        _listener.Poll();
        Session.Step();
        _afterStep?.Invoke();
    }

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
        Session.End();
        Dispose();
        return saved;
    }

    public void Dispose()
    {
        _listener.Dispose();
        _lock.Dispose();
    }
}
