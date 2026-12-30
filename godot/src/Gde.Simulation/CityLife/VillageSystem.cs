using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Pedestrians;
using Gde.Progress;
using Gde.Services;
using Gde.Vehicles;

namespace Gde.CityLife;

public sealed record UseVillageCommand(PlayerId Player, string Village) : ICommand;
public sealed record BuyVillageCommand(PlayerId Player, string Village, string Item) : ICommand;
public sealed record QuizAnswerCommand(PlayerId Player, int Answer) : ICommand;
public sealed record TennisDoneCommand(PlayerId Player, int Hits) : ICommand;
/// <summary>A screen that was just built asks for what its player has done.</summary>
public sealed record AskPassportCommand(PlayerId Player) : ICommand;

public sealed record PassportState(PlayerId Player, string[] Outings, string[] Eggs, string[] Finds, string[] Seen) : IEvent;
public sealed record VillageSaid(PlayerId Player, string Village, string Speaker, string Line) : IEvent;
/// <summary>A view or a boat trip to look at; only this player's camera moves.</summary>
public sealed record OutingShown(PlayerId Player, string Village) : IEvent;
public sealed record QuizAsked(PlayerId Player, string Village, int Number, int Question, int[] Order, bool Pays) : IEvent;
public sealed record QuizEnded(PlayerId Player, string Village, int Right, int Earned) : IEvent;
public sealed record TennisStarted(PlayerId Player, string Village) : IEvent;
public sealed record TennisEnded(PlayerId Player, int Hits) : IEvent;
public sealed record OutingDone(PlayerId Player, string Village, int Count, int Total) : IEvent;
public sealed record EggFound(PlayerId Player, string Village, int Count, int Total, int Pay) : IEvent;
public sealed record VillageNotice(PlayerId Player, TextKey Text) : IEvent;

/// <summary>What the village outings read of the rest of the game.</summary>
public interface IVillageFacts
{
    /// <summary>A set of the player's progress (dorpsuitjes, dorpseierballen).</summary>
    IReadOnlyCollection<string> Set(PlayerId player, string set) => [];
    IEnumerable<string> Finds(PlayerId player) => [];
    bool SeenAgenda(PlayerId player, string id) => false;
    bool Wanted(PlayerId player) => false;
    bool OnMission(PlayerId player) => false;
    string? StreekAt(double x, double y) => null;
}

/// <summary>
/// The outings of the villages along the railway (dorpsuitjes.js) and the Ommeland passport. Every player is equal:
/// each does the outings, finds the eggs and earns the money for themselves; the host only decides.
/// </summary>
public sealed class VillageSystem(CityLifeData data, IWallet wallet, VehicleSystem? vehicles, IVillageFacts facts) : ISystem
{
    public const string Outings = "dorpsuitjes", Eggs = "dorpseierballen", Bike = "stadsfiets";
    public const int EggPay = 25, TennisPrice = 8, BoatPrice = 6, RightPay = 10, AllPay = 25, Questions = 3;
    private const double UseReach = 4.5, LeaveReach = 8, EggReach = 1.7, EggReachDriving = 2.8;
    private static readonly long LessonTicks = (long)(8 / Simulation.TickSeconds);
    private static readonly TextKey Earned = new("citylife.done.title"), Spent = new("citylife.title"),
        Police = new("citylife.blocked.police"), Mission = new("citylife.blocked.mission"), Money = new("citylife.blocked.money"),
        Far = new("citylife.blocked.far");

    private sealed class Mine
    {
        // done this run; the progress system hears it a tick later
        public readonly HashSet<string> Outings = [], Eggs = [], Seen = [];
        public string? Quiz;
        public int[] Order = [], Picked = [];
        public int Number, Right, Bells;
        public bool Pays;
        public long Lesson = -1;
        public string LessonAt = "";
        public EntityId Bike;
    }

    private readonly Dictionary<int, Mine> _players = [];

    public string Key => "citylife.villages";

    private Mine Of(PlayerId player) => _players.TryGetValue(player.Value, out var m) ? m : _players[player.Value] = new Mine();

    public bool Has(PlayerId player, string set, string village) =>
        facts.Set(player, set).Contains(village) || (set == Outings ? Of(player).Outings : Of(player).Eggs).Contains(village);

    public PassportSets SetsOf(PlayerId player)
    {
        var mine = Of(player);
        var seen = data.Villages.Where(v => v.Event is { } e && (e.Agenda ? facts.SeenAgenda(player, e.Id) : mine.Seen.Contains(e.Id)))
            .Select(v => v.Event!.Id).ToHashSet();
        return new PassportSets(data.Villages.Select(v => v.Name).Where(n => Has(player, Outings, n)).ToHashSet(),
            data.Villages.Select(v => v.Name).Where(n => Has(player, Eggs, n)).ToHashSet(), facts.Finds(player).ToHashSet(), seen);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case UseVillageCommand c: Use(c.Player, c.Village, context); break;
            case BuyVillageCommand c: Buy(c.Player, c.Village, c.Item, context); break;
            case QuizAnswerCommand c: Answer(c.Player, c.Answer, context); break;
            case TennisDoneCommand c: Lesson(c.Player, c.Hits, context); break;
            case AskPassportCommand c: Publish(c.Player, context); break;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case UniqueFound u when u.Set is Outings or Eggs: Publish(u.Player, context); break;
            case RegionFound f: Publish(f.Player, context); break;
            case CityEventVisited v: Publish(v.Player, context); break;
            case PlayerJoined j: Publish(j.Player, context); break;
            case PlayerLeft left when _players.TryGetValue(left.Player.Value, out var mine):
                mine.Quiz = null;
                mine.Lesson = -1;
                break;
        }
    }

    public void Tick(SimContext context)
    {
        if (context.Tick % 6 != 0) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            SeeStreekDay(player, context);
            var reach = vehicles?.VehicleOf(player.Id) is null ? EggReach : EggReachDriving;
            foreach (var village in data.Villages)
            {
                if (!data.Spots.TryGetValue(village.Name, out var spots)) continue;
                double dx = spots.Egg.X - player.Position.X, dy = spots.Egg.Y - player.Position.Y;
                if (dx * dx + dy * dy > reach * reach || Has(player.Id, Eggs, village.Name)) continue;
                Of(player.Id).Eggs.Add(village.Name);
                context.Publish(new UniqueFound(player.Id, Eggs, village.Name));
                wallet.Earn(player.Id, EggPay, Earned, context);
                context.Publish(new HealPlayer(player.Id, 100));
                context.Publish(new EggFound(player.Id, village.Name, Count(player.Id, Eggs), data.Villages.Length, EggPay));
            }
        }
    }

    // who is in the streek on the day of its summer event has seen it
    private void SeeStreekDay(Player player, SimContext context)
    {
        if (context.Clock is not { } clock) return;
        foreach (var day in data.Regio)
        {
            if (day.Day != clock.Day || facts.StreekAt(player.Position.X, player.Position.Y) != day.Streek) continue;
            if (Of(player.Id).Seen.Add(day.Id)) Publish(player.Id, context);
        }
    }

    private int Count(PlayerId player, string set) => data.Villages.Count(v => Has(player, set, v.Name));

    private void Publish(PlayerId player, SimContext context)
    {
        var sets = SetsOf(player);
        context.Publish(new PassportState(player, [.. sets.Outings], [.. sets.Eggs], [.. sets.Finds], [.. sets.Seen]));
    }

    private void Done(PlayerId player, string village, SimContext context)
    {
        if (Has(player, Outings, village)) return;
        Of(player).Outings.Add(village);
        context.Publish(new UniqueFound(player, Outings, village));
        context.Publish(new OutingDone(player, village, Count(player, Outings), data.Villages.Length));
    }

    private void Say(PlayerId player, VillageDef village, OutingDef outing, string line, SimContext context)
    {
        if (outing.Speaker is { } who && outing.Lines.TryGetValue(line, out var text))
            context.Publish(new VillageSaid(player, village.Name, who, text.Id));
    }

    /// <summary>The player at the use spot, on foot and free to do something; otherwise they are told why not.</summary>
    private bool At(PlayerId player, VillageDef village, bool special, SimContext context)
    {
        if (context.Find(player) is not { } who || !data.Spots.ContainsKey(village.Name)) return false;
        var why = facts.Wanted(player) ? Police : facts.OnMission(player) ? Mission
            : vehicles?.VehicleOf(player) is not null || who.Position.DistanceTo(data.UseSpot(village.Name, special) with { Height = who.Position.Height }) > UseReach ? Far
            : (TextKey?)null;
        if (why is { } key) context.Publish(new VillageNotice(player, key));
        return why is null;
    }

    private bool Pay(PlayerId player, int price, SimContext context)
    {
        if (!wallet.TrySpend(player, price, Spent, context))
        {
            context.Publish(new VillageNotice(player, Money));
            return false;
        }
        context.Publish(new StatRecorded(player, "purchases"));
        context.Publish(new StatRecorded(player, "spent", price));
        return true;
    }

    private void Use(PlayerId player, string name, SimContext context)
    {
        if (data.Village(name) is not { } village || !At(player, village, true, context)) return;
        var outing = village.Special;
        var mine = Of(player);
        switch (outing.Kind)
        {
            case OutingKind.Quiz:
                // the screen was closed halfway: the same question again
                if (mine.Quiz == name)
                {
                    Ask(player, mine, context);
                    return;
                }
                (mine.Quiz, mine.Number, mine.Right, mine.Pays) = (name, 0, 0, !Has(player, Outings, name));
                var pool = Enumerable.Range(0, data.Quiz.Length).ToList();
                mine.Picked = new int[Math.Min(Questions, pool.Count)];
                for (var i = 0; i < mine.Picked.Length; i++)
                {
                    var at = context.Random.Below(pool.Count);
                    mine.Picked[i] = pool[at];
                    pool.RemoveAt(at);
                }
                Say(player, village, outing, "start", context);
                Ask(player, mine, context);
                break;
            case OutingKind.Tennis:
                if (mine.Lesson >= 0 || !Pay(player, TennisPrice, context)) return;
                (mine.Lesson, mine.LessonAt) = (context.Tick, name);
                Say(player, village, outing, "start", context);
                context.Publish(new TennisStarted(player, name));
                break;
            case OutingKind.Boat:
                if (!Pay(player, BoatPrice, context)) return;
                context.Publish(new HealPlayer(player, 20));
                context.Publish(new OutingShown(player, name));
                Done(player, name, context);
                break;
            case OutingKind.Bell:
                Say(player, village, outing, ++mine.Bells >= 3 ? "more" : "first", context);
                context.Publish(new OutingShown(player, name));
                Done(player, name, context);
                break;
            default:
                context.Publish(new OutingShown(player, name));
                Done(player, name, context);
                break;
        }
    }

    private void Ask(PlayerId player, Mine mine, SimContext context)
    {
        var question = mine.Picked[mine.Number];
        mine.Order = [.. Enumerable.Range(0, data.Quiz[question].Answers.Length)];
        for (var i = mine.Order.Length - 1; i > 0; i--)
        {
            var j = context.Random.Below(i + 1);
            (mine.Order[i], mine.Order[j]) = (mine.Order[j], mine.Order[i]);
        }
        context.Publish(new QuizAsked(player, mine.Quiz!, mine.Number, question, mine.Order, mine.Pays));
    }

    // the answer is the place on the screen; the right one is answer 0 of the data
    private void Answer(PlayerId player, int answer, SimContext context)
    {
        var mine = Of(player);
        if (mine.Quiz is not { } name || data.Village(name) is not { } village) return;
        if (context.Find(player) is not { } who || who.Position.DistanceTo(data.UseSpot(name, true) with { Height = who.Position.Height }) > LeaveReach)
        {
            mine.Quiz = null;
            return;
        }
        if (answer < 0 || answer >= mine.Order.Length) return;
        var right = mine.Order[answer] == 0;
        if (right)
        {
            mine.Right++;
            if (mine.Pays) wallet.Earn(player, RightPay, Earned, context);
        }
        Say(player, village, village.Special, right ? "right" : "wrong", context);
        if (++mine.Number < mine.Picked.Length)
        {
            Ask(player, mine, context);
            return;
        }
        var all = mine.Right == mine.Picked.Length;
        if (all)
        {
            if (mine.Pays) wallet.Earn(player, AllPay, Earned, context);
            Say(player, village, village.Special, "all", context);
        }
        context.Publish(new QuizEnded(player, name, mine.Right, mine.Pays ? mine.Right * RightPay + (all ? AllPay : 0) : 0));
        mine.Quiz = null;
        Done(player, name, context);
    }

    private void Lesson(PlayerId player, int hits, SimContext context)
    {
        var mine = Of(player);
        // walked away from the machine
        if (hits < 0)
        {
            mine.Lesson = -1;
            return;
        }
        // six balls take longer than this, so an earlier report is not a lesson
        if (mine.Lesson < 0 || context.Tick - mine.Lesson < LessonTicks || data.Village(mine.LessonAt) is not { } village) return;
        mine.Lesson = -1;
        hits = Math.Clamp(hits, 0, TennisLesson.Balls);
        var good = hits >= TennisLesson.Good;
        context.Publish(new HealPlayer(player, good ? 100 : 30));
        Say(player, village, village.Special, good ? "good" : "bad", context);
        context.Publish(new TennisEnded(player, hits));
        Done(player, village.Name, context);
    }

    private void Buy(PlayerId player, string name, string id, SimContext context)
    {
        if (data.Village(name) is not { } village || data.Item(village.Amenity.Kind, id) is not { } item) return;
        if (!At(player, village, false, context) || !Pay(player, item.Price, context)) return;
        if (village.Amenity.Kind == OutingKind.Bikes)
        {
            Rent(player, village, context);
            return;
        }
        if (item.Health > 0) context.Publish(new HealPlayer(player, item.Health));
        if (item.Armor > 0) context.Publish(new ArmorBought(player, item.Armor));
        if (village.Amenity.Kind == OutingKind.Cafe) context.Publish(new UniqueFound(player, "horeca", village.Amenity.Plain));
        Say(player, village, village.Amenity, "1", context);
    }

    private void Rent(PlayerId player, VillageDef village, SimContext context)
    {
        if (vehicles is null) return;
        var mine = Of(player);
        if (vehicles.Find(mine.Bike) is { Driver: null }) vehicles.Remove(mine.Bike);
        var at = data.Spots[village.Name].Amenity;
        var spot = at.At(2.4, 1.6);
        mine.Bike = vehicles.Spawn(Bike, spot.X, spot.Y, at.Angle + Math.PI / 2, lent: true).Id;
    }

    public void Reset() => _players.Clear();

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, mine) in _players.OrderBy(p => p.Key))
            if (mine.Seen.Count > 0)
                players[id.ToString()] = new JsonArray([.. mine.Seen.Order(StringComparer.Ordinal).Select(s => (JsonNode)s)]);
        return new JsonObject { ["seen"] = players };
    }

    public void Load(JsonNode saved)
    {
        _players.Clear();
        foreach (var (id, seen) in saved["seen"]?.AsObject() ?? [])
        {
            var mine = Of(new PlayerId(int.Parse(id)));
            foreach (var s in seen!.AsArray()) mine.Seen.Add(s!.GetValue<string>());
        }
    }
}
