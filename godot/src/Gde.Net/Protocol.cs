using System.Security.Cryptography;
using System.Text;
using Gde.Core;

namespace Gde.Net;

public enum PacketType : byte { Hello = 1, Welcome, Data, Ack, Input, Snapshot, Ping, Pong, Bye, Session }

/// <summary>First byte of every reliable message.</summary>
internal enum MessageKind : byte { Command = 1, Event, Handover, HandoverReady, HandoverGo, HandoverAbort, HostChanging, State, Code }

public enum RejectReason : byte { None, Game, Protocol, Version, Tiles, Story, Full, Password, Banned, Timeout, Closed }

public enum ByeReason : byte { Left = 1, Kicked, SessionEnded }

/// <summary>What both sides must agree on. Tiles "-" means the world is not loaded yet and matches anything.</summary>
public sealed record HandshakeInfo(string Version, string Tiles = "-", string Story = "-", string Game = "gde-godot", int Protocol = Gde.Net.Protocol.Version)
{
    public RejectReason Check(HandshakeInfo remote) =>
        remote.Game != Game ? RejectReason.Game
        : remote.Protocol != Protocol ? RejectReason.Protocol
        : remote.Version != Version ? RejectReason.Version
        : remote.Tiles != Tiles && remote.Tiles != "-" && Tiles != "-" ? RejectReason.Tiles
        : remote.Story != Story ? RejectReason.Story
        : RejectReason.None;
}

public static class Protocol
{
    public const int Version = 21;
    private const byte Magic = 0x47;

    public const int SnapshotHz = 20;
    public const int InputHz = 30;
    public const int MaxPlayers = 16;
    public const double LagAfter = 0.6;
    public const double LostAfter = 5;
    public const double HelloTimeout = 30;
    /// <summary>The most one update counts towards <see cref="HelloTimeout"/> on the side that joins.</summary>
    public const double SlowestStep = 0.5;
    public const double ResumeWindow = 120;
    public const double TakeoverAfter = 12;
    public const double HandoverTimeout = 15;
    public const double CheckpointEvery = 5;
    public const int SnapshotBufferMax = 64 * 1024;

    public static TextKey Text(RejectReason reason) => new("net.reject." + reason.ToString().ToLowerInvariant());

    public static void Begin(PacketWriter writer, PacketType type)
    {
        writer.Clear();
        writer.Byte(Magic);
        writer.Byte(Version);
        writer.Byte((byte)type);
    }

    public static bool TryOpen(ReadOnlySpan<byte> data, out PacketType type, out PacketReader reader)
    {
        reader = new PacketReader(data);
        var magic = reader.Byte();
        var version = reader.Byte();
        type = (PacketType)reader.Byte();
        return !reader.Failed && magic == Magic && version == Version;
    }

    internal static uint NewChannelId()
    {
        Span<byte> bytes = stackalloc byte[4];
        RandomNumberGenerator.Fill(bytes);
        return BitConverter.ToUInt32(bytes) | 1;
    }

    /// <summary>A session token is a bearer proof for a seat; hosts only keep its hash.</summary>
    public static string NewToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(16));

    public static string HashToken(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    public static bool SecretEquals(string a, string b) =>
        CryptographicOperations.FixedTimeEquals(SHA256.HashData(Encoding.UTF8.GetBytes(a)), SHA256.HashData(Encoding.UTF8.GetBytes(b)));
}

/// <summary>
/// Slows down password guessing per origin, so somebody who guesses never locks out the others. Memory only.
/// </summary>
internal sealed class GuessBrake
{
    private const int Allowed = 10, MaxSources = 1000;
    private const double Window = 600, Pace = 10;

    private sealed class Origin
    {
        public readonly List<double> Wrong = [];
        public double LastJudged = double.NegativeInfinity;
    }

    private readonly Dictionary<long, Origin> _origins = [];

    public bool Admit(long source, double now)
    {
        if (!_origins.TryGetValue(source, out var origin)) return true;
        origin.Wrong.RemoveAll(t => now - t >= Window);
        if (origin.Wrong.Count < Allowed) return true;
        if (now - origin.LastJudged < Pace) return false;
        origin.LastJudged = now;
        return true;
    }

    public void Wrong(long source, double now)
    {
        if (!_origins.TryGetValue(source, out var origin))
        {
            if (_origins.Count >= MaxSources)
                foreach (var old in _origins.Where(o => o.Value.Wrong.All(t => now - t >= Window)).Select(o => o.Key).ToList()) _origins.Remove(old);
            if (_origins.Count >= MaxSources) _origins.Clear();
            _origins[source] = origin = new Origin();
        }
        if (origin.Wrong.Count < Allowed * 2) origin.Wrong.Add(now);
    }
}
