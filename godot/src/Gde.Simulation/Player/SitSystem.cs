using Gde.Combat;
using Gde.Core;

namespace Gde.Economy;

// Sitting on a bench, chair or sofa (game/js/sitspots.js, sitactions.js). Multiplayer: every player sits for
// themselves, one player to a seat; the others see it through the posture. Passing time while sitting is the
// group's time skip, not a right of anyone. Not saved: a loaded game starts standing.

public sealed record SitCommand(PlayerId Player, double X, double Y) : ICommand;
public sealed record StandCommand(PlayerId Player) : ICommand;

public sealed record SatDown(PlayerId Player, double X, double Y) : IEvent;
public sealed record StoodUp(PlayerId Player) : IEvent;

public sealed class SitSystem : ISystem
{
    public const double Reach = 1.7, Slack = 0.6, Away = 2.5, Taken = 0.5, HealTo = 50;
    public const int HurtBlockSeconds = 8;

    private sealed class Sitter
    {
        public double X, Y, LastHealth = 100;
        public long HurtAt = long.MinValue / 2;
        public bool Sitting;
    }

    private readonly Dictionary<PlayerId, Sitter> _players = [];

    public string Key => "living.sit";

    public Func<PlayerId, double> Health { get; set; } = static _ => 100;
    public Func<PlayerId, int> Stars { get; set; } = static _ => 0;

    public bool IsSitting(PlayerId player) => _players.GetValueOrDefault(player) is { Sitting: true };

    private Sitter Get(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var s)) _players[player] = s = new Sitter { LastHealth = Health(player) };
        return s;
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is StandCommand stand) Stand(stand.Player, context);
        else if (command is SitCommand c) Sit(c, context);
    }

    private void Sit(SitCommand c, SimContext context)
    {
        if (context.Find(c.Player) is not { } who || !double.IsFinite(c.X) || !double.IsFinite(c.Y) || Far(who, c.X, c.Y, Reach + Slack)) return;
        var me = Get(c.Player);
        if (Stars(c.Player) > 0 || context.Tick - me.HurtAt < HurtBlockSeconds / Simulation.TickSeconds)
        {
            context.Publish(new Refused(c.Player, new TextKey("living.no.sitNow")));
            return;
        }
        foreach (var (other, s) in _players)
            if (other != c.Player && s.Sitting && (s.X - c.X) * (s.X - c.X) + (s.Y - c.Y) * (s.Y - c.Y) < Taken * Taken)
            {
                context.Publish(new Refused(c.Player, new TextKey("living.no.seatTaken")));
                return;
            }
        (me.X, me.Y, me.Sitting) = (c.X, c.Y, true);
        context.Publish(new SatDown(c.Player, c.X, c.Y));
    }

    private static bool Far(Core.Player who, double x, double y, double reach) =>
        (who.Position.X - x) * (who.Position.X - x) + (who.Position.Y - y) * (who.Position.Y - y) > reach * reach;

    private void Stand(PlayerId player, SimContext context)
    {
        if (_players.GetValueOrDefault(player) is not { Sitting: true } s) return;
        s.Sitting = false;
        context.Publish(new StoodUp(player));
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) _players.Remove(left.Player);
    }

    public void Tick(SimContext context)
    {
        // once a second: the pain check, the rest and whether somebody was moved away
        if (context.Tick % 30 != 0) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            var s = Get(player.Id);
            var health = Health(player.Id);
            var hurt = health < s.LastHealth;
            if (hurt) s.HurtAt = context.Tick;
            s.LastHealth = health;
            if (!s.Sitting) continue;
            if (hurt || !player.Connected || Far(player, s.X, s.Y, Away)) Stand(player.Id, context);
            else if (health < HealTo) context.Publish(new HealPlayer(player.Id, 1));
        }
    }
}
