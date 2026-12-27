using Gde.Core;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>Pages that show the figure beside the sheet.</summary>
public interface IFigurePages
{
    PersonStyle Figure();
}

/// <summary>The figure as it is dressed now (or tried on), turning slowly beside the closet, the shop or the barber.</summary>
public sealed partial class FigurePreview : SubViewportContainer
{
    private const int Wide = 340, Narrow = 220, High = 640;
    // what a sheet needs beside the figure
    private const float SheetRoom = 1000;

    private readonly IFigurePages _pages;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private double _turn;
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
        MouseFilter = MouseFilterEnum.Ignore;
        var view = new SubViewport { OwnWorld3D = true, Msaa3D = Viewport.Msaa.Msaa4X };
        AddChild(view);
        view.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment { BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = _paper ? Ui.UiTheme.Paper.Darkened(0.08f) : new Color(0.1f, 0.12f, 0.16f), AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.6f, 0.62f, 0.68f) },
        });
        view.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.6f, 0.5f, 0), LightEnergy = 1.1f });
        // a warm light from behind and aside, so that the outline stands off the dark card
        view.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.35f, 2.5f, 0), LightEnergy = 0.7f, LightColor = new Color(1, 0.86f, 0.66f) });
        _camera = new Camera3D { Fov = 34, Position = new Vector3(0, 0.93f, 3.7f) };
        view.AddChild(_camera);
        view.AddChild(_people = CharacterRenderer.Create());
    }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        _turn += delta * 0.5;
        // heading: the simulation's angle, 90 degrees looks at the camera
        _people.Show(new PlayerId(1), new WorldPos(0, 0), Math.PI / 2 + Math.Sin(_turn) * 0.9, 0, _pages.Figure());
        _people.Draw(1, 0, 0, _camera, delta);
    }
}
