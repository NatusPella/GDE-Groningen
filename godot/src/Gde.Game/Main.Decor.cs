using Gde.Game.Decor;
using Gde.Game.Effects;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game;

/// <summary>Knocked over furniture, doors, name plates, posts and the decor of special spots.</summary>
public partial class Main
{
    private DecorView? _decor;
    private BreakableView? _breakableView;
    private StreetSolids? _streetSolids;
    private FireBasketView? _baskets;
    private SummerBreeze? _breeze;

    private void SetupDecor()
    {
        AddChild(_breakableView = new BreakableView(_session, _streamer, () => (_originX, _originY)));
        CharacterRenderer.Cars = _session.Bystanders;
        AddChild(_streetSolids = new StreetSolids(_session, _breakableView, () => (_originX, _originY), () => (FocusX, FocusY)));
        AddChild(new CameraPosts(_session, _breakableView, () => (_originX, _originY), () => (FocusX, FocusY)));
        AddChild(_decor = new DecorView(_session, Me, _people, Translate, () => (_originX, _originY), () => (FocusX, FocusY)) { PropBuilt = StandDecorProp });
        AddChild(new MarktSigns(_session, () => (_originX, _originY), () => (FocusX, FocusY)));
        AddChild(new PancakeBoat(_session, () => (_originX, _originY), () => (FocusX, FocusY)));
        _decor!.Calm = () => _options.ReduceMotion;
        _decor.Horse = () => _countrysideView?.Meshes.HorseOf(0)?.Still;
        Ui.ScreenTransition.Calm = () => _options.ReduceMotion;
        AddChild(_breeze = new SummerBreeze());
    }

    // the leaves on the wind and the fire baskets with their company; the baskets wait for the sound and the people
    private void DrawSummer(double rain)
    {
        if (_baskets is null && _people is not null)
            AddChild(_baskets = new FireBasketView(_session, _people, _fleet, _audio, () => (_originX, _originY), () => (FocusX, FocusY))
            {
                Hidden = at => InFilm(at, 1),
            });
        if (_breeze is null || _session.World.Terrain is not { } terrain) return;
        var ground = (float)terrain.TerrainHeight(FocusX, FocusY);
        var indoors = _inRoom || _session.InHall(FocusX, FocusY);
        _breeze.Update(_atmosphere.Quality, new Vector3((float)(FocusX - _originX), ground, (float)(FocusY - _originY)),
            indoors || rain > 0.15 || _options.ReduceMotion);
    }

    // the things of the missions, parks and summer days: the simulation learns of them here, the event things it places itself
    private Gde.Breakables.Prop? StandDecorProp(string prop, MeshInstance3D node, double x, double y, float height)
    {
        if (GameSession.EventProp(prop) is not { } what) return null;
        var made = Gde.Breakables.PropField.Made(what.Kind, what.Class, x, y, height, node.Rotation.Y);
        _session.Breakables.Field.Add(made);
        StandEventProp(prop, node, x, y, height);
        return made;
    }

    private void StandEventProp(string prop, MeshInstance3D node, double x, double y, float height)
    {
        if (GameSession.EventProp(prop) is not { } what || what.Class.BreakSpeed == double.PositiveInfinity) return;
        _breakableView?.Stand(Gde.Breakables.Prop.KeyOf(what.Kind, x, y), node,
            new TileStreamer.Fallen(what.Kind, x, y, node.Basis, height, Colors.White, node.Mesh, what.Class));
    }
}
