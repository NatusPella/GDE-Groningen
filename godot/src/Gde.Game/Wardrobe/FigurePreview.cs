using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Ui.Shops;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>
/// The figure as it is dressed now (or tried on), from head to feet in the space it gets: in the mirror of the
/// closet, the clothes shop and the barber, and beside the list of the pause menu.
/// </summary>
public sealed partial class FigurePreview : SubViewportContainer
{
    private readonly FigurePages _pages;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private double _turn;

    private FigurePreview(FigurePages pages) => _pages = pages;

    public FigurePreview() => throw new NotSupportedException();

    /// <summary>
    /// Puts the screen of <paramref name="pages"/> over <paramref name="sheet"/> when they have a figure: mirror,
    /// places and rack on the stage of a shop. It goes away with the sheet.
    /// </summary>
    public static void Attach(Control sheet, object pages)
    {
        if (pages is not FigurePages figure || sheet is not Business.SheetScreen screen) return;
        // the list of the plain sheet makes way
        screen.GetChild<Control>(0).Visible = false;
        var frame = new ShopFrame(key => figure.Word(key.Id), screen.Close);
        screen.AddChild(frame);
        frame.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        // the pages are opened after this: the rack is drawn then
        Callable.From(() =>
        {
            if (IsInstanceValid(frame) && screen.Visible) frame.Show(new WardrobeView(figure, frame));
        }).CallDeferred();
    }

    /// <summary>The figure as a part of a page: the caller puts it in a row next to the rows.</summary>
    public static FigurePreview Inline(FigurePages pages) => new(pages) { CustomMinimumSize = new Vector2(330, 0), SizeFlagsVertical = SizeFlags.ExpandFill };

    /// <summary>A quarter turn further, or back.</summary>
    public void Turn(int way) => _turn += way * Math.PI / 4;

    public override void _Ready()
    {
        Stretch = true;
        MouseFilter = MouseFilterEnum.Ignore;
        var view = new SubViewport { OwnWorld3D = true, TransparentBg = true };
        Atmosphere.EdgeSmoothing.Apply(view);
        AddChild(view);
        view.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment { AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.6f, 0.62f, 0.68f) },
        });
        view.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.6f, 0.5f, 0), LightEnergy = 1.1f });
        // a warm light from behind and aside, so that the outline stands off the card
        view.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.35f, 2.5f, 0), LightEnergy = 0.7f, LightColor = new Color(1, 0.86f, 0.66f) });
        _camera = new Camera3D { Fov = 34, Position = new Vector3(0, 0.93f, 3.7f) };
        view.AddChild(_camera);
        view.AddChild(_people = CharacterRenderer.Create());
    }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        // heading: the simulation's angle, 90 degrees looks at the camera
        _people.Show(new PlayerId(1), new WorldPos(0, 0), Math.PI / 2 + _turn, 0, _pages.Figure());
        _people.Draw(1, 0, 0, _camera, delta);
    }
}
