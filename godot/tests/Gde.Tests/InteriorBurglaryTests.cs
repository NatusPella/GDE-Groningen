using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Interiors;
using Gde.Police;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

public static class InteriorBurglaryTests
{
    private static readonly Func<BurglaryRules, ulong, bool> Away = (r, s) => r.NewResident(s, 13).State == ResidentState.Away;
    private static readonly Func<BurglaryRules, ulong, bool> Home = (r, s) => r.NewResident(s, 13).State == ResidentState.Awake;

    [Test]
    public static void LockedDoorKeepsPlayersOut()
    {
        var rig = new Rig();
        rig.Enter();
        Check.Equal(0L, rig.System.InsideOf(rig.Me));
        Check.That(rig.Noticed(InteriorText.Locked), "told it is locked");
    }

    [Test]
    public static void TakenFarAwayFromInsideLeavesTheBuilding()
    {
        var rig = new Rig();
        rig.KickOpen();
        rig.Enter();
        Check.That(rig.System.InsideOf(rig.Me) == rig.Home.Building, "inside");
        rig.Put(rig.Me, new WorldPos(rig.Home.Door.X + 5000, rig.Home.Door.Y));
        rig.Step();
        Check.Equal(0L, rig.System.InsideOf(rig.Me));
    }

    [Test]
    public static void PickingOpensTheLockQuietly()
    {
        var rig = new Rig();
        rig.Do(new StartLockPick(rig.Me, rig.Home.Building));
        for (var i = 0; i < 3000 && !rig.System.BrokenOpen(rig.Home.Building); i++)
        {
            rig.Step();
            if (rig.System.TryGetPick(rig.Me, out var at, out var from, out var to, out _, out _) && at > from + 0.02 && at < to - 0.02)
                rig.Do(new PressLockPick(rig.Me));
        }
        Check.That(rig.System.BrokenOpen(rig.Home.Building), "open");
        Check.That(!rig.Seen<BurglaryNoise>().Any(), "silent");
    }

    [Test]
    public static void FourMissesBreakThePick()
    {
        var rig = new Rig();
        rig.Do(new StartLockPick(rig.Me, rig.Home.Building));
        for (var i = 0; i < 2000 && !rig.Noticed(InteriorText.PickBroken); i++)
        {
            rig.Step();
            if (rig.System.TryGetPick(rig.Me, out var at, out var from, out var to, out _, out _) && (at < from - 0.05 || at > to + 0.05))
                rig.Do(new PressLockPick(rig.Me));
        }
        rig.Do(new StartLockPick(rig.Me, rig.Home.Building));
        Check.That(!rig.System.TryGetPick(rig.Me, out _, out _, out _, out _, out _), "no new pick on this door");
    }

    [Test]
    public static void ShotNeedsAGunAndAim()
    {
        var rig = new Rig();
        var door = rig.Home.Door;
        var outside = new WorldPos(door.X, door.Y - 3);
        rig.Put(rig.Me, outside, Math.PI / 2);
        rig.Do(new ShootLock(rig.Me, rig.Home.Building));
        Check.That(!rig.System.BrokenOpen(rig.Home.Building), "no gun");
        rig.World.Gun = true;
        rig.Put(rig.Me, outside, -Math.PI / 2);
        rig.Do(new ShootLock(rig.Me, rig.Home.Building));
        Check.That(!rig.System.BrokenOpen(rig.Home.Building), "aiming away");
        rig.Put(rig.Me, outside, Math.PI / 2);
        rig.Do(new ShootLock(rig.Me, rig.Home.Building));
        rig.Step();
        Check.That(rig.System.BrokenOpen(rig.Home.Building), "shot open");
        Check.That(rig.Seen<BurglaryNoise>().Any(), "neighbours hear a shot");
    }

    private static void StandBy(Rig rig)
    {
        rig.KickOpen();
        rig.Enter();
        Check.That(rig.System.TryGetResident(rig.Home.Building, out _, out var at), "resident home");
        rig.Put(rig.Me, at);
    }

    [Test]
    public static void ResidentWhoSeesYouCallsThePolice()
    {
        var rig = new Rig(Home);
        StandBy(rig);
        rig.Step(30 * 7);
        var crime = rig.Seen<CrimeCommitted>().Single();
        Check.Equal(CrimeKind.Burglary, crime.Kind);
        Check.Equal(rig.Me, crime.Player);
        Check.That(rig.Seen<ReputationDeed>().Single().Delta < 0, "neighbours remember");
    }

    [Test]
    public static void KnockingTheResidentDownStopsTheCall()
    {
        var rig = new Rig(Home);
        StandBy(rig);
        rig.Step(30 * 2);
        rig.Do(new StrikeResident(rig.Me, false));
        rig.Step(30 * 8);
        Check.That(!rig.Seen<CrimeCommitted>().Any(), "no call");
        rig.System.TryGetResident(rig.Home.Building, out var resident, out _);
        Check.Equal(ResidentState.Down, resident.State);
    }

    [Test]
    public static void WhoeverIsInsideBelongsToThatGroundAndNoOther()
    {
        var rig = new Rig(Home);
        var door = rig.Home.Door;
        Check.That(!rig.System.Holds(rig.Me, door.X, door.Y), "outside nothing is held");
        rig.System.SetAccess(rig.Me, true, true);
        rig.Put(rig.Me, door);
        rig.Do(new EnterBuilding(rig.Me, rig.Home.Building));
        Check.Equal(rig.Home.Building, rig.System.InsideOf(rig.Me));
        Check.That(rig.System.Holds(rig.Me, door.X, door.Y + 3), "a spot in the building stays");
        Check.That(!rig.System.Holds(rig.Me, door.X + 500, door.Y), "a jump elsewhere steps out as before");
    }

    [Test]
    public static void AKnockedOutResidentComesRoundAndPhones()
    {
        var rig = new Rig(Home);
        StandBy(rig);
        rig.Step(30 * 2);
        rig.Do(new StrikeResident(rig.Me, false));
        rig.Step(30 * 50);
        Check.That(!rig.Seen<PoliceOffence>().Any(), "too soon");
        rig.Step(30 * 15);
        var report = rig.Seen<PoliceOffence>().Single();
        Check.Equal(Offence.ResidentReport, report.Kind);
        Check.Equal(rig.Me, report.Player);
        Check.That(rig.Seen<ReputationDeed>().Single().Delta < 0, "neighbours remember");
        rig.Step(30 * 90);
        Check.Equal(1, rig.Seen<PoliceOffence>().Count());
    }

    [Test]
    public static void TalkingYourWayOutCostsFees()
    {
        var rig = new Rig(Home);
        rig.Money.Set(1, 500);
        StandBy(rig);
        rig.Step(45);
        rig.Do(new TalkOut(rig.Me));
        rig.Step(30 * 8);
        var fee = 500 - rig.Money.Balance(rig.Me);
        Check.That(fee is >= 20 and <= 90, $"fee {fee}");
        Check.That(!rig.Seen<CrimeCommitted>().Any(), "no call");
        rig.Do(new TakeLoot(rig.Me));
        Check.Equal(0, rig.System.BagCount(rig.Me));
    }

    [Test]
    public static void CleanLootPaysMoreAndOnlyWhenYouGetAway()
    {
        var rig = new Rig(Away);
        rig.World.Gun = false;
        rig.Do(new StartLockPick(rig.Me, rig.Home.Building));
        for (var i = 0; i < 3000 && !rig.System.BrokenOpen(rig.Home.Building); i++)
        {
            rig.Step();
            if (rig.System.TryGetPick(rig.Me, out var at, out var from, out var to, out _, out _) && at > from + 0.02 && at < to - 0.02)
                rig.Do(new PressLockPick(rig.Me));
        }
        rig.Enter();
        var spots = rig.System.LootSpots(rig.Home.Building).ToList();
        Check.That(spots.Count is >= 3 and <= 5, $"{spots.Count} spots");
        rig.Put(rig.Me, spots[0].Position);
        rig.Do(new TakeLoot(rig.Me));
        rig.Step();
        var taken = rig.Seen<LootTaken>().Single();
        Check.That(taken.Clean, "clean");
        Check.Equal((long)taken.Value, rig.System.BagValue(rig.Me));
        Check.Equal(0L, rig.Money.Balance(rig.Me));
        rig.Do(new LeaveBuilding(rig.Me));
        rig.World.Wanted = 1;
        rig.Put(rig.Me, new WorldPos(100, 100));
        Check.Equal(0L, rig.Money.Balance(rig.Me), "wanted: not secured");
        rig.World.Wanted = 0;
        rig.Step();
        var wish = taken.Item.Id == "interiors.item." + rig.System.Rules.Wish(rig.World.Day).Id ? rig.System.Rules.Data.WishBonus : 0;
        Check.Equal((long)taken.Value + wish, rig.Money.Balance(rig.Me));
    }

    [Test]
    public static void ArrestLosesTheBag()
    {
        var rig = new Rig(Away);
        rig.KickOpen();
        rig.Enter();
        rig.Put(rig.Me, rig.System.LootSpots(rig.Home.Building).First().Position);
        rig.Do(new TakeLoot(rig.Me));
        rig.Sim.Publish(new PlayerArrested(rig.Me, 3, 100, rig.Home.Door));
        rig.Step(2);
        Check.Equal(0, rig.System.BagCount(rig.Me));
        Check.That(rig.Seen<LootLost>().Any(), "told");
    }

    [Test]
    public static void GoingDownLosesTheBag()
    {
        var rig = new Rig(Away);
        rig.KickOpen();
        rig.Enter();
        rig.Put(rig.Me, rig.System.LootSpots(rig.Home.Building).First().Position);
        rig.Do(new TakeLoot(rig.Me));
        rig.Sim.Publish(new PlayerDowned(rig.Me, 0, false));
        rig.Step(2);
        Check.Equal(0, rig.System.BagCount(rig.Me));
        Check.That(rig.Seen<LootLost>().Any(), "told");
    }

    [Test]
    public static void WorldIsSharedAndBagsAreNot()
    {
        var rig = new Rig(Away);
        var other = new PlayerId(2);
        rig.Sim.Join(other, "b");
        rig.KickOpen();
        rig.Put(other, rig.Home.Door);
        rig.Do(new EnterBuilding(other, rig.Home.Building));
        rig.Enter();
        var first = rig.System.LootSpots(rig.Home.Building).First();
        rig.Put(other, first.Position);
        rig.Do(new TakeLoot(other));
        Check.Equal(1, rig.System.BagCount(other));
        Check.Equal(0, rig.System.BagCount(rig.Me));
        Check.That(rig.System.LootSpots(rig.Home.Building).All(s => s.Index != first.Index), "gone for everyone");
        rig.Sim.Leave(other);
        rig.Step(2);
        Check.Equal(0L, rig.System.InsideOf(other));
    }

    [Test]
    public static void SaveAndLoadKeepTheState()
    {
        var rig = new Rig(Away);
        rig.KickOpen();
        rig.Enter();
        rig.Put(rig.Me, rig.System.LootSpots(rig.Home.Building).First().Position);
        rig.Do(new TakeLoot(rig.Me));
        var saved = JsonNode.Parse(rig.System.Save().ToJsonString())!;
        var copy = new InteriorSystem(Content, rig.Money, rig.World);
        copy.Load(saved);
        Check.Equal(rig.System.Save().ToJsonString(), copy.Save().ToJsonString());
        Check.That(copy.BrokenOpen(rig.Home.Building), "open");
        Check.Equal(rig.System.BagValue(rig.Me), copy.BagValue(rig.Me));
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var rig = new Rig((r, s) => r.NewResident(s, 3).State == ResidentState.Asleep, hour: 3);
        rig.Do(new StartLockPick(rig.Me, rig.Home.Building));
        var context = new SimContext(rig.Sim);
        Check.Equal(0L, Check.Allocated(() => rig.System.Tick(context)), "picking");
        rig.KickOpen();
        rig.Enter();
        rig.System.TryGetResident(rig.Home.Building, out var resident, out _);
        Check.That(resident.State is ResidentState.Asleep or ResidentState.Awake or ResidentState.Calling or ResidentState.Called, "home");
        rig.Step(30 * 10);
        Check.Equal(0L, Check.Allocated(() => rig.System.Tick(context)), "inside");
    }

    [Test]
    public static void EveryTextKeyExists()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            var file = Path.Combine(dir.FullName, "text", "interiors.nl.json");
            if (!File.Exists(file)) continue;
            var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(file))!;
            var keys = typeof(InteriorText).GetFields().Select(f => ((TextKey)f.GetValue(null)!).Id)
                .Concat(Content.Burglary.Loot.Select(l => "interiors.item." + l.Id))
                .Concat(Content.Plans.Plans.Keys.Select(k => "interiors.kind." + k.Split(':')[^1]));
            foreach (var key in keys) Check.That(texts.ContainsKey(key), "missing " + key);
            return;
        }
        throw new InvalidOperationException("interiors.nl.json not found");
    }
}
