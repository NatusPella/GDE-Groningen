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
    private const int Wide = 340, High = 640;

    private readonly IFigurePages _pages;
    private CharacterRenderer _people = null!;
    private Camera3D _camera = null!;
    private double _turn;

    private FigurePreview(IFigurePages pages) => _pages = pages;

    public FigurePreview() => throw new NotSupportedException();

    /// <summary>Puts a preview beside <paramref name="sheet"/> when its pages have a figure; it goes away with the sheet.</summary>
    public static void Attach(Control sheet, object pages)
    {
        if (pages is not IFigurePages figure) return;
        // the sheet stays centred in what is left
        sheet.OffsetRight = -Wide;
        var preview = new FigurePreview(figure);
        sheet.AddChild(preview);
        preview.SetAnchorsPreset(LayoutPreset.CenterRight);
        (preview.OffsetLeft, preview.OffsetRight, preview.OffsetTop, preview.OffsetBottom) = (0, Wide, -High / 2f, High / 2f);
        sheet.VisibilityChanged += () => preview.Visible = sheet.Visible;
    }

    public override void _Ready()
    {
        Stretch = true;
        MouseFilter = MouseFilterEnum.Ignore;
        var view = new SubViewport { OwnWorld3D = true, TransparentBg = true, Msaa3D = Viewport.Msaa.Msaa4X };
        AddChild(view);
        view.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment { BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.1f, 0.12f, 0.16f), AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.6f, 0.62f, 0.68f) },
        });
        view.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.6f, 0.5f, 0), LightEnergy = 1.1f });
        _camera = new Camera3D { Fov = 34, Position = new Vector3(0, 1.0f, 3.5f) };
        view.AddChild(_camera);
        view.AddChild(_people = CharacterRenderer.Create());
    }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        _turn += delta * 0.5;
        // heading: the simulation's angle, -90 degrees looks at the camera
        _people.Show(new PlayerId(1), new WorldPos(0, 0), -Math.PI / 2 + Math.Sin(_turn) * 0.9, 0, _pages.Figure());
        _people.Draw(1, 0, 0, _camera, delta);
    }
}
