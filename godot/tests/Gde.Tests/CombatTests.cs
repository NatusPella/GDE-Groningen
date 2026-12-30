using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;

namespace Gde.Tests;

public static class CombatTests
{
    private static readonly PlayerId One = new(1), Two = new(2), Three = new(3);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, "data-src", "combat"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    private static CombatCatalog Catalog() => CombatCatalog.Load(Path.Combine(Root(), "data-src", "combat"));

    private sealed class Arsenal : IArsenal
    {
        public readonly Dictionary<(PlayerId, string), int> Items = [];
        public bool Has(PlayerId player, string weapon) => Items.ContainsKey((player, weapon));
        public int Rounds(PlayerId player, string weapon) => Items.GetValueOrDefault((player, weapon));
        public void SetRounds(PlayerId player, string weapon, int rounds) => Items[(player, weapon)] = rounds;
    }

    private sealed class Surroundings : ICombatSurroundings
    {
        public readonly List<NpcTarget> Npcs = [];
        public bool Mission, OtherRoom;
        public bool SameRoom(PlayerId a, PlayerId b) => !OtherRoom;
        public int NpcsNear(WorldPos where, double radius, Span<NpcTarget> into)
        {
            var n = 0;
            for (var i = 0; i < Npcs.Count && n < into.Length; i++)
                if (where.DistanceTo(new WorldPos(Npcs[i].X, Npcs[i].Y)) <= radius) into[n++] = Npcs[i];
            return n;
        }
        public bool MissionActive(PlayerId player) => Mission;
        public WorldPos Hospital(WorldPos from) => new(500, 500);
    }

    [Test]
    public static void ATiredSwimmerLosesHealthUntilOutOfTheWater()
    {
        var game = new Game(1);
        var one = new PlayerId(1);
        game.Publish(new PlayerSwimming(one, true));
        game.Run(5);
        var tired = game.View(one).Health;
        Check.That(tired < 95, $"tired: {tired}");
        Check.Equal(1, game.Count<CombatNotice>(n => n.Text == CombatText.Exhausted));
        game.Publish(new PlayerLeftWater(one));
        var ashore = game.View(one).Health;
        game.Run(5);
        Check.That(game.View(one).Health >= ashore, "it stops ashore");
    }

    // a guest reads the choice from the shared save: without it the screen always said passive
    [Test]
    public static void TheChoiceForPvpIsSharedAndANewSessionStartsPassive()
    {
        var host = new Game(2);
        host.Sim.Enqueue(new PassiveCommand(One, false));
        host.Run(1);
        var guest = new Game(2);
        guest.Combat.Load(host.Combat.Save());
        Check.That(!guest.View(One).Passive, "the guest still sees passive");
        guest.Combat.MakeAllPassive();
        Check.That(guest.View(One).Passive, "open to attack by an earlier choice");
    }

    private sealed class Game
    {
        public readonly Arsenal Arsenal = new();
        public readonly Surroundings Around = new();
        public readonly Simulation Sim = new(seed: 5);
        public readonly CombatSystem Combat;
        public readonly List<IEvent> Events = [];

        /// <summary>Players stand a metre apart on a line along the x axis.</summary>
        public Game(int players = 2)
        {
            Combat = new CombatSystem(Catalog(), Arsenal, Around);
            Sim.Add(Combat);
            for (var i = 1; i <= players; i++)
            {
                Sim.Join(new PlayerId(i), "speler " + i);
                Move(new PlayerId(i), i - 1, 0);
            }
            Step();
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Run(double seconds) => Step((int)Math.Round(seconds / Simulation.TickSeconds));
        public void Send(ICommand command) { Sim.Enqueue(command); Step(); }
        public void Move(PlayerId player, double x, double y) => Sim.Enqueue(new MoveCommand(player, new WorldPos(x, y), 0));
        public void Publish(IEvent happened) { Sim.Publish(happened); Step(2); }
        public FighterView View(PlayerId player) => Combat.View(player);

        public void Fight(params PlayerId[] players)
        {
            foreach (var p in players) Send(new PassiveCommand(p, false));
        }

        /// <summary>One click, then long enough for the swing or bullet to land.</summary>
        public void Attack(PlayerId player, double aim = 0, double seconds = 1)
        {
            Sim.Enqueue(new AttackCommand(player, true, aim));
            Sim.Enqueue(new AttackCommand(player, false, aim));
            Run(seconds);
        }

        public void Give(PlayerId player, string weapon, int rounds = 0)
        {
            Arsenal.Items[(player, weapon)] = rounds;
            Send(new SelectWeaponCommand(player, weapon));
        }

        public int Count<T>(Func<T, bool>? match = null) where T : IEvent => Events.OfType<T>().Count(e => match?.Invoke(e) ?? true);
    }

    [Test]
    public static void AHitCountsWhereTheShooterSawTheOtherStand()
    {
        foreach (var lag in new[] { 0, 9 })
        {
            var g = new Game();
            g.Combat.ViewLag = player => player == One ? lag : 0;
            g.Fight(One, Two);
            g.Give(One, "pistol", 5);
            g.Move(Two, 6, 0);
            g.Step(2);
            // Two runs off sideways; One still sees it in front
            for (var i = 1; i <= 6; i++)
            {
                g.Move(Two, 6, i * 0.2);
                g.Step();
            }
            var before = g.View(Two).Health;
            g.Attack(One, 0, 0.2);
            Check.Equal(lag > 0, g.View(Two).Health < before, $"lag {lag}: health {before} to {g.View(Two).Health}");
        }
    }

    [Test]
    public static void CatalogAndTextsAreComplete()
    {
        var catalog = Catalog();
        Check.Equal(19, catalog.Weapons.Count);
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "combat.nl.json")))!;
        foreach (var w in catalog.Weapons) Check.That(texts.ContainsKey(w.Name.Id), w.Name.Id);
        foreach (var field in typeof(CombatText).GetFields())
            Check.That(texts.ContainsKey(((TextKey)field.GetValue(null)!).Id), field.Name);
    }

    [Test]
    public static void EverybodyStartsPassiveAndNobodyGetsHurt()
    {
        var g = new Game();
        g.Attack(One);
        g.Fight(One); // only the attacker is out of passive mode
        g.Attack(One);
        g.Attack(One);
        Check.Equal(100.0, g.View(Two).Health);
        Check.Equal(1, g.Count<CombatNotice>(n => n.Text == CombatText.Attempt && n.Player == Two));
    }

    [Test]
    public static void FistsBuildASeriesAndBlockCatchesMost()
    {
        var g = new Game();
        g.Fight(One, Two);
        g.Attack(One, seconds: 0.5);
        g.Attack(One, seconds: 0.5);
        Check.Equal(100 - 12 - 12 * 1.15, Math.Round(g.View(Two).Health, 6), "second blow");
        g.Run(2);
        g.Send(new BlockCommand(Two, true));
        var before = g.View(Two).Health;
        g.Attack(One, seconds: 0.3);
        Check.Equal(Math.Round(before - 2.4, 6), Math.Round(g.View(Two).Health, 6), "blocked");
    }

    [Test]
    public static void ToggleHasACooldown()
    {
        var g = new Game();
        g.Fight(One);
        g.Send(new PassiveCommand(One, true));
        Check.That(!g.View(One).Passive, "too soon");
        g.Run(10);
        g.Send(new PassiveCommand(One, true));
        Check.That(g.View(One).Passive, "after the cooldown");
    }

    [Test]
    public static void PvpDownCostsNothingAndProtects()
    {
        var g = new Game(3);
        g.Fight(One, Two);
        g.Give(One, "jachtgeweer", 10);
        g.Attack(One);
        g.Run(1);
        g.Attack(One);
        Check.Equal(100.0, g.View(Two).Health, "up again");
        Check.That(g.View(Two).Protected, "protected");
        Check.Equal(1, g.Count<PlayerDowned>(d => d.ByPlayer && d.Player == Two));
        Check.Equal(0, g.Count<PlayerDowned>(d => !d.ByPlayer));
        Check.Equal(100.0, g.View(Three).Health, "passive bystander");
        g.Run(1);
        g.Attack(One);
        Check.Equal(100.0, g.View(Two).Health, "no spawn kill");
        Check.Equal(7, g.Arsenal.Items[(One, "jachtgeweer")]);
    }

    [Test]
    public static void NothingReachesAnotherRoom()
    {
        var g = new Game();
        g.Fight(One, Two);
        g.Around.OtherRoom = true;
        g.Attack(One);
        g.Give(One, "pistol", 5);
        g.Attack(One);
        Check.Equal(100.0, g.View(Two).Health, "another floor or home");
        Check.Equal(0, g.Count<CombatNotice>(n => n.Text == CombatText.Attempt), "not even an attempt");
    }

    [Test]
    public static void BulletsPassPassivePlayers()
    {
        var g = new Game(3);
        g.Fight(One, Three);
        g.Give(One, "pistol", 5);
        g.Attack(One);
        Check.Equal(100.0, g.View(Two).Health);
        Check.Equal(80.0, g.View(Three).Health);
        Check.Equal(0, g.Combat.BulletCount);
    }

    [Test]
    public static void EmptyGunClicksAndDoubleBarrelReloads()
    {
        var g = new Game(1);
        g.Give(One, "dubbelloops", 3);
        g.Send(new AttackCommand(One, true, 0));
        g.Run(1);
        Check.Equal(2, g.Count<WeaponFired>(), "two quick shots, then reload");
        g.Run(3);
        Check.Equal(3, g.Count<WeaponFired>());
        Check.Equal(0, g.View(One).Rounds);
        Check.That(g.Count<CombatNotice>(n => n.Text == CombatText.Empty) > 0, "empty");
    }

    [Test]
    public static void SlotsAndWheelSkipWhatYouDoNotHave()
    {
        var g = new Game(1);
        g.Arsenal.Items[(One, "knuppel")] = 0;
        g.Arsenal.Items[(One, "pistol")] = 0;
        g.Arsenal.Items[(One, "uzi")] = 3;
        g.Send(new WeaponSlotCommand(One, 2));
        Check.Equal("pistol", g.View(One).Weapon);
        g.Send(new WeaponSlotCommand(One, 2));
        Check.Equal("uzi", g.View(One).Weapon);
        g.Send(new CycleWeaponCommand(One, 1));
        Check.Equal("fists", g.View(One).Weapon);
    }

    [Test]
    public static void WorldHarmUsesArmorDifficultyAndCosts()
    {
        var g = new Game();
        g.Publish(new ArmorBought(One, 50));
        g.Publish(new DamagePlayer(One, 30, DamageKind.Fall));
        Check.Equal(35.0, g.View(One).Armor);
        Check.Equal(85.0, g.View(One).Health);
        g.Send(new CombatSettingsCommand(Two, Difficulty.Uitdagend, 1, false));
        g.Publish(new DamagePlayer(Two, 20, DamageKind.Bullet));
        Check.Equal(78.0, g.View(Two).Health);
        Check.That(!g.Combat.ShowsGore(Two) && g.Combat.ShowsGore(One), "gore is per viewer");

        g.Publish(new WantedChanged(One, 2));
        g.Publish(new DamagePlayer(One, 500, DamageKind.Vehicle));
        Check.That(g.Combat.IsDowned(One), "down");
        Check.Equal(1, g.Count<PlayerDowned>(d => d.Player == One && !d.ByPlayer && d.Stars == 2));
        g.Run(4.2);
        Check.That(!g.Combat.IsDowned(One), "up");
        Check.Equal(100.0, g.View(One).Health);
        Check.Equal(0.0, g.View(One).Armor);
        Check.Equal(1, g.Count<PlayerRevived>(r => r.Player == One && r.Move && r.Where.X == 500));
    }

    [Test]
    public static void GoingDownDuringAMissionIsFree()
    {
        var g = new Game(1);
        g.Around.Mission = true;
        g.Publish(new DamagePlayer(One, 500, DamageKind.Bullet));
        Check.Equal(0, g.Count<PlayerDowned>());
        Check.Equal(1, g.Count<PlayerKnockedDown>(k => k.Free));
    }

    [Test]
    public static void HungerSlowsAndFoodHeals()
    {
        var g = new Game(2);
        g.Send(new CombatSettingsCommand(Two, Difficulty.Ontspannen, 1, true));
        g.Publish(new DamagePlayer(One, 80, DamageKind.Bullet));
        Check.That(g.View(One).WalkFactor < 1, "badly hurt walks slower");
        g.Run(19 * 60);
        Check.Equal(HungerLevel.Starving, g.View(One).Hunger);
        Check.Equal(HungerLevel.Fine, g.View(Two).Hunger);
        g.Publish(new FoodEaten(One, "kapsalon", 30));
        Check.Equal(50.0, g.View(One).Health);
        Check.Equal(HungerLevel.Full, g.View(One).Hunger);
    }

    [Test]
    public static void WalkersAreHit()
    {
        var g = new Game(1);
        g.Around.Npcs.Add(new NpcTarget(new EntityId(7), 1, 0, 0.4, true));
        g.Give(One, "knuppel");
        g.Attack(One);
        Check.Equal(1, g.Count<NpcHit>(h => h.Target.Value == 7 && h.Lethal), "30 damage against 30 health");
        Check.Equal(0, g.Count<CrimeCommitted>(c => c.Kind == CrimeKind.Assault), "the police judge an officer themselves");
        Check.Equal(1, g.Combat.DropCount, "the officer's pistol");
        g.Move(One, 1, 0);
        g.Send(new PickupWeaponCommand(One));
        g.Step();
        Check.Equal(0, g.Combat.DropCount);
        g.Send(new SelectWeaponCommand(One, "pistol"));
        Check.Equal(12, g.View(One).Rounds);
        Check.That(g.Count<CrimeCommitted>(c => c.Kind == CrimeKind.Theft) == 1, "taking it is theft");
    }

    [Test]
    public static void CarbideBurstsAfterTheFuse()
    {
        var g = new Game(2);
        g.Around.Npcs.Add(new NpcTarget(new EntityId(9), 7, 0, 0.4, false));
        g.Fight(One, Two);
        g.Give(One, "carbidbus", 1);
        g.Attack(One, seconds: 3);
        Check.Equal(1, g.Count<Explosion>(e => e.Carbid));
        Check.That(g.Count<NpcHit>(h => h.Kind == DamageKind.Blast) == 1, "walker");
        Check.Equal(100.0, g.View(Two).Health, "players are not hurt");
        Check.Equal("fists", g.View(One).Weapon);
    }

    [Test]
    public static void LeavingAndJoiningIsSafe()
    {
        var g = new Game(0);
        g.Step(10);
        g.Sim.Join(One, "a");
        g.Step(2);
        g.Fight(One);
        g.Sim.Leave(One);
        g.Sim.Join(Two, "b");
        g.Step(3);
        Check.That(g.View(One).Passive, "leaving returns to passive");
        Check.Equal(100.0, g.View(Two).Health);
    }

    [Test]
    public static void SaveAndLoadPerPlayer()
    {
        var g = new Game();
        g.Publish(new ArmorBought(One, 40));
        g.Publish(new DamagePlayer(Two, 30, DamageKind.Bullet));
        g.Send(new CombatSettingsCommand(Two, Difficulty.Ontspannen, 0.5, false));
        g.Publish(new DropWeaponRequest("klomp", new WorldPos(0, 0), false));
        g.Send(new PickupWeaponCommand(One));
        var saved = g.Sim.Save().ToJsonString();

        var other = new Game(0);
        other.Sim.Load(JsonNode.Parse(saved)!.AsObject());
        Check.Equal(40.0, other.View(One).Armor);
        Check.Equal("klomp", other.View(One).Weapon);
        Check.Equal(70.0, other.View(Two).Health);
        Check.That(!other.View(Two).ShowGore, "gore setting");
        Check.Equal(saved, other.Sim.Save().ToJsonString());
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var g = new Game(4);
        g.Give(One, "jachtgeweer", 10);
        g.Around.Npcs.Add(new NpcTarget(new EntityId(3), 50, 40, 0.4, false));
        g.Send(new PickupWeaponCommand(One));
        g.Step(60);
        Check.Equal(0L, Check.Allocated(() => { for (var i = 0; i < 30; i++) g.Sim.Step(); }), "idle");
        g.Sim.Enqueue(new AttackCommand(One, true, 1.5));
        g.Sim.Enqueue(new AttackCommand(One, false, 1.5));
        g.Sim.Step();
        Check.That(g.Combat.BulletCount == 1, "in flight");
        g.Sim.Step();
        var before = GC.GetAllocatedBytesForCurrentThread();
        for (var i = 0; i < 10; i++) g.Sim.Step();
        Check.Equal(0L, GC.GetAllocatedBytesForCurrentThread() - before, "bullet in flight");
    }

    [Test]
    public static void PureRules()
    {
        Check.Equal(HitTier.Bump, CombatMath.Tier(5));
        Check.Equal(HitTier.Overrun, CombatMath.Tier(-13));
        Check.That(CombatMath.Gore(HitTier.Overrun, true, false, true).Gib, "gib");
        Check.Equal(default(GorePlan), CombatMath.Gore(HitTier.Overrun, true, false, false));
        Check.Equal(RiderTier.Heavy, CombatMath.Rider(5, 4, true, true).Tier);
    }
}
