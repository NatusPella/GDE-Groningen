using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Environment;

namespace Gde.Services;

public sealed record QuakeStarted(double Magnitude, double Duration) : IEvent;

/// <summary>A second in: passers-by cry out. Each line is used once.</summary>
public sealed record QuakeReaction(TextKey First, TextKey Second, TextKey Third) : IEvent;

/// <summary>Parked cars go off.</summary>
public sealed record QuakeAlarms : IEvent;

/// <summary>One calm news line; the magnitude fills {m}.</summary>
public sealed record QuakeNews(TextKey Text, double Magnitude) : IEvent;

public sealed record AlgaeNews(PlayerId Player, TextKey Text) : IEvent;

public sealed record AlgaeSwimWarning(PlayerId Player, TextKey Text) : IEvent;

public readonly record struct QuakeView(bool Active, double Seconds, double Duration, double Magnitude, double Amplitude);

public readonly record struct FireworkShow(bool On, double Progress, WorldPos Where);

/// <summary>
/// Incidents of the world: a light earthquake, blue-green algae, the firework shows and the tourists.
/// The world is shared; news, warnings and tourists follow each player.
/// </summary>
public sealed class IncidentSystem(ServiceCatalog catalog, IServiceSurroundings surroundings, IReadOnlyList<Lake>? lakes = null) : ISystem
{
    private const int Barks = 6, NewsLines = 3, Reactors = 3;
    private static readonly TextKey SwimText = new("services.algae.swim"), AlgaeText = new("services.algae.news");
    private static readonly TextKey[] BarkTexts = Keys("services.quake.bark", Barks), NewsTexts = Keys("services.quake.news", NewsLines);
    private static readonly SpecialDay FlowerMarket = SpecialDay.All.First(d => d.Id == "bloemetjesmarkt");

    private struct PlayerState
    {
        public int NewsDay;
        public double WarnedAt;
    }

    private readonly IReadOnlyList<Lake> _lakes = lakes ?? [];
    private readonly List<AlgaePatch> _patches = [];
    private readonly Dictionary<PlayerId, PlayerState> _players = [];
    private int _algaeDay = -1, _mirrorDay = -1;
    private double _quakeIn = -1, _t, _duration, _magnitude;
    private bool _quake, _reacted, _alarmed, _told;

    public string Key => "services.incidents";

    public IReadOnlyList<AlgaePatch> Patches => _patches;

    public QuakeView Quake => !_quake
        ? default
        : new(true, _t, _duration, _magnitude, IncidentRules.QuakeEnvelope(_t, _duration) * IncidentRules.QuakeStrength(_magnitude));

    /// <summary>The Ontzet show, or else one from the agenda over its own town.</summary>
    public FireworkShow Fireworks
    {
        get
        {
            var (day, hour) = (surroundings.Day, surroundings.Hour);
            if (day == Calendar.OntzetDay && IncidentRules.OntzetShow(hour, out var progress)) return new(true, progress, Places.GroteMarkt);
            var events = catalog.Events;
            for (var i = 0; i < events.Count; i++)
            {
                var e = events[i];
                if (e.Kind.Id != "vuurwerk" || !AgendaRules.IsActive(e, day, hour)) continue;
                var h = hour < e.Start && e.Start > e.End ? hour + 24 : hour;
                var end = e.End < e.Start ? e.End + 24 : e.End;
                return new(true, Math.Clamp((h - e.Start) / (end - e.Start), 0, 1), e.Where);
            }
            return default;
        }
    }

    public AlgaeEffect AlgaeAt(WorldPos where)
    {
        for (var i = 0; i < _patches.Count; i++)
        {
            var p = _patches[i];
            if ((p.X - where.X) * (p.X - where.X) + (p.Y - where.Y) * (p.Y - where.Y) <= p.Radius * p.Radius) return AlgaeEffect.InAlgae;
        }
        return AlgaeEffect.None;
    }

    /// <summary>How many German tourists belong around this spot right now.</summary>
    public int TouristTarget(WorldPos near) => IncidentRules.TouristTarget(
        FlowerMarket.On(surroundings.Day), surroundings.Hour, near.DistanceTo(Places.GroteMarkt) < IncidentRules.TouristRadius + 120);

    /// <summary>Starts a quake now, for story and tests. False while one is running.</summary>
    public bool StartQuake(SimContext context)
    {
        if (_quake) return false;
        _duration = 5 + context.Random.NextDouble() * 3;
        _magnitude = Math.Round(1.6 + context.Random.NextDouble() * 1.5, 1);
        (_quake, _t, _reacted, _alarmed, _told) = (true, 0, false, false, false);
        context.Publish(new QuakeStarted(_magnitude, _duration));
        return true;
    }

    public void Tick(SimContext context)
    {
        TickQuake(context);
        TickAlgae(context);
    }

    /// <summary>
    /// One step of a guest: a quake that came with the save runs on, and the algae follow from the day.
    /// </summary>
    public void MirrorStep(double delta)
    {
        if (_quake && (_t += delta) >= _duration) _quake = false;
        if (surroundings.Day == _mirrorDay) return;
        _mirrorDay = surroundings.Day;
        _patches.Clear();
        for (var i = 0; i < _lakes.Count; i++) IncidentRules.AlgaePatches(_lakes[i], _mirrorDay, surroundings, _patches);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left && context.Find(left.Player) is not { Connected: true }) _players.Remove(left.Player);
    }

    private void TickQuake(SimContext context)
    {
        if (_quakeIn < 0 && !_quake) _quakeIn = 300 + context.Random.NextDouble() * 300;
        if (!_quake)
        {
            _quakeIn -= context.Delta;
            if (_quakeIn > 0) return;
            if (AnyoneFree(context)) StartQuake(context);
            else _quakeIn = 20;
            return;
        }
        _t += context.Delta;
        if (_t > 1 && !_reacted)
        {
            _reacted = true;
            var first = context.Random.Below(Barks);
            context.Publish(new QuakeReaction(BarkTexts[first], BarkTexts[(first + 1) % Barks], BarkTexts[(first + Reactors - 1) % Barks]));
        }
        if (_t > 1.4 && !_alarmed)
        {
            _alarmed = true;
            context.Publish(new QuakeAlarms());
        }
        if (_t > 4 && !_told)
        {
            _told = true;
            context.Publish(new QuakeNews(NewsTexts[context.Random.Below(NewsLines)], _magnitude));
        }
        if (_t < _duration) return;
        _quake = false;
        _quakeIn = 420 + context.Random.NextDouble() * 560;
    }

    private bool AnyoneFree(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var p = players[i];
            if (p.Connected && !surroundings.Busy(p.Id) && !surroundings.Indoors(p.Id)) return true;
        }
        return false;
    }

    private void TickAlgae(SimContext context)
    {
        var day = surroundings.Day;
        if (day != _algaeDay)
        {
            _algaeDay = day;
            _patches.Clear();
            for (var i = 0; i < _lakes.Count; i++) IncidentRules.AlgaePatches(_lakes[i], day, surroundings, _patches);
        }
        if (_patches.Count == 0) return;
        var now = context.Tick * Simulation.TickSeconds;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            if (!_players.TryGetValue(player.Id, out var state)) state = new PlayerState { WarnedAt = double.NegativeInfinity };
            if (state.NewsDay != day && NearPatch(player.Position, 400))
            {
                state.NewsDay = day;
                context.Publish(new AlgaeNews(player.Id, AlgaeText));
            }
            if (surroundings.Swimming(player.Id) && now - state.WarnedAt > 25 && AlgaeAt(player.Position) != AlgaeEffect.None)
            {
                state.WarnedAt = now;
                context.Publish(new AlgaeSwimWarning(player.Id, SwimText));
            }
            _players[player.Id] = state;
        }
    }

    private bool NearPatch(WorldPos where, double metres)
    {
        for (var i = 0; i < _patches.Count; i++)
        {
            var p = _patches[i];
            if ((p.X - where.X) * (p.X - where.X) + (p.Y - where.Y) * (p.Y - where.Y) < metres * metres) return true;
        }
        return false;
    }

    private static TextKey[] Keys(string prefix, int count) => [.. Enumerable.Range(0, count).Select(i => new TextKey($"{prefix}.{i}"))];

    public JsonNode Save()
    {
        var news = new JsonObject();
        foreach (var (player, state) in _players)
            if (state.NewsDay > 0) news[player.Value.ToString()] = state.NewsDay;
        var save = new JsonObject { ["quakeIn"] = _quakeIn, ["news"] = news };
        if (_quake)
            save["quake"] = new JsonObject { ["t"] = _t, ["duration"] = _duration, ["magnitude"] = _magnitude, ["reacted"] = _reacted, ["alarmed"] = _alarmed, ["told"] = _told };
        return save;
    }

    public void Load(JsonNode data)
    {
        _quakeIn = data["quakeIn"]!.GetValue<double>();
        _players.Clear();
        foreach (var (player, day) in data["news"]!.AsObject())
            _players[new PlayerId(int.Parse(player))] = new PlayerState { NewsDay = day!.GetValue<int>(), WarnedAt = double.NegativeInfinity };
        _algaeDay = -1;
        _quake = data["quake"] is not null;
        if (data["quake"] is not { } q) return;
        (_t, _duration, _magnitude) = (q["t"]!.GetValue<double>(), q["duration"]!.GetValue<double>(), q["magnitude"]!.GetValue<double>());
        (_reacted, _alarmed, _told) = (q["reacted"]!.GetValue<bool>(), q["alarmed"]!.GetValue<bool>(), q["told"]!.GetValue<bool>());
    }
}
