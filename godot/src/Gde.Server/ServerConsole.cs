using Gde.Core;
using Gde.Net;

namespace Gde.Server;

/// <summary>The operator's commands and the log lines. Players appear as numbers only: no names, no addresses.</summary>
public sealed class ServerConsole(DedicatedServer server, ServerTexts texts, TextWriter output, Func<(int Day, double Hour)> clock)
{
    private readonly DateTime _started = DateTime.UtcNow;
    // whoever a resumed session expected back and never came was not announced, so is not reported gone
    private readonly HashSet<PlayerId> _present = [];
    private DateTime? _savedAt;

    public bool StopRequested { get; private set; }

    public void Say(TextKey key, params object[] args) => output.WriteLine(texts.Get(key, args));

    private string Label(PlayerId player) => texts.Get(new TextKey("server.player"), player.Value);

    public void Run(string line)
    {
        var parts = line.Trim().ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 0) return;
        switch (parts[0])
        {
            case "status": Status(); break;
            case "spelers": ListPlayers(); break;
            case "code": Say(new TextKey("server.code"), server.Code); break;
            case "opslaan" or "save": Save(quiet: false); break;
            case "blokkeer": Remove(parts.Length > 1 ? parts[1] : ""); break;
            case "stop": StopRequested = true; break;
            case "help": Say(new TextKey("server.commands")); break;
            default: Say(new TextKey("server.unknown")); break;
        }
    }

    public void Save(bool quiet)
    {
        if (!server.Save()) Say(new TextKey("server.save_failed"));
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
                Say(new TextKey("server.joined"), Label(joined.Player), Connected(), server.MaxPlayers);
            }
            else if (events[i] is PlayerLeft left && _present.Remove(left.Player)) Say(new TextKey("server.left"), Label(left.Player), Connected(), server.MaxPlayers);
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
        if (int.TryParse(digits, out var id) && server.Remove(new PlayerId(id))) Say(new TextKey("server.removed"), Label(new PlayerId(id)));
        else Say(new TextKey("server.no_such_player"));
    }
}
