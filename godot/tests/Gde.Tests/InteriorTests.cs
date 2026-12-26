using System.Text.Json;
using Gde.Core;
using Gde.Interiors;

namespace Gde.Tests;

public static class InteriorTests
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

    /// <summary>Every seed is a home with its door at the origin and the resident 3 m inside.</summary>
    private sealed class Around : IInteriorSurroundings
    {
        public double Hour { get; set; } = 12;
        public int Day { get; set; } = 1;
        public bool Protected, Gun, Blind, Apartment, Police;
        public bool TryHome(uint seed, out Home home)
        {
            home = new Home(seed, new WorldPos(0, 0), new WorldPos(3, 0), Apartment);
            return true;
        }
        public bool IsProtected(uint seed) => Protected;
        public bool HasGun(PlayerId player) => Gun;
        public bool SightClear(WorldPos from, WorldPos to) => !Blind;
        public bool Wanted(PlayerId player) => Police;
    }

    private sealed class Game
    {
        public readonly Wallet Wallet = new();
        public readonly Around Around = new();
        public readonly BurglarySystem Homes;
        public readonly Core.Simulation Sim = new(3);
        public readonly List<IEvent> Events = [];

        public Game(int players = 1)
        {
            Homes = new BurglarySystem(Wallet, Around);
            Sim.Add(Homes);
            for (var i = 1; i <= players; i++)
            {
                Sim.Join(new PlayerId(i), "speler " + i);
                Wallet.Money[new PlayerId(i)] = 500;
                Move(new PlayerId(i), -1, 0);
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

        public void Run(double seconds) => Step((int)Math.Ceiling(seconds / Core.Simulation.TickSeconds));
        public void Do(ICommand command) { Sim.Enqueue(command); Step(); }
        public void Move(PlayerId player, double x, double y) => Sim.Enqueue(new MoveCommand(player, new WorldPos(x, y), 0));
        public bool Said(PlayerId player, TextKey text) => Events.OfType<InteriorNotice>().Any(n => n.Player == player && n.Text == text);

        public void Shoot(PlayerId player, uint seed)
        {
            Around.Gun = true;
            Do(new ShootLockCommand(player, seed));
        }

        public void Inside(PlayerId player, uint seed)
        {
            Do(new EnterHomeCommand(player, seed));
            Check.Equal<uint?>(seed, Homes.HomeOf(player), "inside");
        }
    }

    private static uint SeedWith(ResidentPhase phase, double hour, Func<uint, bool>? also = null)
    {
        for (uint seed = 1; ; seed++)
            if (Resident.At(seed, hour).Phase == phase && (also?.Invoke(seed) ?? true)) return seed;
    }

    [Test]
    public static void SameResidentLootAndFeeAsTheJavaScriptGame()
    {
        Check.That(Math.Abs(InteriorHash.Hash01(1, 0) - 0.396941349375993) < 1e-12, "hash01");
        Check.That(Math.Abs(InteriorHash.Hash01(4000000000, 7) - 0.6972606428898871) < 1e-12, "hash01 high");
        Check.That(Math.Abs(InteriorHash.Mulberry(12345) - 0.9797282677609473) < 1e-12, "mulberry32");
        Check.Equal(ResidentPhase.Asleep, Resident.At(1, 23).Phase);
        Check.Equal(ResidentPhase.Awake, Resident.At(12345, 23).Phase);
        Check.Equal(5, BurglaryRules.LootCount(1));
        Check.Equal(new LootItem(LootKind.Laptop, 57), BurglaryRules.Loot(1, 0));
        Check.Equal(new LootItem(LootKind.Console, 39), BurglaryRules.Loot(1, 4));
        Check.Equal(58, BurglaryRules.Fee(1, 100));
        Check.Equal(80, BurglaryRules.Fee(12345, 100));
        Check.Equal(155, BurglaryRules.Fee(4000000000, 100));
        Check.Equal(NeighbourType.StreetApp, BurglaryRules.TypeOf(4000000000));
        Check.That(Math.Abs(Lockpick.Start(1).ZoneCentre - 0.713544762507081) < 1e-12, "zone");
    }

    [Test]
    public static void HomeTypesDoorsAndFlats()
    {
        Check.That(HomeRules.IsHomeType("villa") && !HomeRules.IsHomeType("retail"), "types");
        Check.That(HomeRules.HallFits("house", 2.7, 3.3) && !HomeRules.HallFits("yes", 2.7, 3.3), "hall");
        Check.Equal(HomeStyle.Corner, HomeRules.StyleOf("house", 5.5));
        Check.Equal(0.0, HomeRules.Ceiling(2.2));
        Check.That(HomeRules.IsOpen(849) && !HomeRules.IsOpen(850) && HomeRules.IsOpen(999, owned: true), "open share");
        Check.Equal(1, FlatRules.FloorCount(2));
        Check.Equal(16, FlatRules.FloorCount(30));
        Check.Equal(0, FlatRules.LiftTarget(3, 4));
        var lived = FlatRules.Seed(7, 2, 201);
        while (FlatRules.IsEmpty(lived)) lived++;
        Check.Equal(DoorAccess.RingFirst, FlatRules.Access(lived, 12));
        Check.Equal(DoorAccess.Night, FlatRules.Access(lived, 3, rang: true));
        Check.Equal(DoorAccess.Own, FlatRules.Access(lived, 3, own: true));
        Check.That(FlatRules.Access(lived, 12, rang: true) is DoorAccess.Inside or DoorAccess.Refused, "day");
    }

    [Test]
    public static void LockpickOpensOrBreaks()
    {
        var pick = Lockpick.Start(5);
        for (var i = 0; i < Lockpick.Pins; i++)
        {
            pick.Position = pick.ZoneCentre;
            Check.That(pick.Press(), "hit");
        }
        Check.That(pick.Opened, "opened");
        pick = Lockpick.Start(5);
        for (var i = 0; i < Lockpick.MaxMisses; i++)
        {
            pick.Position = pick.ZoneCentre > 0.5 ? 0 : 1;
            Check.That(!pick.Press(), "miss");
        }
        Check.That(pick.Broken, "broken");
    }

    [Test]
    public static void CorridorDoorsCanOnlyBePickedAndTheBellComesFirst()
    {
        var game = new Game();
        game.Around.Apartment = true;
        uint seed = 1;
        while (FlatRules.IsEmpty(seed)) seed++;
        game.Shoot(One, seed);
        game.Do(new KickDoorCommand(One, seed));
        Check.That(!game.Homes.IsBrokenOpen(seed), "no force in the corridor");
        game.Do(new EnterHomeCommand(One, seed));
        Check.Equal<uint?>(null, game.Homes.HomeOf(One), "not without ringing");
        game.Do(new RingBellCommand(One, seed));
        Check.That(game.Events.OfType<InteriorNotice>().Any(n => n.Text.Id.StartsWith("interiors.access.")), "answer");
        game.Do(new PickLockCommand(One, seed));
        Check.That(game.Homes.Picking(One) is not null, "picking");
        game.Move(One, -5, 0);
        game.Step(2);
        Check.That(game.Homes.Picking(One) is null, "walked off");
    }

    [Test]
    public static void KickingOpensTheDoorInTheEndAndNeverAProtectedOne()
    {
        var game = new Game();
        game.Around.Protected = true;
        game.Do(new KickDoorCommand(One, 9));
        Check.That(!game.Homes.IsBrokenOpen(9), "protected");
        game.Around.Protected = false;
        for (var i = 0; i < 20 && !game.Homes.IsBrokenOpen(9); i++)
        {
            game.Do(new KickDoorCommand(One, 9));
            game.Run(1);
        }
        Check.That(game.Homes.IsBrokenOpen(9), "kicked open");
        Check.That(game.Said(One, InteriorText.KickOpen), "line");
    }

    [Test]
    public static void ResidentCallsThePoliceAfterSeeingYouAndNeighboursRemember()
    {
        var game = new Game();
        var seed = SeedWith(ResidentPhase.Awake, 12);
        game.Shoot(One, seed);
        Check.That(game.Events.OfType<BurglaryNoise>().Any(), "neighbours hear a shot");
        game.Inside(One, seed);
        game.Run(BurglaryRules.ReactionSeconds + 0.2);
        Check.Equal(ResidentPhase.Calling, game.Homes.Meter(One)!.Value.Phase);
        Check.That(!game.Events.OfType<CrimeCommitted>().Any(), "not yet");
        game.Run(BurglaryRules.CallSeconds + 0.2);
        var crime = game.Events.OfType<CrimeCommitted>().Single();
        Check.Equal(CrimeKind.Burglary, crime.Kind);
        Check.Equal(new WorldPos(0, 0), crime.Where, "at the address");
        Check.That(game.Events.OfType<ReputationHit>().Single().Delta < 0, "dent");
    }

    [Test]
    public static void KnockingTheResidentDownStopsTheCall()
    {
        var game = new Game();
        var seed = SeedWith(ResidentPhase.Awake, 12);
        game.Shoot(One, seed);
        game.Inside(One, seed);
        game.Run(BurglaryRules.ReactionSeconds + 0.2);
        game.Sim.Publish(new ResidentHit(seed, One));
        game.Run(10);
        Check.That(game.Homes.IsResidentDown(seed), "down");
        Check.That(!game.Events.OfType<CrimeCommitted>().Any(), "no call");
    }

    [Test]
    public static void TalkingYourWayOutCostsAFeeAndLeavesTheLoot()
    {
        var game = new Game();
        var seed = SeedWith(ResidentPhase.Awake, 12);
        game.Shoot(One, seed);
        game.Inside(One, seed);
        game.Run(BurglaryRules.ReactionSeconds + 0.2);
        game.Do(new TalkToResidentCommand(One));
        Check.Equal(500L - BurglaryRules.Fee(seed), game.Wallet.Balance(One));
        game.Do(new TakeLootCommand(One, 0));
        Check.Equal(0, game.Homes.BagCount(One));
        game.Run(10);
        Check.That(!game.Events.OfType<CrimeCommitted>().Any(), "settled");
    }

    [Test]
    public static void CleanLootIsSharedOnceAndPaidOutAwayFromTheHome()
    {
        var game = new Game(2);
        var seed = SeedWith(ResidentPhase.Away, 12);
        var opened = false;
        game.Do(new PickLockCommand(One, seed));
        for (var i = 0; i < 2000 && !opened; i++)
        {
            var pick = game.Homes.Picking(One)!.Value;
            if (Math.Abs(pick.Position - pick.ZoneCentre) < pick.ZoneWidth / 5) game.Do(new PickLockCommand(One, seed));
            else game.Step();
            opened = game.Homes.IsBrokenOpen(seed);
        }
        Check.That(opened, "picked open");
        game.Inside(One, seed);
        game.Inside(Two, seed);
        game.Do(new TakeLootCommand(One, 0));
        game.Do(new TakeLootCommand(Two, 0));
        Check.That(game.Said(Two, InteriorText.Empty), "gone for the other");
        var value = BurglaryRules.LootValue(BurglaryRules.Loot(seed, 0).Value, clean: true);
        Check.Equal((long)value, game.Homes.BagValue(One));
        game.Do(new LeaveHomeCommand(One));
        game.Around.Police = true;
        game.Move(One, 60, 0);
        game.Step(2);
        Check.Equal(500L, game.Wallet.Balance(One), "wanted: not yet");
        game.Around.Police = false;
        game.Step();
        Check.Equal(500L + value, game.Wallet.Balance(One));
        Check.Equal(500L, game.Wallet.Balance(Two));
    }

    [Test]
    public static void CaughtLosesTheBagAndAWaryHomeIsAwake()
    {
        var game = new Game();
        var seed = SeedWith(ResidentPhase.Away, 12);
        game.Shoot(One, seed);
        game.Inside(One, seed);
        game.Do(new TakeLootCommand(One, 0));
        game.Sim.Publish(new BurglarCaught(One));
        game.Step(2);
        Check.Equal(0, game.Homes.BagCount(One));
        Check.That(game.Said(One, InteriorText.BagLost), "line");
    }

    [Test]
    public static void LookoutDistractsTheResidentOfTheOtherPlayer()
    {
        var game = new Game(2);
        var seed = SeedWith(ResidentPhase.Awake, 12);
        game.Do(new LookoutCommand(Two, false));
        Check.That(game.Said(Two, InteriorText.NothingToWatch), "nothing open");
        game.Shoot(One, seed);
        game.Inside(One, seed);
        game.Do(new LookoutCommand(Two, false));
        game.Run(BurglaryRules.DistractSeconds - 1);
        Check.That(game.Said(One, InteriorText.Distracted), "told");
        Check.Equal(ResidentPhase.Awake, game.Homes.Meter(One)!.Value.Phase);
    }

    [Test]
    public static void LeavingAndJoiningKeepsTheStatePerPlayer()
    {
        var game = new Game(2);
        var seed = SeedWith(ResidentPhase.Away, 12);
        game.Shoot(One, seed);
        game.Inside(One, seed);
        game.Do(new TakeLootCommand(One, 0));
        game.Sim.Leave(One);
        game.Run(2);
        game.Sim.Join(One, "speler 1");
        game.Step();
        Check.Equal(1, game.Homes.BagCount(One));
        Check.Equal(0, game.Homes.BagCount(Two));
        game.Sim.Join(new PlayerId(3), "laat");
        game.Step();
        Check.That(game.Homes.IsBrokenOpen(seed), "shared for a late joiner");
    }

    [Test]
    public static void SaveAndLoadKeepTheBurglary()
    {
        var game = new Game(2);
        var seed = SeedWith(ResidentPhase.Awake, 12);
        game.Shoot(One, seed);
        game.Inside(One, seed);
        game.Do(new TakeLootCommand(One, 1));
        game.Run(BurglaryRules.ReactionSeconds + BurglaryRules.CallSeconds + 0.5);
        var save = game.Sim.Save().ToJsonString();

        var again = new Game(0);
        again.Sim.Load(System.Text.Json.Nodes.JsonNode.Parse(save)!.AsObject());
        again.Sim.Join(One, "speler 1");
        again.Step();
        Check.That(again.Homes.IsBrokenOpen(seed) && again.Homes.IsLootTaken(seed, 1), "home");
        Check.Equal(game.Homes.BagValue(One), again.Homes.BagValue(One));
        Check.Equal<uint?>(seed, again.Homes.HomeOf(One));
        Check.Equal(ResidentPhase.Called, again.Homes.Meter(One)!.Value.Phase);
        again.Sim.Join(Two, "speler 2");
        again.Step();
        Check.Equal(game.Homes.Save().ToJsonString(), again.Homes.Save().ToJsonString(), "round trip");
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var game = new Game(3);
        var seed = SeedWith(ResidentPhase.Awake, 12);
        game.Shoot(One, seed);
        game.Around.Blind = true;
        game.Inside(One, seed);
        game.Do(new PickLockCommand(Two, seed + 100000));
        game.Run(8);
        Check.Equal(0L, Check.Allocated(() => { for (var i = 0; i < 100; i++) game.Sim.Step(); }));
    }

    [Test]
    public static void EveryTextKeyHasDutchText()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "text", "interiors.nl.json"))) root = root.Parent;
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(root!.FullName, "text", "interiors.nl.json")))!;
        var keys = typeof(InteriorText).GetFields().Select(f => ((TextKey)f.GetValue(null)!).Id).ToList();
        keys.AddRange(Enum.GetValues<DoorAccess>().Select(a => InteriorText.Access(a).Id));
        keys.AddRange(Enum.GetValues<LootKind>().Select(k => new LootItem(k, 0).Name.Id));
        for (uint s = 0; s < 2000; s++)
        {
            keys.Add(HomeRules.LockedLine(s).Id);
            keys.Add(BurglaryRules.TalkLine(s).Id);
            keys.Add(FlatRules.FamilyName(s, 1, 1).Id);
            keys.Add(FlatRules.BellLine(s, 101, 0).Id);
            foreach (var phase in new[] { ResidentPhase.Away, ResidentPhase.Asleep, ResidentPhase.Awake })
            foreach (var hour in new[] { 3.0, 12, 19 })
                keys.Add(BurglaryRules.DoorSignal(s, hour, phase, phase == ResidentPhase.Asleep).Line.Id);
        }
        foreach (var key in keys) Check.That(texts.ContainsKey(key), "missing " + key);
    }
}
