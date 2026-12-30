using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Police;
using Gde.World;

namespace Gde.Tests;

public static class PoliceTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class Wallet : IWallet
    {
        public readonly Dictionary<PlayerId, long> Money = [];
        public long Balance(PlayerId player) => Money.GetValueOrDefault(player);
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money[player] = Balance(player) + amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (Balance(player) < amount) return false;
            Money[player] = Balance(player) - amount;
            return true;
        }
    }

    private sealed class Surroundings : IPoliceSurroundings
    {
        public bool Blind, Witness, Vehicle, Untouchable, Flying;
        public bool Airborne(PlayerId player) => Flying;
        public bool CannotBeArrested(PlayerId player) => Untouchable;
        public int Look;
        public bool SightClear(WorldPos from, WorldPos to) => !Blind;
        public bool WitnessNear(WorldPos where, double range) => Witness;
        public bool InVehicle(PlayerId player) => Vehicle;
        public int Appearance(PlayerId player) => Look;
    }

    private sealed class Game
    {
        public readonly Wallet Wallet = new();
        public readonly Surroundings Around = new();
        public readonly PoliceSystem Police;
        public readonly Core.Simulation Sim;
        public readonly List<IEvent> Events = [];

        public Game(SpeedCamera[]? cameras = null, NavGraph? roads = null, ulong seed = 7, int players = 1)
        {
            Police = new PoliceSystem(Wallet, Around, roads, cameras: cameras);
            Sim = new Core.Simulation(seed);
            Sim.Add(Police);
            for (var i = 1; i <= players; i++)
            {
                Sim.Join(new PlayerId(i), "speler " + i);
                Wallet.Money[new PlayerId(i)] = 1000;
                Move(new PlayerId(i), (i - 1) * 2000, 0);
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

        public void Run(double seconds) => Step((int)Math.Round(seconds / Core.Simulation.TickSeconds));
        public void Move(PlayerId player, double x, double y) => Sim.Enqueue(new MoveCommand(player, new WorldPos(x, y), 0));

        public void Knock(PlayerId player, Gde.World.InstanceKind kind)
        {
            Sim.Publish(new Gde.Breakables.PropBroken(1, Sim.Find(player)!.Position, 10, kind, player));
            Step();
        }

        public void Crime(PlayerId player, CrimeKind kind)
        {
            Sim.Publish(new CrimeCommitted(player, kind, Sim.Find(player)!.Position));
            Step();
        }

        public void Bump(PlayerId player)
        {
            Sim.Publish(new PoliceOffence(player, Offence.CopBump, Sim.Find(player)!.Position));
            Step();
        }

        public int Stars(PlayerId player) => Police.Status(player).Stars;

        public List<PoliceUnitView> Units()
        {
            var units = new List<PoliceUnitView>();
            for (var i = 0; i < Police.UnitSlots; i++)
                if (Police.TryGetUnit(i, out var u)) units.Add(u);
            return units;
        }

        public bool Noticed(PlayerId player, TextKey text) => Events.Any(e => e is PoliceNotice n && n.Player == player && n.Text == text);

        /// <summary>A star from a witness: the only way in without police around.</summary>
        public void Star(PlayerId player)
        {
            Around.Witness = true;
            Crime(player, CrimeKind.Theft);
            Run(PoliceRules.CallMax + 1);
            Around.Witness = false;
        }
    }

    [Test]
    public static void PoliceCarsNeverStandInsideEachOther()
    {
        var game = new Game();
        // nobody is arrested, so the cars keep coming to where the player stands
        game.Around.Untouchable = true;
        for (var i = 0; i < 3; i++) game.Star(One);
        var closest = double.MaxValue;
        var most = 0;
        // look all the while the chase lasts
        for (var t = 0; t < 400 && game.Stars(One) > 0; t++)
        {
            game.Run(0.2);
            var standing = game.Police.Standing;
            most = Math.Max(most, standing.Count);
            for (var a = 0; a < standing.Count; a++)
                for (var b = a + 1; b < standing.Count; b++)
                    closest = Math.Min(closest, Math.Sqrt(Math.Pow(standing[a].X - standing[b].X, 2) + Math.Pow(standing[a].Y - standing[b].Y, 2)));
        }
        Check.That(most > 1, "more than one car arrived: " + most);
        Check.That(closest > 1.8, "the cars keep beside or behind each other, closest " + closest.ToString("0.0"));
    }

    [Test]
    public static void KnockingOverASpeedCameraInSightGivesAStarAndUnseenDoesNot()
    {
        var game = new Game();
        game.Knock(new PlayerId(1), Gde.World.InstanceKind.SpeedCamera);
        Check.Equal(0, game.Police.Status(new PlayerId(1)).Stars);
        // with an officer on the spot it costs a star
        var one = new PlayerId(1);
        game.Star(one);
        game.Run(1);
        var officer = game.Units().First(u => u.Kind is PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor or PoliceUnitKind.Motor);
        var stars = game.Police.Status(one).Stars;
        game.Sim.Find(one)!.Position = officer.Position;
        game.Knock(one, Gde.World.InstanceKind.SpeedCamera);
        Check.Equal(stars + 1, game.Police.Status(one).Stars);
    }

    [Test]
    public static void OfficersGetOutOfTheCarAndBackInBeforeItFollows()
    {
        var g = new Game();
        var one = new PlayerId(1);
        g.Star(one);
        for (var i = 0; i < 1200 && !g.Units().Any(u => u.Kind == PoliceUnitKind.Foot && g.Units().Any(c => c.Kind == PoliceUnitKind.Patrol && c.Position.DistanceTo(u.Position) < 1.6)); i++) g.Step();
        var (officer, car) = (from u in g.Units() where u.Kind == PoliceUnitKind.Foot
                              from c in g.Units() where c.Kind == PoliceUnitKind.Patrol && c.Position.DistanceTo(u.Position) < 1.6
                              select (u, c)).First();
        g.Run(0.5);
        Check.That(g.Units().Any(u => u.Id == officer.Id && u.Position.DistanceTo(officer.Position) < 0.01), "stands while getting out");
        Check.That(g.Units().Any(u => u.Id == car.Id && u.Speed == 0), "the car waits");
        // the chase is over: back in
        g.Sim.Publish(new Gde.Economy.JobAccident(1, one, 0));
        g.Run(3);
        Check.That(g.Units().All(u => u.Id != officer.Id), "got back in");
    }

    [Test]
    public static void UnseenCrimeWithoutWitnessGivesNothing()
    {
        var g = new Game();
        g.Crime(One, CrimeKind.Theft);
        g.Run(20);
        Check.Equal(0, g.Stars(One));
        Check.Equal(0, g.Units().Count);
    }

    [Test]
    public static void AHitPedestrianWeighsAsInTheOldGame()
    {
        // a witness but no police: hurting somebody is forgiven, a death gets a call
        var g = new Game();
        g.Around.Witness = true;
        g.Sim.Publish(new PoliceOffence(One, Offence.PedHit, g.Sim.Find(One)!.Position));
        g.Step();
        g.Run(PoliceRules.CallMax + 1);
        Check.Equal(0, g.Stars(One));
        g.Run(60);
        g.Sim.Publish(new PoliceOffence(One, Offence.PedKill, g.Sim.Find(One)!.Position));
        g.Step();
        g.Run(PoliceRules.CallMax + 1);
        Check.Equal(1, g.Stars(One));
        Check.Equal(45.0, PoliceRules.Weight(Offence.PedHit).Heat);
        Check.Equal(130.0, PoliceRules.Weight(Offence.PedKill).Heat);
    }

    [Test]
    public static void WitnessCallsAfterAWhile()
    {
        var g = new Game();
        g.Around.Witness = true;
        g.Crime(One, CrimeKind.Theft);
        g.Run(PoliceRules.CallMin - 1);
        Check.Equal(0, g.Stars(One));
        Check.That(g.Noticed(One, PoliceText.WitnessCalling), "no warning while calling");
        g.Run(PoliceRules.CallMax - PoliceRules.CallMin + 2);
        Check.Equal(1, g.Stars(One));
    }

    [Test]
    public static void SeenCrimeAddsAStarAndSmallOffenceWarnsFirst()
    {
        var g = new Game();
        g.Star(One);
        g.Run(1);
        var unit = g.Units()[0];
        g.Move(One, unit.Position.X + 3, unit.Position.Y);
        g.Step();
        g.Crime(One, CrimeKind.Collision);
        g.Crime(One, CrimeKind.Collision);
        Check.Equal(1, g.Stars(One), "a lamp post next to a patrol car is no crime");
        g.Bump(One);
        Check.Equal(1, g.Stars(One), "one police car is a warning");
        g.Bump(One);
        Check.Equal(1, g.Stars(One), "the same crash");
        g.Run(PoliceRules.CopBumpEvery);
        g.Bump(One);
        Check.Equal(2, g.Stars(One));
    }

    [Test]
    public static void DrivingIntoAPoliceUnitIsACrashAndStandingNearOneIsNot()
    {
        var g = new Game();
        g.Star(One);
        g.Around.Vehicle = true;
        g.Run(1);
        var unit = g.Units().First(u => u.Kind is PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor or PoliceUnitKind.Motor);
        g.Events.Clear();
        g.Move(One, unit.Position.X + 3, unit.Position.Y);
        g.Step(15);
        Check.That(!g.Events.OfType<PoliceOffence>().Any(), "standing next to it");
        // from a few metres out, straight at where it is now
        var at = g.Units().First(u => u.Id == unit.Id).Position;
        for (var x = 8.0; x > 0; x -= 0.5)
        {
            var now = g.Units().First(u => u.Id == unit.Id).Position;
            g.Move(One, now.X - x, now.Y);
            g.Step();
        }
        Check.That(g.Events.OfType<PoliceOffence>().Any(o => o.Player == One && o.Kind == Offence.CopBump), "driven into");
    }

    [Test]
    public static void OutOfSightSearchesAndCoolsDown()
    {
        var g = new Game();
        g.Star(One);
        g.Around.Blind = true;
        g.Run(6);
        Check.Equal(PolicePhase.Search, g.Police.Status(One).Phase);
        g.Run(12);
        Check.Equal(0, g.Stars(One));
        Check.That(g.Noticed(One, PoliceText.Escaped), "no escape notice");
        g.Run(31);
        Check.Equal(0, g.Units().Count);
    }

    [Test]
    public static void TheSpotOfThePoliceStaysPutWhileThePlayerIsOutOfSight()
    {
        var g = new Game();
        g.Star(One);
        g.Around.Blind = true;
        g.Run(1);
        var spot = g.Police.Status(One).LastSeen;
        g.Run(5);
        Check.Equal(PolicePhase.Search, g.Police.Status(One).Phase);
        Check.Equal(spot, g.Police.Status(One).LastSeen);
        Check.Equal(spot, g.Police.Status(One).SearchCenter);
    }

    [Test]
    public static void AnotherVehicleOutOfSightDropsAStar()
    {
        var g = new Game();
        g.Around.Vehicle = true;
        g.Around.Look = 1;
        g.Star(One);
        g.Around.Blind = true;
        g.Run(6);
        g.Around.Look = 2;
        g.Step();
        Check.Equal(0, g.Stars(One));
        Check.That(g.Noticed(One, PoliceText.Escaped), "no notice");
    }

    [Test]
    public static void HowToShakeThemIsExplainedOnce()
    {
        var g = new Game();
        g.Around.Vehicle = true;
        g.Around.Look = 1;
        g.Star(One);
        g.Around.Blind = true;
        g.Run(6);
        g.Around.Vehicle = false;
        g.Run(1);
        g.Run(1);
        Check.Equal(1, g.Events.Count(e => e is PoliceNotice n && n.Text == PoliceText.HintOnFoot));
    }

    [Test]
    public static void StandingStillGetsArrestedAndFined()
    {
        var g = new Game();
        g.Star(One);
        g.Run(90);
        Check.That(g.Events.OfType<PlayerArrested>().Any(a => a.Player == One && a.Stars == 1 && a.Fine == 60), "not arrested");
        Check.Equal(940L, g.Wallet.Balance(One));
        Check.Equal(0, g.Stars(One));
    }

    private sealed class Loot(PlayerId player, long amount) : ISystem
    {
        private bool _given;
        public string Key => "test.loot";

        public void Handle(ICommand command, SimContext context) { }
        public void Save(System.Text.Json.Nodes.JsonObject into) { }
        public void Load(System.Text.Json.Nodes.JsonObject? from) { }
        public void Tick(SimContext context)
        {
            if (_given) return;
            _given = true;
            context.Publish(new MoneyChanged(player, amount, PoliceText.CashVanLootReason));
        }

        public void On(IEvent happened, SimContext context) { }
    }

    // runs until an officer has a grip and hands back the game at that moment
    private static Game Grabbed()
    {
        var g = new Game();
        g.Star(One);
        for (var i = 0; i < 90 * 30 && g.Police.Status(One).ArrestProgress == 0; i++) g.Step();
        Check.That(g.Police.Status(One).ArrestProgress > 0, "nobody took hold");
        return g;
    }

    [Test]
    public static void AnArrestIsAnnouncedAndTakesSeconds()
    {
        var g = Grabbed();
        g.Run(PoliceRules.FootBustTime - 0.5);
        Check.That(!g.Events.OfType<PlayerArrested>().Any(), "taken without time to run");
        Check.Equal(1, g.Events.Count(e => e is PoliceNotice n && n.Text == PoliceText.Grabbed), "warned once");
        Check.That(g.Police.Status(One).ArrestProgress is > 0.7 and < 1, "the bar fills");
        g.Run(1);
        Check.That(g.Events.OfType<PlayerArrested>().Any(), "never arrested");
    }

    [Test]
    public static void RunningBreaksTheGrip()
    {
        var g = Grabbed();
        g.Run(1);
        var at = g.Sim.Find(One)!.Position;
        for (var i = 1; i <= 60; i++)
        {
            g.Move(One, at.X + i * 0.23, at.Y);
            g.Step();
        }
        Check.That(!g.Events.OfType<PlayerArrested>().Any(), "arrested while running");
        Check.Equal(0.0, g.Police.Status(One).ArrestProgress);
    }

    [Test]
    public static void ArrestSeizesFreshLoot()
    {
        var g = new Game();
        g.Sim.Add(new Loot(One, 300));
        g.Star(One);
        g.Run(90);
        Check.Equal(640L, g.Wallet.Balance(One));
    }

    [Test]
    public static void LogicFixAHoveringHelicopterIsNotArrestedFromTheGround()
    {
        var g = new Game();
        g.Around.Vehicle = g.Around.Flying = true;
        g.Star(One);
        g.Run(90);
        Check.That(!g.Events.OfType<PlayerArrested>().Any(), "arrested in the air");
    }

    [Test]
    public static void LogicFixSleepingDoesNotEndAChase()
    {
        var g = new Game();
        g.Star(One);
        Check.Equal(PolicePhase.Chase, g.Police.Status(One).Phase);
        g.Sim.Publish(new Gde.Environment.TimeSkipped(Gde.Environment.SkipKind.Sleep, 1, 23, 2, 7));
        g.Step();
        Check.Equal(1, g.Stars(One));
    }

    [Test]
    public static void StoppedCarGetsBoxedIn()
    {
        var g = new Game();
        g.Around.Vehicle = true;
        g.Star(One);
        g.Run(90);
        Check.That(g.Events.OfType<PlayerArrested>().Any(), "not arrested in the car");
    }

    [Test]
    public static void FineRules()
    {
        Check.Equal(40L, PoliceRules.BustFine(3, 200));
        Check.Equal(300L, PoliceRules.BustFine(5, 100_000));
        Check.Equal(150L, PoliceRules.BustFine(5, 100_000, PoliceSettings.Relaxed.Fines));
        Check.Equal(0L, PoliceRules.BustFine(2, -5));
    }

    [Test]
    public static void TwoPlayersKeepTheirOwnLevelAndUnits()
    {
        var g = new Game(players: 2);
        g.Star(One);
        g.Run(2);
        Check.Equal(1, g.Stars(One));
        Check.Equal(0, g.Stars(Two));
        Check.That(g.Units().Count > 0 && g.Units().All(u => u.Target == One), "units follow the wanted player");
        g.Star(Two);
        g.Run(1);
        Check.Equal(1, g.Stars(Two));
        Check.That(g.Units().Any(u => u.Target == Two), "no units for the second player");
    }

    [Test]
    public static void LeavingFreezesTheLevelAndJoiningLaterStartsClean()
    {
        var g = new Game(players: 2);
        g.Star(One);
        g.Sim.Leave(One);
        g.Step(2);
        Check.That(g.Units().All(u => u.Target != One), "units stay behind");
        g.Around.Blind = true;
        g.Run(60);
        Check.Equal(1, g.Stars(One), "no escape by leaving");
        g.Sim.Join(new PlayerId(3), "drie");
        g.Step();
        Check.Equal(0, g.Stars(new PlayerId(3)));
        g.Sim.Join(One, "speler 1");
        g.Run(30);
        Check.Equal(0, g.Stars(One), "search runs again after rejoining");
    }

    [Test]
    public static void BurglaryCallStartsASearchAtTheAddress()
    {
        var g = new Game();
        g.Crime(One, CrimeKind.Burglary);
        Check.Equal(PoliceRules.BurglaryStars, g.Stars(One));
        Check.Equal(PolicePhase.Search, g.Police.Status(One).Phase);
    }

    [Test]
    public static void SpeedCameraWarnsThenFines()
    {
        var g = new Game(cameras: [new SpeedCamera(new WorldPos(300, 0), 50)]);
        g.Around.Vehicle = true;
        void Pass()
        {
            for (var x = 0.0; x <= 600; x += 30 * Core.Simulation.TickSeconds)
            {
                g.Move(One, x, 0);
                g.Step();
            }
        }
        Pass();
        Check.That(g.Noticed(One, PoliceText.CameraWarning), "no warning");
        Check.Equal(1000L, g.Wallet.Balance(One));
        g.Move(One, 0, 0);
        g.Run(16);
        Pass();
        Check.Equal(955L, g.Wallet.Balance(One));
        g.Sim.Publish(new SpeedCameraDamaged(0, true));
        g.Move(One, 0, 0);
        g.Run(16);
        Pass();
        Check.Equal(955L, g.Wallet.Balance(One));
    }

    [Test]
    public static void AFasterPassOfACameraIsARecordWithAMedalPerPlayer()
    {
        var g = new Game(cameras: [new SpeedCamera(new WorldPos(300, 0), 50)]);
        g.Around.Vehicle = true;
        void Pass(double mps)
        {
            g.Move(One, 0, 0);
            g.Run(16);
            for (var x = 0.0; x <= 600; x += mps * Core.Simulation.TickSeconds)
            {
                g.Move(One, x, 0);
                g.Step();
            }
        }
        Pass(30);
        Pass(30);
        var first = g.Events.OfType<SpeedCameraRecord>().Single();
        Check.That(first is { First: true, Medal: 1 } && first.Player == One && first.Kmh is >= 107 and <= 109, $"first: {first}");
        Pass(52);
        var better = g.Events.OfType<SpeedCameraRecord>().Last();
        Check.That(better is { First: false, Medal: 3 }, $"better: {better}");
        var b = new Game(cameras: [new SpeedCamera(new WorldPos(300, 0), 50)]);
        b.Sim.Load(JsonNode.Parse(g.Sim.Save().ToJsonString())!.AsObject());
        Check.That(b.Police.Save().ToJsonString().Contains($"\"kmh\":{better.Kmh}"), "record not saved");
    }

    [Test]
    public static void SaveAndLoadKeepTheChase()
    {
        var a = new Game(players: 2);
        a.Star(One);
        a.Around.Blind = true;
        a.Run(7);
        var text = a.Sim.Save().ToJsonString();
        var b = new Game(players: 2);
        b.Sim.Load(JsonNode.Parse(text)!.AsObject());
        Check.Equal(a.Police.Status(One) with { ArrestProgress = 0 }, b.Police.Status(One));
        Check.Equal(0, b.Stars(Two));
        // and a save that was never turned into text
        b.Sim.Load(a.Sim.Save());
        Check.Equal(1, b.Stars(One));
    }

    [Test]
    public static void NoShootingBelowThreeStarsAndShotsAtThree()
    {
        foreach (var (stars, shoots) in new[] { (2, false), (3, true) })
        {
            var g = new Game();
            g.Around.Vehicle = true;
            g.Sim.Publish(new Gde.Story.StoryWanted(One, stars));
            g.Run(40);
            Check.Equal(shoots, g.Events.OfType<PoliceShotFired>().Any(), $"{stars} stars");
            Check.Equal(shoots, g.Events.OfType<PoliceShotHit>().Any(h => h.Player == One && h.Damage == PoliceRules.ShotDamage), $"{stars} stars hit");
        }
    }

    [Test]
    public static void RunningTiresYouOnlyWhileWanted()
    {
        var g = new Game();
        var x = 0.0;
        void Sprint(double seconds)
        {
            for (var i = 0; i < seconds / Core.Simulation.TickSeconds; i++)
            {
                g.Move(One, x += 5.5 * Core.Simulation.TickSeconds, 0);
                g.Step();
            }
        }
        Sprint(8);
        Check.That(!g.Events.OfType<PlayerWinded>().Any(), "tired without being wanted");
        g.Around.Blind = true;
        g.Star(One);
        Sprint(PoliceRules.BreathMax + 1);
        Check.That(g.Events.OfType<PlayerWinded>().Any(w => w.Tired), "never out of breath");
    }

    [Test]
    public static void RoadblockHasSeveralCarsAndTwoOfficers()
    {
        var g = new Game();
        g.Around.Vehicle = true;
        g.Sim.Publish(new Gde.Story.StoryWanted(One, 3));
        var x = 0.0;
        for (var i = 0; i < 2000 && !g.Units().Any(u => u.Kind == PoliceUnitKind.Roadblock); i++)
        {
            g.Move(One, x += 15 * Core.Simulation.TickSeconds, 0);
            g.Step();
        }
        var blocks = g.Units().Where(u => u.Kind == PoliceUnitKind.Roadblock).ToList();
        Check.That(blocks.Count is >= 2 and <= 5, $"{blocks.Count} cars");
        var officers = g.Units().Count(u => u.Kind == PoliceUnitKind.Foot && u.Speed == 0 && u.Position.DistanceTo(blocks[0].Position) < 15);
        Check.That(officers >= PoliceRules.RoadblockOfficers, $"{officers} officers");
    }

    [Test]
    public static void RoadblockWidthByRoadAndStars()
    {
        Check.Equal(2, PoliceRules.RoadblockCars(8, 5));
        Check.Equal(3, PoliceRules.RoadblockCars(14, 3));
        Check.Equal(4, PoliceRules.RoadblockCars(28, 4));
    }

    [Test]
    public static void SameSeedSameChase()
    {
        static string Play()
        {
            var g = new Game(players: 2, seed: 42);
            g.Around.Vehicle = true;
            g.Star(One);
            g.Star(Two);
            for (var i = 0; i < 300; i++)
            {
                g.Move(One, i * 0.6, 0);
                g.Step();
            }
            return string.Join("|", g.Units().Select(u => u.ToString())) + g.Sim.Save().ToJsonString();
        }
        Check.Equal(Play(), Play());
    }

    private static NavGraph Grid()
    {
        var graph = new NavGraph();
        for (var i = -10; i <= 10; i++)
        for (var j = -10; j < 10; j++)
        {
            foreach (var (a, b) in new[] { (new NavNode(i * 50, j * 50), new NavNode(i * 50, (j + 1) * 50)), (new NavNode(j * 50, i * 50), new NavNode((j + 1) * 50, i * 50)) })
            {
                graph.AddEdge(a, b, 50, 50 / 3.6, Access.Car | Access.Foot);
                graph.AddEdge(b, a, 50, 50 / 3.6, Access.Car | Access.Foot);
            }
        }
        return graph;
    }

    [Test]
    public static void UnitsDriveTheRoadsToThePlayer()
    {
        var g = new Game(roads: Grid());
        g.Star(One);
        g.Run(1);
        Check.That(g.Units().Count > 0, "no units");
        foreach (var u in g.Units())
            Check.That(Math.Abs(u.Position.X / 50 - Math.Round(u.Position.X / 50)) < 0.05 || Math.Abs(u.Position.Y / 50 - Math.Round(u.Position.Y / 50)) < 0.05, $"off the road: {u.Position}");
        g.Run(60);
        Check.That(g.Events.OfType<PlayerArrested>().Any(), "never arrived");
        Check.That(g.Police.Cameras.Count is > 0 and <= 12, "cameras");
    }

    [Test]
    public static void ChaseTickDoesNotAllocate()
    {
        var g = new Game(roads: Grid(), players: 2);
        g.Around.Vehicle = true;
        g.Star(One);
        g.Star(Two);
        // high enough for motors, roadblocks and the helicopter
        var save = g.Sim.Save();
        foreach (var p in save["systems"]!["police"]!["players"]!.AsArray()) p!["stars"] = 5;
        g.Sim.Load(JsonNode.Parse(save.ToJsonString())!.AsObject());
        g.Sim.Join(One, "een");
        g.Sim.Join(Two, "twee");
        g.Around.Blind = true;
        g.Run(2);
        var bytes = Check.Allocated(() =>
        {
            for (var i = 0; i < 30; i++) g.Sim.Step();
        });
        Check.That(g.Units().Count > 5, "nothing to measure");
        Check.Equal(0L, bytes, "bytes per 30 ticks:");
    }

    [Test]
    public static void EveryTextKeyHasDutchText()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Directory.Build.props"))) root = root.Parent;
        using var json = JsonDocument.Parse(File.ReadAllText(Path.Combine(root!.FullName, "text", "police.nl.json")));
        var keys = typeof(PoliceText).GetFields().Select(f => ((TextKey)f.GetValue(null)!).Id).ToHashSet();
        var texts = json.RootElement.EnumerateObject().Select(p => p.Name).ToHashSet();
        Check.That(keys.SetEquals(texts), "keys and texts differ: " + string.Join(", ", keys.Union(texts).Except(keys.Intersect(texts))));
    }
}
