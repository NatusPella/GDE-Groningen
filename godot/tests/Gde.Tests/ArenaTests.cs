using Gde.Combat;
using Gde.Core;
using Gde.Economy;

namespace Gde.Tests;

/// <summary>A round in the PvP arena, without the rest of the game.</summary>
public static class ArenaTests
{
    private sealed class Till : IWallet
    {
        public readonly Dictionary<PlayerId, long> Money = [];
        public long Balance(PlayerId player) => Money.GetValueOrDefault(player);
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => false;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money[player] = Balance(player) + amount;
    }

    [Test]
    public static void ArenaRound_InviteZonesKnockDownAndPay()
    {
        var till = new Till();
        var passive = new HashSet<PlayerId>();
        var simulation = new Simulation();
        var arena = new ArenaSystem(till, p => !passive.Contains(p));
        simulation.Add(arena);
        var (one, two) = (new PlayerId(1), new PlayerId(2));
        var (x, y, _) = ArenaSystem.Zone(0);
        foreach (var id in (PlayerId[])[one, two]) simulation.Join(id, "s" + id.Value).Position = new WorldPos(x, y, 0);

        passive.Add(two);
        Run(new ArenaStartCommand(one), 1);
        Check.That(arena.Round is null, "a passive player was invited");
        passive.Clear();
        Run(new ArenaStartCommand(one), 1);
        Check.That(arena.IsAsked(two) && !arena.IsAsked(one), "no question for the other");
        Run(new ArenaAnswerCommand(two, true), 1);
        Check.That(arena.Round is { Phase: ArenaPhase.Playing, Members.Length: 2 }, "the round did not begin");

        // both in the middle: nobody takes it; alone there it counts
        simulation.Find(two)!.Position = new WorldPos(x, y + 30, 0);
        for (var i = 0; i < 150; i++) simulation.Step();
        Check.That(arena.Round!.Zones[0] == 0 && arena.Round.Score[0] >= 2, "the zone gave no points");

        simulation.Publish(new PlayerKnockedDown(two, DamageKind.Melee, one, true));
        simulation.Step();
        Check.That(arena.Round!.Members.Single(m => m.Player == 1).Points == 5, "no points for going down");
        simulation.Step();
        Check.That(simulation.LastEvents.OfType<PlayerRevived>().Any(r => r.Player == two && r.Move), "not back with the team");

        var copy = new ArenaSystem(till, _ => true);
        copy.Load(arena.Save()!);
        Check.That(copy.Round is { Phase: ArenaPhase.Playing, Members.Length: 2 }, "a guest does not see the round");

        for (var i = 0; i < 30 * 155; i++) simulation.Step();
        Check.That(arena.Round is { Phase: ArenaPhase.Over, Winner: 0 } || arena.Round is null, "no winner");
        Check.That(till.Balance(one) == ArenaSystem.Reward + ArenaSystem.WinBonus && till.Balance(two) == ArenaSystem.Reward, "wrong pay");
        for (var i = 0; i < 30 * 10; i++) simulation.Step();
        Check.That(arena.Round is null && arena.Save() is null, "the round stays");

        void Run(ICommand command, int steps)
        {
            simulation.Enqueue(command);
            for (var i = 0; i < steps; i++) simulation.Step();
        }
    }
}
