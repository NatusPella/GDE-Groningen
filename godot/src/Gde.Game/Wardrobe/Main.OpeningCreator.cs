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
        var screen = new CreatorScreen(creator, _texts) { Single = true, OverFilm = true, CanGoBack = false, ChoosesWho = hero == Hero.Anita && !_hud.InSession, Playing = was };
        // skipping the clothes does not undo who was said to be played
        screen.Skipped += () =>
        {
            if (!screen.ChoosesWho || screen.Played == was) return;
            Choose(new ChooseHeroCommand(player, screen.Played));
            Choose(new Gde.Story.SwitchCharacter(player));
        };
        _hud.ShowOwnCreator(screen, () =>
        {
            // chosen over a film that holds the world still: it takes effect at once, so the film goes on in those clothes
            var commands = creator.Commands(player, was).ToList();
            foreach (var command in commands) Choose(command);
            // left as they are is an answer too: a game saved after this does not ask again
            if (!commands.OfType<CreateCharacterCommand>().Any(c => c.Hero == hero) && !_session.Wardrobe.Created(player, hero))
                Choose(new CreateCharacterCommand(player, hero, new Dictionary<string, string>()));
        });
    }
}
