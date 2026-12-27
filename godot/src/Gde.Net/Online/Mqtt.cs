using System.Text;

namespace Gde.Net.Online;

/// <summary>The little of MQTT 3.1.1 that signalling needs: connect, subscribe, publish with retain, ping.</summary>
public static class Mqtt
{
    public const int MaxPacket = 65536, MaxTopic = 256;

    public enum Kind { Connect = 1, ConnAck = 2, Publish = 3, Subscribe = 8, SubAck = 9, PingReq = 12, PingResp = 13 }

    public readonly record struct Packet(Kind Kind, byte Flags, byte[] Body);

    public static byte[] Connect(string clientId, int keepAlive = 30) =>
        Build(0x10, [.. Text("MQTT"), 4, 2, (byte)(keepAlive >> 8), (byte)keepAlive, .. Text(clientId)]);

    public static byte[] Subscribe(int id, string topic) => Build(0x82, [(byte)(id >> 8), (byte)id, .. Text(topic), 0]);

    public static byte[] Publish(string topic, string payload, bool retain) =>
        Build((byte)(0x30 | (retain ? 1 : 0)), [.. Text(topic), .. Encoding.UTF8.GetBytes(payload)]);

    public static byte[] Ping() => [0xC0, 0];

    public static byte[] Build(byte first, ReadOnlySpan<byte> body)
    {
        var result = new List<byte>(body.Length + 5) { first };
        var n = body.Length;
        do
        {
            var b = (byte)(n % 128);
            n /= 128;
            result.Add(n > 0 ? (byte)(b | 128) : b);
        } while (n > 0);
        result.AddRange(body);
        return [.. result];
    }

    /// <summary>
    /// Takes the whole packets from the front of the buffer. False when the stream is broken or a packet is too
    /// large: the connection is then dropped.
    /// </summary>
    public static bool Parse(List<byte> buffer, List<Packet> into)
    {
        var at = 0;
        while (at + 1 < buffer.Count)
        {
            var (length, factor, i) = (0, 1, at + 1);
            byte b;
            do
            {
                if (i > at + 4) return false;
                if (i >= buffer.Count) goto done;
                b = buffer[i++];
                length += (b & 127) * factor;
                factor *= 128;
            } while ((b & 128) != 0);
            if (length > MaxPacket) return false;
            if (i + length > buffer.Count) break;
            into.Add(new Packet((Kind)(buffer[at] >> 4), (byte)(buffer[at] & 15), buffer.GetRange(i, length).ToArray()));
            at = i + length;
        }
    done:
        buffer.RemoveRange(0, at);
        return true;
    }

    public static bool ReadPublish(Packet packet, out string topic, out string payload)
    {
        (topic, payload) = ("", "");
        var body = packet.Body;
        if (body.Length < 2) return false;
        var length = (body[0] << 8) | body[1];
        var start = 2 + length + (((packet.Flags >> 1) & 3) > 0 ? 2 : 0);
        if (length > MaxTopic || start > body.Length) return false;
        topic = Encoding.UTF8.GetString(body, 2, length);
        payload = Encoding.UTF8.GetString(body, start, body.Length - start);
        return true;
    }

    private static byte[] Text(string s)
    {
        var bytes = Encoding.UTF8.GetBytes(s);
        return [(byte)(bytes.Length >> 8), (byte)bytes.Length, .. bytes];
    }
}
