using Gde.Game.Wardrobe;
using Gde.Ui;
using Gde.Wardrobe;

namespace Gde.Game;

/// <summary>
/// The creators inside the opening of a new story. The film stands still under them, because they count as a menu.
/// What is chosen goes to the game as the player's own commands.
/// </summary>
public partial class Main
{
    private OpeningCreators? _creators;
    private OpeningCreators _openingCreators => _creators ??= new(() => _director?.CreatorMoments ?? []);

    // a new story: who already has a look of their own (a game loaded inside the opening) is not asked again
    private void StartOpeningCreators() => _openingCreators.Start(hero => _session.Wardrobe.Created(Me, hero));

    // a game saved inside the opening goes on with it
    private void ResumeOpening()
    {
        if (_session.Story.IsDone(Me, HudModel.OpeningStep)) return;
        StartOpeningCreators();
        PlayOpening();
    }

    private void OpeningCreatorTick()
    {
        if (_hud is null || !_openingCreators.Pending || _hud.MenuOpen || _loading is not null) return;
        var playing = _director?.Playing ?? false;
        var over = !playing && _session.Story.IsDone(Me, HudModel.OpeningStep);
        if (_openingCreators.Due(_director?.Showing, _director?.Time ?? 0, over) is not { } hero) return;

        var player = Me;
        var was = _session.Wardrobe.HeroOf(Me);
        var creator = new Creator(_session.Wardrobe.Catalog) { Hero = hero };
        // the second one also asks who of the two is played
        var screen = new CreatorScreen(creator, _texts) { Single = true, CanGoBack = false, ChoosesWho = hero == Hero.Anita && !_hud.InSession };
        _hud.ShowOwnCreator(screen, () =>
        {
            foreach (var command in creator.Commands(player, was)) Send(command);
        });
    }
}
