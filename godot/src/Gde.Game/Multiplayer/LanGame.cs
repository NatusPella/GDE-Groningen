using System.Net;
using System.Security.Cryptography;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;
using Gde.Vehicles;

namespace Gde.Game.Multiplayer;

public enum LanRole { Offline, Hosting, Searching, Joining, Guest, Leaving }

/// <summary>
/// Playing together on the local network, over Godot's ENet. Sessions are private: joining needs the room code,
/// also by address. Host is only who runs the simulation; when the host leaves or vanishes another player takes
/// over, under the same code.
///
/// How Main uses it:
/// 1. After creating the GameSession: <c>_lan = new LanGame(_session, world, new PlayerId(1))</c>. Replace the
///    field <c>_me</c> everywhere by <c>_lan.Me</c>. Call <c>_lan.Host(name)</c>, <c>_lan.Join(code, name)</c> or
///    <c>_lan.JoinAddress(address, code, name)</c> from a menu; show <c>_lan.RoomCode</c> and
///    <c>_texts[_lan.Message]</c> when set, and "multiplayer.visible" before hosting or joining.
/// 2. Every frame, also with the menu open and while loading: <c>_lan.Update(delta)</c>.
/// 3. All commands go through <c>_lan.Submit(command)</c>, never Simulation.Enqueue.
/// 4. In the fixed step, call <c>_lan.Tick()</c> instead of <c>_session.Step()</c>. While <c>_lan.Online</c> the
///    menu must not stop the simulation (nobody can pause), and Load is not offered.
/// 5. Host and offline: AfterTick stays as it is. Guest: skip AfterTick; per frame call
///    <c>_lan.Guest.Fill(actors)</c> and draw the actor layers with blend 1, take own car from
///    <c>Guest.TryGetMyVehicle</c>, entering from <c>Guest.TryGetVehicleNear</c>, start position from
///    <c>Guest.TryGetMe</c> (send no MoveCommand before it succeeds, and set the walker there), HUD and daylight
///    from <c>Guest.TryGetStatus</c>, and handle the events of <c>_lan.DrainEvents</c> with the same Handle method
///    (without the CrimeCommitted for impacts: the host does that).
///    A guest drives with DriveCommand and also keeps sending MoveCommand with the position of its own car.
/// 6. Add a <see cref="RemotePlayers"/> node and call <c>Show(_lan, originX, originY)</c> every frame.
/// 7. On quit: <c>_lan.Leave()</c> and keep updating until <c>_lan.Role</c> is Offline.
/// </summary>
public sealed partial class LanGame
{
    private const double SearchSeconds = 8, HandoverGrace = 1, LeaveTimeout = 4;
    private const double ReconnectSeconds = 3, GiveUpSeconds = 60;

    private readonly GameSession _session;
    private readonly HostRules _rules;
    private readonly string _tiles;
    private readonly string _version = ReleaseVersion.Read(GamePaths.Root);
    private PlayerId _offlinePlayer;
    private EnetLink? _link, _spare;
    private RoomBeacon? _beacon;
    private RoomSearch? _search;
    private HostSession? _host;
    /// <summary>Where a host listens; only a dedicated server can be told otherwise.</summary>
    private string _bind = "0.0.0.0";
    private int _maxPlayers = Protocol.MaxPlayers;
    private ClientSession? _client;
    private NetRegistry? _registry;
    private string _name = "";
    private double _leaving, _handedOver, _connecting, _away;
    /// <summary>This side's own game, set aside while a guest shows the host's state in it.</summary>
    private JsonObject? _own;
    /// <summary>The host's state as a guest first and last saw it.</summary>
    private JsonObject? _joined, _left;
    private long _joinedAt;
    private const long GainPerWindow = 1_500_000;
    private const double GainWindowMinutes = 10;
    private bool _sentOwn;
    private JsonObject? _ownToKeep;
    private readonly VisitSaves _visit = new();

    /// <summary>Writes the own game of a guest during the visit, so that a crash or a closed window loses little.</summary>
    public Action<JsonObject>? KeepVisit { get; set; }
    private readonly List<IEvent> _drained = [];
    /// <summary>What this guest showed before the host told it.</summary>
    private readonly List<IEvent> _foreseen = [];

    /// <summary>Every event of the session as this side sees it, host or guest.</summary>
    public event Action<IEvent>? Happened;

    /// <summary>The simulation; on a guest it holds what the host shares, for reading only.</summary>
    public GameSession Session => _session;

    public LanGame(GameSession session, string worldDirectory, PlayerId offlinePlayer)
    {
        _session = session;
        _offlinePlayer = Me = offlinePlayer;
        _tiles = Convert.ToHexStringLower(SHA256.HashData(File.ReadAllBytes(Path.Combine(worldDirectory, "index.json"))))[..16];
        session.Simulation.Add(_rules = new HostRules(session));
        session.Simulation.Add(new SocialSystem(session.Economy.Wallet));
        session.Simulation.Add(Lobby);
        session.Simulation.Add(new TogetherSystem(session));
        session.Simulation.Add(_load = new GroupLoadSystem(session.Simulation));
        Happened += SendProposed;
        Lobby.Figure = session.Story.SetTessa;
    }

    public LobbySystem Lobby { get; } = new();

    /// <summary>Opens the waiting room. Whoever opens the game has their world already.</summary>
    public void Gather()
    {
        Lobby.Gather();
        Submit(new LoadedCommand(Me));
    }
    /// <summary>The seats this player holds per session; give it a path to keep them over a restart.</summary>
    public SeatStore Seats { get; init; } = new();
    /// <summary>In the waiting room of this session.</summary>
    public bool InLobby => Role is LanRole.Hosting or LanRole.Guest && Lobby.Open;

    /// <summary>Whom this player wants to hear.</summary>
    public SocialInbox Inbox { get; } = new();
    /// <summary>Walks this screen into the home of a player who asked it in; the game sets this.</summary>
    public Action<PlayerId>? Visit { get; set; }
    public LanRole Role { get; private set; }
    public bool Online => Role != LanRole.Offline;
    public PlayerId Me { get; private set; }
    public string RoomCode { get; private set; } = "";
    /// <summary>The last thing to tell the player about the connection.</summary>
    public TextKey? Message { get; private set; }
    public GuestView? Guest { get; private set; }
    public GuestMirror? Mirror { get; private set; }

    public string Version => _version;

    private HandshakeInfo Info => new(_version, _tiles, "gde");

    private HostOptions Options() => new(Info)
    {
        Password = RoomCode,
        MaxPlayers = _maxPlayers,
        NewPassword = () => RoomCode.Length == RoomCipher.CodeLength ? RoomCipher.NewCode() : Multiplayer.RoomCode.New(),
        // the streets come with the snapshots, and are too much to send as a save
        Shares = HostRules.Shared,
    };

    public bool Host(string name, int port = EnetLink.DefaultPort, string bind = "0.0.0.0") => Open(name, port, Multiplayer.RoomCode.New(), bind);

    private bool Open(string name, int port, string code, string bind = "0.0.0.0")
    {
        if (Role != LanRole.Offline || !CheckName(name)) return false;
        // before there is a session: loading a game afterwards would close its waiting room
        LoadOwn?.Invoke();
        _registry = Replication.Create(_session, () => _host?.LocalPlayer);
        RoomCode = code;
        var link = EnetLink.Listen(t => _host?.Accept(t), port, bind);
        if (link is null) return Fail("multiplayer.host_failed");
        (_link, _bind) = (link, bind);
        _host = new HostSession(_session.Simulation, _registry, Options());
        _session.Combat.MakeAllPassive();
        // the player already in the game keeps their seat
        (Me, var token) = _host.JoinLocal(_name, Me);
        Seats.Set(_host.SessionId, token);
        if (_session.Simulation.Find(Me) is { } me) me.Name = _name;
        StartHosting();
        Message = new TextKey("multiplayer.hosting");
        return true;
    }

    /// <summary>Looks for the host with this code on the local network.</summary>
    public bool Join(string code, string name)
    {
        _again = () => Join(code, name);
        // the longer code of a session over the internet
        if (RoomCipher.Parse(code) is not null) return JoinOnline(code, name);
        if (!Prepare(code, name)) return false;
        _search = new RoomSearch(RoomCode);
        Role = LanRole.Searching;
        Message = new TextKey("multiplayer.searching");
        return true;
    }

    private Func<bool>? _again;

    /// <summary>Whether joining ran out of time: the same attempt can be made again.</summary>
    public bool CanRetry => Role == LanRole.Offline && _again is not null && Message?.Id == Protocol.Text(RejectReason.Timeout).Id;

    public void Retry()
    {
        if (CanRetry) _again!();
    }

    /// <summary>"192.168.1.20" or "192.168.1.20:24640". The address is used once and not kept.</summary>
    public bool JoinAddress(string address, string code, string name)
    {
        _again = () => JoinAddress(address, code, name);
        var port = EnetLink.DefaultPort;
        var colon = address.LastIndexOf(':');
        if (colon >= 0 && !int.TryParse(address[(colon + 1)..], out port)) return Fail("multiplayer.bad_address");
        var host = (colon >= 0 ? address[..colon] : address).Trim();
        if (host == "localhost") host = "127.0.0.1";
        if (!IPAddress.TryParse(host, out _) || port is <= 0 or > 65535) return Fail("multiplayer.bad_address");
        return Prepare(code, name) && Connect(host, port);
    }

    private bool Prepare(string code, string name)
    {
        if (Role != LanRole.Offline || !CheckName(name)) return false;
        LoadOwn?.Invoke();
        if (RoomCipher.Parse(code) is { } online) RoomCode = online;
        else RoomCode = Multiplayer.RoomCode.Normalize(code);
        return RoomCode.Length is Multiplayer.RoomCode.Length or RoomCipher.CodeLength || Fail("multiplayer.bad_code");
    }

    private bool CheckName(string name)
    {
        var check = name.Length == 0 ? new NameCheck(true, "", default) : NameFilter.Player(name);
        if (!check.Ok)
        {
            Message = check.Reason;
            return false;
        }
        _name = check.Name;
        return true;
    }

    private bool Connect(string address, int port, int localPort = 0)
    {
        // a second attempt from the same mapped port: the earlier socket has to let go of it first
        if (localPort != 0 && _link?.Port == localPort)
        {
            _link.Dispose();
            _link = null;
        }
        if (EnetLink.Connect(address, port, localPort) is not var (link, transport)) return Fail("multiplayer.connect_failed");
        _link?.Dispose();
        _link = link;
        if (_client is null)
        {
            _registry = Replication.Create(_session, () => _host?.LocalPlayer);
            _client = new ClientSession(transport, _registry, new ClientOptions(Info)
            {
                Name = _name, Password = RoomCode, TokenFor = Seats.Get,
            });
            Guest = new GuestView(_client, _session.Vehicles);
            var client = _client;
            Mirror = new GuestMirror(_session, client.View, () => client.Player);
            Role = LanRole.Joining;
            Message = new TextKey("multiplayer.joining");
        }
        else _client.Reconnect(transport);
        return true;
    }

    /// <summary>Called before a session is opened or joined, to load the own game first (from the title screen).</summary>
    public Action? LoadOwn { get; set; }

    /// <summary>This side took over hosting and plays this seat of the group's world from now on.</summary>
    public Action<PlayerId>? Reseated { get; set; }

    /// <summary>A game of this player's own was loaded and it is played by somebody else than before.</summary>
    public void PlayAs(PlayerId player)
    {
        if (Role == LanRole.Offline) _offlinePlayer = Me = player;
    }

    /// <summary>
    /// The own game with what was earned as a guest, once, when this side took over hosting: the simulation now holds
    /// the group's world, so the game has to put this away itself.
    /// </summary>
    public JsonObject? TakeOwnGame()
    {
        var own = _ownToKeep;
        _ownToKeep = null;
        return own;
    }

    public void Submit(ICommand command)
    {
        switch (Role)
        {
            case LanRole.Offline: _session.Simulation.Enqueue(command); break;
            case LanRole.Hosting: _host!.Submit(command); break;
            case LanRole.Guest:
                if (command is DriveCommand steering) command = Guest!.Stamped(steering);
                _client!.Submit(command);
                // the guest sends one of these per fixed step while in a vehicle
                if (command is DriveCommand drive)
                {
                    Guest!.Predict(drive);
                    if (Guest.TakeImpact() is { } bump)
                    {
                        Mirror!.Foresaw(bump);
                        _foreseen.Add(bump);
                    }
                }
                else if (Mirror!.Foresee(command) is { } seen) _foreseen.Add(seen);
                break;
        }
    }

    /// <summary>One fixed simulation step; does nothing on a guest.</summary>
    public void Tick()
    {
        if (Role == LanRole.Offline)
        {
            _session.Step();
            LoadAgreed();
        }
        else if (_host is not null)
        {
            _link?.Poll();
            _net?.Poll();
            _host.Step();
            LoadAgreed();
            if (_host.Password != RoomCode) ChangeCode();
            _session.AfterStep();
            _link?.Flush();
            _net?.Flush();
        }
        else return;
        if (Happened is { } heard)
            foreach (var e in _session.Simulation.LastEvents) heard(e);
    }

    public void Update(double delta)
    {
        _link?.Poll();
        _spare?.Poll();
        if (_host is not null)
        {
            _beacon?.Poll(delta);
            if (Role == LanRole.Hosting && _host.VotedOut) StepAside();
            if (Role == LanRole.Leaving) Leaving(delta);
            else if (_host.State == HostState.HandedOver) Drop("multiplayer.ended");
        }
        else if (_client is not null) UpdateGuest(delta);
        else if (_search is not null)
        {
            if (_search.Poll(delta, out var address, out var port))
            {
                StopSearch();
                Connect(address, port);
            }
            else if (_search.Elapsed > SearchSeconds && !_online) Drop("multiplayer.not_found");
        }
        UpdateOnline(delta);
        _link?.Flush();
    }

    private void UpdateGuest(double delta)
    {
        var client = _client!;
        client.Update(delta);
        switch (client.Status)
        {
            case ClientStatus.Rejected:
                Drop(Protocol.Text(client.Rejection).Id);
                return;
            case ClientStatus.Ended:
                Drop(client.Farewell == ByeReason.Kicked ? "multiplayer.kicked" : "multiplayer.ended");
                return;
            case ClientStatus.Connecting:
                // the host that was looked for again turned out to be gone: take over below
                if (client.TakeOver) break;
                if (Role != LanRole.Guest) return;
                if (GivenUp(delta)) return;
                // whoever answered the search may have been the host that was just leaving: look again
                if ((_connecting += delta) > ReconnectSeconds) LookForHost(delta);
                return;
        }
        if (Role == LanRole.Joining)
        {
            _joinSeconds = 0;
            Role = LanRole.Guest;
            Message = new TextKey("multiplayer.joined");
        }
        Me = client.Player;
        // also after a kick, when the host has handed out a new code
        RoomCode = client.Password;
        Seats.Keep(client.SessionId, client.Token);
        if (client.TryTakeState(out var shared)) Show(shared);

        if (client.Offer is null)
        {
            _spare?.Dispose();
            _spare = null;
        }
        else if (_spare is null && (_spare = EnetLink.Listen(t => _host?.Accept(t))) is not null) client.AcceptHandover();

        if (client.TakeOver && _spare is not null)
        {
            TakeOver(client);
            return;
        }

        if (client.Status is ClientStatus.AwaitingHost or ClientStatus.Lost)
        {
            Message = new TextKey("multiplayer.waiting");
            if (GivenUp(delta)) return;
            if (_online) SearchOnline();
            LookForHost(delta);
        }
        else
        {
            (_connecting, _away) = (0, 0);
            if (Message?.Id == "multiplayer.waiting") Message = new TextKey("multiplayer.joined");
            StopSearch();
            StopSignalling();
        }
    }

    private void LookForHost(double delta)
    {
        _search ??= new RoomSearch(RoomCode);
        if (!_search.Poll(delta, out var address, out var port)) return;
        StopSearch();
        _connecting = 0;
        Connect(address, port);
    }

    // no host came back: better out than waiting for ever
    private bool GivenUp(double delta)
    {
        if ((_away += delta) <= GiveUpSeconds) return false;
        Drop("multiplayer.ended");
        return true;
    }

    // the screens read money, progress and businesses from the local simulation, which a guest never steps
    private void Show(JsonObject shared)
    {
        var simulation = _session.Simulation;
        _own ??= simulation.Save();
        // what was earned is counted from the moment the own progress is in the seat there
        if (shared["systems"]?[_rules.Key]?[HostRules.Brought] is JsonArray brought && brought.Any(id => id!.GetValue<int>() == Me.Value))
        {
            if (_joined is null) _joinedAt = System.Diagnostics.Stopwatch.GetTimestamp();
            _joined ??= (JsonObject)shared.DeepClone();
            _left = (JsonObject)shared.DeepClone();
            var money = shared["systems"]?[_session.Economy.Wallet.Key]?[Me.Value.ToString(System.Globalization.CultureInfo.InvariantCulture)]?["money"];
            if (_visit.Due(System.Diagnostics.Stopwatch.GetElapsedTime(_joinedAt).TotalSeconds,
                    money is null ? _session.Economy.Catalog.Rules.StartMoney : long.Parse(money.ToJsonString(), System.Globalization.CultureInfo.InvariantCulture))
                && Returned() is { } visit)
                KeepVisit?.Invoke(visit);
        }
        else if (!_sentOwn)
        {
            _sentOwn = true;
            Submit(new BringOwnCommand(Me, Carried.Pack(_own, _offlinePlayer)));
        }
        SwapOwnGame(shared);
        simulation.Load(shared);
        foreach (var player in simulation.Players)
            player.Connected = _client!.View.TryGetPlayer(player.Id, out var seen) && seen.Connected;
        _session.StreamWorld();
        Mirror!.Apply();
    }

    /// <summary>What a guest may keep in a slot: the own game as it would come back now.</summary>
    public JsonObject? OwnWithEarnings() => Returned()?.DeepClone() as JsonObject;

    // the own game as it was, plus what this player got out of the visit
    private JsonObject? Returned()
    {
        if (_own is null) return null;
        var own = _joined is null || _left is null ? _own
            : GuestEarnings.Merge(_own, _joined, _left, Me, _offlinePlayer, _session.Economy.Catalog.Rules.StartMoney, LowerIsBetter,
                GainPerWindow * (1 + (long)(System.Diagnostics.Stopwatch.GetElapsedTime(_joinedAt).TotalMinutes / GainWindowMinutes)));
        own["local"] = _offlinePlayer.Value;
        return own;
    }

    // a record key is the activity, perhaps with "#option" behind it and "difficulty:x:" before it
    private bool LowerIsBetter(string key) =>
        _session.Activities.Data.Find(key[(key.LastIndexOf(':') + 1)..].Split('#')[0])?.LowerIsBetter == true;

    private void GiveBack()
    {
        Mirror?.Restore();
        Mirror = null;
        if (Returned() is { } own)
        {
            // the end of the visit is kept at once; a takeover keeps it through TakeOwnGame
            if (_joined is not null) KeepVisit?.Invoke(own);
            try { _session.Simulation.Load(own); }
            catch (Exception) { _session.Simulation.Load(_own!); }
            if (_session.Simulation.Find(_offlinePlayer) is { } me) me.Connected = true;
        }
        (_own, _joined, _left) = (null, null, null);
        _sentOwn = false;
        _loadsSeen = null;
        _visit.Reset();
    }

    private void TakeOver(ClientSession client)
    {
        _link?.Dispose();
        (_link, _spare) = (_spare, null);
        _ownToKeep = Returned();
        _host = Mirror!.HandOver(client.Offer!, _registry!, Options(), client.Player);
        (_own, _joined, _left) = (null, null, null);
        _sentOwn = false;
        _visit.Reset();
        _rules.Settled(client.Player);
        Reseated?.Invoke(client.Player);
        // a wait of the old host does not come along
        _session.Simulation.Publish(new WorldHeld(client.Player, false));
        // the group's world is not this player's own game: it gets autosaves of its own
        _session.Identity.Renew();
        (_client, Guest, Mirror) = (null, null, null);
        _guestSignal = null;
        StopSearch();
        StartHosting();
        // the others are looking for this room again, over the internet too
        if (_online) OpenInternet();
        Message = new TextKey("multiplayer.took_over");
    }

    // somebody was voted out: the old code finds and opens nothing anymore
    private void ChangeCode()
    {
        RoomCode = _host!.Password;
        _beacon?.Dispose();
        _beacon = RoomBeacon.Start(RoomCode, _link!.Port, _bind);
        if (_online) ChangeInternetCode();
    }

    private void StartHosting()
    {
        (_rules.Hosting, _rules.Local) = (true, Me);
        _session.Combat.ViewLag = player => _host?.ViewLag(player) ?? 0;
        _rules.Settled(Me);
        _beacon = RoomBeacon.Start(RoomCode, _link!.Port, _bind);
        Role = LanRole.Hosting;
    }

    /// <summary>Leaves the session. A host first hands it to the longest connected guest.</summary>
    public void Leave()
    {
        if (_host is null)
        {
            _client?.Leave();
            Drop(null);
            return;
        }
        if (Role == LanRole.Leaving) return;
        // voted out: the session is on its way to the next player already
        if (_host.VotedOut || _host.Successor() is { } next && _host.BeginHandover(next)) StepAside();
        else
        {
            _host.End();
            Drop(null);
        }
    }

    /// <summary>Leaves for a program that is closing: stays until the session is handed over, a few seconds at most.</summary>
    public void LeaveAndWait()
    {
        Leave();
        var clock = System.Diagnostics.Stopwatch.StartNew();
        for (var last = 0.0; Role == LanRole.Leaving && clock.Elapsed.TotalSeconds < LeaveTimeout;)
        {
            Thread.Sleep(15);
            var now = clock.Elapsed.TotalSeconds;
            Update(now - last);
            last = now;
        }
        if (Role == LanRole.Leaving) Drop(null);
    }

    // off the list and no new offers, also not on the local network: who is connected would otherwise find the
    // host that is leaving. Who is connected stays for the handover.
    private void StepAside()
    {
        _listing?.Dispose();
        _hostSignal?.Close();
        (_listing, _hostSignal) = (null, null);
        _beacon?.Dispose();
        _beacon = null;
        (_leaving, _handedOver) = (0, 0);
        Role = LanRole.Leaving;
    }

    // the simulation stands still while it moves; the new host needs a moment to hear that it may start
    private void Leaving(double delta)
    {
        _leaving += delta;
        _host!.Step();
        if (_host.State == HostState.HandedOver) _handedOver += delta;
        if (_handedOver >= HandoverGrace || _leaving >= LeaveTimeout || _host.State == HostState.Running && !_host.VotedOut)
            Drop(_host.VotedOut ? "multiplayer.kicked" : null);
    }

    public void CopyPlayers(List<PlayerView> into)
    {
        into.Clear();
        if (_client is null)
        {
            foreach (var p in _session.Simulation.Players) into.Add(new PlayerView(p.Id, p.Position, p.Heading, p.Connected));
            return;
        }
        var ids = new List<long>();
        _client.View.Ids(PlayerSection.SectionKey, ids);
        foreach (var id in ids)
            if (_client.View.TryGetPlayer(new PlayerId((int)id), out var p)) into.Add(p);
    }

    /// <summary>The home a player stands in, when they are inside one.</summary>
    public bool TryGetHome(PlayerId player, out Gde.Interiors.HomeStand stand)
    {
        if (_client is null) return _session.Homes.TryGet(player, out stand);
        stand = null!;
        if (!_client.View.TrySample(HomesSection.Key_, player.Value, out _, out var to, out _)) return false;
        stand = HomesSection.Read(player, to);
        return true;
    }

    public string NameOf(PlayerId player) => _client?.View.PlayerName(player) ?? _session.Simulation.Find(player)?.Name ?? "";

    /// <summary>The activity somebody else is busy with, or null; a guest reads it from the snapshot.</summary>
    public string? BusyWith(PlayerId player)
    {
        if (_client is not { } client) return _session.Activities.ActivityOf(player);
        if (!client.View.TryLatest(Activities.ActivityRunSection.Key_, player.Value, out var data, out _)) return null;
        if (!_busyData.TryGetValue(player, out var seen) || !data.SequenceEqual(seen.Data))
        {
            using var reader = new BinaryReader(new MemoryStream(data.ToArray()));
            _busyData[player] = (data.ToArray(), reader.ReadString());
        }
        return _busyData[player].Activity;
    }

    private readonly Dictionary<PlayerId, (byte[] Data, string Activity)> _busyData = [];

    public bool InVehicle(PlayerId player) => Guest?.InVehicle(player) ?? _session.Vehicles.VehicleOf(player) is not null;

    /// <summary>Events for presentation on a guest; a host reads Simulation.LastEvents after Tick.</summary>
    public void DrainEvents(List<IEvent> into)
    {
        if (_client is null) return;
        _drained.Clear();
        _client.DrainEvents(_drained);
        _drained.RemoveAll(e => !Mirror!.Heard(e));
        _drained.InsertRange(0, _foreseen);
        _foreseen.Clear();
        into.AddRange(_drained);
        if (Happened is { } heard)
            foreach (var e in _drained) heard(e);
    }

    private void StopSearch()
    {
        _search?.Dispose();
        _search = null;
    }

    private bool Fail(string key)
    {
        Message = new TextKey(key);
        if (Role != LanRole.Offline) Drop(key);
        return false;
    }

    private void Drop(string? message)
    {
        Message = message is null ? null : new TextKey(message);
        CloseOnline();
        _online = false;
        (_connecting, _away) = (0, 0);
        StopSearch();
        _foreseen.Clear();
        _beacon?.Dispose();
        _link?.Dispose();
        _spare?.Dispose();
        (_bind, _maxPlayers) = ("0.0.0.0", Protocol.MaxPlayers);
        (_beacon, _link, _spare, _host, _client, Guest) = (null, null, null, null, null, null);
        var wasHost = _rules.Hosting;
        _rules.Hosting = false;
        Lobby.Close();
        GiveBack();
        // others leave the world that goes on offline here
        if (wasHost)
            foreach (var p in _session.Simulation.Players.ToArray())
                if (p.Id != Me) _session.Simulation.Leave(p.Id);
        // who hosted goes on in this world as the same character, also in a next session
        if (wasHost) _offlinePlayer = Me;
        else Me = _offlinePlayer;
        // nothing is waited for alone, and the screens hear it
        _session.Waiting.Reset();
        _session.Simulation.Publish(new WorldHeld(Me, false));
        Role = LanRole.Offline;
    }
}
