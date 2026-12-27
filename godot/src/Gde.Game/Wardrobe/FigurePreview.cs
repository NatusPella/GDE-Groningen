using Gde.Core;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>Pages that show the figure beside the sheet.</summary>
public interface IFigurePages
{
    PersonStyle Figure();
}

/// <summary>
/// The figure as it is dressed now (or tried on), beside the character creator, the closet, the shop or the barber.
/// It turns slowly by itself until it is turned with the right stick, the mouse or a button.
/// </summary>
public sealed partial class FigurePreview : SubViewportContainer
{
    private const int Wide = 340, Narrow = 220, High = 640;
    // what a sheet needs beside the figure
    private const float SheetRoom = 1000;

    private readonly IFigurePages _pages;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private double _turn, _angle;
    private bool _turned;

    /// <summary>On the spot, to see how the clothes move.</summary>
    public bool Walking { get; set; }
    // inside the menu the figure stands on paper, beside a sheet on a dark card
    private bool _paper;

    private FigurePreview(IFigurePages pages) => _pages = pages;

    public FigurePreview() => throw new NotSupportedException();

    /// <summary>Puts a preview beside <paramref name="sheet"/> when its pages have a figure; it goes away with the sheet.</summary>
    public static void Attach(Control sheet, object pages)
    {
        if (pages is not IFigurePages figure) return;
        var preview = new FigurePreview(figure);
        sheet.AddChild(preview);
        preview.SetAnchorsPreset(LayoutPreset.CenterRight);
        preview.Fit(sheet);
        sheet.GetViewport()?.Connect(Viewport.SignalName.SizeChanged, Callable.From(() => preview.Fit(sheet)));
        sheet.VisibilityChanged += () => preview.Visible = sheet.Visible;
    }

    // the sheet stays centred in what is left; on a narrow window the figure gives way
    private void Fit(Control sheet)
    {
        if (!IsInstanceValid(this) || !sheet.IsInsideTree()) return;
        var width = Mathf.Clamp(sheet.GetViewportRect().Size.X - SheetRoom, Narrow, Wide);
        sheet.OffsetRight = -width;
        var high = Mathf.Min(High, sheet.GetViewportRect().Size.Y);
        (OffsetLeft, OffsetRight, OffsetTop, OffsetBottom) = (0, width, -high / 2, high / 2);
    }

    /// <summary>The figure as a part of a page: the caller puts it in a row next to the rows.</summary>
    public static FigurePreview Inline(IFigurePages pages) => new(pages) { _paper = true, CustomMinimumSize = new Vector2(Narrow, 0), SizeFlagsVertical = SizeFlags.ExpandFill };

    public override void _Ready()
    {
        Stretch = true;
        MouseFilter = MouseFilterEnum.Stop;
        var view = new SubViewport { OwnWorld3D = true, Msaa3D = Viewport.Msaa.Msaa4X };
        AddChild(view);
        view.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment { BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = _paper ? Ui.UiTheme.Paper.Darkened(0.08f) : new Color(0.1f, 0.12f, 0.16f), AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.6f, 0.62f, 0.68f) },
        });
        view.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.6f, 0.5f, 0), LightEnergy = 1.1f });
        _camera = new Camera3D { Fov = 34, Position = new Vector3(0, 0.96f, 3.7f) };
        view.AddChild(_camera);
        view.AddChild(_people = CharacterRenderer.Create());
    }

    /// <summary>Turns the figure by hand, from where it stands now.</summary>
    public void Turn(double radians)
    {
        if (!_turned) _angle = Math.Sin(_turn) * 0.9;
        (_turned, _angle) = (true, _angle + radians);
    }

    public override void _GuiInput(InputEvent happened)
    {
        if (happened is InputEventMouseMotion motion && (motion.ButtonMask & MouseButtonMask.Left) != 0) Turn(motion.Relative.X * 0.012);
    }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        _turn += delta * 0.5;
        var stick = Controls.GameInput.Shared?.RightStick().X ?? 0;
        if (Math.Abs(stick) > 0.2) Turn(stick * delta * 3);
        // heading: the simulation's angle, 90 degrees looks at the camera
        _people.Show(new PlayerId(1), new WorldPos(0, 0), Math.PI / 2 + (_turned ? _angle : Math.Sin(_turn) * 0.9), Walking ? 1.4 : 0, _pages.Figure());
        _people.Draw(1, 0, 0, _camera, delta);
    }
}
