using Gde.Challenge;
using Gde.Combat;
using Gde.Core;
using Choice = Gde.Game.Business.Choice;
using Gde.Game.Business;

namespace Gde.Game.Menu;

/// <summary>
/// The difficulty tab of the JavaScript game (difficulty.js): the level and every option under it. Own options are
/// the player's; police and traffic are of the world, so in a group choosing them is a proposal (ADR 0069).
/// </summary>
public sealed class DifficultyPages(ProfileSystem profile, Func<TextKey, string> texts) : Pages(texts)
{
    private static readonly string[] Groups = [.. DifficultyOptions.All.Select(o => o.Group).Distinct()];
    private static readonly string[] Levels = ["ontspannen", "standaard", "uitdagend"];

    public override string Title => T("ui.part.moeilijkheid");

    public override IReadOnlyList<string> Tabs => [.. Groups.Select(g => T("difficulty.group." + g))];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var level = (int)profile.LevelFor(Me);
        var custom = profile.CustomOf(Me);
        sheet.Line(T("difficulty.level." + Levels[level]),
            [.. Levels.Select((name, i) => new Choice(T("difficulty.level." + name), new SetDifficultyCommand(Me, (Difficulty)i), Chosen: i == level))]);
        foreach (var option in DifficultyOptions.All)
        {
            if (option.Group != Groups[Math.Clamp(tab, 0, Groups.Length - 1)]) continue;
            var value = DifficultyOptions.Value(option, level, custom);
            sheet.Heading(T($"difficulty.{option.Key}.label"));
            sheet.Line(T($"difficulty.{option.Key}.help"), [.. option.Steps.Select(step => new Choice(
                T($"difficulty.{option.Key}.step.{step}"), new SetDifficultyOptionCommand(Me, option.Key, step), Chosen: step == value))]);
        }
        if (custom.Count > 0) sheet.Line("", new Choice(T("difficulty.reset"), new ResetDifficultyCommand(Me)));
        return sheet;
    }
}
