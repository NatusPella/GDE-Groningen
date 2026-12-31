using Gde.Core;
using Gde.Linked.Multiplayer;
using Gde.Story;
using Gde.Ui;
using Gde.Wardrobe;

namespace Gde.Tests;

/// <summary>The start of a new story: the creator, what is not celebrated and when what is explained.</summary>
public static class OpeningMenuTests
{
    private static readonly PlayerId One = new(1), Guest = new(2);

    private static WardrobeCatalog Catalog() => WardrobeCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "wardrobe"));

    [Test]
    public static void SkippingTheCreatorKeepsWhoIsPlayedAndDropsOnlyTheLook()
    {
        var creator = new Creator(Catalog());
        creator.Set("bouw", creator.Options("bouw").First(o => o.Id != creator.Value("bouw")).Id);
        creator.Hero = Hero.Anita;
        creator.Random();
        creator.Skip();
        Check.Equal(Hero.Anita, creator.Hero);
        var commands = creator.Commands(One).ToList();
        Check.Equal(2, commands.Count);
        Check.That(commands[0] is ChooseHeroCommand { Hero: Hero.Anita }, "who is played");
        Check.That(!commands.OfType<CreateCharacterCommand>().Any(), "a look was sent after skipping");
    }

    [Test]
    public static void OneCharacterModeOffersOnlyTheOneBeingMade()
    {
        var creator = new Creator(Catalog()) { Hero = Hero.Anita };
        Check.Equal("Anita", string.Join(',', creator.Who(true)));
        Check.Equal("Tammo,Anita", string.Join(',', creator.Who(false)));
    }

    [Test]
    public static void SomeoneWhoPlaysTessaAlreadyCanGoBackToTammo()
    {
        var creator = new Creator(Catalog()) { Hero = Hero.Anita };
        Check.That(!creator.Commands(One, Hero.Anita).Any(), "nothing changed, nothing sent");
        creator.Hero = Hero.Tammo;
        Check.That(creator.Commands(One, Hero.Anita).First() is ChooseHeroCommand { Hero: Hero.Tammo }, "the switch back");
    }

    [Test]
    public static void AJoinerGetsTheCreatorOnceAfterTheFilms()
    {
        var gate = new JoinerGate();
        var asked = 0;
        bool Arrived() => ++asked > 1;
        var ready = new JoinerMoment(true, false, false, false);
        Check.That(!gate.Due(ready with { Busy = true }, Arrived, 100), "during a film");
        Check.That(!gate.Due(ready, Arrived, JoinerGate.Calm - 1), "before it is calm");
        // the own game is not in the seat yet: asked again after another calm spell
        Check.That(!gate.Due(ready, Arrived, 1), "on a fresh seat");
        Check.That(!gate.Due(ready, Arrived, 1), "at once again");
        Check.That(gate.Due(ready, Arrived, JoinerGate.Calm), "not offered");
        Check.That(!gate.Due(ready, Arrived, 100), "offered twice");
        Check.That(!gate.Due(ready with { Guest = false }, Arrived, 100), "alone");
        Check.That(gate.Due(ready, () => true, JoinerGate.Calm), "not offered at the next visit");
    }

    [Test]
    public static void ASharedSaveThatComesLateBringsNoCreatorMidPlay()
    {
        var gate = new JoinerGate();
        var arrived = false;
        var ready = new JoinerMoment(true, false, false, false);
        for (var second = 0; second < JoinerGate.TooLate + JoinerGate.Calm; second++)
            Check.That(!gate.Due(ready, () => arrived, 1), "nothing has arrived");
        arrived = true;
        Check.That(!gate.Due(ready, () => arrived, JoinerGate.Calm), "offered in the middle of play");
    }

    [Test]
    public static void TheCreatorNeverComesOverAStoryUnderWay()
    {
        foreach (var moment in new[] { new JoinerMoment(true, false, true, false), new JoinerMoment(true, false, false, true) })
            Check.That(!new JoinerGate().Due(moment, () => true, JoinerGate.Calm), $"offered over {moment}");
    }

    [Test]
    public static void TheGuestsCharacterReachesTheHostAsTheGuests()
    {
        var table = new GuestActionTests.Table();
        var creator = new Creator(table.Mine.Wardrobe.Catalog) { Hero = Hero.Anita };
        creator.Random();
        foreach (var command in creator.Commands(table.Guest)) table.Client.Submit(command);
        table.Run(1);
        Check.That(table.Game.Wardrobe.Created(table.Guest, Hero.Anita), "not made at the host");
        Check.Equal(Hero.Anita, table.Game.Wardrobe.HeroOf(table.Guest));
        Check.That(table.Mine.Wardrobe.Created(table.Guest, Hero.Anita), "the guest does not see it");
        Check.That(!table.Game.Wardrobe.Created(One, Hero.Anita), "the host got the guest's character");
        Check.Equal(Hero.Tammo, table.Game.Wardrobe.HeroOf(One));
    }

    [Test]
    public static void TheOpeningIsNoSuccessToReport()
    {
        var model = new HudModel(One);
        model.On([new StepCompleted(One, "M00", 0)], _ => 1);
        model.Update(new HudInput(), 0.1);
        Check.That(model.Notices.Current is null, "a notice for the opening");
        model.On([new StepCompleted(One, "M01", 200)], _ => 1);
        Check.Equal("ui.notice.step_done", model.Notices.Current?.Text.Id);
        Check.That(Gde.Linked.Feedback.Nudges.Milestone("M00") is null, "the van after the opening");
        Check.Equal("nudges.van.idea", Gde.Linked.Feedback.Nudges.Milestone("M01")?.Id);
    }

    // one card after another, the way a player would see them
    private static List<string> Cards(Lessons lessons, in LessonMoment moment)
    {
        var shown = new List<string>();
        for (var i = 0; i < 12; i++)
        {
            lessons.Update(Lessons.Pause, moment, false);
            if (lessons.Current is { } id) shown.Add(id);
            lessons.Update(Lessons.Show, moment, false);
        }
        return shown;
    }

    [Test]
    public static void TheFirstStepsExplainWalkingThenTheCarAndTheMapLater()
    {
        var seen = "";
        var lessons = new Lessons(() => seen, s => seen = s);
        var onFoot = new LessonMoment(false, true, false, false, false, false);
        Check.Equal("lopen,doel", string.Join(',', Cards(lessons, onFoot)));
        // at the first car: at once
        lessons.Update(0.1, onFoot with { Driving = true }, false);
        Check.Equal("rijden", lessons.Current);
        lessons.Update(Lessons.Show, onFoot with { Driving = true }, false);
        Check.Equal("kaart", string.Join(',', Cards(lessons, onFoot)));
    }

    [Test]
    public static void SavedAndPhoneCardsWaitForTheFirstMission()
    {
        var seen = "lopen,rijden,doel,kaart";
        var lessons = new Lessons(() => seen, s => seen = s);
        var before = new LessonMoment(false, true, false, false, false, false);
        Check.Equal("", string.Join(',', Cards(lessons, before)));
        Check.Equal("telefoon,tedoen,eerstedag,samen",
            string.Join(',', Cards(lessons, before with { MissionDone = true, PastFirstMission = true })));
    }

    [Test]
    public static void TheFlatOfTheNewGameIsAsBigAsTheFilmSays()
    {
        var home = RulesSource.Texts().First(t => t.Key == "ui.home.toren.info").Value;
        Check.That(home.Contains("2 kamers"), home);
    }
}
