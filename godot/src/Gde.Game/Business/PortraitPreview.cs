using Gde.Core;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Business;

/// <summary>A person of the story turning round slowly on a journal screen (game/js/verhaalui.js).</summary>
public sealed partial class PortraitPreview : SubViewportContainer
{
    private const int Wide = 340, High = 420;
    // the diary's names that differ from the speaker of the story
    private static readonly Dictionary<string, string> Speakers = new()
    {
        ["berend"] = "berend-bos", ["jelle"] = "jelle-terpstra", ["mem"] = "mem-terpstra", ["trijntje"] = "oma-trijntje",
        ["bert"] = "duivenmelker-bert", ["snackbar"] = "snackbarhouder", ["klaas"] = "kapitein-klaas", ["wiebe"] = "wiebe-hazenberg",
        ["dijkstra"] = "dokter-dijkstra", ["rotor"] = "rotor-roelf", ["roelf"] = "boer-roelf",
    };
    private readonly string _person;
    private PersonStyle? _hero;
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
        if (_person is "tammo" or "anita")
        {
            var hero = _person == "tammo" ? Gde.Wardrobe.Hero.Tammo : Gde.Wardrobe.Hero.Anita;
            var catalog = Gde.Wardrobe.WardrobeCatalog.Load(GamePaths.DataSource("wardrobe"));
            _hero = PersonStyle.From(catalog, hero, catalog.Data.DefaultWorn[Gde.Wardrobe.Heroes.Id(hero)], null);
            _heroId = new PlayerId(_person == "tammo" ? 1 : 2);
        }
    }

    public override void _Process(double delta)
    {
        if (_people is null || !IsVisibleInTree()) return;
        _turn += delta * 0.7;
        _people.Begin();
        if (_hero is { } style) _people.Show(_heroId, new WorldPos(0, 0), _turn, 0, style, CharacterAction.Move);
        else if (CharacterRenderer.FigureOf(Speakers.GetValueOrDefault(_person, _person)) is { } figure)
        {
            _people.Set(1, new WorldPos(0, 0), _turn, 0, 17);
            _people.Portray(1, figure);
        }
        _people.Draw(1, 0, 0, _camera!, delta);
    }
}
