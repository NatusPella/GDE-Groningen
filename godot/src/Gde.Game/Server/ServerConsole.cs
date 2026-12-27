using Gde.Core;
using Gde.Net;

namespace Gde.Game.Server;

public enum LogLevel { Silent, Error, Info, Debug }

/// <summary>
/// The operator's commands and the log lines. Players appear as numbers only: no names, no addresses. The answers
/// to commands are always shown; the log lines follow the level and also go to the log file.
/// </summary>
public sealed class ServerConsole(DedicatedServer server, ServerTexts texts, TextWriter output, Func<(int Day, double Hour)> clock)
{
    private readonly DateTime _started = DateTime.UtcNow;
    // whoever a resumed session expected back and never came was not announced, so is not reported gone
    private readonly HashSet<PlayerId> _present = [];
    private DateTime? _savedAt;

    public bool StopRequested { get; private set; }
    /// <summary>The operator asked to set the session up again.</summary>
    public bool RestartRequested { get; private set; }
    public LogLevel Level { get; init; } = LogLevel.Info;
    public string LogFile { get; init; } = "";
    /// <summary>The line with the address to hand out, when there is one to show.</summary>
    public Func<string?> Address { get; init; } = static () => null;

    public void Say(TextKey key, params object[] args) => output.WriteLine(texts.Get(key, args));

    /// <summary>A log line: never a room code or an address.</summary>
    public void Log(LogLevel level, TextKey key, params object[] args)
    {
        if (level > Level) return;
        var line = texts.Get(key, args);
        output.WriteLine(line);
        if (LogFile.Length == 0) return;
        try { File.AppendAllText(LogFile, $"{DateTime.UtcNow:yyyy-MM-dd HH:mm:ss}Z {line}\n"); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }

    public void Invite()
    {
        Say(new TextKey("server.code"), server.Code);
        if (Address() is { } address) output.WriteLine(address);
    }

    private string Label(PlayerId player) => texts.Get(new TextKey("server.player"), player.Value);

    public void Run(string line)
    {
        var parts = line.Trim().ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 0) return;
        switch (parts[0])
        {
            case "status": Status(); break;
            case "spelers": ListPlayers(); break;
            case "code": Invite(); break;
            case "herstart": RestartRequested = true; break;
            case "opslaan" or "save": Save(quiet: false); break;
            case "blokkeer": Remove(parts.Length > 1 ? parts[1] : ""); break;
            case "stop": StopRequested = true; break;
            case "help": Say(new TextKey("server.commands")); break;
            default: Say(new TextKey("server.unknown")); break;
        }
    }

    public void Save(bool quiet)
    {
        if (!server.Save()) Log(LogLevel.Error, new TextKey("server.save_failed"));
        else
        {
            _savedAt = DateTime.UtcNow;
            if (!quiet) Say(new TextKey("server.saved"));
        }
    }

    /// <summary>Who came and went in the last tick.</summary>
    public void Report()
    {
        var events = server.LastEvents;
        for (var i = 0; i < events.Count; i++)
        {
            if (events[i] is PlayerJoined joined)
            {
                _present.Add(joined.Player);
                Log(LogLevel.Info, new TextKey("server.joined"), Label(joined.Player), Connected(), server.MaxPlayers);
            }
            else if (events[i] is PlayerLeft left && _present.Remove(left.Player)) Log(LogLevel.Info, new TextKey("server.left"), Label(left.Player), Connected(), server.MaxPlayers);
        }
    }

    private int Connected() => server.Players.Count(p => p.Connected);

    private void Status()
    {
        var (day, hour) = clock();
        var up = DateTime.UtcNow - _started;
        Say(new TextKey("server.status.session"), server.Port, (int)up.TotalHours, up.Minutes);
        Say(new TextKey("server.status.world"), day, (int)hour, (int)(hour % 1 * 60));
        Say(new TextKey("server.status.players"), Connected(), server.MaxPlayers);
        if (_savedAt is { } at) Say(new TextKey("server.status.saved"), (int)(DateTime.UtcNow - at).TotalSeconds);
        else Say(new TextKey("server.status.unsaved"));
    }

    private void ListPlayers()
    {
        var any = false;
        foreach (var p in server.Players)
        {
            if (!p.Connected) continue;
            any = true;
            var lagging = server.Session.TryStatus(p.Id, out var link) && link != LinkStatus.Ok;
            output.WriteLine(lagging ? texts.Get(new TextKey("server.lagging"), Label(p.Id)) : Label(p.Id));
        }
        if (!any) Say(new TextKey("server.nobody"));
    }

    private void Remove(string who)
    {
        var digits = who.AsSpan(who.LastIndexOf('-') + 1);
        if (int.TryParse(digits, out var id) && server.Remove(new PlayerId(id))) Log(LogLevel.Info, new TextKey("server.removed"), Label(new PlayerId(id)));
        else Say(new TextKey("server.no_such_player"));
    }
}
