using System.Net;
using Gde.Core;
using Gde.Net;
using Gde.Net.Online;

namespace Gde.Game.Multiplayer;

/// <summary>
/// Over the internet (constitution 4a, 4b): the same game over ENet, with the address found by STUN, both sides
/// opening their router, and everything needed for that sealed with the room code on a public broker. Nothing here
/// runs before the player agreed. There is no relay: two routers that both give every connection another port
/// cannot reach each other, as in the JavaScript game.
/// </summary>
public sealed partial class LanGame
{
    private const double ReachSeconds = 30, PunchEvery = 0.5, MappingEvery = 15;
    private const int Punches = 20;

    private BrokerPool? _pool;
    private Task<(IPEndPoint Public, int LocalPort)?>? _stun;
    private HostSignal? _hostSignal;
    private GuestSignal? _guestSignal;
    private ListingHost? _listing;
    private string _listedAs = "";
    private IPEndPoint? _public;
    private EnetLink? _net;
    private int _guestPort;
    private readonly List<(IPEndPoint To, int Left)> _punching = [];
    private double _punchWait, _mappingWait, _joinSeconds;
    private bool _online;
    private BrokerPool? _browsePool;
    private ListBrowser? _browser;
    private Knock? _knock;
    private string _knockName = "";

    public OnlineConfig Config { get; set; } = OnlineConfig.FromEnvironment();

    /// <summary>A test turns this off to go the long way round on one machine.</summary>
    internal bool SameNetworkFirst { get; set; } = true;

    /// <summary>The player's yes to connecting over the internet; without it none of this connects.</summary>
    public OnlineConsent? Consent { get; set; }

    public bool Agreed => Consent?.Given ?? false;
    public bool OverInternet => _online;
    /// <summary>Offers itself on the public list right now.</summary>
    public bool Listed => _listing is not null;
    public bool Browsing => _browser is not null;
    public IReadOnlyList<ListedSession> Sessions => _browser?.Rows ?? [];

    public bool HostOnline(string name, int port = EnetLink.DefaultPort)
    {
        if (!NeedConsent()) return false;
        _online = true;
        if (!Open(name, port, RoomCipher.NewCode())) return _online = false;
        OpenInternet();
        return true;
    }

    public bool JoinOnline(string code, string name)
    {
        if (!NeedConsent()) return false;
        if (RoomCipher.Parse(code) is null) return Fail("multiplayer.bad_code_online");
        if (!Prepare(code, name)) return false;
        (_online, _joinSeconds) = (true, 0);
        Role = LanRole.Searching;
        // the same network needs no detour
        if (SameNetworkFirst) _search = new RoomSearch(RoomCode);
        SearchOnline();
        Message = new TextKey("multiplayer.searching_online");
        return true;
    }

    private bool NeedConsent()
    {
        if (Agreed) return true;
        Message = new TextKey("multiplayer.consent_needed");
        return false;
    }

    private void OpenInternet()
    {
        _pool ??= new BrokerPool(Config.Brokers);
        _stun = Stun.Discover(Config.StunServers, TimeSpan.FromSeconds(4));
    }

    private void SearchOnline()
    {
        if (_guestSignal is not null || _stun is not null) return;
        _pool ??= new BrokerPool(Config.Brokers);
        _stun = Stun.Discover(Config.StunServers, TimeSpan.FromSeconds(4));
    }

    private void StopSignalling()
    {
        if (_hostSignal is not null || (_guestSignal is null && _stun is null)) return;
        (_guestSignal, _stun) = (null, null);
        _pool?.Dispose();
        _pool = null;
    }

    private void UpdateOnline(double delta)
    {
        Browse(delta);
        if (!_online) return;
        _net?.Poll();
        if (_stun is { IsCompleted: true } done)
        {
            _stun = null;
            Found(done.IsFaulted ? null : done.Result);
        }
        if (_pool is { } pool)
        {
            pool.Poll(delta);
            while (pool.TryReceive(out var message))
                Untrusted(() =>
                {
                    if (_hostSignal?.Receive(message) is { } guest) _punching.Add((guest, Punches));
                    _listing?.Receive(message);
                    _guestSignal?.Receive(message);
                });
            _hostSignal?.Poll(delta);
            _guestSignal?.Poll(delta);
            _listing?.Poll(delta, Math.Max(1, _session.Simulation.Players.Count(p => p.Connected)), _maxPlayers, BusyWord());
        }
        Punch(delta);
        // also a guest whose host moved: the new one answers over the internet
        var looking = Role == LanRole.Searching || Role == LanRole.Guest && _client?.Status is ClientStatus.AwaitingHost or ClientStatus.Lost;
        // or the attempt is at a host that is gone and somebody else offers the room now
        var trying = Role is LanRole.Joining or LanRole.Guest && _client?.Status == ClientStatus.Connecting;
        if ((looking || trying) && _guestSignal?.Next(looking) is { } host)
        {
            StopSearch();
            Connect(host.Address.ToString(), host.Port, _guestPort);
        }
        if (Role is LanRole.Searching or LanRole.Joining && (_joinSeconds += delta) > ReachSeconds)
            Drop(_guestSignal?.Host is null ? "multiplayer.not_found_online" : "multiplayer.unreachable");
        _net?.Flush();
    }

    private void Found((IPEndPoint Public, int LocalPort)? own)
    {
        if (Role == LanRole.Hosting)
        {
            if (own is { } o) _net ??= EnetLink.ListenOn(t => _host?.Accept(t), o.LocalPort);
            if (own is not { } at || _net is null)
            {
                Message = new TextKey("multiplayer.internet_failed");
                return;
            }
            _public = at.Public;
            _hostSignal = new HostSignal(_pool!, RoomCode, at.Public);
            _mappingWait = MappingEvery;
            Message = new TextKey("multiplayer.hosting_online");
        }
        else if (own is { } mine)
        {
            _guestPort = mine.LocalPort;
            _guestSignal = new GuestSignal(_pool!, RoomCode, mine.Public);
        }
        else if (Role == LanRole.Searching) Drop("multiplayer.internet_failed");
    }

    private void Punch(double delta)
    {
        if (_net is null) return;
        // keeps the router's mapping open while nobody is connected; the answer is not needed
        if ((_mappingWait -= delta) <= 0 && Config.StunServers.Count > 0)
        {
            _mappingWait = MappingEvery;
            var server = Config.StunServers[0];
            var colon = server.LastIndexOf(':');
            if (IPAddress.TryParse(server[..colon], out var address)) _net.Punch(new IPEndPoint(address, int.Parse(server[(colon + 1)..])));
        }
        if (_punching.Count == 0 || (_punchWait -= delta) > 0) return;
        _punchWait = PunchEvery;
        for (var i = _punching.Count - 1; i >= 0; i--)
        {
            var (to, left) = _punching[i];
            _net.Punch(to);
            if (left <= 1) _punching.RemoveAt(i);
            else _punching[i] = (to, left - 1);
        }
    }

    /// <summary>Puts the session on the public list; only the player who hosts it can, and only by choice.</summary>
    public bool MakePublic(string sessionName)
    {
        if (Role != LanRole.Hosting || _pool is null || !NeedConsent()) return false;
        var check = NameFilter.Session(sessionName);
        if (!check.Ok)
        {
            Message = check.Reason;
            return false;
        }
        _listing?.Dispose();
        _listedAs = check.Name.Length == 0 ? Ui.Texts.Load()[new TextKey("multiplayer.open_session")] : check.Name;
        _listing = new ListingHost(_pool, _listedAs, RoomCode, Info.Version);
        Message = new TextKey("multiplayer.listed");
        return true;
    }

    /// <summary>The setting "Openbare activiteit" of who opened the session.</summary>
    public bool ListActivity { get; set; }

    private string? BusyWord()
    {
        if (!ListActivity) return null;
        int story = 0, together = 0, activities = 0, riding = 0;
        foreach (var player in _session.Simulation.Players)
        {
            if (!player.Connected) continue;
            if (_session.Story.MissionOf(player.Id) is not null) story++;
            else if (_session.Activities.ActivityOf(player.Id) is not null) activities++;
            else if (_session.Vehicles.VehicleOf(player.Id) is { } v)
            {
                if (v.Occupants.Count(o => o is not null) > 1) together++;
                else riding++;
            }
        }
        return ListedBusy.Of(story, together, activities, riding);
    }

    private void ChangeInternetCode()
    {
        if (_hostSignal is not null && _public is not null)
        {
            _hostSignal.Close();
            _hostSignal = new HostSignal(_pool!, RoomCode, _public);
        }
        if (_listing is null) return;
        _listing.Dispose();
        _listing = new ListingHost(_pool!, _listedAs, RoomCode, Info.Version);
    }

    public void MakePrivate()
    {
        _listing?.Dispose();
        _listing = null;
        Message = new TextKey("multiplayer.unlisted");
    }

    /// <summary>Starts or stops looking at the public list.</summary>
    public bool SetBrowsing(bool on)
    {
        if (on && !NeedConsent()) return false;
        if (on == Browsing) return true;
        _knock?.Dispose();
        _knock = null;
        _browsePool?.Dispose();
        (_browsePool, _browser) = (null, null);
        if (!on) return true;
        _browsePool = new BrokerPool(Config.Brokers);
        _browser = new ListBrowser(_browsePool);
        return true;
    }

    public void JoinListed(ListedSession row, string name)
    {
        if (_browsePool is null || Role != LanRole.Offline || !CheckName(name)) return;
        if (row.Version != Info.Version)
        {
            Message = new TextKey("multiplayer.other_version");
            return;
        }
        _knock?.Dispose();
        // "Opnieuw proberen" is for a code or an address; a row of the list is chosen again
        _again = null;
        (_knock, _knockName) = (new Knock(_browsePool, row), name);
        Message = new TextKey("multiplayer.knocking");
    }

    private void Browse(double delta)
    {
        if (_browsePool is not { } pool) return;
        pool.Poll(delta);
        while (pool.TryReceive(out var message))
            Untrusted(() =>
            {
                _browser!.Receive(message);
                _knock?.Receive(message);
            });
        _browser!.Poll(delta);
        _knock?.Poll(delta);
        if (_knock?.Room is { } code)
        {
            var name = _knockName;
            SetBrowsing(false);
            JoinOnline(code, name);
        }
        else if (_knock?.Failed == true)
        {
            _knock.Dispose();
            _knock = null;
            Message = new TextKey("multiplayer.no_answer");
        }
    }

    // anybody can write to a public broker: whatever a message sets off, it never gets out of the update
    private static void Untrusted(Action handle)
    {
        try { handle(); }
        catch (Exception e) { Godot.GD.PushWarning($"multiplayer: broker message dropped ({e.GetType().Name})"); }
    }

    // what was offered to the outside is taken back; the session itself goes on
    private void CloseOnline()
    {
        _listing?.Dispose();
        _hostSignal?.Close();
        _pool?.Dispose();
        _net?.Dispose();
        (_listing, _hostSignal, _guestSignal, _pool, _net, _stun) = (null, null, null, null, null, null);
        _punching.Clear();
    }
}
