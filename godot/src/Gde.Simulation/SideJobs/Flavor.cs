namespace Gde.SideJobs;

/// <summary>What a job says: converted from the JavaScript game into flavor.json and text/sidejobs.flavor.nl.json.</summary>
public sealed record CardRule(string Label, string[] Steps, string[] Keys, string? Action, double After, double Seconds);

public sealed record RuleCard(string Goal, string End, CardRule[] Rules);

public sealed record BeatDef(string Open, string First, string[] Client, string Good, string Thin, string Missed);

public sealed record JobFlavor(string? Boss = null, string? Blurb = null, string? Tagline = null, string[]? Intro = null, RuleCard? Card = null,
    BeatDef? Beat = null, string? Arrive = null, string? Leave = null, string[]? Verdicts = null)
{
    public IEnumerable<string> TextKeys()
    {
        string?[] single = [Boss, Blurb, Tagline, Card?.Goal, Card?.End, Beat?.Open, Beat?.First, Beat?.Good, Beat?.Thin, Beat?.Missed, Arrive, Leave];
        foreach (var key in single)
            if (key is not null) yield return key;
        foreach (var key in (Intro ?? []).Concat(Beat?.Client ?? []).Concat(Verdicts ?? [])) yield return key;
        foreach (var rule in Card?.Rules ?? [])
        {
            yield return rule.Label;
            foreach (var step in rule.Steps) yield return step;
            if (rule.Action is not null) yield return rule.Action;
        }
    }
}

public sealed record Milestone(int Streak, string Text);

public sealed record FlavorContent(int CardShifts, Milestone[] Milestones, Dictionary<string, JobFlavor> Jobs, ConductorCase[] Conductor);
