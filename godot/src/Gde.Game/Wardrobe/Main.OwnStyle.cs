using Gde.Game.Characters;
using Gde.Wardrobe;

namespace Gde.Game;

public partial class Main
{
    private bool _tessa;

    // the wardrobe follows the story when it changes who the player is; the choice of a new game stays until then
    private PersonStyle OwnStyle()
    {
        if (_session.Story.IsTessa(Me) != _tessa)
        {
            _tessa = !_tessa;
            Send(new ChooseHeroCommand(Me, _tessa ? Hero.Anita : Hero.Tammo));
        }
        return PersonStyle.Of(_session.Wardrobe, Me);
    }
}
