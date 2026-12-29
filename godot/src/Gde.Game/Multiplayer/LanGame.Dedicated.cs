using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>
/// Hosting without a player on this machine: the dedicated server. The same link, search, internet and encryption
/// as a player's host; only no seat of its own, and leaving ends the session instead of handing it on.
/// </summary>
public sealed partial class LanGame
{
    internal HostSession? Hosted => _host;
    internal int HostedPort => _link?.Port ?? 0;

    /// <summary>
    /// <paramref name="saved"/> continues an earlier session with the same seats. False: the port is not to be had.
    /// </summary>
    internal bool HostUnattended(HandoverPackage? saved, string code, int port, string bind, int maxPlayers, bool internet)
    {
        if (Role != LanRole.Offline) return false;
        var link = EnetLink.ListenOn(t => _host?.Accept(t), port, bind);
        if (link is null) return false;
        _link = link;
        _registry = Replication.Create(_session, () => null);
        (RoomCode, _bind, _maxPlayers, _online) = (code, bind, maxPlayers, internet);
        _host = saved is null
            ? new HostSession(_session.Simulation, _registry, Options())
            : HostSession.Resume(saved, _session.Simulation, _registry, Options(), localPlayer: null);
        StartHosting();
        if (internet) OpenInternet();
        return true;
    }

    internal void EndUnattended()
    {
        if (_host is null) return;
        _host.End();
        _link?.Flush();
        _net?.Flush();
        Drop(null);
    }
}
