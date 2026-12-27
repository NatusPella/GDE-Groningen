using System.Security.Cryptography;
using System.Text;

namespace Gde.Net;

/// <summary>AES-GCM blobs as base64url: 12 byte nonce, ciphertext, 16 byte tag.</summary>
internal static class Sealed
{
    private const int NonceSize = 12, TagSize = 16;
    public const int MaxBlob = 65536;

    public static string Base64Url(ReadOnlySpan<byte> data) => Convert.ToBase64String(data).Replace('+', '-').Replace('/', '_').TrimEnd('=');

    public static byte[]? FromBase64Url(string? text, int max)
    {
        if (text is null || text.Length > max) return null;
        var standard = text.Replace('-', '+').Replace('_', '/');
        try { return Convert.FromBase64String(standard + new string('=', (4 - standard.Length % 4) % 4)); }
        catch (FormatException) { return null; }
    }

    public static string Encrypt(byte[] key, string text, string bound = "")
    {
        var plain = Encoding.UTF8.GetBytes(text);
        var blob = new byte[NonceSize + plain.Length + TagSize];
        RandomNumberGenerator.Fill(blob.AsSpan(0, NonceSize));
        using var aes = new AesGcm(key, TagSize);
        aes.Encrypt(blob.AsSpan(0, NonceSize), plain, blob.AsSpan(NonceSize, plain.Length), blob.AsSpan(NonceSize + plain.Length), Encoding.UTF8.GetBytes(bound));
        return Base64Url(blob);
    }

    /// <summary>Null for a wrong key, a tampered blob or one that is too large: brokers are untrusted.</summary>
    public static string? Decrypt(byte[] key, string? blob, string bound = "")
    {
        if (FromBase64Url(blob, MaxBlob) is not { } raw || raw.Length < NonceSize + TagSize) return null;
        var plain = new byte[raw.Length - NonceSize - TagSize];
        try
        {
            using var aes = new AesGcm(key, TagSize);
            aes.Decrypt(raw.AsSpan(0, NonceSize), raw.AsSpan(NonceSize, plain.Length), raw.AsSpan(raw.Length - TagSize), plain, Encoding.UTF8.GetBytes(bound));
        }
        catch (CryptographicException) { return null; }
        return Encoding.UTF8.GetString(plain);
    }
}

/// <summary>
/// The only key material made from a room code. Everything a sniffer can test a guess against goes through this
/// slow derivation: the broker topic, the signalling, the search on the local network and the game traffic.
/// </summary>
public static class CodeKey
{
    private const int Iterations = 100_000, Remembered = 8;
    private static readonly Dictionary<string, byte[]> Cache = [];

    private static byte[] Master(string code)
    {
        lock (Cache)
        {
            if (Cache.TryGetValue(code, out var key)) return key;
            if (Cache.Count >= Remembered) Cache.Clear();
            return Cache[code] = Rfc2898DeriveBytes.Pbkdf2(Encoding.UTF8.GetBytes(code), "gde-multiplayer-code-v2"u8, Iterations, HashAlgorithmName.SHA256, 32);
        }
    }

    /// <summary>A separate key for each use.</summary>
    public static byte[] For(string code, string use) => HMACSHA256.HashData(Master(code), Encoding.UTF8.GetBytes(use));
}

/// <summary>
/// End-to-end encryption of signalling (offers, answers) with the room code as key material, so a public broker
/// only sees blobs. The topic is derived from the code by hashing; the code itself never goes over the line.
/// </summary>
public sealed class RoomCipher
{
    public const int CodeLength = 10;
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private readonly byte[] _key;

    public RoomCipher(string room)
    {
        Room = room;
        _key = CodeKey.For(room, "signal");
    }

    public string Room { get; }

    public static string NewCode() => RandomNumberGenerator.GetString(Alphabet, CodeLength);

    public static string Format(string room) => room[..5] + "-" + room[5..];

    /// <summary>The code from typed text, or null. Zero and one are read as the letters they look like.</summary>
    public static string? Parse(string? text)
    {
        var code = new string((text ?? "").ToUpperInvariant().Where(c => !char.IsWhiteSpace(c) && c != '-').ToArray()).Replace('0', 'O').Replace('1', 'I');
        return code.Length == CodeLength && code.All(Alphabet.Contains) ? code : null;
    }

    public static string Topic(string room, int bytes = 20) =>
        Convert.ToHexStringLower(CodeKey.For(room, "topic").AsSpan(0, bytes));

    public string Encrypt(string text) => Sealed.Encrypt(_key, text);

    public string? Decrypt(string? blob) => Sealed.Decrypt(_key, blob);
}

/// <summary>
/// One-off ECDH P-256 exchange for joining from the public list: the host sends the room code encrypted for exactly
/// one guest, bound to the nonce of its request. Somebody who only reads the list learns nothing.
/// </summary>
public sealed class KeyExchange : IDisposable
{
    private const int PointSize = 65, MaxKeyText = 120;
    private readonly ECDiffieHellman _own = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);

    public string PublicKey
    {
        get
        {
            var q = _own.ExportParameters(false).Q;
            var point = new byte[PointSize];
            point[0] = 4;
            q.X!.CopyTo(point, 1);
            q.Y!.CopyTo(point, 33);
            return Sealed.Base64Url(point);
        }
    }

    private byte[]? SharedKey(string otherPublicKey)
    {
        if (Sealed.FromBase64Url(otherPublicKey, MaxKeyText) is not { Length: PointSize } point || point[0] != 4) return null;
        try
        {
            using var other = ECDiffieHellman.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = { X = point[1..33], Y = point[33..] } });
            return _own.DeriveKeyFromHash(other.PublicKey, HashAlgorithmName.SHA256);
        }
        catch (CryptographicException) { return null; }
    }

    public string? EncryptFor(string otherPublicKey, string text, string nonce) =>
        SharedKey(otherPublicKey) is { } key ? Sealed.Encrypt(key, text, nonce) : null;

    public string? DecryptFrom(string otherPublicKey, string? blob, string nonce) =>
        SharedKey(otherPublicKey) is { } key ? Sealed.Decrypt(key, blob, nonce) : null;

    public void Dispose() => _own.Dispose();
}
