namespace Gde.Story;

/// <summary>
/// The story diary of one player (verhaaldagboek.js, verhaalui.js, storyrecap.js): derived from the steps that player
/// has done, so it never spoils and needs nothing saved.
/// </summary>
public static class Diary
{
    /// <summary>
    /// The characters this player has met: the duo, whoever a done step introduced, and whoever spoke in a scene of a
    /// done step.
    /// </summary>
    public static List<CharacterDef> Known(DiaryData diary, StoryContent content, Func<string, bool> done)
    {
        var spoke = new HashSet<string>();
        foreach (var step in content.Steps)
        {
            if (!done(step.Id)) continue;
            foreach (var id in step.Stages.SelectMany(s => s.Scenes.Concat(s.Cues)).Concat(step.Outro).Concat(step.Cues.Select(c => c.Scene)))
                foreach (var line in content.Scene(id)?.Lines ?? [])
                    spoke.Add(line.Speaker);
        }
        return diary.Characters
            .Where(c => c.Always || c.FirstStep is { } first && done(first) || c.Speakers.Any(spoke.Contains))
            .ToList();
    }

    public static IEnumerable<FactDef> Facts(CharacterDef who, Func<string, bool> done) => who.Facts.Where(f => f.From is null || done(f.From));

    /// <summary>What they are to the duo now: the last growth whose step is done.</summary>
    public static string? Relation(CharacterDef who, Func<string, bool> done) =>
        who.Grows.LastOrDefault(g => done(g.After))?.Text ?? who.Relation;

    public static IEnumerable<ClueDef> Clues(DiaryData diary, Func<string, bool> done) => diary.Clues.Where(c => done(c.Step));

    /// <summary>The chapters this player is in or past.</summary>
    public static IEnumerable<PartDef> Parts(DiaryData diary, Func<string, bool> done, string? current) =>
        diary.Parts.Where(p => p.Steps.Any(s => done(s) || s == current));
}
