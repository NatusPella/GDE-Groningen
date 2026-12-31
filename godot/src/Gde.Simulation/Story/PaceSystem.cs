using Gde.Core;

namespace Gde.Story;

/// <summary><see cref="Hour"/>: where it falls in the story of forty hours; <see cref="Chain"/>: only for who deepens a career.</summary>
public readonly record struct PaceMilestone(string Id, string Step, double Hour, bool Chain = false)
{
    public TextKey Name => new("story.pace." + Id);
}

public sealed record PaceMilestoneReached(PlayerId Player, string Id, TextKey Name, long Bonus) : IEvent;

/// <summary>
/// A recognisable moment every two to three hours of play (game/js/story_pace.js): the step that carries it pays a small
/// bonus and shows the milestone card. A step is done once per player, so there is nothing of its own to save; in
/// multiplayer everybody gets it on their own step.
/// </summary>
public sealed class PaceSystem(IWallet wallet) : ISystem
{
    public const long Bonus = 100;
    private const double StoryHours = 40;

    /// <summary>The bonus of a milestone grows with where it falls in the story: €100 at the start, €400 at the end (#1682).</summary>
    public static long BonusAt(double hour) => Bonus + (long)Math.Round(hour / StoryHours * 30) * 10;

    /// <summary>
    /// What amounts for finds are multiplied by: 1 at the start of the story, 3 at its end, by the furthest milestone
    /// this player passed.
    /// </summary>
    public static double Growth(Func<string, bool> done)
    {
        var hour = 0.0;
        foreach (var m in Milestones)
            if (m.Hour > hour && done(m.Step)) hour = m.Hour;
        return 1 + 2 * Math.Min(hour, StoryHours) / StoryHours;
    }
    public const double MaxGapHours = 3.5;

    public static readonly PaceMilestone[] Milestones =
    [
        new("eerste-klus", "M01", 0.5),
        new("werkbewijs", "M03", 2.5),
        new("de-bal", "M06", 2.75),
        new("bezorgd", "h3x-soepronde", 3.75),
        new("achter-de-balie", "h3x-studiebalie", 4.5, true),
        new("stad-gekend", "N8", 5.5),
        new("eerste-noorden", "h4-aaltje", 8.75),
        new("de-weerboer", "h5-weer", 11.5),
        new("het-erf", "h5-oogstfeest", 12.5),
        new("het-bord", "h6-bord", 13),
        new("de-kantine", "h6x-kantine", 13.75, true),
        new("het-veld", "h6-cafe", 15),
        new("de-stoptrein", "D3", 16.25),
        new("de-dienst", "h7x-dienstrooster", 17.5, true),
        new("het-water", "h8x-binnenvaart", 20.25, true),
        new("de-provincie-rond", "M16", 23.25),
        new("de-lucht", "L2", 26),
        new("de-kust", "h9-vogelhut", 27.25),
        new("de-opening", "h10-euroborg", 27.5),
        new("het-erf-draait", "h10x-boerderij", 28, true),
        new("de-stad-reageert", "h10x-feest", 28.5, true),
        new("de-lijn", "d11x-lijn", 28.75),
        new("het-recept", "h11y-brief", 30),
        new("zuidwaarts", "M21", 32.5),
        new("de-wagen", "F2", 35),
        new("de-colonne", "M23", 36.25),
        new("het-ontzet", "F5", 37.5),
        new("het-slot", "E", 40),
    ];

    public string Key => "pace";

    public static PaceMilestone? Of(string step)
    {
        foreach (var m in Milestones)
            if (m.Step == step) return m;
        return null;
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not StepCompleted done || Of(done.Step) is not { } m) return;
        var bonus = BonusAt(m.Hour);
        wallet.Earn(done.Player, bonus, m.Name, context);
        context.Publish(new PaceMilestoneReached(done.Player, m.Id, m.Name, bonus));
    }
}
