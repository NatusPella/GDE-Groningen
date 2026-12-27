using System.Security.Cryptography;
using Gde.Core;
using Gde.Game;
using Gde.Game.Multiplayer;
using Gde.Net;

namespace Gde.Server;

/// <summary>The composed game behind a dedicated server, wired the way a LAN host wires it.</summary>
public static class ServerGame
{
    /// <summary>Where the first player of a new world stands: the start of a new game.</summary>
    public static readonly WorldPos Start = new(-1287, -1066);

    /// <summary>What a LAN game of the Godot project says in its hello; it has to be the same to get in.</summary>
    public static HandshakeInfo Handshake(string worldDirectory) =>
        new("godot-lan-1", Convert.ToHexStringLower(SHA256.HashData(File.ReadAllBytes(Path.Combine(worldDirectory, "index.json"))))[..16], "gde");

    public static GameSession Load(string worldDirectory, string dataDirectory, string saveDirectory, string gameDirectory)
    {
        var game = new GameSession(worldDirectory, dataDirectory, saveDirectory, gameDirectory);
        var rules = new HostRules(game) { Hosting = true };
        game.Simulation.Add(rules);
        game.Simulation.Add(new SocialSystem(game.Economy.Wallet));
        game.Simulation.Add(new StartPlace(Start));
        return game;
    }

    public static DedicatedServer Open(GameSession game, ServerSettings settings) =>
        DedicatedServer.Open(game.Simulation, Replication.Create(game), settings with { Shares = Shared }, game.AfterStep);

    /// <summary>What a LAN host shares, without the server's own bookkeeping (room code and seats).</summary>
    public static bool Shared(string key) =>
        key is not ("traffic" or "pedestrians" or "imported") && !key.StartsWith("server.", StringComparison.Ordinal);
}
