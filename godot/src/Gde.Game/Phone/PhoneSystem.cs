using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Police;
using Gde.Story;

namespace Gde.Game.Phone;

/// <summary>The apps on the phone (phoneapp.js); the names are text keys phone.app.*.</summary>
public enum PhoneApp { Message, Feed, Bank, Call }

/// <summary>Publish this to put a message on a player's phone. Args are literals or text keys.</summary>
public sealed record PhoneMessage(PlayerId Player, PhoneApp App, TextKey Sender, TextKey Body, params string[] Args) : IEvent;

public sealed record ReadThread(PlayerId Player, TextKey Sender) : ICommand;

public sealed record Message(PhoneApp App, TextKey Sender, TextKey Body, string[] Args, long Tick)
{
    public bool Read { get; set; }
}

/// <summary>Messages per player, newest last, saved. Money and crimes show up as Knipbank and Kiekdoar messages.</summary>
public sealed class PhoneSystem : ISystem
{
    public const int Keep = 60;

    private readonly Dictionary<PlayerId, List<Message>> _messages = [];

    public string Key => "phone";

    /// <summary>The message that announces the player's next step, sent when one is done.</summary>
    public Func<PlayerId, (TextKey From, TextKey Text)?>? Lead { get; set; }

    /// <summary>Goes up with every change, so the screen knows when to redraw.</summary>
    public int Version { get; private set; }

    public IReadOnlyList<Message> Messages(PlayerId player) => _messages.TryGetValue(player, out var list) ? list : [];

    public int Unread(PlayerId player) => Messages(player).Count(m => !m.Read);

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not ReadThread read) return;
        foreach (var message in Messages(read.Player))
            if (message.Sender == read.Sender && !message.Read)
            {
                message.Read = true;
                Version++;
            }
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PhoneMessage m:
                Add(m.Player, new Message(m.App, m.Sender, m.Body, m.Args, context.Tick));
                break;
            // what the story texts lands in Kletsmaar as well (the HUD shows it as a notice)
            case StoryMessage story:
                Add(story.Player, new Message(PhoneApp.Message, story.From, story.Text, [], context.Tick));
                break;
            case StepCompleted done when Lead?.Invoke(done.Player) is { } lead:
                Add(done.Player, new Message(PhoneApp.Message, lead.From, lead.Text, [], context.Tick));
                break;
            // after the story Jelle rings: a call rings until it is answered or pushed away
            case StepCompleted { Step: "E" } end:
                Add(end.Player, new Message(PhoneApp.Call, new TextKey("phone.from.jelle"), new TextKey("phone.call.invite"), [], context.Tick));
                break;
            case MoneyChanged { Delta: not 0 } money:
                Add(money.Player, new Message(PhoneApp.Bank, new TextKey("phone.from.bank"),
                    new TextKey(money.Delta > 0 ? "phone.bank.in" : "phone.bank.out"), [Math.Abs(money.Delta).ToString(), money.Reason.Id], context.Tick));
                break;
            case Gde.CityLife.EchoPaper paper:
                Add(paper.Player, new Message(PhoneApp.Feed, new TextKey("echo.paper"), paper.Line, [], context.Tick));
                break;
            case CrimeCommitted crime:
                News(crime.Kind, context);
                break;
            case PoliceOffence { Kind: Offence.PedHit or Offence.PedKill } hit:
                News(hit.Kind == Offence.PedKill ? CrimeKind.Assault : CrimeKind.Collision, context);
                break;
        }
    }

    // town news: everyone who is there reads it, without saying who it was
    private void News(CrimeKind kind, SimContext context)
    {
        var body = new TextKey($"phone.news.{kind.ToString().ToLowerInvariant()}");
        foreach (var player in context.Players)
            if (player.Connected) Add(player.Id, new Message(PhoneApp.Feed, new TextKey("phone.from.feed"), body, [], context.Tick));
    }

    private void Add(PlayerId player, Message message)
    {
        if (!_messages.TryGetValue(player, out var list)) _messages[player] = list = [];
        list.Add(message);
        if (list.Count > Keep) list.RemoveAt(0);
        Version++;
    }

    public JsonNode Save()
    {
        var data = new JsonObject();
        foreach (var (player, list) in _messages)
            data[player.Value.ToString()] = new JsonArray(list.Select(m => (JsonNode)new JsonObject
            {
                ["app"] = (int)m.App, ["from"] = m.Sender.Id, ["body"] = m.Body.Id, ["tick"] = m.Tick, ["read"] = m.Read,
                ["args"] = new JsonArray(m.Args.Select(a => (JsonNode)a).ToArray()),
            }).ToArray());
        return data;
    }

    public void Load(JsonNode data)
    {
        _messages.Clear();
        foreach (var (player, list) in data.AsObject())
            _messages[new PlayerId(int.Parse(player))] = list.Items().Select(m => new Message(
                (PhoneApp)m["app"].Int(), new TextKey(m["from"].Text()), new TextKey(m["body"].Text()),
                m["args"].Items().Select(a => a.Text()).ToArray(), m["tick"].Long()) { Read = m["read"].Flag() }).ToList();
        Version++;
    }
}
