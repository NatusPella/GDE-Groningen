using Gde.Core;
using Gde.Game.Story;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>Where the story's cast, journal and failure card meet the rest of the game.</summary>
public partial class Main
{
    private StoryStage _stage = null!;
    private CareerFilms _careerFilms = null!;
    private JournalPages _journal = null!;
    private FailPages _failPages = null!;
    private (string Step, bool Help, int Ticks)? _retry;

    private void SetupStory()
    {
        AddChild(_stage = new StoryStage(_session, Me));
        SetupTalk();
        _careerFilms = new CareerFilms(_session.Football.Career);
        _journal = new JournalPages(_session.Story, _session.StoryContent, _talk, () => _briefer.Current, ReplayOpening, Translate) { Me = Me };
        _failPages = new FailPages(_session.Story, _session.StoryContent, Translate, RetryStep, () => _sheet?.Close()) { Me = Me };
    }

    private void ReplayOpening()
    {
        _sheet?.Close();
        foreach (var scene in _session.StoryContent.Steps.FirstOrDefault(x => x.Id == "M00")?.Stages.SelectMany(x => x.Scenes) ?? [])
            Handle(new SceneCued(Me, scene));
    }

    private void StoryMenu(Ui.Hud hud)
    {
        hud.AddMenu("story.ui.journal", () => Open(_journal));
        hud.AddMenu("story.ui.skip", () => Send(new SkipStoryStep(Me)), () => Guest || _session.Story.CanSkip(Me));
        hud.AddMenu("story.ui.switch", () => Send(new SwitchCharacter(Me)));
    }

    // back to the start of the mission first; the start itself needs the player to be there
    private void RetryStep(string step, bool help)
    {
        _sheet?.Close();
        if (_session.StoryContent.IndexOf(step) is var i && i < 0) return;
        if (_session.StoryContent.Steps[i].Start is not { } start) return;
        if (!start.Contains(Focus)) Relocate(new WorldPos(start.X, start.Y));
        // a guest counts frames, and the new place has to reach the host first
        _retry = (step, help, Guest ? 30 : 3);
    }

    private void StoryTick()
    {
        // a guest has no fixed tick here: it is called every frame
        var seconds = Guest ? GetProcessDeltaTime() : Simulation.TickSeconds;
        TalkTick(seconds);
        // without a screen (a benchmark) there is no stage
        // the story's people and the companion are in the film, not beside it
        if (!(_director?.Filming ?? false)) _stage?.Tick(_people, _fleet, Focus, _driving || Carried, seconds);
        if (_retry is not { } retry) return;
        if (retry.Ticks > 0) _retry = retry with { Ticks = retry.Ticks - 1 };
        else
        {
            _retry = null;
            Send(new StartMission(Me, retry.Step, retry.Help));
        }
    }

    private void StoryEvent(IEvent happened)
    {
        TalkEvent(happened);
        if (_careerFilms?.For(happened, Me) is { } film) Handle(new SceneCued(Me, film));
        if (happened is StoryCarried carried && carried.Player == Me) Relocate(carried.To);
        else if (happened is MissionFailed failed && failed.Player == Me && !(_director?.Filming ?? false))
        {
            (_failPages.Step, _failPages.Reason) = (failed.Step, failed.Reason);
            Open(_failPages);
        }
        else if (happened is StepCompleted done && done.Player == Me && _session.Story.CurrentStep(Me) is { } next)
            _hud?.SayText(string.Format(T("story.ui.next"), T(next.Title)));
    }
}
