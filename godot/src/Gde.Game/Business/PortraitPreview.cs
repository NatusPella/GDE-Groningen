using Gde.Core;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Business;

/// <summary>A person of the story turning round slowly on a journal screen (game/js/verhaalui.js).</summary>
public sealed partial class PortraitPreview : SubViewportContainer
{
    private const int Wide = 340, High = 420;
    private readonly string _person;
    private PersonStyle? _default;
    private PlayerId _heroId;
    private CharacterRenderer? _people;
    private Camera3D? _camera;
    private double _turn = Math.PI / 2;

    public PortraitPreview(string person)
    {
        _person = person;
        CustomMinimumSize = new Vector2(Wide, High);
        SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        Stretch = true;
        MouseFilter = MouseFilterEnum.Ignore;
    }

    public override void _Ready()
    {
        // a picture, not a control: it takes no keyboard or pad focus
        FocusMode = FocusModeEnum.None;
        var port = new SubViewport { Size = new Vector2I(Wide, High), OwnWorld3D = true, TransparentBg = true, Msaa3D = Viewport.Msaa.Msaa4X };
        AddChild(port);
        port.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.ClearColor, AmbientLightSource = Godot.Environment.AmbientSource.Color,
                AmbientLightColor = new Color(0.62f, 0.68f, 0.8f), AmbientLightEnergy = 0.7f,
            },
        });
        port.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.75f, 0.6f, 0), LightEnergy = 1.2f });
        port.AddChild(_camera = new Camera3D { Current = true, Position = new Vector3(0, 0.95f, 3.6f), Fov = 30 });
        port.AddChild(_people = CharacterRenderer.Create());
        if (_person is "tammo" or "anita") _heroId = new PlayerId(_person == "tammo" ? 1 : 2);
    }

    // as this player dresses them; the first outfit of the closet only where no game runs
    private PersonStyle? Look(Gde.Wardrobe.Hero hero)
    {
        if (CharacterRenderer.Leads?.Invoke(hero) is { } own) return own;
        if (_default is not null) return _default;
        var catalog = Gde.Wardrobe.WardrobeCatalog.Load(GamePaths.DataSource("wardrobe"));
        return _default = PersonStyle.From(catalog, hero, catalog.Data.DefaultWorn[Gde.Wardrobe.Heroes.Id(hero)], null);
    }

    public override void _Process(double delta)
    {
        if (_people is null || !IsVisibleInTree()) return;
        _turn += delta * 0.7;
        _people.Begin();
        // asked every frame: the closet and the creator can change them while the journal is open
        if (_person is "tammo" or "anita" && Look(_person == "tammo" ? Gde.Wardrobe.Hero.Tammo : Gde.Wardrobe.Hero.Anita) is { } style) _people.Show(_heroId, new WorldPos(0, 0), _turn, 0, style, CharacterAction.Move);
        else if (CharacterRenderer.FigureFor(_person) is { } figure)
        {
            _people.Set(1, new WorldPos(0, 0), _turn, 0, 17);
            _people.Portray(1, figure);
        }
        _people.Draw(1, 0, 0, _camera!, delta);
    }
}
