using Gde.Game.Decor;
using Gde.Game.Effects;

namespace Gde.Game;

/// <summary>Knocked over furniture, doors, name plates, posts and the decor of special spots.</summary>
public partial class Main
{
    private DecorView? _decor;

    private void SetupDecor()
    {
        AddChild(new BreakableView(_session, _streamer, () => (_originX, _originY)));
        AddChild(_decor = new DecorView(_session, Me, _people, Translate, () => (_originX, _originY), () => (FocusX, FocusY)));
    }
}
