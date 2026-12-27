using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Terrain;

namespace Gde.Combat;

/// <summary>Ask everybody in the field for a round; any player may.</summary>
public sealed record ArenaStartCommand(PlayerId Player) : ICommand;
public sealed record ArenaAnswerCommand(PlayerId Player, bool Join) : ICommand;

public sealed record ArenaInvited(PlayerId Player, PlayerId By, double Seconds) : IEvent;
public sealed record ArenaNotice(PlayerId Player, TextKey Text, string[] Args) : IEvent;

public enum ArenaPhase { Idle, Inviting, Playing, Over }

public sealed record ArenaMember(int Player, int Team, int Points = 0, double DownUntil = 0);

/// <summary>The round as everybody sees it; <see cref="Zones"/> holds the team that owns each zone, or -1.</summary>
public sealed record ArenaRound(ArenaPhase Phase, double Left, int[] Score, int[] Zones, double[] Held, ArenaMember[] Members, int Winner = -1);

/// <summary>
/// The PvP arena of game/js/pvparena.js: two teams fight over three zones on a field in the Stadspark, with the real
/// weapons. Only players out of passive mode who stand in the field and say yes take part; going down costs nothing.
/// </summary>
public sealed class ArenaSystem(IWallet wallet, Func<PlayerId, bool> ready) : ISystem
{
    public const int MaxPlayers = 8, ZoneCount = 3;
    public const double Radius = 34, Margin = 4, Near = 14, RoundSeconds = 150, InviteSeconds = 10, ResultSeconds = 8;
    private const double PointSeconds = 2, RespawnSeconds = 3;
    private const int HitPoints = 1, DownPoints = 5;
    public const long Reward = 40, WinBonus = 15;

    private static readonly (double U, double V, double R)[] Zones = [(0, 0, 7), (-20, 0, 6), (20, 0, 6)];
    private static readonly (double U, double V)[][] Spawns =
        [[(-5, -26), (5, -26), (-12, -23), (12, -23)], [(-5, 26), (5, 26), (-12, 23), (12, 23)]];

    /// <summary>The open field in the north of the Stadspark.</summary>
    public static readonly WorldPos Field = FieldPlace();

    private static WorldPos FieldPlace()
    {
        var p = FuelStations.ToWorld(53.2062, 6.5468);
        return new WorldPos(p.X + 7.1, p.Y + 7.0);
    }

    public static (double X, double Y, double Radius) Zone(int index) => (Field.X + Zones[index].U, Field.Y + Zones[index].V, Zones[index].R);

    private ArenaRound? _round;
    private readonly List<int> _asked = [];

    public string Key => "combat.arena";

    /// <summary>Null when nothing goes on.</summary>
    public ArenaRound? Round => _round;

    public bool IsAsked(PlayerId player) => _round is { Phase: ArenaPhase.Inviting } && _asked.Contains(player.Value);

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case ArenaStartCommand start: Invite(start.Player, context); break;
            case ArenaAnswerCommand answer when IsAsked(answer.Player):
                _asked.Remove(answer.Player.Value);
                if (answer.Join && Fits(answer.Player, context) && _round!.Members.Length < MaxPlayers)
                    _round = _round with { Members = [.. _round.Members, new ArenaMember(answer.Player.Value, 0)] };
                if (_asked.Count == 0) Begin(context);
                break;
        }
    }

    private bool Fits(PlayerId player, SimContext context) =>
        context.Find(player) is { Connected: true } p && p.Position.DistanceTo(Field) <= Radius + Margin && ready(player);

    private void Invite(PlayerId by, SimContext context)
    {
        if (_round is { Phase: ArenaPhase.Inviting or ArenaPhase.Playing }) return;
        if (!Fits(by, context)) { Tell(context, by, "arena.refused"); return; }
        var others = context.Players.Where(p => p.Id != by && Fits(p.Id, context)).Select(p => p.Id).ToList();
        if (others.Count == 0) { Tell(context, by, "arena.min"); return; }
        _asked.Clear();
        _round = new ArenaRound(ArenaPhase.Inviting, InviteSeconds, [0, 0], [-1, -1, -1], [0, 0], [new ArenaMember(by.Value, 0)]);
        foreach (var id in others)
        {
            _asked.Add(id.Value);
            context.Publish(new ArenaInvited(id, by, InviteSeconds));
        }
    }

    private void Begin(SimContext context)
    {
        _asked.Clear();
        var members = _round!.Members.Where(m => Fits(new PlayerId(m.Player), context)).OrderBy(m => m.Player)
            .Select((m, i) => m with { Team = i % 2 }).ToArray();
        if (members.Length < 2)
        {
            foreach (var m in _round.Members) Tell(context, new PlayerId(m.Player), "arena.min");
            _round = null;
            return;
        }
        _round = _round with { Phase = ArenaPhase.Playing, Left = RoundSeconds, Members = members };
        foreach (var m in members) Tell(context, new PlayerId(m.Player), "arena.begin", "arena.team." + m.Team);
    }

    public void Tick(SimContext context)
    {
        if (_round is not { } round) return;
        var left = round.Left - context.Delta;
        switch (round.Phase)
        {
            case ArenaPhase.Inviting:
                _round = round with { Left = left };
                if (left <= 0) Begin(context);
                break;
            case ArenaPhase.Playing:
                Play(context, left);
                break;
            default:
                _round = left <= 0 ? null : round with { Left = left };
                break;
        }
    }

    private void Play(SimContext context, double left)
    {
        var round = _round!;
        var now = RoundSeconds - left;
        for (var z = 0; z < ZoneCount; z++)
        {
            var (x, y, r) = Zone(z);
            Span<int> inside = [0, 0];
            foreach (var m in round.Members)
                if (m.DownUntil <= now && context.Find(new PlayerId(m.Player)) is { Connected: true } p
                    && Math.Abs(p.Position.X - x) <= r && Math.Abs(p.Position.Y - y) <= r && p.Position.DistanceTo(new WorldPos(x, y, p.Position.Height)) <= r)
                    inside[m.Team]++;
            if (inside[0] != inside[1]) round.Zones[z] = inside[0] > inside[1] ? 0 : 1;
            if (round.Zones[z] is not (>= 0 and var owner)) continue;
            round.Held[owner] += context.Delta;
            for (; round.Held[owner] >= PointSeconds; round.Held[owner] -= PointSeconds) round.Score[owner]++;
        }
        _round = round with { Left = left };
        if (left <= 0) End(context);
    }

    private void End(SimContext context)
    {
        var round = _round!;
        var winner = round.Score[0] != round.Score[1] ? round.Score[0] > round.Score[1] ? 0 : 1 : -1;
        foreach (var m in round.Members)
        {
            var id = new PlayerId(m.Player);
            var pay = Reward + (winner == m.Team ? WinBonus : 0);
            wallet.Earn(id, pay, new TextKey("arena.money"), context);
            Tell(context, id, winner < 0 ? "arena.draw" : "arena.won", winner < 0 ? "" : "arena.team." + winner, round.Score[0].ToString(), round.Score[1].ToString());
        }
        _round = round with { Phase = ArenaPhase.Over, Left = ResultSeconds, Winner = winner };
    }

    public void On(IEvent happened, SimContext context)
    {
        if (_round is not { } round) return;
        switch (happened)
        {
            case PlayerHurt { By: { } by, Amount: > 0 } hurt when round.Phase == ArenaPhase.Playing && Opponents(by, hurt.Player):
                Score(by, HitPoints);
                break;
            case PlayerKnockedDown { ByPlayer: { } by } down when round.Phase == ArenaPhase.Playing && Opponents(by, down.Player):
                Score(by, DownPoints);
                var index = Index(down.Player);
                var member = round.Members[index];
                round.Members[index] = member with { DownUntil = RoundSeconds - round.Left + RespawnSeconds };
                var (u, v) = Spawns[member.Team][index / 2 % Spawns[member.Team].Length];
                context.Publish(new PlayerRevived(down.Player, new WorldPos(Field.X + u, Field.Y + v, context.Find(down.Player)?.Position.Height ?? 0), true));
                break;
            case PlayerLeft gone:
                _asked.Remove(gone.Player.Value);
                if (Index(gone.Player) < 0) break;
                _round = round with { Members = [.. round.Members.Where(m => m.Player != gone.Player.Value)] };
                if (round.Phase == ArenaPhase.Playing && _round.Members.Length < 2) End(context);
                break;
        }
    }

    private int Index(PlayerId player) => Array.FindIndex(_round!.Members, m => m.Player == player.Value);

    private bool Opponents(PlayerId a, PlayerId b) =>
        Index(a) is >= 0 and var i && Index(b) is >= 0 and var j && _round!.Members[i].Team != _round.Members[j].Team;

    private void Score(PlayerId player, int points)
    {
        var index = Index(player);
        _round!.Members[index] = _round.Members[index] with { Points = _round.Members[index].Points + points };
    }

    private static void Tell(SimContext context, PlayerId player, string key, params string[] args) =>
        context.Publish(new ArenaNotice(player, new TextKey(key), args));

    public void Reset()
    {
        _round = null;
        _asked.Clear();
    }

    public JsonNode? Save() => _round is null ? null : JsonSerializer.SerializeToNode(new Saved(_round, [.. _asked]));

    public void Load(JsonNode data)
    {
        try
        {
            var saved = data.Deserialize<Saved>();
            if (saved?.Round is not { Score.Length: 2, Held.Length: 2, Zones.Length: ZoneCount, Members: not null }) return;
            _round = saved.Round;
            _asked.AddRange(saved.Asked ?? []);
        }
        catch (JsonException) { }
    }

    private sealed record Saved(ArenaRound Round, int[] Asked);
}
