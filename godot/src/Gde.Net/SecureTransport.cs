using System.Buffers.Binary;
using System.Security.Cryptography;

namespace Gde.Net;

/// <summary>
/// Seals every datagram of a connection: fresh ECDH P-256 keys, mixed with the key of the room code and proven with
/// it, then AES-GCM with a counter per direction and a window against replays. Somebody who listens learns nothing
/// and has nothing to test a guessed code against but the slow <see cref="CodeKey"/> of one handshake proof;
/// somebody in between cannot complete the handshake without the code. It is not a password-authenticated exchange
/// (PAKE): a captured proof can be guessed at offline, at the price of the derivation per guess.
/// </summary>
public sealed class SecureTransport : ITransport
{
    private const byte Offer = 1, Answer = 2, Wrong = 3, Sealed = 4;
    private const int Point = 65, Mac = 32, Counter = 8, Tag = 16, MaxBad = 5, Window = 64;
    private const int HandshakeSize = 1 + Point + Mac;

    private readonly ITransport _inner;
    private readonly Func<string> _code;
    private readonly bool _host;
    private readonly GuessBrake? _brake;
    private readonly Func<double>? _now;
    private ECDiffieHellman? _own;
    private byte[] _ownPoint = [], _peerPoint = [], _answer = [];
    private AesGcm? _seal, _open;
    private byte[] _frame = new byte[1500];
    private ulong _sent, _highest, _seen;
    private bool _confirmed, _opened;
    private int _bad;

    /// <summary>The joining side.</summary>
    public SecureTransport(ITransport inner, Func<string> code) => (_inner, _code) = (inner, code);

    internal SecureTransport(ITransport inner, Func<string> code, GuessBrake brake, Func<double> now) : this(inner, code) =>
        (_host, _brake, _now) = (true, brake, now);

    /// <summary>For a listener that keeps nothing for strangers: is this how a sealed connection opens?</summary>
    public static bool Opens(ReadOnlySpan<byte> frame) => frame.Length == HandshakeSize && frame[0] == Offer;

    /// <summary>The other side says the code is wrong.</summary>
    public bool Refused { get; private set; }

    public bool IsOpen => _inner.IsOpen;
    public int Buffered => _inner.Buffered;
    public long Source => _inner.Source;

    /// <summary>True once, right after the keys were agreed.</summary>
    public bool TakeOpened()
    {
        var opened = _opened;
        _opened = false;
        return opened;
    }

    public bool Send(ReadOnlySpan<byte> data)
    {
        if (_seal is null)
        {
            // until there are keys, what would be sent is dropped (the session repeats it) and the offer goes out
            return !_host && _inner.Send(Handshake(Offer, OwnPoint(), []));
        }
        var size = 1 + Counter + data.Length + Tag;
        if (_frame.Length < size) _frame = new byte[Math.Max(size, _frame.Length * 2)];
        _frame[0] = Sealed;
        BinaryPrimitives.WriteUInt64BigEndian(_frame.AsSpan(1), ++_sent);
        Span<byte> nonce = stackalloc byte[12];
        _frame.AsSpan(1, Counter).CopyTo(nonce[4..]);
        _seal.Encrypt(nonce, data, _frame.AsSpan(1 + Counter, data.Length), _frame.AsSpan(1 + Counter + data.Length, Tag));
        return _inner.Send(_frame.AsSpan(0, size));
    }

    public bool TryReceive(out byte[] data)
    {
        while (_inner.TryReceive(out var frame))
        {
            if (frame.Length == 0) continue;
            switch (frame[0])
            {
                case Sealed when Unseal(frame) is { } plain:
                    data = plain;
                    return true;
                case Offer when _host && frame.Length == HandshakeSize: Offered(frame); break;
                case Answer when !_host && _seal is null && _own is not null && frame.Length == HandshakeSize:
                    var theirs = frame.AsSpan(1, Point).ToArray();
                    if (Proves(frame, _ownPoint)) Agree(theirs, _ownPoint, theirs);
                    break;
                case Wrong when !_host && _seal is null: Refused = true; break;
            }
        }
        data = [];
        return false;
    }

    public void Close()
    {
        _inner.Close();
        _own?.Dispose();
        _seal?.Dispose();
        _open?.Dispose();
        (_own, _seal, _open) = (null, null, null);
    }

    private void Offered(byte[] frame)
    {
        if (!_brake!.Admit(Source, _now!())) return;
        if (!Proves(frame, []))
        {
            _brake.Wrong(Source, _now());
            _inner.Send([Wrong]);
            if (++_bad >= MaxBad) Close();
            return;
        }
        var theirs = frame.AsSpan(1, Point).ToArray();
        if (theirs.AsSpan().SequenceEqual(_peerPoint))
        {
            // the answer got lost
            _inner.Send(_answer);
            return;
        }
        // once sealed packets arrived, the keys of this connection stand
        if (_confirmed) return;
        var own = OwnPoint();
        if (!Agree(theirs, theirs, own)) return;
        _peerPoint = theirs;
        _answer = Handshake(Answer, own, theirs);
        _inner.Send(_answer);
    }

    private byte[] OwnPoint()
    {
        if (_own is not null) return _ownPoint;
        _own = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
        var q = _own.ExportParameters(false).Q;
        _ownPoint = [4, .. q.X!, .. q.Y!];
        return _ownPoint;
    }

    private byte[] Proof(byte side, ReadOnlySpan<byte> point, ReadOnlySpan<byte> other)
    {
        byte[] input = [side, .. point, .. other];
        return HMACSHA256.HashData(CodeKey.For(_code(), "handshake"), input);
    }

    private byte[] Handshake(byte side, byte[] point, byte[] other) => [side, .. point, .. Proof(side, point, other)];

    private bool Proves(byte[] frame, byte[] other) =>
        CryptographicOperations.FixedTimeEquals(frame.AsSpan(1 + Point), Proof(frame[0], frame.AsSpan(1, Point), other));

    private bool Agree(byte[] theirs, byte[] guest, byte[] host)
    {
        if (theirs[0] != 4) return false;
        byte[] shared;
        try
        {
            using var other = ECDiffieHellman.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = { X = theirs[1..33], Y = theirs[33..] } });
            shared = _own!.DeriveKeyFromHash(other.PublicKey, HashAlgorithmName.SHA256);
        }
        catch (CryptographicException) { return false; }
        byte[] info = [.. guest, .. host];
        var keys = HKDF.DeriveKey(HashAlgorithmName.SHA256, shared, 64, CodeKey.For(_code(), "transport"), info);
        _seal?.Dispose();
        _open?.Dispose();
        _seal = new AesGcm(keys.AsSpan(_host ? 32 : 0, 32), Tag);
        _open = new AesGcm(keys.AsSpan(_host ? 0 : 32, 32), Tag);
        (_sent, _highest, _seen, _opened) = (0, 0, 0, true);
        return true;
    }

    private byte[]? Unseal(byte[] frame)
    {
        var length = frame.Length - 1 - Counter - Tag;
        if (_open is null || length < 0) return null;
        var count = BinaryPrimitives.ReadUInt64BigEndian(frame.AsSpan(1));
        if (count == 0 || count <= _highest && (_highest - count >= Window || (_seen & 1UL << (int)(_highest - count)) != 0)) return null;
        Span<byte> nonce = stackalloc byte[12];
        frame.AsSpan(1, Counter).CopyTo(nonce[4..]);
        var plain = new byte[length];
        try { _open.Decrypt(nonce, frame.AsSpan(1 + Counter, length), frame.AsSpan(frame.Length - Tag), plain); }
        catch (CryptographicException) { return null; }
        if (count > _highest)
        {
            _seen = count - _highest >= Window ? 1 : _seen << (int)(count - _highest) | 1;
            _highest = count;
        }
        else _seen |= 1UL << (int)(_highest - count);
        _confirmed = true;
        return plain;
    }
}
