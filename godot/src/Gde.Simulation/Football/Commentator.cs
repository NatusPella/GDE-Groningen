using System.Text.Json;
using Gde.Core;

namespace Gde.Football;

public sealed record CommentKind(int Prio, double Chance, int H, int R);

/// <summary>One line to show: text key football.commentary.{Moment}.{Who}.{Index}, who is "h" or "r".</summary>
public readonly record struct CommentLine(string Moment, char Who, int Index)
{
    public string Id => $"{Moment}.{Who}.{Index}";
}

/// <summary>
/// The two commentators (game/js/voetbalcommentaar.js): a bag per moment and voice that empties before a line returns,
/// a memory of the last thirty lines, and quiet rules so that small moments drop when something was just said.
/// </summary>
public sealed class Commentator
{
    private const int Memory = 30;
    private static readonly double[] Quiet = [0, 3.6, 1.8, 0];
    private static readonly Dictionary<string, double> Interval = new()
    {
        ["kans"] = 14, ["schot"] = 11, ["uit"] = 20, ["ingooi"] = 24, ["overtreding"] = 12, ["vrij"] = 16,
        ["hoek"] = 14, ["doelschop"] = 20, ["redding"] = 7, ["vulling"] = 12, ["bezitThuis"] = 90, ["bezitUit"] = 90,
    };

    private readonly IReadOnlyDictionary<string, CommentKind> _kinds;
    private readonly DeterministicRandom _random;
    private readonly Dictionary<(string, char), List<int>> _bags = [];
    private readonly Dictionary<(string, char), int> _previous = [];
    private readonly Queue<(string, char, int)> _memory = new();
    private readonly List<(CommentLine Line, double Wait, int Prio)> _queue = [];
    private readonly Dictionary<string, double> _last = [];
    private double _time, _since = 99;
    private char _lastWho = 'r';
    private bool _started, _second, _lastMinute;
    private int _tension;
    private int _scoreA, _scoreB;

    public Commentator(IReadOnlyDictionary<string, CommentKind> kinds, ulong seed) => (_kinds, _random) = (kinds, new DeterministicRandom(seed));

    public static IReadOnlyDictionary<string, CommentKind> Load(string json) =>
        JsonSerializer.Deserialize<Dictionary<string, CommentKind>>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
        ?? throw new InvalidDataException("empty commentary data");

    private CommentLine? Draw(string moment, char who)
    {
        if (!_kinds.TryGetValue(moment, out var kind)) return null;
        var count = who == 'h' ? kind.H : kind.R;
        if (count == 0) return null;
        var key = (moment, who);
        if (!_bags.TryGetValue(key, out var bag)) _bags[key] = bag = new List<int>(count);
        if (bag.Count == 0)
        {
            for (var i = 0; i < count; i++) bag.Add(i);
            for (var i = count - 1; i > 0; i--)
            {
                var j = _random.Below(i + 1);
                (bag[i], bag[j]) = (bag[j], bag[i]);
            }
            if (count > 1 && _previous.TryGetValue(key, out var was) && bag[^1] == was) (bag[^1], bag[0]) = (bag[0], bag[^1]);
        }
        var pick = bag.Count - 1;
        while (pick > 0 && _memory.Contains((moment, who, bag[pick]))) pick--;
        var index = bag[pick];
        bag.RemoveAt(pick);
        _previous[key] = index;
        _memory.Enqueue((moment, who, index));
        if (_memory.Count > Memory) _memory.Dequeue();
        return new CommentLine(moment, who, index);
    }

    private bool Plan(string moment, char who, double wait)
    {
        if (Draw(moment, who) is not { } line) return false;
        _queue.Add((line, wait, _kinds[moment].Prio));
        return true;
    }

    private static char Other(char who) => who == 'h' ? 'r' : 'h';

    /// <summary>Something happened; the other commentator sometimes adds a remark.</summary>
    public void Say(string moment, char first = 'h')
    {
        if (!_kinds.TryGetValue(moment, out var kind)) return;
        if (kind.Prio < 3)
        {
            if (Interval.TryGetValue(moment, out var gap) && _last.TryGetValue(moment, out var at) && _time - at < gap) return;
            if (_since < Quiet[Math.Clamp(kind.Prio, 0, 3)] || _queue.Exists(q => q.Prio >= kind.Prio)) return;
        }
        // big news goes first: the small talk waiting in the queue is dropped
        else _queue.RemoveAll(q => q.Prio < 3);
        if (!Plan(moment, first, 0)) return;
        _last[moment] = _time;
        if (_random.NextDouble() < kind.Chance) Plan(moment, Other(first), 2.2 + _random.NextDouble() * 1.2);
    }

    public void Kickoff(bool derby = false)
    {
        if (_started) return;
        _started = true;
        Say("start");
        if (derby) Plan("derby", 'h', 6.5);
    }

    public void SecondHalf()
    {
        if (_second) return;
        _second = true;
        Say("tweedeHelft");
    }

    /// <summary>A goal by the given team (0 is home); the score is after the goal.</summary>
    public void Goal(int team, int scoreA, int scoreB)
    {
        var before = team == 0 ? _scoreA - _scoreB : _scoreB - _scoreA;
        (_scoreA, _scoreB) = (scoreA, scoreB);
        if (before < 0 && scoreA == scoreB) Say("comeback");
        else Say(team == 0 ? "goalThuis" : "goalUit");
    }

    public void End() => Say(_scoreA > _scoreB ? "eindWinst" : _scoreA == _scoreB ? "eindGelijk" : "eindVerlies");

    /// <summary>
    /// Play the queue and, in quiet minutes, add filler. Due lines go to <paramref name="spoken"/>.
    /// Half is 1 or 2, left the seconds left of the half; playing is false for a dead ball.
    /// </summary>
    public void Tick(double dt, bool playing, int half, double left, double halfSeconds, List<CommentLine> spoken)
    {
        _time += dt;
        _since += dt;
        for (var i = 0; i < _queue.Count; i++)
        {
            var q = _queue[i];
            _queue[i] = q with { Wait = q.Wait - dt };
        }
        for (var i = 0; i < _queue.Count; i++)
        {
            var q = _queue[i];
            if (q.Wait > 0) continue;
            if (q.Prio < 3 && _since < Quiet[q.Prio] && q.Wait > -0.5) break;
            _queue.RemoveAt(i--);
            _since = 0;
            _lastWho = q.Line.Who;
            spoken.Add(q.Line);
        }
        if (!playing || _queue.Count > 0) return;
        var close = Math.Abs(_scoreA - _scoreB) <= 1 && _scoreA + _scoreB > 0;
        if (half == 2 && left < halfSeconds * 0.12 && !_lastMinute)
        {
            _lastMinute = true;
            if (Plan("laatsteMinuut", 'h', 0) && _random.NextDouble() < 0.6) Plan("laatsteMinuut", 'r', 2.4);
        }
        else if (close && halfSeconds - left > halfSeconds * 0.55 && (_tension & (1 << half)) == 0)
        {
            _tension |= 1 << half;
            Plan("spanning", 'h', 0);
        }
        else if (_since > 15.5) Plan("vulling", Other(_lastWho), 0);
    }
}
