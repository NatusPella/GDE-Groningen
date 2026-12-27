using Gde.Game.Decor;
using Gde.Game.Effects;
using Godot;

namespace Gde.Game;

/// <summary>Knocked over furniture, doors, name plates, posts and the decor of special spots.</summary>
public partial class Main
{
    private DecorView? _decor;
    private BreakableView? _breakableView;

    private void SetupDecor()
    {
        AddChild(_breakableView = new BreakableView(_session, _streamer, () => (_originX, _originY)));
        AddChild(new CameraPosts(_session, _breakableView, () => (_originX, _originY), () => (FocusX, FocusY)));
        _decor!.Calm = () => _options.ReduceMotion;
        AddChild(_decor = new DecorView(_session, Me, _people, Translate, () => (_originX, _originY), () => (FocusX, FocusY)));
    }

    private void StandEventProp(string prop, MeshInstance3D node, double x, double y, float height)
    {
        if (GameSession.EventProp(prop) is not { } what || what.Class.BreakSpeed == double.PositiveInfinity) return;
        _breakableView?.Stand(Gde.Breakables.Prop.KeyOf(what.Kind, x, y), node,
            new TileStreamer.Fallen(what.Kind, x, y, node.Basis, height, Colors.White, node.Mesh, what.Class));
    }
}
