using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Baker;

/// <summary>The arithmetic and JSON writing of JavaScript, for the steps that must give the same bytes as the scripts they replaced.</summary>
internal static class JsMath
{
    /// <summary>Math.round: half goes up.</summary>
    public static double Round(double x)
    {
        var f = Math.Floor(x);
        return x - f >= 0.5 ? f + 1 : f;
    }

    /// <summary>Math.hypot of two numbers as V8 computes it.</summary>
    public static double Hypot(double a, double b)
    {
        a = Math.Abs(a);
        b = Math.Abs(b);
        var max = Math.Max(a, b);
        if (max == 0) return 0;
        double sum = 0, compensation = 0;
        foreach (var v in (ReadOnlySpan<double>)[a, b])
        {
            var n = v / max;
            var summand = n * n - compensation;
            var preliminary = sum + summand;
            compensation = preliminary - sum - summand;
            sum = preliminary;
        }
        return Math.Sqrt(sum) * max;
    }

    /// <summary>XXH32, as game/js/gdt.js hash64 uses it.</summary>
    public static uint Xxh32(ReadOnlySpan<byte> b, uint seed)
    {
        const uint p1 = 2654435761, p2 = 2246822519, p3 = 3266489917, p4 = 668265263, p5 = 374761393;
        static uint Rot(uint x, int r) => uint.RotateLeft(x, r);
        static uint U32(ReadOnlySpan<byte> s, int i) => System.Buffers.Binary.BinaryPrimitives.ReadUInt32LittleEndian(s[i..]);
        var p = 0;
        uint h;
        unchecked
        {
            if (b.Length >= 16)
            {
                uint v1 = seed + p1 + p2, v2 = seed + p2, v3 = seed, v4 = seed - p1;
                for (; p <= b.Length - 16; p += 16)
                {
                    v1 = Rot(v1 + U32(b, p) * p2, 13) * p1;
                    v2 = Rot(v2 + U32(b, p + 4) * p2, 13) * p1;
                    v3 = Rot(v3 + U32(b, p + 8) * p2, 13) * p1;
                    v4 = Rot(v4 + U32(b, p + 12) * p2, 13) * p1;
                }
                h = Rot(v1, 1) + Rot(v2, 7) + Rot(v3, 12) + Rot(v4, 18);
            }
            else h = seed + p5;
            h += (uint)b.Length;
            for (; p + 4 <= b.Length; p += 4) h = Rot(h + U32(b, p) * p3, 17) * p4;
            for (; p < b.Length; p++) h = Rot(h + b[p] * p5, 11) * p1;
            h ^= h >> 15;
            h *= p2;
            h ^= h >> 13;
            h *= p3;
            h ^= h >> 16;
        }
        return h;
    }

    public static string Hash64(ReadOnlySpan<byte> b) =>
        Xxh32(b, 0).ToString("x8", CultureInfo.InvariantCulture) + Xxh32(b, 0x9e3779b1).ToString("x8", CultureInfo.InvariantCulture);

    /// <summary>JSON.stringify without indentation, of parsed JSON. Numbers keep their text: the input was written by JavaScript.</summary>
    public static string Stringify(JsonNode? node)
    {
        var text = new StringBuilder();
        Write(text, node);
        return text.ToString();
    }

    private static void Write(StringBuilder text, JsonNode? node)
    {
        switch (node)
        {
            case null:
                text.Append("null");
                break;
            case JsonObject o:
                text.Append('{');
                var first = true;
                foreach (var (key, value) in o)
                {
                    if (!first) text.Append(',');
                    first = false;
                    Quote(text, key);
                    text.Append(':');
                    Write(text, value);
                }
                text.Append('}');
                break;
            case JsonArray a:
                text.Append('[');
                for (var i = 0; i < a.Count; i++)
                {
                    if (i > 0) text.Append(',');
                    Write(text, a[i]);
                }
                text.Append(']');
                break;
            default:
                if (node.GetValueKind() == JsonValueKind.String) Quote(text, node.GetValue<string>());
                else text.Append(node.ToJsonString());
                break;
        }
    }

    private static void Quote(StringBuilder text, string s)
    {
        text.Append('"');
        for (var i = 0; i < s.Length; i++)
        {
            var c = s[i];
            var paired = char.IsHighSurrogate(c) && i + 1 < s.Length && char.IsLowSurrogate(s[i + 1]);
            if (c == '"') text.Append("\\\"");
            else if (c == '\\') text.Append("\\\\");
            else if (c == '\b') text.Append("\\b");
            else if (c == '\f') text.Append("\\f");
            else if (c == '\n') text.Append("\\n");
            else if (c == '\r') text.Append("\\r");
            else if (c == '\t') text.Append("\\t");
            else if (paired) text.Append(c).Append(s[++i]);
            else if (c < ' ' || char.IsSurrogate(c)) text.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
            else text.Append(c);
        }
        text.Append('"');
    }
}
