using System.Buffers.Binary;
using System.Text;
using Gde.Core;

namespace Gde.Net;

/// <summary>Growable, reusable little-endian buffer. No allocations once it has reached its working size.</summary>
public sealed class PacketWriter(int capacity = 256)
{
    private const double CellSize = 512;
    private byte[] _buffer = new byte[capacity];

    public int Length { get; private set; }
    public ReadOnlySpan<byte> Span => _buffer.AsSpan(0, Length);

    public void Clear() => Length = 0;
    public byte[] ToArray() => Span.ToArray();

    private Span<byte> Take(int count)
    {
        if (Length + count > _buffer.Length) Array.Resize(ref _buffer, Math.Max(_buffer.Length * 2, Length + count));
        var span = _buffer.AsSpan(Length, count);
        Length += count;
        return span;
    }

    public void Byte(byte v) => Take(1)[0] = v;
    public void Bool(bool v) => Byte(v ? (byte)1 : (byte)0);
    public void U16(ushort v) => BinaryPrimitives.WriteUInt16LittleEndian(Take(2), v);
    public void U32(uint v) => BinaryPrimitives.WriteUInt32LittleEndian(Take(4), v);
    public void I32(int v) => BinaryPrimitives.WriteInt32LittleEndian(Take(4), v);
    public void I64(long v) => BinaryPrimitives.WriteInt64LittleEndian(Take(8), v);
    public void F32(float v) => BinaryPrimitives.WriteSingleLittleEndian(Take(4), v);
    public void Bytes(ReadOnlySpan<byte> v) => v.CopyTo(Take(v.Length));
    public void Player(PlayerId v) => I32(v.Value);

    public void String(string v)
    {
        var count = Encoding.UTF8.GetByteCount(v);
        if (count > ushort.MaxValue) throw new ArgumentException("string too long", nameof(v));
        U16((ushort)count);
        Encoding.UTF8.GetBytes(v, Take(count));
    }

    /// <summary>A position as grid cell plus single precision offset, so precision holds across the province.</summary>
    public void Position(WorldPos p)
    {
        var cx = Math.Floor(p.X / CellSize);
        var cy = Math.Floor(p.Y / CellSize);
        U16((ushort)(short)cx);
        U16((ushort)(short)cy);
        F32((float)(p.X - cx * CellSize));
        F32((float)(p.Y - cy * CellSize));
        F32((float)p.Height);
    }

    public void PatchU16(int at, ushort v) => BinaryPrimitives.WriteUInt16LittleEndian(_buffer.AsSpan(at, 2), v);
}

/// <summary>Reads what <see cref="PacketWriter"/> wrote. Everything from the wire is untrusted: reading past the end
/// or reading nonsense sets <see cref="Failed"/> and returns defaults instead of throwing.</summary>
public ref struct PacketReader(ReadOnlySpan<byte> data)
{
    private const double CellSize = 512;
    private readonly ReadOnlySpan<byte> _data = data;
    private int _at;

    public bool Failed { get; private set; }
    public readonly int Remaining => _data.Length - _at;
    public readonly bool Complete => !Failed && _at == _data.Length;

    public ReadOnlySpan<byte> Bytes(int count)
    {
        if (Failed || count < 0 || count > Remaining)
        {
            Failed = true;
            return default;
        }
        var span = _data.Slice(_at, count);
        _at += count;
        return span;
    }

    public ReadOnlySpan<byte> Rest() => Bytes(Remaining);
    public byte Byte() => Bytes(1) is { Length: 1 } s ? s[0] : (byte)0;
    public bool Bool() => Byte() != 0;
    public ushort U16() => Bytes(2) is { Length: 2 } s ? BinaryPrimitives.ReadUInt16LittleEndian(s) : (ushort)0;
    public uint U32() => Bytes(4) is { Length: 4 } s ? BinaryPrimitives.ReadUInt32LittleEndian(s) : 0;
    public int I32() => Bytes(4) is { Length: 4 } s ? BinaryPrimitives.ReadInt32LittleEndian(s) : 0;
    public long I64() => Bytes(8) is { Length: 8 } s ? BinaryPrimitives.ReadInt64LittleEndian(s) : 0;
    public PlayerId Player() => new(I32());

    public float F32()
    {
        if (Bytes(4) is not { Length: 4 } s) return 0;
        var v = BinaryPrimitives.ReadSingleLittleEndian(s);
        if (float.IsFinite(v)) return v;
        Failed = true;
        return 0;
    }

    public string String(int maxBytes = 1024)
    {
        var count = U16();
        if (count > maxBytes) Failed = true;
        return Encoding.UTF8.GetString(Bytes(count));
    }

    public WorldPos Position()
    {
        double cx = (short)U16(), cy = (short)U16();
        float x = F32(), y = F32(), height = F32();
        return new WorldPos(cx * CellSize + x, cy * CellSize + y, height);
    }
}
