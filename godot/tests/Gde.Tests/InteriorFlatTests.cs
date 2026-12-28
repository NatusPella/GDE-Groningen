using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Interiors;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

public static class InteriorFlatTests
{
    // a block of flats by hand: the hall downstairs, one gallery with door 101 and the apartment behind it
    private static InteriorPlan Block(long id)
    {
        var planned = new InteriorPlanner(Content).Plan(Box(id, 12, 12, "apartments", 9))!;
        Layout Floor(double u0, double u1) => new() { Hall = new Rect(u0, u1, 0, 9), Height = 2.7, Palette = planned.Layout.Palette };
        var gallery = Floor(-6, 6);
        gallery.Use.Add(new UseSpot("aanbellen", -2, 3, 0.8) { Number = 101, Name = "De Test" });
        var flat = Floor(-6, -1);
        flat.Use.Add(new UseSpot("gang", -2, 3, 0.8));
        BakedLevel Level(int floor, int apartment, Layout layout) => new(floor, apartment, "", layout, [], null);
        var baked = new BakedInterior(planned.Kind, planned.Variant, "", "", planned.Seed, planned.Frame, 1.2, 2.2, [],
            [Level(0, 0, planned.Layout), Level(1, 0, gallery), Level(1, 101, flat)]);
        return InteriorPlanner.Of(id, baked);
    }

    private const int Flat = 2;

    private static (Rig Rig, InteriorPlan Block) Inside()
    {
        var rig = new Rig();
        var block = Block(rig.Home.Building + 1000);
        rig.World.Plans[block.Building] = block;
        // the street door stands open for this player, the apartment keeps its own lock
        rig.System.SetAccess(rig.Me, false, true);
        rig.Put(rig.Me, block.Door);
        rig.Do(new EnterBuilding(rig.Me, block.Building));
        rig.System.SetAccess(rig.Me, false, false);
        rig.Put(rig.Me, FlatPlans.Door(block, Flat));
        return (rig, block);
    }

    private static void Pick(Rig rig, InteriorPlan block)
    {
        rig.Do(new StartLockPick(rig.Me, block.Building, Flat));
        for (var i = 0; i < 3000 && !rig.System.BrokenOpen(block.Building, Flat); i++)
        {
            rig.Step();
            if (rig.System.TryGetPick(rig.Me, out var at, out var from, out var to, out _, out _) && at > from + 0.02 && at < to - 0.02)
                rig.Do(new PressLockPick(rig.Me));
        }
    }

    [Test]
    public static void TheLockOfAnApartmentIsPickedOnTheGallery()
    {
        var (rig, block) = Inside();
        Check.That(rig.System.CanBurgleFlat(rig.Me, block, Flat), "locked");
        Pick(rig, block);
        Check.That(rig.System.BrokenOpen(block.Building, Flat), "open");
        Check.That(!rig.System.BrokenOpen(block.Building), "the street door has its own lock");
        Check.That(rig.Seen<HomeBrokenOpen>().Any(e => e.Flat == Flat), "everyone hears which door");
        rig.Do(new EnterFlat(rig.Me, Flat));
        Check.Equal(Flat, rig.System.FlatOf(rig.Me));
        var spots = rig.System.LootSpots(block.Building, Flat).ToList();
        Check.That(spots.Count > 0 && spots.All(s => block.Frame.ToLocal(s.Position.X, s.Position.Y).U < -1), "loot inside the apartment");
        rig.Put(rig.Me, spots[0].Position);
        rig.Do(new TakeLoot(rig.Me));
        Check.That(rig.Seen<LootTaken>().Any(e => e.Flat == Flat), "taken");
        rig.Do(new LeaveFlat(rig.Me));
        Check.Equal(0, rig.System.FlatOf(rig.Me));
    }

    [Test]
    public static void NobodyWalksIntoALockedApartment()
    {
        var (rig, block) = Inside();
        rig.World.Hour = 3; // night: nobody opens
        rig.Do(new EnterFlat(rig.Me, Flat));
        Check.Equal(0, rig.System.FlatOf(rig.Me));
    }

    [Test]
    public static void ABrokenApartmentIsSavedAndReachesAGuest()
    {
        var (rig, block) = Inside();
        Pick(rig, block);
        rig.Do(new EnterFlat(rig.Me, Flat));
        var saved = rig.System.Save().ToJsonString();
        var again = new InteriorSystem(Content, rig.Money, rig.World);
        again.Load(JsonNode.Parse(saved)!);
        Check.That(again.BrokenOpen(block.Building, Flat), "still open");
        Check.Equal(Flat, again.FlatOf(rig.Me));

        var homes = new List<OpenHome>();
        var indoors = new List<IndoorState>();
        rig.System.CopyState(rig.Sim.Players, homes, indoors);
        var guest = new InteriorSystem(Content, rig.Money, rig.World);
        guest.Mirror(homes, indoors);
        Check.That(guest.BrokenOpen(block.Building, Flat), "a guest sees the door open");
        Check.Equal(block.Building, guest.InsideOf(rig.Me));
        Check.Equal(Flat, guest.FlatOf(rig.Me));
        guest.Mirror([], []);
        Check.That(!guest.BrokenOpen(block.Building, Flat) && guest.InsideOf(rig.Me) == 0, "gone again");
    }

    [Test]
    public static void AnApartmentDoorIsKickedOrShotOpenLikeAFrontDoor()
    {
        var (rig, block) = Inside();
        for (var i = 0; i < 40 && !rig.System.BrokenOpen(block.Building, Flat); i++)
        {
            rig.Do(new KickDoor(rig.Me, block.Building, Flat));
            rig.Step(30);
        }
        Check.That(rig.System.BrokenOpen(block.Building, Flat), "kicked open");
        Check.That(!rig.System.BrokenOpen(block.Building), "not the street door");

        (rig, block) = Inside();
        rig.Do(new ShootLock(rig.Me, block.Building, Flat));
        Check.That(!rig.System.BrokenOpen(block.Building, Flat), "no gun");
        rig.World.Gun = true;
        rig.Do(new ShootLock(rig.Me, block.Building, Flat));
        Check.That(rig.System.BrokenOpen(block.Building, Flat), "shot open");
    }

    [Test]
    public static void APartnerFollowsIntoABrokenApartment()
    {
        var (rig, block) = Inside();
        var mate = new PlayerId(2);
        rig.Sim.Join(mate, "b");
        rig.Put(mate, block.Door);
        rig.System.SetAccess(mate, false, true);
        rig.Do(new EnterBuilding(mate, block.Building));
        rig.System.SetAccess(mate, false, false);
        rig.World.Hour = 3;
        rig.Do(new EnterFlat(mate, Flat));
        Check.Equal(0, rig.System.FlatOf(mate));
        Pick(rig, block);
        rig.Do(new EnterFlat(mate, Flat));
        Check.Equal(Flat, rig.System.FlatOf(mate));
        var spot = rig.System.LootSpots(block.Building, Flat).First();
        rig.Put(mate, spot.Position);
        rig.Do(new TakeLoot(mate));
        Check.That(rig.Seen<LootTaken>().Any(e => e.Player == mate), "the partner takes it");
        Check.That(rig.System.LootSpots(block.Building, Flat).All(s => s.Index != spot.Index), "gone for both");
        Check.Equal(0, rig.System.BagCount(rig.Me));
    }

    [Test]
    public static void TwoInTheSameHomeSplitTheBagInHalves()
    {
        var (rig, block) = Inside();
        var mate = new PlayerId(2);
        rig.Sim.Join(mate, "b");
        rig.Put(mate, block.Door);
        rig.System.SetAccess(mate, false, true);
        rig.Do(new EnterBuilding(mate, block.Building));
        rig.System.SetAccess(mate, false, false);
        Pick(rig, block);
        rig.Do(new EnterFlat(rig.Me, Flat));
        rig.Do(new EnterFlat(mate, Flat));
        var spot = rig.System.LootSpots(block.Building, Flat).First();
        rig.Put(rig.Me, spot.Position);
        rig.Do(new TakeLoot(rig.Me));
        var value = rig.System.BagValue(rig.Me);
        Check.That(value > 0, "in the bag");
        rig.Do(new LeaveBuilding(rig.Me));
        rig.Put(rig.Me, new WorldPos(block.Door.X + 100, block.Door.Y));
        rig.Step(2);
        var got = rig.Seen<LootSecured>().ToList();
        Check.Equal(2, got.Count);
        Check.Equal(value / 2, rig.Money.Balance(mate));
        Check.That(rig.Money.Balance(rig.Me) >= value - value / 2, "the other half, plus a wish if it was one");
    }

    [Test]
    public static void SeatsFollowTheFurniture()
    {
        var layout = Block(5).Layout;
        layout.Items.Clear();
        layout.Items.Add(new Item("pew", 0, 4, 3, 0.5, 0.9, 0, Face.Back, true, false));
        layout.Items.Add(new Item("table", 1, 2, 1, 1, 0.7, 0, Face.Door, true, false));
        var seat = InteriorSeats.Of(layout).Single();
        Check.That(seat.Kind == SeatKind.Pew && seat.FaceV == 1, "faces the front");
        Check.Equal((1.2, 4.0), seat.Nearest(9, 3));
        Check.That(SitCamera.Of(seat.Kind).Lift > SitCamera.Of(SeatKind.Bench).Lift, "over the back rest");
    }
}
