using System.Text;

namespace Gde.Baker.Interiors;

/// <summary>Little-endian writer of the interior files (tools/interior-bake/format.mjs); the reader is Gde.Simulation/Interiors/Baked.cs.</summary>
internal sealed class RecordWriter
{
    private readonly MemoryStream _data = new();
    private readonly BinaryWriter _writer;

    public RecordWriter() => _writer = new BinaryWriter(_data);

    public void U8(int v) => _writer.Write((byte)v);
    public void U16(double v) => _writer.Write((ushort)Math.Max(0, Math.Min(65535, Js.Round(v))));
    public void U32(uint v) => _writer.Write(v);
    public void U64(ulong v) => _writer.Write(v);
    public void F64(double v) => _writer.Write(v);

    /// <summary>Metres as centimetres.</summary>
    public void Cm(double v) => _writer.Write((short)Math.Max(-32767, Math.Min(32767, Js.Round((double.IsNaN(v) ? 0 : v) * 100))));

    public void Rgb(int c)
    {
        U8(c >> 16);
        U8(c >> 8);
        U8(c);
    }

    public void Str(string? s)
    {
        var bytes = Encoding.UTF8.GetBytes(s ?? "");
        U16(bytes.Length);
        _writer.Write(bytes);
    }

    public void Bytes(ReadOnlySpan<byte> b) => _writer.Write(b);

    public byte[] Done()
    {
        _writer.Flush();
        return _data.ToArray();
    }

    /// <summary>The id of a furniture shape: FNV-like over its description, 64 bits.</summary>
    public static ulong Key64(string s)
    {
        uint a = 0x811c9dc5, b = 0x01000193;
        foreach (var c in s)
        {
            a = unchecked((a ^ c) * 0x01000193);
            b = unchecked((b ^ (uint)(c + 0x9e)) * 0x85ebca6b);
        }
        return ((ulong)a << 32) | b;
    }
}
