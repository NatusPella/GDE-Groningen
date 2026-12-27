using System.Text.Json;
using Gde.Core;
using Gde.Environment;
using Gde.Pedestrians;

namespace Gde.CityLife;

/// <summary>
/// One thing the world remembers about a player (game/js/worldecho.js): a finished story step or a career level,
/// until the story is past <see cref="Until"/>.
/// </summary>
public sealed record Echo(string Id, string? After, string? Until, string? Job, int Level, int Lines, bool News);

public sealed record EchoData(double Gap, double Reach, double PedCooldown, int Fame, int FameMin, Echo[] Echoes)
{
    public static EchoData Parse(string json) =>
        JsonSerializer.Deserialize<EchoData>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
}

/// <summary>A passer-by knows this player: <see cref="Line"/> holds {naam}, filled in on the player's own screen.</summary>
public sealed record Recognised(PlayerId Player, EntityId Walker, TextKey Line) : IEvent;

/// <summary>What this player did is on the radio.</summary>
public sealed record EchoNews(PlayerId Player, TextKey Line) : IEvent;

/// <summary>The same in the neighbourhood paper, the next morning.</summary>
public sealed record EchoPaper(PlayerId Player, TextKey Line) : IEvent;

/// <summary>
/// The world knows you (game/js/livingworld.js): every player is recognised after their own story and careers, by
/// the walkers around them. Nothing is saved: what was done before the session began is no news, as in the game.
/// </summary>
public sealed class RecognitionSystem(EchoData data, Func<PlayerId, string, bool> done, Func<PlayerId, string, int> level,
    Func<Span<PedestrianView>, long, int> walkers, Func<PlayerId, bool> quiet) : ISystem
{
    private const int ScanEvery = 30, RefreshEvery = 150, Recent = 6, PaperMax = 2;
    private const double MinDistance = 2.5, MaxSpeed = 7, ShoutBase = 0.12, ShoutStep = 0.04, ShoutCeiling = 0.5;

    private sealed class Person
    {
        public readonly List<Echo> Active = [];
        public readonly HashSet<string> Known = [];
        public readonly Queue<string> Said = new();
        public readonly List<TextKey> Paper = [];
        public bool Primed;
        public double LastAt = -1e9;
        public WorldPos Was;
        public long WasAt = -1;
    }

    private readonly Dictionary<PlayerId, Person> _people = [];
    private readonly Dictionary<long, double> _walkerAt = [];
    private readonly PedestrianView[] _around = new PedestrianView[320];
    private readonly List<TextKey> _lines = [];

    public string Key => "citylife.recognition";

    public IReadOnlyList<string> Active(PlayerId player) =>
        _people.TryGetValue(player, out var p) ? [.. p.Active.Select(e => e.Id)] : [];

    /// <summary>The chance per scan that somebody shouts: more done, more often, up to a ceiling.</summary>
    public static double Chance(int echoes) => echoes <= 0 ? 0 : Math.Min(ShoutCeiling, ShoutBase + ShoutStep * echoes);

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            if (!_people.TryGetValue(player.Id, out var person)) _people[player.Id] = person = new Person();
            if (!person.Primed || (context.Tick + i * 7) % RefreshEvery == 0) Refresh(player.Id, person, context);
            if ((context.Tick + i * 7) % ScanEvery == 0) Scan(player, person, context);
        }
    }

    private void Refresh(PlayerId player, Person person, SimContext context)
    {
        person.Active.Clear();
        foreach (var echo in data.Echoes)
        {
            var on = echo.Job is { } job ? level(player, job) >= echo.Level : echo.After is { } after && done(player, after);
            if (!on || echo.Until is { } until && done(player, until)) continue;
            person.Active.Add(echo);
            if (!person.Known.Add(echo.Id) || !person.Primed || !echo.News) continue;
            var line = new TextKey($"echo.{echo.Id}.news");
            context.Publish(new EchoNews(player, line));
            person.Paper.Add(line);
        }
        person.Primed = true;
    }

    private void Scan(Player player, Person person, SimContext context)
    {
        var seconds = context.Tick * Simulation.TickSeconds;
        var speed = person.WasAt < 0 ? 0 : person.Was.DistanceTo(player.Position) / ((context.Tick - person.WasAt) * Simulation.TickSeconds);
        (person.Was, person.WasAt) = (player.Position, context.Tick);
        if (person.Active.Count == 0 || seconds - person.LastAt < data.Gap || speed > MaxSpeed || quiet(player.Id)) return;
        if (context.Random.NextDouble() > Chance(person.Active.Count)) return;
        var count = walkers(_around, context.Tick);
        for (var i = 0; i < count; i++)
        {
            var walker = _around[i];
            if (walker.Mood is not (Mood.Walk or Mood.Stand) || walker.Role == Role.Vignette || walker.Line is not null) continue;
            var (dx, dy) = (walker.X - player.Position.X, walker.Y - player.Position.Y);
            var square = dx * dx + dy * dy;
            if (square < MinDistance * MinDistance || square > data.Reach * data.Reach) continue;
            if (_walkerAt.TryGetValue(walker.Id.Value, out var at) && seconds - at < data.PedCooldown) continue;
            if (_walkerAt.Count > 200) _walkerAt.Clear();
            _walkerAt[walker.Id.Value] = seconds;
            person.LastAt = seconds;
            context.Publish(new Recognised(player.Id, walker.Id, Pick(person, context)));
            return;
        }
    }

    // mostly about what was done last (the newest weigh most), sometimes general; never one that just sounded
    private TextKey Pick(Person person, SimContext context)
    {
        _lines.Clear();
        var active = person.Active;
        for (var i = 0; i < active.Count; i++)
        {
            var weight = 1 + Math.Max(0, 3 - (active.Count - 1 - i));
            for (var line = 0; line < active[i].Lines; line++)
                for (var k = 0; k < weight; k++) _lines.Add(new TextKey($"echo.{active[i].Id}.{line}"));
        }
        if (active.Count >= data.FameMin)
            for (var line = 0; line < data.Fame; line++) _lines.Add(new TextKey($"echo.fame.{line}"));
        if (_lines.Exists(l => !person.Said.Contains(l.Id))) _lines.RemoveAll(l => person.Said.Contains(l.Id));
        var picked = _lines[context.Random.Below(_lines.Count)];
        person.Said.Enqueue(picked.Id);
        while (person.Said.Count > Recent) person.Said.Dequeue();
        return picked;
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case DayChanged:
                foreach (var (player, person) in _people)
                {
                    foreach (var line in person.Paper.TakeLast(PaperMax)) context.Publish(new EchoPaper(player, line));
                    person.Paper.Clear();
                }
                break;
            case PlayerLeft left:
                _people.Remove(left.Player);
                break;
        }
    }

    public void Reset()
    {
        _people.Clear();
        _walkerAt.Clear();
    }
}
