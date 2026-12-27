using Gde.Core;

namespace Gde.Story;

/// <summary>
/// What a mission tells one player while they play it (the say, ticks, beats and moments of missions.js). It only
/// reads the player's own run, so it works the same for a guest, whose run mirrors the host's.
/// </summary>
public sealed class MissionBriefer(TalkContent talk, PlayerId me)
{
    private readonly List<(double At, SaidDef? Who, string Text)> _waiting = [];
    private readonly HashSet<int> _moments = [];
    private StoryRun? _run;
    private string _step = "";
    private int _stage = -1, _ticked;
    private double _time;

    public PlayerId Player { get; } = me;

    /// <summary>The card of the running stage, for the journal; null without one.</summary>
    public BriefStage? Current => _run is null ? null : talk.Missions.GetValueOrDefault(_step)?.Stage(_stage);

    public void Tick(StoryRun? run, double delta, Action<SpokenLine> say)
    {
        if (run is null || run.Ended)
        {
            _run = null;
            Flush(delta, say);
            return;
        }
        if (_run is null || _step != run.Step.Id)
        {
            (_run, _step, _stage, _time) = (run, run.Step.Id, -1, 0);
            _moments.Clear();
            _waiting.Clear();
            if (talk.Missions.GetValueOrDefault(_step)?.Say is { } opening) Say(say, null, opening);
        }
        _run = run;
        _time += delta;
        if (!talk.Missions.TryGetValue(_step, out var mission)) return;
        if (run.Stage != _stage)
        {
            (_stage, _ticked) = (run.Stage, 0);
            if (mission.Stage(_stage) is { } entered) Enter(entered, say);
        }
        Flush(delta, say);
        // the ticks of a hold come at its thirds
        if (mission.Stage(_stage) is { Ticks.Length: > 0 } stage && run.Current.Seconds > 0)
        {
            var third = (int)(run.Held / run.Current.Seconds * 3);
            if (third > _ticked && third < 3)
            {
                _ticked = third;
                if (third <= stage.Ticks.Length) Say(say, null, stage.Ticks[third - 1]);
            }
        }
        for (var i = 0; i < mission.Moments.Length; i++)
        {
            var moment = mission.Moments[i];
            var reached = moment.Stage is { } s ? run.Stage >= s : moment.Point is { } p ? run.Count >= p : _time >= moment.Time;
            if (reached && _moments.Add(i)) _waiting.Add((moment.Delay, new SaidDef(moment.Speaker, moment.Text), moment.Text));
        }
    }

    private void Enter(BriefStage stage, Action<SpokenLine> say)
    {
        _waiting.Clear();
        if (stage.Goal is { } goal) Say(say, null, goal);
        if (stage.Say is { } text) Say(say, null, text);
        if (stage.Help is { } help) Say(say, null, help);
        foreach (var beat in stage.Beats) _waiting.Add((beat.After, null, beat.Text));
    }

    private void Flush(double delta, Action<SpokenLine> say)
    {
        for (var i = 0; i < _waiting.Count; i++)
        {
            var (at, who, text) = _waiting[i];
            if (at - delta > 0) _waiting[i] = (at - delta, who, text);
            else
            {
                Say(say, who?.Speaker, text);
                _waiting.RemoveAt(i--);
            }
        }
    }

    /// <summary>The end of a mission: what is handed back, the verdict and what follows from it.</summary>
    public void On(IEvent happened, Action<SpokenLine> say)
    {
        if (happened is MissionFailed failed && failed.Player == Player) _waiting.Clear();
        if (happened is not StepCompleted done || done.Player != Player || !talk.Missions.TryGetValue(done.Step, out var mission)) return;
        _waiting.Clear();
        if (mission.HandBack is { } hand) Say(say, null, hand);
        if (mission.Outro is { } outro) Say(say, null, outro);
        if (mission.Verdict is { } verdict) Say(say, verdict.Speaker, verdict.Text);
        foreach (var line in mission.Aftermath) Say(say, null, line);
    }

    private void Say(Action<SpokenLine> say, string? speaker, string text) =>
        say(new SpokenLine(Player, speaker is null ? null : new TextKey(speaker), new TextKey(text), null, 0, SpokenKind.Instruction));
}
