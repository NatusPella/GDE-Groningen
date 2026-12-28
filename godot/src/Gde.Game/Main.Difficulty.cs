using Gde.Challenge;
using Gde.Core;
using Gde.Game.Menu;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game;

/// <summary>The difficulty page of the pause menu and what a choice there sets in motion.</summary>
public partial class Main
{
    private void DifficultyPage(UiSystems ui) => ui.Pages["moeilijkheid"] = () =>
    {
        var pages = new DifficultyPages(_session.Profile, Translate) { Me = Me };
        var list = new Business.SheetList(pages);
        list.Command += command =>
        {
            Choose(command);
            OnDifficulty(command);
        };
        return list;
    };

    // police and traffic are everybody's: with others around that is a vote (ADR 0069)
    private void OnDifficulty(ICommand command)
    {
        if (command is SetDifficultyOptionCommand option && DifficultyOptions.Find(option.Option) is { World: true } && _lan is { Online: true })
            Send(new Gde.Net.ProposeGroupVoteCommand(Me, ProfileSystem.Topic(option.Option, option.Value)));
        if (command is not SetDifficultyCommand set) return;
        _activities?.UseDifficulty(set.Difficulty);
        ProposeWorldDifficulty(set.Difficulty);
    }
}
