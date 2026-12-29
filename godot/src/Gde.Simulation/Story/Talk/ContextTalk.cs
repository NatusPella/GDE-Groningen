using Gde.Core;

namespace Gde.Story;

/// <summary>
/// The context lines of one player (the line files of the JavaScript game): a bank per moment, never the last few
/// again. Who plays as Tessa hears her recording.
/// </summary>
public sealed class ContextTalk(TalkContent talk, PlayerId me, Func<bool> tessa, Random random)
{
    private const int Memory = 12;
    /// <summary>A bark after a job: not every time and not too often (loopbaanbarks.js).</summary>
    public const double BarkGap = 75, BarkChance = 0.4;

    private readonly Dictionary<string, List<int>> _recent = [];
    private double _time, _barked = double.NegativeInfinity;

    public PlayerId Player { get; } = me;

    public void Tick(double delta) => _time += delta;

    private const double CardGap = 6;
    private double _carded = double.NegativeInfinity;

    /// <summary>The protagonist answers a message on screen (cardlines.js): the line of that card, not too close after another.</summary>
    public void Card(int card, Action<SpokenLine> say)
    {
        if (_time - _carded < CardGap || !talk.Banks.TryGetValue("cardlines.card-lines", out var lines) || card >= lines.Length) return;
        _carded = _time;
        Speak(lines[card], say);
    }

    /// <summary>A line of the bank; false when there is no such bank.</summary>
    public bool Say(string bank, Action<SpokenLine> say)
    {
        if (!talk.Banks.TryGetValue(bank, out var lines) || lines.Length == 0) return false;
        if (!_recent.TryGetValue(bank, out var recent)) _recent[bank] = recent = [];
        var free = Enumerable.Range(0, lines.Length).Where(i => !recent.Contains(i)).ToArray();
        var at = free.Length > 0 ? free[random.Next(free.Length)] : random.Next(lines.Length);
        recent.Add(at);
        if (recent.Count > Math.Min(Memory, lines.Length - 1)) recent.RemoveAt(0);
        Speak(lines[at], say);
        return true;
    }

    private void Speak(TalkLine line, Action<SpokenLine> say)
    {
        var clip = tessa() && line.Speaker is null ? line.ClipTessa : line.Clip;
        say(new SpokenLine(Player, line.Speaker is null ? null : new TextKey(line.Speaker), new TextKey(line.Text), clip, line.Seconds, SpokenKind.Context));
    }

    /// <summary>After a piece of work in a trade, at the level the player has.</summary>
    public void Bark(string trade, int level, Action<SpokenLine> say)
    {
        if (_time - _barked < BarkGap || random.NextDouble() >= BarkChance) return;
        if (Say($"loopbaanbarks.barks.{trade}.{Math.Clamp(level, 1, 6)}", say)) _barked = _time;
    }

    // the activities that have lines of their own, and the start of their banks
    private static readonly Dictionary<string, string> Games = new()
    {
        ["discgolf"] = "minigamelines.disc-lines", ["discgolf-achttien"] = "minigamelines.disc-lines",
        ["pitchputt"] = "minigamelines.putt-lines", ["skatepark"] = "minigamelines.skate-lines",
        ["skatefiets"] = "minigamelines.skate-lines", ["kartbaan"] = "minigamelines.kart-lines",
        ["penalty"] = "minigamelines.penalty-lines", ["zwembad"] = "minigamelines2.pool-lines",
        ["klimtoren"] = "minigamelines2.climb-lines", ["waterski"] = "minigamelines2.ski-lines",
        ["carillon"] = "minigamelines3.carillon-lines", ["pannenkoek"] = "minigamelines3.pannenkoek-lines",
        ["hengelen"] = "minigamelines3.hengel-lines", ["hengelen-vrij"] = "minigamelines3.hengel-lines",
        ["wandeling"] = "minigamelines3.wandel-lines", ["carbid"] = "funlines.carbid-lines.roelf",
        ["kermis"] = "funlines.kermis-lines.jan", ["padel"] = "padellines.padel-pair.hinderk",
    };

    public void GameStarted(string activity, Action<SpokenLine> say)
    {
        if (Games.TryGetValue(activity, out var bank)) Say(bank + ".start", say);
    }

    public void GameCue(string activity, string cue, Action<SpokenLine> say)
    {
        if (cue != "start" && Games.TryGetValue(activity, out var bank)) Say($"{bank}.{cue}", say);
    }

    public void GameFinished(string activity, bool good, Action<SpokenLine> say)
    {
        if (!Games.TryGetValue(activity, out var bank)) return;
        if (!Say(bank + (good ? ".endgood" : ".endpoor"), say)) Say(bank + (good ? ".won" : ".lost"), say);
    }
}
