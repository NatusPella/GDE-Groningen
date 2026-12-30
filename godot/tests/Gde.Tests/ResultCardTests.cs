using Gde.Core;
using Gde.Story;
using Gde.Ui;

namespace Gde.Tests;

public static class ResultCardTests
{
    [Test]
    public static void AStartCardHeldBackDoesNotComeAfterTheResult()
    {
        var queue = new BigMomentQueue();
        var step = Step(StepKind.Mission, 50, Talk);
        queue.Add(ResultCard.Start(step, Text));
        queue.Add(ResultCard.Result(step, new StepCompleted(default, "t", 50), Text, null, null, null));
        Check.Equal(MomentKind.Passed, queue.Current!.Kind);
        Check.Equal(0, queue.Waiting);
    }

    private static readonly Func<string, string> Text = key => key switch
    {
        "story.ui.stats.time" => "Tijd {0}", "story.ui.stats.hurt" => "Schade {0}", "ui.moment.choice" => "Jij koos: {0}",
        "ui.moment.next" => "Hierna: {0}", "ui.moment.next.far" => "Hierna: {0} ({1})", _ => key,
    };

    private static StepDef Step(StepKind kind, long reward, params StageDef[] stages) =>
        new() { Id = "t", Kind = kind, Title = "titel", Lead = "lead", Reward = reward, Stages = stages };

    private static readonly StageDef Talk = new() { Kind = StageKind.Scene, Scenes = ["x"] };

    [Test]
    public static void AnErrandIsNotAMissionAndTalkIsSmall()
    {
        var talk = ResultCard.Result(Step(StepKind.Activity, 0, Talk), new StepCompleted(default, "t", 0), Text, null, null, null);
        Check.That(talk.Brief && talk.Lines.Length == 0 && talk.Form == MomentForm.Place, "talk step is small");
        Check.Equal("ui.moment.errand.small", talk.Small.Id);
        var mission = ResultCard.Result(Step(StepKind.Mission, 50, Talk), new StepCompleted(default, "t", 50, new TextKey("klaar"), Seconds: 65, Hurt: 3),
            Text, "links", Step(StepKind.Activity, 0, Talk), 1500);
        Check.Equal("ui.moment.passed.small", mission.Small.Id);
        Check.Equal("klaar|Jij koos: links|Tijd 1:05   Schade 3|Hierna: titel (1,5 km)", string.Join("|", mission.Lines));
        Check.Equal(MomentForm.Band, mission.Form);
    }

    [Test]
    public static void TheStartCardSaysWhy()
    {
        var card = ResultCard.Start(Step(StepKind.Mission, 40, Talk), Text);
        Check.That(!card.Brief && card.Form == MomentForm.Band && card.Lines is ["lead"] && card.Reward == 40, "big card of a mission");
        Check.That(ResultCard.Start(Step(StepKind.Activity, 0, Talk), Text).Brief, "an errand is small");
    }

    [Test]
    public static void OnlyASilentEndGetsAGesture()
    {
        var goto_ = new StageDef { Kind = StageKind.Goto, At = new AreaDef(0, 0, 5) };
        Check.That(ResultCard.EndsSilently(Step(StepKind.Activity, 0, goto_)), "silent");
        Check.That(!ResultCard.EndsSilently(Step(StepKind.Activity, 0, goto_) with { Done = "d" }), "has a done line");
        Check.That(!ResultCard.EndsSilently(Step(StepKind.Activity, 0, Talk)), "ends with a talk");
    }

    [Test]
    public static void MissionsWithoutFilmAtTheEndGetTheFinishCamera()
    {
        var goto_ = new StageDef { Kind = StageKind.Goto, At = new AreaDef(0, 0, 5) };
        Check.That(ResultCard.EndsWithoutFilm(Step(StepKind.Mission, 0, Talk, goto_)), "ends on foot");
        Check.That(!ResultCard.EndsWithoutFilm(Step(StepKind.Mission, 0, goto_, Talk)), "ends with a film");
        Check.That(!ResultCard.EndsWithoutFilm(Step(StepKind.Activity, 0, goto_)), "errands do not");
        Check.That(!ResultCard.EndsWithoutFilm(Step(StepKind.Mission, 0, goto_) with { Outro = ["x"] }), "outro");
    }
}
