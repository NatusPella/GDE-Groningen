using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Police;
using Gde.Story;
using Gde.Ui;

namespace Gde.Game.Phone;

/// <summary>The apps on the phone (phoneapp.js); the names are text keys phone.app.*.</summary>
public enum PhoneApp { Message, Feed, Bank, Call }

/// <summary>Publish this to put a message on a player's phone. Args are literals or text keys.</summary>
public sealed record PhoneMessage(PlayerId Player, PhoneApp App, TextKey Sender, TextKey Body, params string[] Args) : IEvent;

public sealed record ReadThread(PlayerId Player, TextKey Sender) : ICommand;

public sealed record Message(PhoneApp App, TextKey Sender, TextKey Body, string[] Args, long Tick)
{
    public bool Read { get; set; }

    /// <summary>The same message, also as a new object: a guest loads the phone of the host again and again.</summary>
    public bool SameAs(Message? other) => other is not null && App == other.App && Sender == other.Sender && Body == other.Body
        && Tick == other.Tick && Args.AsSpan().SequenceEqual(other.Args);
}

/// <summary>Messages per player, newest last, saved. Money and crimes show up as Knipbank and Kiekdoar messages.</summary>
public sealed class PhoneSystem : ISystem
{
    public const int Keep = 60;

    private readonly Dictionary<PlayerId, List<Message>> _messages = [];
    // the residents whose number a player has
    private readonly Dictionary<PlayerId, SortedSet<int>> _contacts = [];
    private static readonly IReadOnlyCollection<int> NoContacts = [];
    private const string ContactsKey = "contacts";

    public IReadOnlyCollection<int> Contacts(PlayerId player) => _contacts.TryGetValue(player, out var own) ? own : NoContacts;

    public string Key => "phone";

    /// <summary>Whether the player is in the middle of something; free-play messages wait then.</summary>
    public Func<PlayerId, bool>? Busy { get; set; }

    private readonly Dictionary<PlayerId, FreeplayQueue<Message>> _waiting = [];
    private readonly List<Message> _release = [];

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

    public void Tick(SimContext context)
    {
        var now = context.Tick * Simulation.TickSeconds;
        foreach (var (player, queue) in _waiting)
        {
            if (queue.Count == 0) continue;
            _release.Clear();
            queue.Step(Simulation.TickSeconds, now, Busy?.Invoke(player) ?? false, _release);
            foreach (var message in _release) Add(player, message with { Tick = context.Tick });
        }
    }

    private void Free(PlayerId player, Message message, SimContext context)
    {
        if (!_waiting.TryGetValue(player, out var queue)) _waiting[player] = queue = new();
        if (queue.Offer(message, context.Tick * Simulation.TickSeconds) is { } dropped) Add(player, dropped);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case Gde.Pedestrians.ContactGiven given:
                if (!_contacts.TryGetValue(given.Player, out var numbers)) _contacts[given.Player] = numbers = [];
                if (numbers.Add(given.Resident))
                    Add(given.Player, new Message(PhoneApp.Message, new TextKey($"acq.name.{given.Resident}"), new TextKey("acq.phone.added"), [], context.Tick));
                break;
            case Gde.Pedestrians.NoteOnMat note:
                Add(note.Player, new Message(PhoneApp.Message, new TextKey($"acq.name.{note.Resident}"), new TextKey($"acq.note.{note.Which}"), [], context.Tick));
                break;
            case PhoneMessage m:
                Free(m.Player, new Message(m.App, m.Sender, m.Body, m.Args, context.Tick), context);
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
                Free(paper.Player, new Message(PhoneApp.Feed, new TextKey("echo.paper"), paper.Line, [], context.Tick), context);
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
        var contacts = new JsonObject();
        foreach (var (player, numbers) in _contacts) contacts[player.Value.ToString()] = new JsonArray(numbers.Select(n => (JsonNode)n).ToArray());
        data[ContactsKey] = contacts;
        return data;
    }

    public void Load(JsonNode data)
    {
        _messages.Clear();
        _contacts.Clear();
        if (data[ContactsKey] is JsonObject known)
            foreach (var (player, numbers) in known)
                _contacts[new PlayerId(int.Parse(player))] = new SortedSet<int>(numbers!.Items().Select(n => n.Int()));
        foreach (var (player, list) in data.AsObject().Where(p => p.Key != ContactsKey))
            _messages[new PlayerId(int.Parse(player))] = list.Items().Select(m => new Message(
                (PhoneApp)m["app"].Int(), new TextKey(m["from"].Text()), new TextKey(m["body"].Text()),
                m["args"].Items().Select(a => a.Text()).ToArray(), m["tick"].Long()) { Read = m["read"].Flag() }).ToList();
        Version++;
    }
}
