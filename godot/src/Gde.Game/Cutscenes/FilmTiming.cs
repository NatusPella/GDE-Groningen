using System.Text.Json;
using Gde.Story;

namespace Gde.Cutscenes;

/// <summary>What one line of a film is: who says which words, and for how long they are spoken.</summary>
/// <param name="Gap">The silence the story data asks before it.</param>
public readonly record struct SpokenCue(string Speaker, string Words, double Speech, double? Gap);

/// <summary>
/// A film is written with a time for every line, on the length of the recordings. Here it is put on the speech itself:
/// the next line comes when the one before is said (<see cref="TalkTiming"/>), and everything else of the film — shots,
/// cues, sounds, cards — moves along with it. A silence in which something happens stays as long as it was written.
/// </summary>
public static class FilmTiming
{
    // a shot that changes between two lines gives them a little more air
    private const double CutAir = 0.08, NextAtLeast = 0.3;

    public static CutsceneDef Retime(CutsceneDef film, Func<LineCue, SpokenCue?> spoken)
    {
        if (film.Lines.Length == 0) return film;
        var order = film.Lines.Select((line, index) => (line, index)).OrderBy(l => l.line.At).ToArray();
        var lines = film.Lines.ToArray();
        // where the old times go: pairs of (written, played), both rising
        var knots = new List<(double Old, double New)> { (0, 0) };
        double writtenEnd = 0, end = 0, start = 0;
        SpokenCue? before = null;
        foreach (var (cue, index) in order)
        {
            var line = spoken(cue) ?? new SpokenCue(cue.Actor ?? "", "", cue.Dur, null);
            var at = cue.At;
            if (before is { } previous)
            {
                var written = cue.At - writtenEnd;
                double gap;
                // a silence asked by the script gives way to a longer one with something to watch in it
                if ((cue.Gap ?? line.Gap) is { } meant)
                {
                    gap = TalkTiming.Gap(("", ""), ("", ""), meant, "");
                    if (written > Math.Max(gap, TalkTiming.Meant) && Happens(film, writtenEnd, cue.At)) gap = written;
                }
                else if (written < -0.01) gap = Math.Max(written, -TalkTiming.MostOverlap);
                else if (written > TalkTiming.Meant && Happens(film, writtenEnd, cue.At)) gap = written;
                else
                {
                    gap = TalkTiming.Gap((previous.Speaker, previous.Words), (line.Speaker, line.Words), null, film.Id + ":" + index);
                    if (film.Shots.Any(s => s.T > writtenEnd - 0.1 && s.T < cue.At + 0.05)) gap += CutAir;
                }
                at = Math.Max(start + NextAtLeast, end + gap);
            }
            Knot(Math.Min(writtenEnd, cue.At), Math.Min(end, at));
            Knot(cue.At, at);
            lines[index] = cue with { At = at, Dur = line.Speech };
            (before, start) = (line, at);
            end = Math.Max(end, at + line.Speech);
            writtenEnd = Math.Max(writtenEnd, cue.At + cue.Dur);
        }
        Knot(writtenEnd, end);
        var duration = end + Math.Max(0, film.Duration - writtenEnd);

        double Map(double t)
        {
            var i = 1;
            while (i < knots.Count && knots[i].Old < t) i++;
            if (i == knots.Count) return knots[^1].New + (t - knots[^1].Old);
            var (a, b) = (knots[i - 1], knots[i]);
            return b.Old - a.Old < 1e-6 ? b.New : a.New + (t - a.Old) / (b.Old - a.Old) * (b.New - a.New);
        }

        return film with
        {
            Duration = duration,
            Lines = lines,
            Shots = [.. film.Shots.Select(s => Moved(s, Map))],
            Cues = [.. film.Cues.Select(c => c with { T = Map(c.T), Dur = c.Dur > 0 ? Map(c.T + c.Dur) - Map(c.T) : c.Dur })],
            Fx = [.. film.Fx.Select(f => f with { T = Map(f.T) })],
        };

        void Knot(double old, double played)
        {
            var last = knots[^1];
            if (old > last.Old + 1e-6) knots.Add((old, Math.Max(played, last.New)));
        }
    }

    private static ShotDef Moved(ShotDef shot, Func<double, double> map) =>
        shot with { T = map(shot.T), Instead = shot.Instead is { } plain ? plain with { T = map(plain.T) } : null };

    // somebody walks, something drives or is heard in the silence: it was written to be watched
    private static bool Happens(CutsceneDef film, double from, double to) =>
        film.Fx.Any(f => f.T > from + 0.05 && f.T < to - 0.05)
        || film.Cues.Any(c => c.T >= from - 0.2 && c.T <= to - 0.1
            && (c.Walk is not null || c.Path is not null || c.Move is not null || c.Show == true || c.Carry is not null || c.Drop is not null));
}
