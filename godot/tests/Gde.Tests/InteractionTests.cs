using Gde.Ui;

namespace Gde.Tests;

public static class InteractionTests
{
    private static Thing Put(InteractionBoard board, string id, double x, double y, Tier tier = Tier.World, string key = "interact")
    {
        var thing = board.At(id, x, y, 1, tier);
        thing.Add(new Choice(id, () => { }, key));
        return thing;
    }

    [Test]
    public static void OneFocusByDistanceViewAndHold()
    {
        var board = new InteractionBoard();
        Put(board, "ahead", 0, 2);
        Put(board, "behind", 0, -1.6);
        var picker = new FocusPicker();
        Check.Equal("ahead", picker.Pick(board.Things, 0, 0, 0, 1)!.Id, "what one looks at wins over what is a bit nearer behind");
        Check.Equal("behind", picker.Pick(board.Things, 0, 0, 0, -1)!.Id, "turned round");
        board.Clear();
        Put(board, "a", 0, 2);
        Put(board, "b", 0, 1.8);
        picker.Forget();
        Check.Equal("b", picker.Pick(board.Things, 0, 0, 0, 1)!.Id);
        board.Clear();
        Put(board, "a", 0, 1.6);
        Put(board, "b", 0, 1.8);
        Check.Equal("b", picker.Pick(board.Things, 0, 0, 0, 1)!.Id, "a small difference does not move the focus");
    }

    [Test]
    public static void AWallHidesAThingAndATierGoesFirst()
    {
        var board = new InteractionBoard();
        Put(board, "shop", 0, 1);
        Put(board, "car", 3, 0);
        var picker = new FocusPicker();
        Check.Equal("car", picker.Pick(board.Things, 0, 0, 0, 1, (_, _, x, _) => x != 0)!.Id, "behind a wall");
        Put(board, "bus", 0, 9, Tier.Self);
        Check.Equal("bus", picker.Pick(board.Things, 0, 0, 0, 1)!.Id, "about yourself first");
        Check.That(FocusPicker.Crosses(0, 0, 0, 5, -1, 2, 1, 2), "a wall halfway");
        Check.That(!FocusPicker.Crosses(0, 0, 0, 5, -1, 4.8, 1, 4.8), "the wall the door is in");
    }

    [Test]
    public static void KeysAndMergingOfOneThing()
    {
        var board = new InteractionBoard();
        var thing = Put(board, "site", 0, 0);
        Check.That(ReferenceEquals(thing, board.At("site", 0, 0, 1)), "the same id is the same thing");
        thing.Add(new Choice("sit", () => { }, "use"));
        Check.Equal("site", thing.For("interact")!.Verb);
        Check.Equal("sit", thing.For("use")!.Verb);
        Check.That(thing.For("talk") is null, "only the main key falls back");
    }

    [Test]
    public static void TheCardStaysOnScreenAndDoesNotTremble()
    {
        var place = new PromptPlacement();
        var first = place.Step("a", (-500, 2000), 200, 80, 1920, 1080, 0.016);
        Check.Equal((16.0, 984.0), first, "clamped at the edges");
        place.Step("b", (960, 500), 200, 80, 1920, 1080, 0.016);
        Check.Equal((860.0, 420.0), place.Step("b", (961, 500), 200, 80, 1920, 1080, 0.016), "a pixel of noise is ignored");
    }

    [Test]
    public static void TapOrHold()
    {
        var hold = new HoldToChoose();
        hold.Press();
        Check.Equal((false, false), hold.Step(true, 0.1));
        Check.Equal((true, false), hold.Step(false, 0.1));
        hold.Press();
        Check.Equal((false, true), hold.Step(true, 0.4));
        Check.That(!hold.Waiting, "the wheel opens once");
    }

    [Test]
    public static void PromptTextsFallApart()
    {
        var (told, keys) = PromptParts.Parse("Lift, verdieping 2 · E: omhoog · F: omlaag");
        Check.Equal("Lift, verdieping 2", told[0]);
        Check.Equal(new KeyHint("F", "omlaag"), keys[1]);
        Check.Equal("Ballon", PromptParts.Verb("E - Ballon"));
        Check.Equal("Opstaan", PromptParts.Verb("Opstaan"));
        Check.Equal("de Reep", PromptParts.Verb("E: de Reep"));
        Check.Equal("niveau Normaal", PromptParts.Verb("D-pad links: niveau Normaal"));
    }
}
