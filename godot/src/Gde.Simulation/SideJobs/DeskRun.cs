using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Walk to a desk, a guest or an offender and answer: the counters, the court, the BOA, the bar, the guide.</summary>
public sealed class DeskRun(SideJobDef def, QuestionDef[] set, string[]? verdicts = null) : JobRun(def)
{
    private readonly List<int> _order = [];   // the questions of this round
    private readonly List<int> _shown = [];   // option order of the current question
    private WorldPos _target;
    private int _q, _right, _wrong, _score, _poging;
    private bool _asking;
    private double _left, _read, _attention;
    private int _fast;

    private bool Party => Def.Id == "studentenfeest";
    private bool Tour => Def.Id == "toeristengids";

    private DeskDef Desk => Def.Desk!;
    public WorldPos Target => _target;
    public bool Asking => _asking;

    /// <summary>The option (as shown) that is right, or the most worthwhile one.</summary>
    public int RightChoice
    {
        get
        {
            var q = set[_order[_q]];
            if (!Desk.Score) return _shown.IndexOf(q.Right);
            var best = 0;
            for (var i = 1; i < _shown.Count; i++)
                if (set[_shown[i]].Points > set[_shown[best]].Points) best = i;
            return best;
        }
    }

    protected override void Start(RunContext c)
    {
        _order.Clear();
        // a longer party and a longer walk at a higher level (sidejobpack_rules.js)
        var n = Desk.Score ? 3 : Math.Min(set.Length, Party ? 5 + (int)Math.Round(c.LevelPart * 3) : Tour ? (c.Level >= 3 ? 4 : 3) : Desk.Questions);
        // a court round is one dossier: its questions belong together
        if (set[0].Facts is not null)
        {
            var first = c.Random.Below(set.Length / n) * n;
            for (var i = 0; i < n; i++) _order.Add(first + i);
        }
        else
            while (_order.Count < n)
            {
                var pick = c.Random.Below(set.Length);
                if (!_order.Contains(pick)) _order.Add(pick);
            }
        _used.Clear();
        _lastKind = null;
        _target = c.Round > 0 && Desk.NextDist is { } d ? c.World.StreetPoint(_target, d[0], d[1], c.Random) : Def.Start;
        // the court's file goes to the court and to the police station in turn
        if (Desk.Alternate is { } other && c.Round % 2 == 0) _target = new WorldPos(other[0], other[1]);
        _read = Desk.ReadSeconds;
        (_q, _right, _wrong, _score, _poging, _asking) = (0, 0, 0, 0, 0, false);
        (_attention, _fast) = (0.6, 0);
    }

    public const double VoteSeconds = 25;
    // with more than one at the desk the answer is a vote: the most votes win, a tie goes to the one who leads the shift
    private readonly Dictionary<PlayerId, int> _votes = [];
    private double _voting;

    private readonly List<int> _used = [];
    private string? _lastKind;

    private void Offer(RunContext c, bool strong)
    {
        var count = 0;
        var chosen = -1;
        for (var i = 0; i < set.Length; i++)
            if (set[i].Points >= 2 == strong && !_used.Contains(i) && c.Random.Below(++count) == 0) chosen = i;
        if (chosen >= 0) _shown.Add(chosen);
    }

    private void Ask(RunContext c)
    {
        _shown.Clear();
        _votes.Clear();
        if (Desk.Score)
        {
            // three different actions out of the whole list
            // always one strong and one weak one in the offer
            Offer(c, strong: true);
            Offer(c, strong: false);
            while (_shown.Count < 3)
            {
                var pick = c.Random.Below(set.Length);
                if (!_shown.Contains(pick) && !_used.Contains(pick)) _shown.Add(pick);
            }
            for (var i = _shown.Count - 1; i > 0; i--)
            {
                var j = c.Random.Below(i + 1);
                (_shown[i], _shown[j]) = (_shown[j], _shown[i]);
            }
        }
        else
        {
            for (var i = 0; i < set[_order[_q]].Options.Length; i++) _shown.Add(i);
            for (var i = _shown.Count - 1; i > 0; i--)
            {
                var j = c.Random.Below(i + 1);
                (_shown[i], _shown[j]) = (_shown[j], _shown[i]);
            }
        }
        _left = Desk.Seconds - Desk.SecondsPerLevel * c.LevelPart;
    }

    protected override void Tick(RunContext c)
    {
        if (!_asking)
        {
            // the facts take a moment to read, also for who already stands at the desk
            if ((_read -= c.Delta) > 0 || !c.Near(_target, Desk.Radius)) return;
            _asking = true;
            Ask(c);
            return;
        }
        _left -= c.Delta;
        if (_votes.Count > 0 && ((_voting -= c.Delta) <= 0 || (Desk.Seconds > 0 && _left <= 0) || Everybody(c)))
        {
            Answer(c, Winner(c));
            return;
        }
        if (Desk.Seconds <= 0 || _left > 0) return;
        c.Say(Texts.TooSlow);
        _wrong++;
        _attention = Math.Max(0, _attention - 0.2);
        Advance(c);
    }

    public override void Act(RunContext c, PlayerId player, int choice)
    {
        if (!_asking || Outcome is not null || choice < 0 || choice >= _shown.Count || !c.Near(_target, Desk.Radius + 12)) return;
        if (c.Members.Count < 2 || !c.Members.Contains(player))
        {
            Answer(c, choice);
            return;
        }
        if (_votes.Count == 0) _voting = VoteSeconds;
        _votes[player] = choice;
        if (Everybody(c)) Answer(c, Winner(c));
        else c.Say(Texts.VoteCast);
    }

    private bool Everybody(RunContext c)
    {
        for (var i = 0; i < c.Members.Count; i++)
            if (!_votes.ContainsKey(c.Members[i])) return false;
        return true;
    }

    private int Winner(RunContext c)
    {
        int best = -1, most = 0;
        // in the order of the members, so the one who leads wins a tie
        for (var i = 0; i < c.Members.Count; i++)
        {
            if (!_votes.TryGetValue(c.Members[i], out var choice)) continue;
            var count = 0;
            for (var j = 0; j < c.Members.Count; j++)
                if (_votes.TryGetValue(c.Members[j], out var other) && other == choice) count++;
            if (count > most) (best, most) = (choice, count);
        }
        // only who left again voted
        return best >= 0 ? best : _votes.Values.First();
    }

    private void Answer(RunContext c, int choice)
    {
        _votes.Clear();
        if (Desk.Score)
        {
            var action = set[_shown[choice]];
            // changing the kind of action is a point extra
            _score += action.Points + (_lastKind is not null && _lastKind != action.Kind && action.Points > 0 ? 1 : 0);
            _lastKind = action.Kind;
            _used.Add(_shown[choice]);
            _poging++;
            if (action.Reply is { } reply) c.Say(new TextKey(reply));
            if (_score < Desk.Goal && _poging < 3) { Ask(c); return; }
            var gone = _score >= Desk.Goal;
            var quick = gone && _poging <= 2;
            Complete(quick ? Desk.PayBase + Desk.PerRight : gone ? Desk.PayBase : Desk.GiveUp, (quick ? Desk.TipAll : 0) + HelpTip, quick, gone ? Texts.GroupGone : Texts.GroupBored);
            return;
        }
        if (choice == _shown.IndexOf(set[_order[_q]].Right))
        {
            _right++;
            _attention = Math.Min(1, _attention + 0.2);
            if (_left >= (Desk.Seconds - Desk.SecondsPerLevel * c.LevelPart) / 2) _fast++;
            c.Say(Texts.Correct);
        }
        else
        {
            _wrong++;
            _attention = Math.Max(0, _attention - 0.1);
            c.Say(Texts.Wrong);
        }
        Advance(c);
    }

    private void Advance(RunContext c)
    {
        if (Desk.MaxWrong > 0 && _wrong >= Desk.MaxWrong) { Fail(Texts.TooManyWrong); return; }
        // a group that loses all interest walks off to a terrace
        if (Desk.Attention && _attention <= 0) { Fail(Texts.GroupBored); return; }
        if (++_q < _order.Count) { Ask(c); return; }
        var right = _right;
        // a second juror: one wrong answer is forgiven
        if (set[0].Facts is not null && c.Members.Count > 1 && _wrong > 0) right++;
        var all = right >= _order.Count;
        // the verdict of the desk: all right, one short, or worse
        var verdict = verdicts is { Length: > 0 } ? new TextKey(verdicts[Math.Min(verdicts.Length - 1, Math.Max(0, _order.Count - right))]) : all ? Texts.DoneClean : Texts.Done;
        // a tour is paid per stop whatever was told; its tip is what is left of the attention
        var pay = Desk.PayBase + Desk.PerRight * (Desk.Attention ? _order.Count : right);
        var tip = (Desk.Attention ? _attention * Desk.TipAll : all ? Desk.TipAll + (c.Streak >= 2 ? Desk.StreakTip : 0) : 0) + Desk.FastTip * _fast;
        Complete(pay, tip + HelpTip, all, verdict);
    }

    protected override bool CanHelp(RunContext c, PlayerId helper) => _asking && HelperNear(c, helper, _target);

    public override void Describe(RunContext c, PlayerId player, SideJobView view)
    {
        view.Goal = _asking ? Texts.Answer : Texts.GoThere;
        view.Marker = _asking ? null : _target;
        (view.Done, view.Total) = (Desk.Score ? _poging : _q, Desk.Score ? 3 : _order.Count);
        if (Desk.Attention) view.Quality = _attention;
        var q = set[_order[Math.Min(_q, _order.Count - 1)]];
        if (q.Facts is { } facts && !_asking)
            foreach (var f in facts) view.Facts.Add(new TextKey(f));
        if (!_asking) return;
        view.Prompt = Desk.Score ? Texts.GroupAsk : new TextKey(q.Prompt);
        foreach (var i in _shown) view.Options.Add(new TextKey(Desk.Score ? set[i].Prompt : q.Options[i]));
        if (Desk.Seconds > 0) view.TimeLeft = _left;
    }
}
