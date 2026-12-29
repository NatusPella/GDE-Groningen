using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>
/// Passers-by talk to each other or mumble (gebabbel.js, straatpraat.js): per region, time of day and weather. The
/// street is of the world, so everyone near reads the same bubbles.
/// </summary>
public sealed partial class PedestrianSystem
{
    private const double HearMin = 4, HearMax = 20, PairReach = 7, TalkGapMin = 14, TalkGapMax = 34, BetweenTurns = 0.4;
    private const int Recent = 12, MaxTalks = 8;

    private static readonly string[] Parts = ["ochtend", "middag", "avond", "nacht"];

    private struct Talk
    {
        public Gebabbel? What;
        public int A, B, Turn;
        public long IdA, IdB, Next;
    }

    private readonly Talk[] _talks = new Talk[MaxTalks];
    private readonly long[] _talkAt = new long[MaxPlayers];
    private readonly int[] _recentTalk = new int[Recent];
    private int[] _pool = [];
    private int _recentAt;

    private void PrepareChatter()
    {
        _pool = new int[_life!.Talk.Length];
        Array.Fill(_recentTalk, -1);
    }

    private static int DayPart(double hour) => Rhythm.Normalise(hour) switch { >= 6 and < 12 => 0, >= 12 and < 18 => 1, >= 18 and < 23 => 2, _ => 3 };

    private string Wet(double hour) => _environment.Sky switch
    {
        SkyKind.Fog => "mist",
        SkyKind.Thunder => "onweer",
        SkyKind.Rain => "regen",
        SkyKind.Clear when Rhythm.Normalise(hour) is >= 11 and < 19 => "zon",
        _ => "droog",
    };

    private void Chatter(SimContext context)
    {
        if (_life is null) return;
        for (var t = 0; t < MaxTalks; t++)
            if (_talks[t].What is not null && context.Tick >= _talks[t].Next)
                Continue(t, context);
        for (var p = 0; p < _players; p++)
        {
            if (context.Tick < _talkAt[p] || _ps[p] > 6) continue;
            // try again soon when nobody is there to talk
            _talkAt[p] = context.Tick + Ticks(StartTalk(p, context) ? TalkGapMin + context.Random.NextDouble() * (TalkGapMax - TalkGapMin) : 3);
        }
    }

    private bool CanTalk(int i, SimContext context) =>
        _alive[i] && _mood[i] is Mood.Walk or Mood.Stand && _role[i] != Role.Vignette && _lineUntil[i] <= context.Tick;

    private bool StartTalk(int p, SimContext context)
    {
        var free = -1;
        for (var t = 0; t < MaxTalks && free < 0; t++)
            if (_talks[t].What is null)
                free = t;
        if (free < 0) return false;
        int first = -1, second = -1;
        for (var i = 0; i < _high && second < 0; i++)
        {
            if (!CanTalk(i, context)) continue;
            var d = Sq(_x[i] - _px[p]) + Sq(_y[i] - _py[p]);
            if (d < HearMin * HearMin || d > HearMax * HearMax) continue;
            if (first < 0) first = i;
            for (var j = i + 1; j < _high && second < 0; j++)
                if (CanTalk(j, context) && Sq(_x[i] - _x[j]) + Sq(_y[i] - _y[j]) <= PairReach * PairReach)
                    (first, second) = (i, j);
        }
        if (first < 0) return false;
        var hour = _environment.Hour;
        var talk = Roll(_py[p] < -24000 ? "wadden" : _environment.Region(new WorldPos(_px[p], _py[p])), Parts[DayPart(hour)], Wet(hour), second >= 0, context);
        if (talk is null) return false;
        _talks[free] = new Talk { What = talk, A = first, B = second < 0 ? first : second, IdA = _id[first], IdB = second < 0 ? _id[first] : _id[second] };
        Continue(free, context);
        return true;
    }

    private Gebabbel? Roll(string area, string part, string wet, bool pair, SimContext context)
    {
        var all = _life!.Talk;
        if (!HasArea(area)) area = "stad";
        int count = 0, specific = 0;
        for (var pass = 0; pass < 2 && count == 0; pass++)
            for (var i = 0; i < all.Length; i++)
            {
                var g = all[i];
                if (g.Area != area || g.Part is not null && g.Part != part || g.Wet is not null && g.Wet != wet && !(wet == "zon" && g.Wet == "droog")) continue;
                if (g.Pair && !pair || pass == 0 && Array.IndexOf(_recentTalk, i) >= 0) continue;
                // the talk about this very weather to the front
                _pool[count] = i;
                if (wet != "droog" && g.Wet == wet) (_pool[count], _pool[specific]) = (_pool[specific], _pool[count++]);
                else count++;
                if (wet != "droog" && g.Wet == wet) specific++;
            }
        if (count == 0) return null;
        if (specific > 0 && context.Random.NextDouble() < 0.6) count = specific;
        var pick = _pool[context.Random.Below(count)];
        _recentTalk[_recentAt++ % Recent] = pick;
        return all[pick];
    }

    private bool HasArea(string area)
    {
        foreach (var g in _life!.Talk)
            if (g.Area == area)
                return true;
        return false;
    }

    private void Continue(int t, SimContext context)
    {
        ref var talk = ref _talks[t];
        var there = _alive[talk.A] && _id[talk.A] == talk.IdA && _alive[talk.B] && _id[talk.B] == talk.IdB
            && _mood[talk.A] is Mood.Walk or Mood.Stand && _mood[talk.B] is Mood.Walk or Mood.Stand;
        if (!there || talk.Turn >= talk.What!.Lines.Length)
        {
            talk.What = null;
            return;
        }
        var turn = talk.What.Lines[talk.Turn++];
        var i = turn.Who == 0 ? talk.A : talk.B;
        var other = turn.Who == 0 ? talk.B : talk.A;
        if (i != other && _mood[i] == Mood.Stand) Face(i, _x[other], _y[other]);
        Say(i, turn.Text, context, TalkSeconds);
        talk.Next = context.Tick + Ticks(TalkSeconds + BetweenTurns);
    }
}
