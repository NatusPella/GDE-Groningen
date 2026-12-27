using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Police;

namespace Gde.Tests;

/// <summary>Bullets and blows against officers and police cars.</summary>
public static class PoliceHitTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class Wallet : IWallet
    {
        public long Balance(PlayerId player) => 0;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) { }
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => true;
    }

    private sealed class Arsenal : IArsenal
    {
        public bool Has(PlayerId player, string weapon) => true;
        public int Rounds(PlayerId player, string weapon) => 99;
        public void SetRounds(PlayerId player, string weapon, int rounds) { }
    }

    private sealed class Around(PoliceSystem police) : ICombatSurroundings
    {
        public int NpcsNear(WorldPos where, double radius, Span<NpcTarget> into) => police.OfficersNear(where, radius, into, 0);
        public bool VehicleOnPath(WorldPos from, WorldPos to, PlayerId shooter, out EntityId vehicle, out WorldPos where)
        {
            var hit = police.VehicleOnPath(from, to, out vehicle, out var t);
            where = hit ? new WorldPos(from.X + (to.X - from.X) * t, from.Y + (to.Y - from.Y) * t, from.Height) : to;
            return hit;
        }
    }

    private sealed class Game
    {
        public readonly PoliceSystem Police = new(new Wallet(), cameras: []);
        public readonly CombatSystem Combat;
        public readonly Core.Simulation Sim = new(seed: 3);
        public readonly List<IEvent> Events = [];

        public Game()
        {
            var catalog = CombatCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "combat"));
            Combat = new CombatSystem(catalog, new Arsenal(), new Around(Police));
            Sim.Add(Police);
            Sim.Add(Combat);
            Sim.Join(One, "een");
            Sim.Join(Two, "twee");
            Sim.Enqueue(new MoveCommand(Two, new WorldPos(3000, 0), 0));
            Step(2);
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public List<PoliceUnitView> Units()
        {
            var units = new List<PoliceUnitView>();
            for (var i = 0; i < Police.UnitSlots; i++)
                if (Police.TryGetUnit(i, out var u)) units.Add(u);
            return units;
        }

        public int Stars(PlayerId player) => Police.Status(player).Stars;

        /// <summary>Two stars, and on until officers walk around.</summary>
        public PoliceUnitView Chase(PoliceUnitKind kind)
        {
            Sim.Publish(new Gde.Story.StoryWanted(One, 2));
            for (var i = 0; i < 600 && !Units().Any(u => u.Kind == kind); i++) Step();
            return Units().First(u => u.Kind == kind);
        }

        /// <summary>Stands <paramref name="distance"/> metres west of the unit and fires the pistol at it.</summary>
        public void Shoot(int unit, double distance)
        {
            var u = Units().First(x => x.Id == unit);
            Sim.Enqueue(new MoveCommand(One, new WorldPos(u.Position.X - distance, u.Position.Y, u.Position.Height), 0));
            Sim.Enqueue(new SelectWeaponCommand(One, "pistol"));
            Sim.Enqueue(new AttackCommand(One, true, 0));
            Step();
            Sim.Enqueue(new AttackCommand(One, false, 0));
            Step(5);
        }
    }

    [Test]
    public static void BulletsHitAnOfficerWhoFallsAndDropsOnePistol()
    {
        var g = new Game();
        var officer = g.Chase(PoliceUnitKind.Foot);
        for (var i = 0; i < 20 && g.Units().Any(u => u.Id == officer.Id && !u.Down); i++)
        {
            g.Shoot(officer.Id, 1);
            g.Step(20);
        }
        var hits = g.Events.OfType<NpcHit>().Where(h => h.Target == PoliceIds.Unit(officer.Id)).ToList();
        Check.That(hits.Count > 0, "no bullet hit the officer");
        Check.That(g.Stars(One) > 2, "hitting an officer costs stars");
        Check.Equal(0, g.Stars(Two), "only who did it");
        for (var i = 0; i < 20 && !hits.Any(h => h.Lethal); i++)
        {
            g.Shoot(officer.Id, 1);
            hits = g.Events.OfType<NpcHit>().Where(h => h.Target == PoliceIds.Unit(officer.Id)).ToList();
        }
        Check.That(hits.Any(h => h.Lethal), "never down for good");
        Check.Equal(1, g.Events.OfType<WeaponDropped>().Count(d => d.Police), "one pistol");
        Check.Equal(0, g.Events.OfType<CrimeCommitted>().Count(), "the police judge it themselves");
        var buffer = new NpcTarget[64];
        var near = g.Police.OfficersNear(officer.Position, 500, buffer, 0);
        Check.That(!buffer.Take(near).Any(t => t.Id == PoliceIds.Unit(officer.Id)), "a fallen officer is no target");
        g.Step((int)(PoliceSystem.OfficerGoneSeconds / Core.Simulation.TickSeconds) + 2);
        Check.That(g.Units().All(u => u.Id != officer.Id), "still lying there");
    }

    [Test]
    public static void PoliceCarsStopBulletsAndCanBeWrecked()
    {
        var g = new Game();
        var car = g.Chase(PoliceUnitKind.Patrol);
        g.Shoot(car.Id, 4);
        Check.That(g.Events.OfType<VehicleStruck>().Any(s => s.Vehicle == PoliceIds.Unit(car.Id)), "bullet went through");
        for (var i = 0; i < 40 && g.Units().Any(u => u.Id == car.Id && !u.Down); i++) g.Shoot(car.Id, 4);
        Check.That(g.Units().Any(u => u.Id == car.Id && u.Down), "never wrecked");
        Check.That(g.Stars(One) >= 4, "two stars for a police car");
    }
}
