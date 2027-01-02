using Gde.Game.Ui;
using Gde.Core;
using Gde.Game.Characters;
using Gde.Wardrobe;
using Godot;
using Expression = Gde.Cutscenes.Expression;

namespace Gde.Game;

/// <summary>
/// The catalogue of every figure (--catalogue=dir, with --only=page,page for part of it): the people of the story, the
/// faces, every garment on both bodies, the movements and the levels of detail, one labelled sheet a page. No world.
/// </summary>
public partial class Catalogue(string output, string only) : Node3D
{
    private const int Columns = 8;
    // the close pages are drawn twice as large, to judge faces and hands
    private int Wide => _close ? 480 : 240;
    private int High => _close ? 720 : 360;
    private bool _close;

    private sealed record Cell(string Label, Action<CharacterRenderer> Put, float Eye, float Far, float Fov, int Frames = 4);

    private readonly List<(string Page, List<Cell> Cells)> _pages = [];
    private SubViewport _view = null!;
    private Camera3D _camera = null!;
    private Label _label = null!;
    private CharacterRenderer _people = null!;
    private Image? _sheet;
    private readonly MeshInstance3D _ridden = new();
    private readonly Node3D _stairs = new() { Visible = false };
    private static double Step(double x) => Math.Floor((x + 0.06) / 0.28) * 0.17 + 0.3;
    private int _page, _cell, _frame;

    public Catalogue() : this(".", "") { }

    public override void _Ready()
    {
        Atmosphere.AtmosphereDirector.RegisterShaderGlobals();
        DisplayServer.WindowSetSize(new Vector2I(Wide * 3, High * 2));
        _view = new SubViewport { OwnWorld3D = true, Msaa3D = Viewport.Msaa.Msaa4X, Size = new Vector2I(Wide, High), RenderTargetUpdateMode = SubViewport.UpdateMode.Always };
        AddChild(_view);
        _view.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.55f, 0.66f, 0.78f),
                AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.62f, 0.68f, 0.8f), AmbientLightEnergy = 0.7f,
                TonemapMode = Godot.Environment.ToneMapper.Filmic,
            },
        });
        _view.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.75f, 0.6f, 0), LightEnergy = 1.2f, ShadowEnabled = true });
        _view.AddChild(_camera = new Camera3D { Current = true });
        _view.AddChild(_people = CharacterRenderer.Create());
        _view.AddChild(_ridden);
        _view.AddChild(_stairs);
        for (var i = -4; i <= 4; i++)
        {
            var x = i * 0.28f - 0.06f;
            var top = (float)Step(x + 0.14);
            _stairs.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.275f, 2, 0.8f) }, Position = new Vector3(x + 0.14f, top - 1, 0) });
        }
        _people.HoldEyesOpen();
        _label = new Label { Position = new Vector2(4, 2) };
        UiTheme.Tint(_label, "font_color", UiTheme.Ink);
        _view.AddChild(_label);
        _close = only.Split(',').Any(p => p is "portret" or "lijf" or "naden" or "gezichten");
        _view.Size = new Vector2I(Wide, High);
        Fill();
        // a slow or covered window must not hold the run up
        DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
        // a name, or a beginning of names ending in *
        if (only.Length > 0) _pages.RemoveAll(p => !only.Split(',').Any(o => o.EndsWith('*') ? p.Page.StartsWith(o[..^1], StringComparison.Ordinal) : p.Page == o));
        GD.Print($"catalogue: {_pages.Sum(p => p.Cells.Count)} figures on {_pages.Count} pages");
    }

    // heading of the simulation: 90 degrees looks at the camera
    private static double Heading(double degrees) => degrees * Math.PI / 180;

    private static Cell Full(string label, Action<CharacterRenderer> put, int frames = 4) => new(label, put, 0.95f, 3.7f, 30, frames);
    private static Cell Face(string label, Action<CharacterRenderer> put) => new(label, put, 1.62f, 1.3f, 22);

    private static Action<CharacterRenderer> Player(PersonStyle style, double heading = 90, double speed = 0, CharacterAction action = CharacterAction.Move) =>
        people => people.Show(new PlayerId(1), new WorldPos(0, 0), Heading(heading), speed, style, action);

    private static Action<CharacterRenderer> Walker(long id, int seed, string? cast = null, Expression? face = null, double heading = 90) => people =>
    {
        people.Set(id, new WorldPos(0, 0), Heading(heading), 0, seed);
        if (cast is not null) people.Portray(id, cast);
        if (face is { } felt) people.Feel(id, felt);
    };

    private static Action<CharacterRenderer> Posed(long id, double heading, double speed, CharacterAction action, int seed, string? cast) => people =>
    {
        people.Set(id, new WorldPos(0, 0), Heading(heading), speed, seed, Gde.Pedestrians.AgeGroup.Adult, action);
        if (cast is not null) people.Portray(id, cast);
    };

    private void Fill()
    {
        var catalog = WardrobeCatalog.Load(GamePaths.DataSource("wardrobe"));
        var pack = FigurePack.Load(GamePaths.DataSource("wardrobe", "figures.bin.gz"));
        PersonStyle Dressed(Hero hero, string? slot = null, string? piece = null, bool under = false)
        {
            var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn[hero.Id()]);
            if (slot is not null) worn[slot] = piece!;
            // the coat hides what is under it: only the page of the layers keeps it on
            if (slot is not null && slot != "outer" && !under) worn.Remove("outer");
            return PersonStyle.From(catalog, hero, worn, null);
        }

        var story = new List<Cell>();
        var faces = new List<Cell>();
        long id = 10;
        foreach (var hero in (Hero[])[Hero.Tammo, Hero.Anita])
        {
            story.Add(Full(hero.Id(), Player(Dressed(hero))));
            faces.Add(Face(hero.Id(), Player(Dressed(hero))));
            faces.Add(Face(hero.Id() + " schuin", Player(Dressed(hero), 55)));
        }
        foreach (var figure in pack.Figures.Order(StringComparer.Ordinal))
        {
            story.Add(Full(figure, Walker(++id, 1, figure)));
            faces.Add(Face(figure, Walker(++id, 1, figure)));
        }
        _pages.Add(("verhaal", story));
        _pages.Add(("verhaal-gezicht", faces));

        var passers = new List<Cell>();
        for (var i = 0; i < 24; i++) passers.Add(Full($"zaad {i}", Walker(++id, i * 7919 + 13)));
        for (var i = 0; i < 24; i++) passers.Add(Face($"zaad {i}", Walker(++id, i * 7919 + 13, null, null, i % 2 == 0 ? 90 : 55)));
        _pages.Add(("voorbijgangers", passers));

        // every outfit of the street, each on somebody with another skin and hair colour
        foreach (var female in (bool[])[false, true])
        {
            var street = new List<Cell>();
            var side = new List<Cell>();
            foreach (var (pick, n) in StreetOutfits.All().Where(p => p.Female == female).Select((p, n) => (p, n)))
            {
                var style = StreetOutfits.Style(pick) with { Skin = n % 7, Hair = pick.Kind == StreetOutfits.Kind.Elderly ? 5 : -1 - n % 8 };
                street.Add(Full($"{pick.Kind} {pick.Variant}", Player(style, 75)));
                side.Add(Full($"{pick.Kind} {pick.Variant} zit/loopt", Player(style, 20, n % 2 == 0 ? 0 : 1.4, n % 2 == 0 ? CharacterAction.Sit : CharacterAction.Move), 30));
            }
            _pages.Add((female ? "straat-vrouw" : "straat-man", street));
            _pages.Add((female ? "straat-vrouw-zij" : "straat-man-zij", side));
        }

        var moods = new List<Cell>();
        foreach (var seed in (int[])[13, 7932, 15851, 23770, 31689, 39608, 47527, 55446])
            foreach (var mood in Enum.GetValues<Expression>())
                moods.Add(new Cell($"{mood} {seed}", Walker(++id, seed, null, mood), 1.62f, 0.85f, 22));
        _pages.Add(("uitdrukkingen", moods));

        foreach (var hero in (Hero[])[Hero.Tammo, Hero.Anita])
            foreach (var slot in catalog.Data.Items.Select(i => i.Slot).Distinct())
            {
                var cells = new List<Cell>();
                foreach (var item in catalog.Data.Items.Where(i => i.Slot == slot))
                {
                    var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn[hero.Id()]);
                    // bare shins show shoes, socks and shin guards
                    if (slot is "shoes" or "legs" or "guard") worn["bottom"] = "korte_broek.antraciet";
                    if (slot != "hat") worn.Remove("hat");
                    worn[slot] = $"{item.Id}.{item.Colors[0]}";
                    if (item.Kind == "dress") worn.Remove("bottom");
                    if (ClothingRules.OnePiece(worn)) worn.Remove("top");
                    var style = PersonStyle.From(catalog, hero, worn, null);
                    // the part that shows it, from where it is seen best, standing and moving
                    var (eye, far, fov, front) = slot switch
                    {
                        "hat" or "glasses" or "face" => (1.64f, 1.3f, 24f, 90.0),
                        "neck" or "jewel" => (1.45f, 1.3f, 30f, 80.0),
                        "wrist" or "hands" => (0.92f, 1.6f, 30f, 70.0),
                        "shoes" => (0.2f, 1.4f, 30f, 60.0),
                        "legs" or "guard" => (0.35f, 1.6f, 34f, 75.0),
                        "back" => (0.95f, 3.7f, 30f, 250.0),
                        _ => (0.95f, 3.7f, 30f, 90.0),
                    };
                    cells.Add(new Cell(item.Id, Player(style, front), eye, far, fov));
                    cells.Add(new Cell(item.Id + " loopt", Player(style, 20, 1.4), eye, far, fov, 30));
                    if (slot is "top" or "bottom" or "outer") cells.Add(Full(item.Id + " zit", Player(style, 40, 0, CharacterAction.Sit), 40));
                }
                // sheets that can be looked at in full size
                var per = slot is "top" or "bottom" or "outer" ? 24 : 32;
                foreach (var (part, n) in cells.Chunk(per).Select((part, n) => (part, n)))
                    _pages.Add(($"kleding-{(hero == Hero.Tammo ? "man" : "vrouw")}-{slot}-{n + 1}", [.. part]));
            }

        foreach (var hero in (Hero[])[Hero.Tammo, Hero.Anita])
        {
            var layers = new List<Cell>();
            foreach (var item in catalog.Data.Items.Where(i => i.Slot is "top" or "bottom"))
            {
                var style = Dressed(hero, item.Slot, $"{item.Id}.{item.Colors[0]}", true);
                layers.Add(Full(item.Id, Player(style)));
                layers.Add(Full(item.Id + " opzij", Player(style, 30, 1.4)));
            }
            _pages.Add(($"lagen-{(hero == Hero.Tammo ? "man" : "vrouw")}", layers));
        }

        foreach (var hero in (Hero[])[Hero.Tammo, Hero.Anita])
        {
            var moves = new List<Cell>();
            var style = Dressed(hero);
            void Move(string name, CharacterAction action, double speed = 0)
            {
                foreach (var frames in (int[])[30, 41])
                {
                    moves.Add(Full($"{name} voor", Player(style, 90, speed, action), frames));
                    moves.Add(Full($"{name} zij", Player(style, 10, speed, action), frames));
                }
            }
            Move("stil", CharacterAction.Move);
            Move("lopen", CharacterAction.Move, 1.4);
            Move("rennen", CharacterAction.Move, 4.5);
            Move("zitten", CharacterAction.Sit);
            Move("zitpraten", CharacterAction.SitTalk);
            Move("passagier", CharacterAction.Passenger);
            Move("praten", CharacterAction.Talk);
            Move("zwaaien", CharacterAction.Wave);
            Move("bukken", CharacterAction.Crouch);
            Move("dansen", CharacterAction.Dance);
            Move("bellen", CharacterAction.Phone);
            Move("drinken", CharacterAction.Drink);
            Move("eten", CharacterAction.Eat);
            Move("foto", CharacterAction.Photo);
            Move("klappen", CharacterAction.Clap);
            Move("handen omhoog", CharacterAction.HandsUp);
            Move("lezen", CharacterAction.Read);
            Move("pakken", CharacterAction.Interact);
            _pages.Add(($"beweging-{(hero == Hero.Tammo ? "man" : "vrouw")}", moves));
        }

        // the faces close up, front and three-quarter: the people of the story, players of the creator and passers-by
        var close = new List<Cell>();
        // the camera at the height of that head
        Cell Near(string label, Action<CharacterRenderer> put) => new(label, put,
            label.StartsWith("beppe") || label.StartsWith("mem") ? 1.54f : label.StartsWith("jelle") ? 1.76f : 1.64f, 1.3f, 20f);
        void Both(string name, Func<double, Action<CharacterRenderer>> put)
        {
            close.Add(Near(name, put(90)));
            close.Add(Near(name + " schuin", put(55)));
        }
        Both("tammo", h => Player(Dressed(Hero.Tammo), h));
        Both("tessa", h => Player(Dressed(Hero.Anita), h));
        foreach (var name in (string[])["veldkamp", "beppe", "jelle", "henk", "berend", "mem", "klaas", "noor"])
        {
            if (!pack.Figures.Contains(name)) continue;
            var who = ++id;
            Both(name, h => Walker(who, 1, name, null, h));
        }
        for (var i = 0; i < 12; i++)
        {
            var (who, seed) = (++id, i * 7919 + 13);
            Both($"zaad {i}", h => Walker(who, seed, null, null, h));
        }
        _pages.Add(("gezichten", close));

        var portrait = new List<Cell>();
        var body = new List<Cell>();
        var people = new List<(string Name, Func<double, double, CharacterAction, Action<CharacterRenderer>> Put)>
        {
            ("tammo", (h, v, a) => Player(Dressed(Hero.Tammo), h, v, a)),
            ("tessa", (h, v, a) => Player(Dressed(Hero.Anita), h, v, a)),
        };
        foreach (var name in (string[])["aukje", "mem", "trijntje", "sander", "boer"])
        {
            var who = ++id;
            people.Add((name, (h, v, a) => Posed(who, h, v, a, 1, name)));
        }
        foreach (var i in (int[])[3, 6, 17])
        {
            var who = ++id;
            people.Add(($"zaad {i}", (h, v, a) => Posed(who, h, v, a, i * 7919 + 13, null)));
        }
        foreach (var (name, put) in people)
        {
            portrait.Add(new Cell($"{name} voor", put(90, 0, CharacterAction.Move), 1.6f, 1.5f, 24));
            portrait.Add(new Cell($"{name} schuin", put(55, 0, CharacterAction.Move), 1.6f, 1.5f, 24));
            portrait.Add(new Cell($"{name} zij", put(0, 0, CharacterAction.Move), 1.6f, 1.5f, 24));
            portrait.Add(new Cell($"{name} achter", put(235, 0, CharacterAction.Move), 1.6f, 1.5f, 24));
        }
        foreach (var (name, put) in people.Where(p => p.Name is "tammo" or "tessa" or "aukje" or "zaad 6"))
        {
            body.Add(Full($"{name} voor", put(90, 0, CharacterAction.Move), 30));
            body.Add(Full($"{name} stil zij", put(5, 0, CharacterAction.Move), 30));
            body.Add(Full($"{name} loopt schuin", put(50, 1.4, CharacterAction.Move), 30));
            body.Add(Full($"{name} loopt zij", put(5, 1.4, CharacterAction.Move), 41));
            body.Add(Full($"{name} rent schuin", put(50, 4.5, CharacterAction.Move), 30));
            body.Add(Full($"{name} rent zij", put(5, 4.5, CharacterAction.Move), 41));
            body.Add(Full($"{name} zit schuin", put(50, 0, CharacterAction.Sit), 30));
            body.Add(Full($"{name} praat", put(70, 0, CharacterAction.Talk), 36));
        }
        // on two wheels: the vehicle of the game with its rider, from the side and half in front
        var vehicles = Gde.Vehicles.VehicleCatalog.Parse(File.ReadAllText(GamePaths.DataSource("vehicles", "vehicles.json")));
        var riding = new List<Cell>();
        _people.Dresser = player => Dressed(player == 1 ? Hero.Tammo : Hero.Anita);
        foreach (var model in (string[])["omafiets", "brommer"])
            foreach (var player in (int[])[1, 2])
                foreach (var degrees in (int[])[0, 40, 90])
                {
                    var (name, turn, who) = (model, (float)Heading(degrees), player);
                    riding.Add(Full($"{(who == 1 ? "tammo" : "tessa")} {name} {degrees}", r =>
                    {
                        _ridden.Mesh = VehicleModels.Models.Mesh(vehicles[name]);
                        _ridden.Rotation = new Vector3(0, Mathf.Pi / 2 - turn, 0);
                        r.Ride(who, name, Vector3.Zero, turn, 1.2f, new VehicleModels.RiderWho(who, who));
                    }, 8));
                }
        _pages.Add(("rijden", riding));
        // stairs going up towards +X: the feet on the steps, without and with inverse kinematics side by side
        var stairs = new List<Cell>();
        foreach (var ik in (bool[])[false, true])
            foreach (var (name, speed, frames) in ((string, double, int)[])[("stil", 0, 30), ("loopt", 1.4, 22), ("loopt", 1.4, 31), ("loopt", 1.4, 41)])
            {
                var who = ++id;
                stairs.Add(Full($"{(ik ? "IK" : "zonder IK")} {name}", r =>
                {
                    _stairs.Visible = true;
                    r.Surface = ik ? at => (Step(at.X), false) : null;
                    r.Set(who, new WorldPos(0, 0, Step(0)), Heading(0), speed, 6 * 7919 + 13);
                }, frames));
            }
        _pages.Add(("trap", stairs));
        _pages.Add(("portret", portrait));
        _pages.Add(("lijf", body));
        // close on the places where parts of a figure meet: ankles and hips
        var seams = new List<Cell>();
        foreach (var (name, put) in people.Where(p => p.Name is "zaad 3" or "zaad 6" or "zaad 17" or "tessa" or "aukje" or "mem"))
        {
            seams.Add(new Cell($"{name} enkel", put(75, 0, CharacterAction.Move), 0.35f, 1.3f, 30, 30));
            seams.Add(new Cell($"{name} enkel loopt", put(5, 1.4, CharacterAction.Move), 0.35f, 1.6f, 36, 41));
            seams.Add(new Cell($"{name} heup zij", put(0, 0, CharacterAction.Move), 0.95f, 1.6f, 30, 30));
            seams.Add(new Cell($"{name} heup achter", put(235, 0, CharacterAction.Move), 0.95f, 1.6f, 30, 30));
        }
        _pages.Add(("naden", seams));

        var levels = new List<Cell>();
        foreach (var (label, far) in ((string, float)[])[("dichtbij", 6), ("midden", 25), ("ver", 60)])
            for (var i = 0; i < 8; i++)
                levels.Add(new Cell($"{label} {i}", Walker(++id, i * 7919 + 13), 0.95f, far, 2 * Mathf.RadToDeg(MathF.Atan(1f / far))));
        _pages.Add(("afstand", levels));
    }

    public override void _Process(double delta)
    {
        if (_page >= _pages.Count)
        {
            GD.Print($"catalogue: near figures {_people.Near3D.Posed} poses, {_people.Near3D.MicrosecondsPerPose:0} us each");
            GetTree().Quit();
            return;
        }
        var (page, cells) = _pages[_page];
        var cell = cells[_cell];
        _sheet ??= Image.CreateEmpty(Wide * Columns, High * ((cells.Count + Columns - 1) / Columns), false, Image.Format.Rgb8);
        _camera.Position = new Vector3(0, cell.Eye, cell.Far);
        _camera.Fov = cell.Fov;
        _label.Text = cell.Label;
        _people.Begin();
        _ridden.Mesh = null;
        _stairs.Visible = false;
        _people.Surface = null;
        cell.Put(_people);
        _people.Draw(1, 0, 0, _camera, 1.0 / 30);
        if (++_frame < cell.Frames) return;

        var shot = _view.GetTexture().GetImage();
        shot.Convert(Image.Format.Rgb8);
        _sheet.BlitRect(shot, new Rect2I(0, 0, Wide, High), new Vector2I(_cell % Columns * Wide, _cell / Columns * High));
        // the next one starts fresh
        _people.Hide(new PlayerId(1));
        _people.Begin();
        _people.Draw(1, 0, 0, _camera, 0);
        _frame = 0;
        if (++_cell % Columns == 0)
        {
            Save(page);
            GD.Print($"catalogue {page} {_cell}/{cells.Count} {Time.GetTicksMsec() / 1000}s");
        }
        if (_cell < cells.Count) return;
        Directory.CreateDirectory(output);
        _sheet.SaveJpg(Path.Combine(output, page + ".jpg"), 0.88f);
        GD.Print($"catalogue {page}");
        (_sheet, _cell, _page) = (null, 0, _page + 1);
    }

    private void Save(string page)
    {
        Directory.CreateDirectory(output);
        _sheet!.SaveJpg(Path.Combine(output, page + ".jpg"), 0.88f);
    }
}
