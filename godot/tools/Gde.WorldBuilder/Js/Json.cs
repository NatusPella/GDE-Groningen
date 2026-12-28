using System.IO.Compression;
using System.Text.Json;

namespace Gde.WorldBuilder;

/// <summary>JSON.parse into the value model of <see cref="Js"/>. JavaScript puts integer keys first; the source data has none.</summary>
internal static class Json
{
    public static object? Parse(ReadOnlySpan<byte> utf8)
    {
        var reader = new Utf8JsonReader(utf8, new JsonReaderOptions { MaxDepth = 256 });
        reader.Read();
        var keys = new Dictionary<string, string>(StringComparer.Ordinal);
        return Value(ref reader, keys);
    }

    public static object? Parse(string text) => Parse(System.Text.Encoding.UTF8.GetBytes(text));

    public static Row ReadGzip(string file)
    {
        using var source = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        var all = new MemoryStream();
        source.CopyTo(all);
        return (Row)Parse(all.GetBuffer().AsSpan(0, (int)all.Length))!;
    }

    private static object? Value(ref Utf8JsonReader r, Dictionary<string, string> keys)
    {
        switch (r.TokenType)
        {
            case JsonTokenType.StartObject:
                var o = new Row(StringComparer.Ordinal);
                while (r.Read() && r.TokenType != JsonTokenType.EndObject)
                {
                    var key = r.GetString()!;
                    // the same few keys a hundred thousand times over: keep one string of each
                    if (keys.TryGetValue(key, out var shared)) key = shared;
                    else keys[key] = key;
                    r.Read();
                    o[key] = Value(ref r, keys);
                }
                return o;
            case JsonTokenType.StartArray:
                var list = new List<object?>();
                while (r.Read() && r.TokenType != JsonTokenType.EndArray) list.Add(Value(ref r, keys));
                return list;
            case JsonTokenType.String: return r.GetString();
            case JsonTokenType.Number: return r.GetDouble();
            case JsonTokenType.True: return true;
            case JsonTokenType.False: return false;
            default: return null;
        }
    }
}
