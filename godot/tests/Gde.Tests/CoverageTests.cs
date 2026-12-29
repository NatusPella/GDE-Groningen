using Gde.Cutscenes;

namespace Gde.Tests;

/// <summary>The direction over the exported films (#1659): the lint of the coverage, with ceilings that only go down.</summary>
public static class CoverageTests
{
    private static string Directory_ => Path.Combine(RulesSource.Godot, "data-src", "cutscenes");

    private static CutsceneDef[] Exported() => [.. System.IO.Directory.GetFiles(Directory_, "cutscenes.act*.json").Order(StringComparer.Ordinal)
        .SelectMany(f => CutsceneLibrary.Parse(File.ReadAllText(f)).All)];

    private static CutsceneDef[] Directed() => CutsceneLibrary.Load(Directory_).All;

    // the five rules of scripts/lib/cutscene_dekking.mjs (CS-C18 to CS-C22): the films that break each
    private static (int Shoulder, int Size, int OnLine, int NoWide, int NoReaction) Lint(CutsceneDef[] films)
    {
        int shoulder = 0, size = 0, onLine = 0, noWide = 0, noReaction = 0;
        foreach (var f in films)
        {
            var n = f.Shots.Length;
            if (n >= 4 && f.Shots.Count(s => s.Shot == "ots") > n * 0.5) shoulder++;
            if (n >= 5 && f.Shots.All(s => s.Fov is not null) && f.Shots.Max(s => s.Fov) - f.Shots.Min(s => s.Fov) <= 4) size++;
            var cuts = f.Shots.Skip(1).ToArray();
            if (cuts.Length >= 5 && cuts.Count(s => f.Lines.Any(l => Math.Abs(l.At - s.T) <= 0.35)) >= cuts.Length * 0.9) onLine++;
            var staged = new Choreography(f);
            if (n >= 4 && f.Actors.Length >= 2 && !Enumerable.Range(0, n).Any(i => Coverage.IsWide(f, staged, i))) noWide++;
            if (f.Lines.Length >= 6 && f.Lines.Select(l => l.Actor).Distinct().Count() >= 2 && !f.Shots.Any(s => s.Shot is "reaction" or "insert")) noReaction++;
        }
        return (shoulder, size, onLine, noWide, noReaction);
    }

    [Test]
    public static void TheCoverageLintStaysUnderItsCeilings()
    {
        var before = Lint(Exported());
        var after = Lint(Directed());
        Console.WriteLine($"  coverage lint (shoulder, size, on line, no wide, no reaction): {before} -> {after}");
        Check.That(after.Shoulder <= 0, $"over the shoulder {after.Shoulder}");
        Check.That(after.Size <= 1, $"one size {after.Size}");
        Check.That(after.OnLine <= 0, $"cuts on the line {after.OnLine}");
        Check.That(after.NoWide <= 2, $"no wide shot {after.NoWide}");
        Check.That(after.NoReaction <= 12, $"no reaction {after.NoReaction}");
    }

    [Test]
    public static void ReactionsAreShortAndSilent()
    {
        var reactions = 0;
        foreach (var f in Directed())
            for (var i = 0; i < f.Shots.Length; i++)
            {
                if (f.Shots[i].Shot != "reaction") continue;
                reactions++;
                var (start, end) = (f.Shots[i].T, i + 1 < f.Shots.Length ? f.Shots[i + 1].T : f.Duration);
                Check.That(end - start <= 1.6, $"{f.Id}: reaction of {end - start:0.0} s");
                Check.That(!f.Lines.Any(l => start < l.At + l.Dur - 0.05 && end > l.At + 0.05), $"{f.Id}: reaction while somebody talks at {start:0.0}");
            }
        Check.That(reactions > 100, $"only {reactions} reactions");
    }

    [Test]
    public static void DirectionKeepsTheLinesAndTheOpening()
    {
        var directed = Directed().ToDictionary(f => f.Id);
        foreach (var was in Exported())
        {
            var now = directed[was.Id];
            Check.Equal(was.Lines.Length, now.Lines.Length, was.Id);
            for (var i = 0; i < was.Lines.Length; i++)
                Check.That(now.Lines[i].Line == was.Lines[i].Line && now.Lines[i].Dur == was.Lines[i].Dur && now.Lines[i].At >= was.Lines[i].At, $"{was.Id}: line {i}");
            Check.That(now.Shots[0].T == 0 && now.Shots.Zip(now.Shots.Skip(1)).All(p => p.Second.T > p.First.T), $"{was.Id}: shot order");
            if (was.Id.StartsWith("opening-", StringComparison.Ordinal)) Check.That(now.Shots.Select(s => (s.T, s.Shot)).SequenceEqual(was.Shots.Select(s => (s.T, s.Shot))), was.Id);
        }
        Check.That(directed.Values.Any(f => f.Actors.Any(a => a.Id.StartsWith(Coverage.Passer, StringComparison.Ordinal))), "no passers-by");
    }

    [Test]
    public static void PassersByDoNotWalkThroughHouses()
    {
        var film = Directed().First(f => f.Actors.Any(a => a.Id.StartsWith(Coverage.Passer, StringComparison.Ordinal)));
        var spot = new CutsceneSpot(0, 0, 0);
        Check.Equal(film.Actors.Length, Coverage.ClearOf(film, spot, (_, _) => false).Actors.Length);
        var cleared = Coverage.ClearOf(film, spot, (_, _) => true);
        Check.That(cleared.Actors.All(a => !a.Id.StartsWith(Coverage.Passer, StringComparison.Ordinal)), "still walking");
        Check.That(cleared.Cues.All(c => c.Actor is null || !c.Actor.StartsWith(Coverage.Passer, StringComparison.Ordinal)), "cues left");
    }
}
