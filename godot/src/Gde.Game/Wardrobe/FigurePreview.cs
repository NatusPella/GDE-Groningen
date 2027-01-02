using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Ui.Shops;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>Pages that show the figure beside the sheet.</summary>
public interface IFigurePages
{
    PersonStyle Figure();
}

/// <summary>
/// The figure as it is dressed now (or tried on), from head to feet in the space it gets: beside the character creator,
/// in the mirror of the closet, the clothes shop and the barber, and beside the list of the pause menu.
/// </summary>
/// </summary>
public sealed partial class FigurePreview : SubViewportContainer
{
    private readonly IFigurePages _pages;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private double _turn, _sway;
    private bool _turned;

    /// <summary>Sways by itself until turned, and turns with the right stick or the mouse (the character creator).</summary>
    public bool Sways { get; set; }

    /// <summary>On the spot, to see how the clothes move.</summary>
    public bool Walking { get; set; }

    /// <summary>The figure fills more of the height (the character creator).</summary>
    public bool Close { get; set; }

    internal FigurePreview(IFigurePages pages) => _pages = pages;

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
        screen.GetChild<Control>(1).Visible = false;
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
    public static FigurePreview Inline(IFigurePages pages) => new(pages) { CustomMinimumSize = new Vector2(330, 0), SizeFlagsVertical = SizeFlags.ExpandFill };

    /// <summary>A quarter turn further, or back.</summary>
    public void Turn(int way) => Turn(way * Math.PI / 4);

    public override void _Ready()
    {
        Stretch = true;
        // a picture: the arrows under it and the stick turn it, the keys have nothing to do here
        FocusMode = FocusModeEnum.None;
        MouseFilter = Sways ? MouseFilterEnum.Stop : MouseFilterEnum.Ignore;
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
        _camera = new Camera3D { Fov = 34, Position = new Vector3(0, 0.93f, Close ? 3.4f : 3.7f) };
        view.AddChild(_camera);
        view.AddChild(_people = CharacterRenderer.Create());
    }

    /// <summary>Turns the figure by hand, from where it stands now.</summary>
    public void Turn(double radians)
    {
        if (Sways && !_turned) _turn = Math.Sin(_sway) * 0.9;
        (_turned, _turn) = (true, _turn + radians);
    }

    public override void _GuiInput(InputEvent happened)
    {
        if (happened is InputEventMouseMotion motion && (motion.ButtonMask & MouseButtonMask.Left) != 0) Turn(motion.Relative.X * 0.012);
    }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        if (Sways)
        {
            _sway += delta * 0.5;
            var stick = Controls.GameInput.Shared?.RightStick().X ?? 0;
            if (Math.Abs(stick) > 0.2) Turn(stick * delta * 3);
        }
        var angle = Sways && !_turned ? Math.Sin(_sway) * 0.9 : _turn;
        // heading: the simulation's angle, 90 degrees looks at the camera
        _people.Show(new PlayerId(1), new WorldPos(0, 0), Math.PI / 2 + angle, Walking ? 1.4 : 0, _pages.Figure());
        _people.Draw(1, 0, 0, _camera, delta);
    }
}
