using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;

namespace Gde.Net.Online;

/// <summary>A STUN binding request (RFC 5389): under which address and port does the internet see this socket.</summary>
public static class Stun
{
    private const uint Cookie = 0x2112A442;
    private const int Header = 20, IdSize = 12;

    public static byte[] Request(out byte[] id)
    {
        id = RandomNumberGenerator.GetBytes(IdSize);
        return [0, 1, 0, 0, 0x21, 0x12, 0xA4, 0x42, .. id];
    }

    /// <summary>The mapped address of a success response to the request with this id, IPv4 only.</summary>
    public static IPEndPoint? Read(ReadOnlySpan<byte> data, ReadOnlySpan<byte> id)
    {
        if (data.Length < Header || data[0] != 1 || data[1] != 1 || !data.Slice(8, IdSize).SequenceEqual(id)) return null;
        var end = Math.Min(data.Length, Header + ((data[2] << 8) | data[3]));
        for (var at = Header; at + 4 <= end;)
        {
            var type = (data[at] << 8) | data[at + 1];
            var length = (data[at + 2] << 8) | data[at + 3];
            if (at + 4 + length > end) return null;
            if ((type is 0x0020 or 0x0001) && length >= 8 && data[at + 5] == 1)
            {
                var port = (data[at + 6] << 8) | data[at + 7];
                var address = data.Slice(at + 8, 4).ToArray();
                if (type == 0x0020)
                {
                    port ^= (int)(Cookie >> 16);
                    for (var i = 0; i < 4; i++) address[i] ^= (byte)(Cookie >> (24 - 8 * i));
                }
                return new IPEndPoint(new IPAddress(address), port);
            }
            at += 4 + (length + 3 & ~3);
        }
        return null;
    }

    /// <summary>
    /// The public endpoint of a UDP port that was free a moment ago. The game socket then takes that port over, so
    /// the router keeps the same mapping. Null when no server answers.
    /// </summary>
    public static async Task<(IPEndPoint Public, int LocalPort)?> Discover(IReadOnlyList<string> servers, TimeSpan timeout)
    {
        using var socket = new UdpClient(new IPEndPoint(IPAddress.Any, 0));
        var local = ((IPEndPoint)socket.Client.LocalEndPoint!).Port;
        var request = Request(out var id);
        using var stop = new CancellationTokenSource(timeout);
        try
        {
            foreach (var server in servers)
            {
                var colon = server.LastIndexOf(':');
                if (colon < 0 || !int.TryParse(server[(colon + 1)..], out var port)) continue;
                try
                {
                    var addresses = await Dns.GetHostAddressesAsync(server[..colon], AddressFamily.InterNetwork, stop.Token);
                    if (addresses.Length > 0) await socket.SendAsync(request, new IPEndPoint(addresses[0], port), stop.Token);
                }
                catch (SocketException) { }
            }
            while (true)
            {
                var got = await socket.ReceiveAsync(stop.Token);
                if (Read(got.Buffer, id) is { } mapped) return (mapped, local);
            }
        }
        catch (Exception e) when (e is OperationCanceledException or SocketException)
        {
            return null;
        }
    }
}
