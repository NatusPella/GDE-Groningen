using Gde.Core;
using Gde.Interiors;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

public static class BurglaryHintTests
{
    [Test]
    public static void TheMeterFollowsTheResident()
    {
        var rules = new BurglaryRules(Content.Burglary);
        Check.That(rules.Meter(new Resident { State = ResidentState.Away }) is null, "nobody home");
        Check.That(rules.Meter(new Resident { State = ResidentState.Down }) is null, "out cold");
        Check.Equal("interiors.meter.deep", rules.Meter(new Resident { State = ResidentState.Asleep })!.Value.Line.Id);
        Check.Equal("interiors.meter.almost", rules.Meter(new Resident { State = ResidentState.Asleep, Sleep = 0.9 })!.Value.Line.Id);
        Check.Equal("interiors.meter.seen", rules.Meter(new Resident { State = ResidentState.Awake, Seeing = 0.5 })!.Value.Line.Id);
        Check.Equal("interiors.meter.heard", rules.Meter(new Resident { State = ResidentState.Awake, Alert = 3 })!.Value.Line.Id);
        var call = rules.Meter(new Resident { State = ResidentState.Calling, CallLeft = 2.2 })!.Value;
        Check.That(call.Seconds == 3 && call.Fill > 0.5 && call.Fill < 0.6, "the call clock runs down");
    }

    [Test]
    public static void TheDoorHintsAndSometimesMisleads()
    {
        var lies = 0;
        for (var seed = 1UL; seed <= 600; seed++)
        {
            var line = BurglaryRules.DoorSignal(seed, 3, ResidentState.Away).Id;
            Check.That(line is "interiors.door.dark" or "interiors.door.tv", line);
            if (line != "interiors.door.dark") lies++;
            Check.Equal(line, BurglaryRules.DoorSignal(seed, 3, ResidentState.Away).Id);
        }
        Check.That(lies > 50 && lies < 160, "about one in six: " + lies);
    }

    [Test]
    public static void AGuestSeesTheSameCallClock()
    {
        var rig = new Rig((r, s) => r.NewResident(s, 13).State == ResidentState.Awake);
        rig.KickOpen();
        rig.Enter();
        Check.That(rig.System.TryGetResident(rig.Home.Building, out _, out var at), "home");
        rig.Put(rig.Me, at);
        rig.Step(45);
        Check.That(rig.System.TryGetResident(rig.Home.Building, out var host, out _), "home");
        var homes = new List<OpenHome>();
        var indoors = new List<IndoorState>();
        rig.System.CopyState(rig.Sim.Players, homes, indoors);
        var guest = new InteriorSystem(Content, rig.Money, rig.World);
        guest.Mirror(homes, indoors);
        Check.That(guest.TryGetResident(rig.Home.Building, out var seen, out _), "mirrored");
        Check.Equal(host, seen);
    }

    [Test]
    public static void ACoinDistractsOnceAndSjabbeWantsSomethingElseEachDay()
    {
        var rig = new Rig((r, s) => r.NewResident(s, 13).State == ResidentState.Awake);
        rig.KickOpen();
        rig.Enter();
        // a coin only fools somebody who has not seen you: step out of sight first
        var door = rig.Home.Door;
        for (var step = 0; step < 144 && Seeing(rig) > 0; step++)
        {
            rig.Put(rig.Me, new WorldPos(door.X + step % 12 - 6, door.Y + step / 12 - 6));
            rig.Step(8);
        }
        rig.Do(new TossCoin(rig.Me));
        Check.That(rig.Noticed(InteriorText.Tossed), "tossed");
        Check.That(rig.System.TryGetResident(rig.Home.Building, out var resident, out _) && resident.Distracted > 0, "looks away");
        rig.Do(new TossCoin(rig.Me));
        Check.That(rig.Noticed(InteriorText.TossUsed), "only once");
        Check.That(rig.System.Rules.Wish(1).Id != rig.System.Rules.Wish(2).Id, "another wish tomorrow");
        var (left, total, _) = rig.System.Job(rig.Home.Building);
        Check.That(left == total && total is >= 3 and <= 5, "the list counts the loot");
    }

    private static double Seeing(Rig rig)
    {
        var homes = new List<OpenHome>();
        rig.System.CopyState(rig.Sim.Players, homes, []);
        return homes[0].Seeing;
    }

    [Test]
    public static void AGuestWhoTalkedOutHasNoMeterLeft()
    {
        var rig = new Rig((r, s) => r.NewResident(s, 13).State == ResidentState.Awake);
        rig.Money.Set(1, 500);
        rig.KickOpen();
        rig.Enter();
        Check.That(rig.System.TryGetResident(rig.Home.Building, out _, out var at), "home");
        rig.Put(rig.Me, at);
        rig.Step(45);
        rig.Do(new TalkOut(rig.Me));
        Check.That(rig.System.Appeased(rig.Me, rig.Home.Building), "talked out");
        var homes = new List<OpenHome>();
        var indoors = new List<IndoorState>();
        rig.System.CopyState(rig.Sim.Players, homes, indoors);
        var guest = new InteriorSystem(Content, rig.Money, rig.World);
        guest.Mirror(homes, indoors);
        Check.That(guest.Appeased(rig.Me, rig.Home.Building), "the guest knows too");
    }
}

public static class BackDoorTests
{
    [Test]
    public static void AHomeCanBeOpenedAndEnteredAtTheBack()
    {
        // the box of the rig is 11 deep: the hall reaches its back wall
        var rig = new Rig();
        Check.That(rig.Home.Back is { } back && back.V > rig.Home.Layout.Hall.V1, "a back door in the facade");
        rig.Do(new KickDoor(rig.Me, rig.Home.Building, Back: true));
        Check.That(!rig.System.BrokenOpen(rig.Home.Building), "not from the front");
        rig.Put(rig.Me, rig.Home.BackDoor);
        for (var i = 0; i < 40 && !rig.System.BrokenOpen(rig.Home.Building); i++)
        {
            rig.Do(new KickDoor(rig.Me, rig.Home.Building, Back: true));
            rig.Step(30);
        }
        Check.That(rig.System.BrokenOpen(rig.Home.Building), "kicked open at the back");
        rig.Do(new EnterBuilding(rig.Me, rig.Home.Building, true));
        Check.Equal(rig.Home.Building, rig.System.InsideOf(rig.Me));
    }
}
