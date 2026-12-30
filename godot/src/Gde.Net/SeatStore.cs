using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Net;

/// <summary>
/// The seats this player holds, one random token per session id, so a restarted game takes its own seat back and a
/// removal by vote still holds under a new room code. Nothing else is in the file: no names, addresses or codes.
/// Without a path, or when the disk refuses, it lives in memory only.
/// </summary>
public sealed class SeatStore(string? path = null)
{
    private const string Root = "gde-seats";
    /// <summary>The oldest sessions are forgotten beyond this.</summary>
    public const int Kept = 32;

    private JsonObject _seats = [];
    private (string Session, string Token) _kept;

    public string Get(string session)
    {
        Read();
        return _seats[session] is JsonValue value && value.TryGetValue(out string? token) ? token : "";
    }

    public void Set(string session, string token)
    {
        _kept = default;
        if (session.Length == 0 || token.Length == 0 || Get(session) == token) return;
        _seats.Remove(session);
        _seats[session] = token;
        while (_seats.Count > Kept) _seats.RemoveAt(0);
        if (path is null) return;
        try
        {
            AtomicFile.Write(path, Encoding.UTF8.GetBytes(new JsonObject { [Root] = _seats.DeepClone() }.ToJsonString()));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }

    /// <summary>As <see cref="Set"/>, for every frame: the disk is only touched when the pair changes.</summary>
    public void Keep(string session, string token)
    {
        if (_kept == (session, token)) return;
        Set(session, token);
        _kept = (session, token);
    }

    // read every time: a second copy of the game on this machine writes the same file
    private void Read()
    {
        if (path is null || !File.Exists(path)) return;
        try { _seats = JsonNode.Parse(File.ReadAllText(path))?[Root]?.DeepClone() as JsonObject ?? _seats; }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or InvalidOperationException) { }
    }
}
