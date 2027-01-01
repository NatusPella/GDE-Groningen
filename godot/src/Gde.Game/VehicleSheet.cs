using Gde.Game.Ui;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// The review sheets of every vehicle (--voertuigen=dir, #1893): front and rear three quarter view with what shows
/// through the glass, and with --only=mods the parts of the workshop on the cars, with
/// --only=deuren somebody getting in by the door (#1533),
/// --only=nacht, --only=regen and --only=schade who shows through the glass at night, in the rain and with the panes
/// cracked (#1996). No world is loaded.
/// </summary>
public partial class VehicleSheet(string output, string only) : Node3D
{
    private int Columns = 5;
    private const int Rows = 6;
    // a chosen few are drawn twice as large
    // a flat side view, large, to judge the shut lines by
    private bool Flank => only.StartsWith("zijkant", StringComparison.Ordinal);
    private int Wide => Flank ? 1536 : _close ? 768 : 384;
    private int High => Flank ? 800 : _close ? 480 : 240;
    private bool _close;
    private readonly List<(string Page, int Columns, List<(string Label, VehicleSpec Spec, string Look, TuningParts Kit, float Yaw)> Cells)> _pages = [];
    private SubViewport _view = null!;
    private Camera3D _camera = null!;
    private Label _label = null!;
    private Node3D _stage = null!;
    private TrafficInsides _insides = null!;
    private VehicleDoorView _doors = null!;
    private Characters.CharacterRenderer _people = null!;
    private BoardPose? _pose;
    private VehicleSpec? _manned;
    private int _sitting;
    private readonly CrewDraw _crew = new();
    private Image? _sheet;
    private int _page, _cell, _frame;

    public VehicleSheet() : this(".", "") { }

    public override void _Ready()
    {
        Atmosphere.AtmosphereDirector.RegisterShaderGlobals();
        _close = only.Length > 0 && !only.Contains(';') && only is not ("mods" or "zij" or "auto" or "wrak" or "panelen" or "deuren" or "instappen" or "lampen" or "inzittenden" or "muur" or "trein" or "deurstand" or "klim" or "spring" or "nacht" or "regen" or "schade") && !only.StartsWith("reeks", StringComparison.Ordinal);
        var catalog = VehicleCatalog.Parse(File.ReadAllText(GamePaths.DataSource("vehicles", "vehicles.json")));
        _view = new SubViewport { OwnWorld3D = true, Msaa3D = Viewport.Msaa.Msaa4X, Size = new Vector2I(Wide, High), RenderTargetUpdateMode = SubViewport.UpdateMode.Always };
        AddChild(_view);
        _view.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = only == "nacht" ? new Color(0.07f, 0.09f, 0.16f) : new Color(0.72f, 0.8f, 0.9f),
                AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.8f, 0.83f, 0.9f), AmbientLightEnergy = only == "nacht" ? 0.2f : 0.65f,
                TonemapMode = Godot.Environment.ToneMapper.Filmic,
            },
        });
        _view.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.8f, 0.6f, 0), LightEnergy = only == "nacht" ? 0.15f : 1.2f, ShadowEnabled = true });
        _view.AddChild(new MeshInstance3D { Mesh = new PlaneMesh { Size = new Vector2(200, 200), Material = new StandardMaterial3D { AlbedoColor = new Color(0.45f, 0.45f, 0.47f) } } });
        _view.AddChild(_camera = new Camera3D { Current = true, Fov = 24 });
        _view.AddChild(_stage = new Node3D());
        _insides = new TrafficInsides(_view);
        _view.AddChild(_doors = new VehicleDoorView());
        _view.AddChild(_people = Characters.CharacterRenderer.Create());
        _label = new Label { Position = new Vector2(4, 2) };
        UiTheme.Tint(_label, "font_color", UiTheme.Ink);
        _view.AddChild(_label);
        Fill(catalog);
        DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
    }

    private void Fill(VehicleCatalog catalog)
    {
        // several sheets in one run, apart by a semicolon; each mode sets how wide its pages are
        foreach (var part in only.Split(';'))
        {
            Columns = 5;
            Fill(catalog, part);
        }
    }

    private void Fill(VehicleCatalog catalog, string part)
    {
        void Page(string name, IEnumerable<(string, VehicleSpec, string, TuningParts, float)> cells)
        {
            var all = cells.ToList();
            var columns = Columns;
            for (var i = 0; i < all.Count; i += columns * Rows)
                _pages.Add(($"{name}-{i / (columns * Rows) + 1}", columns, all.Skip(i).Take(columns * Rows).ToList()));
        }

        var wanted = part.Split(',', StringSplitOptions.RemoveEmptyEntries);
        if (wanted is ["nacht" or "regen" or "schade"])
        {
            // the kinds of glass, everybody aboard, under the weather that changes it
            if (wanted[0] == "nacht") Models.SetNight(1);
            else if (wanted[0] == "regen")
            {
                RenderingServer.GlobalShaderParameterSet("gde_soak", 1f);
                RenderingServer.GlobalShaderParameterSet("gde_rain", 1f);
                RenderingServer.GlobalShaderParameterSet("gde_wiper", 0.6f);
            }
            string[] ids = ["escapade", "klusbus", "poen", "ambulance", "fjordfrituur", "taxi", "politie", "stadsbus", "streekbus", "bakwagen", "trekker", "maaidorser", "sloep", "wiekenwubbo", "kist"];
            var look = wanted[0] == "schade" ? "gebarsten" : "bezet";
            Page(wanted[0], ids.SelectMany(id => new[] { (id + " voor", catalog[id], look, TuningParts.None, 40f), (id + " zij", catalog[id], look, TuningParts.None, -90f) }));
            return;
        }
        if (wanted is ["lampen", ..])
        {
            // every lamp at dusk: front and rear with everything burning, then with the left side broken
            Models.SetNight(0.7f);
            var road = catalog.All.Where(s => s.Family is not (VehicleFamily.Plane or VehicleFamily.Boat or VehicleFamily.Helicopter)
                && (wanted.Length == 1 || wanted.Contains(s.Id))).ToList();
            var number = 0;
            foreach (var chunk in road.Chunk(8))
                Page("lampen-" + ++number, chunk.SelectMany(s => new[]
                {
                    (s.Id + " voor", s, "lamp", TuningParts.None, 15f), (s.Id + " achter", s, "lamp", TuningParts.None, 165f),
                    (s.Id + " kapot", s, "stuk", TuningParts.None, 165f),
                }));
            return;
        }
        if (wanted is ["bussen"])
        {
            // the buses from the pavement, with something on their displays
            Columns = 2;
            string[] ids = ["streekbus", "midibus", "stadsbus", "stadsbus-achter"];
            Page("bussen", ids.SelectMany(id => new[] { 0f, 40f, 90f, 150f, 180f, -90f }.Select(yaw => ($"{id} {yaw:0}", catalog[id], "bord", TuningParts.None, yaw))));
            // at a stop, with the doors open
            Page("bussen-open", ids.SelectMany(id => new[] { -90f, -50f }.Select(yaw => ($"{id} open {yaw:0}", catalog[id], "open", TuningParts.None, yaw))));
            return;
        }
        if (wanted is ["mods"])
        {
            string[] looks =
            [
                "spoiler=lip", "spoiler=wing", "spoiler=gt", "spoiler=duck", "stripe=racing", "stripe=checker", "stripe=duo", "kit=sport", "kit=wide", "kit=rally",
                "roof=rack", "roof=box", "roof=bike", "roof=surf", "diffuser=on", "exhaust=twin", "tow=caravan", "awning=zon", "display=vlaggen", "beacon=bak", "decal=grunn",
            ];
            foreach (var id in (string[])["escapade", "statig", "koopman", "landjonker", "wervelwind", "laadbak", "klusbus", "fjordfrituur"])
                Page("mods-" + id, looks.Select((l, n) => ($"{id} {l}", catalog[id], l, TuningParts.None, n % 2 == 0 ? 35f : 145f))
                    .Append(($"{id} werkplaats", catalog[id], "", (TuningParts)31, 145f)));
            return;
        }
        if (wanted is ["straat", ..])
        {
            // a car with doors as somebody on the pavement sees it: shut, every door half and fully open, getting in
            Columns = 4;
            foreach (var id in wanted.Length > 1 ? wanted[1..] : ["escapade"])
            {
                var s = catalog[id];
                var cells = new List<(string, VehicleSpec, string, TuningParts, float)>
                {
                    ($"{id} shut left", s, "straat", TuningParts.None, 90), ($"{id} shut right", s, "straat", TuningParts.None, -90),
                    ($"{id} shut front quarter", s, "straat", TuningParts.None, 40), ($"{id} shut rear quarter", s, "straat", TuningParts.None, -140),
                };
                foreach (var (name, seat, yaw) in ((string, int, float)[])[("front left", 0, 50), ("front right", 1, -50), ("rear right", 2, -125), ("rear left", 3, 125)])
                    cells.AddRange(new[] { (0.5, yaw), (1.0, yaw), (1.0, seat is 0 or 3 ? 90f : -90f) }
                        .Select(v => ($"{id} {name} {v.Item1:0.0}", s, $"stand{seat}", TuningParts.None, v.Item2)));
                cells.AddRange(Enumerable.Range(0, 12).Select(n => ($"{id} boarding {n * Span(s, false, 0) / 12:0.00}", s, "deur0", TuningParts.None, 60f)));
                Page("straat-" + id, cells);
            }
            return;
        }
        // one row a car: seated behind a lost door, shut, doors half and wide, boot open, bent, torn off and lying
        if (wanted is ["auto", ..])
        {
            Columns = 8;
            var chosen = catalog.All.Where(s => DoorShapes.Hinged(s) && (wanted.Length == 1 ? !s.Id.EndsWith("-oud", StringComparison.Ordinal) : wanted.Contains(s.Id))).ToList();
            for (var from = 0; from < chosen.Count; from += 5)
                Page($"auto-{chosen[from].Id}", chosen.Skip(from).Take(5).SelectMany(spec => new (string Label, string Look, float Yaw)[]
                {
                    ("zit 9", "gat48", 75), ("dicht", "paneel0", 90), ("half", "zwaai50", 55), ("open", "zwaai100", 70), ("klep", "paneel6", -135), ("ontzet", "paneel2730", 45), ("eraf", "paneel4095", 55), ("on the road", "los4095", -125),
                }.Select(v => ($"{spec.Id} {v.Label}", spec, v.Look, TuningParts.None, v.Yaw))));
            return;
        }
        if (wanted is ["wrak", ..])
        {
            Columns = 6;
            var chosen = catalog.All.Where(s => DoorShapes.Hinged(s) && (wanted.Length == 1 || wanted.Contains(s.Id))).ToList();
            foreach (var spec in chosen)
                Page("wrak-" + spec.Id, new (string Label, string Look, float Yaw)[]
                {
                    ("portier ontzet", "paneel32", 60), ("portier ontzet", "paneel32", 90), ("alle ontzet", "paneel2720", 45), ("alle ontzet", "paneel2720", 0), ("voorportier eraf", "paneel48", 90), ("achterportier eraf", "paneel3072", 90),
                    ($"instappen {0.25}", "gat48", 90), ($"instappen {0.5}", "gat48", 90), ($"instappen {0.75}", "gat48", 90), ($"instappen {1.2}", "gat48", 90), ($"instappen {1.8}", "gat48", 60), ("zit 9", "gat48", 90),
                    ("links eraf", "paneel3120", 70), ("alles eraf", "paneel4095", 45), ("alles eraf", "paneel4095", -120), ("on the road", "los4080", 40), ("on the road", "los3120", 80), ("on the road", "los4095", 150),
                }.Select(v => ($"{spec.Id} {v.Label}", spec, v.Look, TuningParts.None, v.Yaw)));
            return;
        }
        if (wanted is ["panelen", ..])
        {
            Columns = 6;
            var chosen = catalog.All.Where(s => DoorShapes.Hinged(s) && (wanted.Length == 1 || wanted.Contains(s.Id))).ToList();
            foreach (var spec in chosen)
                Page("panelen-" + spec.Id, new (string Label, string Look, float Yaw)[]
                {
                    ("flap open", "paneel4", -90), ("flap open", "paneel4", 180), ("flap open", "paneel4", -140), ("flap bent", "paneel8", -90), ("flap off", "paneel12", -90), ("flap off", "paneel12", 180),
                    ("flap off", "paneel12", -140), ("on road", "los12", -90), ("on road", "los15", -130), ("bonnet off", "paneel3", 20), ("bonnet bent", "paneel2", 90), ("bonnet off", "paneel3", 60),
                }.Select(v => ($"{spec.Id} {v.Label}", spec, v.Look, TuningParts.None, v.Yaw)));
            return;
        }
        if (wanted is ["wisser"])
        {
            // rain on the glass and the wipers half way, everybody aboard
            RenderingServer.GlobalShaderParameterSet("gde_rain", 1f);
            RenderingServer.GlobalShaderParameterSet("gde_wiper", 0.6f);
            Columns = 2;
            string[] wet = ["mug", "klusbus", "stadsbus", "bakwagen", "trekker", "sloep"];
            Page("wisser", wet.Select(id => (id, catalog[id], "bezet", TuningParts.None, 25f)));
            return;
        }
        if (wanted is ["zijkant", ..])
        {
            // every car body from both sides, shut, as large as the sheet allows
            Columns = 1;
            foreach (var id in wanted[1..])
                Page("zijkant-" + id, [($"{id} links", catalog[id], "straat", TuningParts.None, 90f), ($"{id} rechts", catalog[id], "straat", TuningParts.None, -90f)]);
            return;
        }
        if (wanted is ["deurstand", ..])
        {
            // every vehicle with a door, on both sides: shut, half open and open
            Columns = 6;
            var chosen = catalog.All.Where(s => (wanted.Length == 1 || wanted.Contains(s.Id)) && Boarding.Door(s, 0).HasLeaf && !s.Id.EndsWith("-oud", StringComparison.Ordinal)).ToList();
            foreach (var chunk in chosen.Chunk(Rows))
                Page("deurstand-" + chunk[0].Id, chunk.SelectMany(s => new (string, int, double, float)[]
                {
                    ("dicht", 0, 0, 90), ("half", 0, 0.5, 55), ("open", 0, 1, 90), ("open", 0, 1, 40), ("open", 1, 1, -55), ("achter open", 2, 1, -125),
                    // the rear doors, shut, half open and open on both sides
                    ("achter dicht", 3, 0, 90), ("achter half", 3, 0.5, 70), ("achter open", 3, 1, 110), ("achter dicht", 2, 0, -90), ("achter half", 2, 0.5, -70), ("achter open", 2, 1, -110),
                }.Select(v => ($"{s.Id} {v.Item1} {v.Item3:0.0}", s, $"stand{Math.Min(v.Item2, s.Seats - 1)}", TuningParts.None, v.Item4))));
            return;
        }
        if (wanted is ["deuren"])
        {
            string[] ids = ["escapade", "statig", "klusbus", "stadsbus", "trekker", "bakwagen"];
            // at the door with it opening, half in, and shutting it
            Page("deuren", ids.SelectMany(id => new[] { 0.62, 0.9, 1.1, 1.3, 1.4 }.Select(t => ($"{id} {t:0.0} s", catalog[id], "deur", TuningParts.None, id == "stadsbus" ? -55f : 55f))));
            return;
        }
        if (wanted is ["instappen"])
        {
            // the kinds without a car door: on by stepping, over the side or into a cabin, and out again
            string[] ids = ["stadsfiets", "brommer", "stormvogel", "roeiboot", "kist", "wiekenwubbo"];
            Page("instappen", ids.SelectMany(id => new[] { ("deur", 0.45), ("deur", 0.75), ("deur", 0.95), ("uit", 0.15), ("uit", 0.6) }
                .Select(t => ($"{id} {(t.Item1 == "uit" ? "uit" : "in")} {t.Item2:0.00} s", catalog[id], t.Item1, TuningParts.None, 70f))));
            return;
        }
        if (wanted is ["reeks", ..])
        {
            // every 0.1 s of getting in and out, then as it stays; the second argument picks the vehicles
            Columns = 14;
            var ids = wanted.Length > 1 ? wanted[1..] : ["escapade", "klusbus", "bakwagen", "trekker", "stadsbus", "stormvogel", "brommer", "stadsfiets", "quad", "roeiboot", "kist", "wiekenwubbo"];
            foreach (var id in ids)
                Page("reeks-" + id, new[] { (Look: "deur", Seat: 0), (Look: "uit", Seat: 0), (Look: "deur", Seat: 1), (Look: "uit", Seat: 1), (Look: "deur", Seat: 3), (Look: "uit", Seat: 3) }
                    .Where(r => r.Seat < Gde.Vehicles.Boarding.SeatsOf(catalog[id]))
                    .SelectMany(r => Enumerable.Range(0, Columns).Select(n =>
                        ($"{id} {(r.Look == "uit" ? "uit" : "in")} {(r.Seat == 0 ? "bestuurder" : r.Seat == 1 ? "bij" : "achter")} {n * Span(catalog[id], r.Look == "uit", r.Seat) / Columns:0.00}", catalog[id], $"{r.Look}{r.Seat}", TuningParts.None,
                            Boarding.Door(catalog[id], r.Seat).Side < 0 ? 62f : -62f))));
            return;
        }
        if (wanted is ["kaping", ..])
        {
            // taking an occupied car: the door, the driver out of it, and in
            Columns = 14;
            foreach (var id in wanted.Length > 1 ? wanted[1..] : ["mug", "bakwagen"])
                Page("kaping-" + id, Enumerable.Range(0, Columns * 2).Select(n => ($"{id} kaping {n * 0.14:0.00}", catalog[id], "kaping", TuningParts.None, 55f)));
            return;
        }
        if (wanted is ["inzittenden"])
        {
            // everybody who drives, every place taken
            var driven = catalog.All.Where(s => !s.TwoWheeled && Gde.Traffic.Occupants.Places(s).Length > 0 && !s.Id.EndsWith("-oud", StringComparison.Ordinal)).ToList();
            Page("inzittenden", driven.SelectMany(s => new[] { (s.Id + " voor", s, "bezet", TuningParts.None, 40f), (s.Id + " zij", s, "bezet", TuningParts.None, -90f) }));
            return;
        }
        if (wanted is ["busbinnen", ..])
        {
            // inside the buses: from the back, from a chair, from the front, and from above without the roof
            Columns = 2;
            foreach (var id in wanted.Length > 1 ? wanted[1..] : ["stadsbus", "midibus"])
                Page("busbinnen-" + id, Enumerable.Range(0, 4).Select(n => ($"{id} binnen {n}", catalog[id], "binnen" + n, TuningParts.None, 0f)));
            return;
        }
        if (wanted is ["lucht"])
        {
            // plane and helicopter from close by: who sits inside, and the door of the cockpit
            Columns = 4;
            Page("cockpit", new[] { "kist", "wiekenwubbo" }.SelectMany(id => new[] { 90f, -90f, 35f, 145f }
                .Select(yaw => ($"{id} {yaw:0}", catalog[id], "bezet", TuningParts.None, yaw))));
            Page("cockpitdeur", new[] { "kist", "wiekenwubbo" }.SelectMany(id => new[] { 0.62, 0.9, 1.05, 1.5 }
                .Select(t => ($"{id} in {t:0.00}", catalog[id], "deur0", TuningParts.None, 70f))));
            return;
        }
        if (wanted is ["spring"])
        {
            // out of what moves, and on or off the two wheelers and the boat
            Columns = 6;
            Page("spring", new[] { "escapade", "brommer", "stormvogel", "roeiboot", "kist" }.SelectMany(id => new[] { 0.05, 0.2, 0.35, 0.5, 0.7, 0.9 }
                .Select(t => ($"{id} spring {t:0.00}", catalog[id], "jump", TuningParts.None, 25f))));
            Page("opstappen", new[] { "stadsfiets", "brommer", "stormvogel", "roeiboot" }.SelectMany(id => new[] { ("deur", 0.35), ("deur", 0.7), ("deur", 0.95), ("uit", 0.1), ("uit", 0.3), ("uit", 0.6) }
                .Select(p => ($"{id} {(p.Item1 == "uit" ? "uit" : "in")} {p.Item2:0.00} s", catalog[id], p.Item1, TuningParts.None, 70f))));
            return;
        }
        if (wanted is ["klim", ..])
        {
            // the tall ones and the aircraft from close by: the whole chain in and out, by the door of the driver or the named seat
            foreach (var id in wanted.Length > 1 ? wanted[1..] : ["bakwagen", "trekker", "stadsbus", "lijnvliegtuig", "kist", "wiekenwubbo"])
                Page("klim-" + id, new[] { "deur0", "uit0" }.SelectMany(look => Enumerable.Range(0, 10)
                    .Select(n => ($"{id} {(look == "uit0" ? "uit" : "in")} {(n + 0.5) * Span(catalog[id], look == "uit0", 0) / 10:0.00}", catalog[id], look, TuningParts.None, 55f))));
            return;
        }
        if (wanted is ["muur"])
        {
            // a wall close along the driver's side: in by the door across and over to the own seat
            Page("muur", new[] { "escapade", "klusbus" }.SelectMany(id => new[] { 0.1, 0.3, 0.5, 0.7, 0.9, 1.1, 1.3, 1.6 }
                .Select(t => ($"{id} in {t:0.0}", catalog[id], "muur", TuningParts.None, -55f))));
            return;
        }
        if (wanted is ["trein"])
        {
            Page("trein", new[] { "gtw", "wink", "virm", "stoom" }.SelectMany(type => new[] { 20f, 55f, 90f }
                .Select(yaw => ($"trein-{type}-car-kop", catalog["streekbus"], "trein", TuningParts.None, yaw))));
            Page("treindeuren", new[] { "gtw", "wink", "virm" }.SelectMany(type => new[] { "trein", "treinopen" }
                .SelectMany(look => new[] { 90f, 65f }.Select(yaw => ($"trein-{type}-car-kop", catalog["streekbus"], look, TuningParts.None, yaw)))));
            return;
        }
        if (wanted is ["zij"])
        {
            // square from the side, where floating and sunken parts show
            string[] looks = ["exhaust=twin", "exhaust=big", "spoiler=gt", "spoiler=lip", "kit=rally", "roof=box", "roof=surf", "tow=caravan", "tow=kar"];
            foreach (var id in (string[])["escapade", "statig", "klusbus", "wervelwind", "stadsbus"])
                Page("zij-" + id, looks.Select(l => ($"{id} {l}", catalog[id], l, TuningParts.None, 90f))
                    .Append(($"{id} werkplaats", catalog[id], "", (TuningParts)31, 90f)));
            Page("zij-tweewieler", new[] { "stormvogel", "brommer", "stadsfiets" }.Where(id => catalog.TryGet(id, out _))
                .Select(id => ($"{id} werkplaats", catalog[id], "", (TuningParts)31, 90f)));
            return;
        }
        var picked = catalog.All.Where(s => wanted.Length == 0 || wanted.Contains(s.Id)).ToList();
        foreach (var group in picked.GroupBy(s => s.Family switch
        {
            VehicleFamily.Car => "auto", VehicleFamily.Boat => "boot", VehicleFamily.Trailer => "aanhanger",
            VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor => "zwaar", VehicleFamily.Plane or VehicleFamily.Helicopter => "lucht",
            _ => "tweewieler",
        }))
            Page(group.Key, group.SelectMany(s => new[] { (s.Id + " voor", s, "", TuningParts.None, 35f), (s.Id + " achter", s, "", TuningParts.None, 145f) }));
    }

    private ExtraFleet? _train;
    private string? _carriage;
    private bool _open;
    private int _gone;

    private void Put((string Label, VehicleSpec Spec, string Look, TuningParts Kit, float Yaw) cell)
    {
        foreach (var child in _stage.GetChildren()) child.Free();
        if (cell.Look.StartsWith("binnen", StringComparison.Ordinal))
        {
            Inside(cell.Spec, cell.Look[^1] - '0', cell.Label);
            return;
        }
        var paint = Models.DefaultPaint(cell.Spec);
        void Add(Mesh mesh)
        {
            var node = new MeshInstance3D { Mesh = mesh };
            _stage.AddChild(node);
            var lights = cell.Look == "gebarsten" ? VehicleLights.Dented1 | VehicleLights.Dented2
                : cell.Look is not ("lamp" or "stuk") ? VehicleLights.None
                : VehicleLights.Braking | VehicleLights.Reversing | VehicleLights.Left | VehicleLights.Right | VehicleLights.Siren;
            if (cell.Look == "bezet") lights |= VehicleLights.Wipers;
            if (cell.Look == "stuk") lights = Models.With(lights, LampParts.HeadLeft | LampParts.TailLeft | LampParts.BrakeLeft | LampParts.IndicatorRearLeft);
            Models.Apply(node, paint, lights);
        }
        _carriage = cell.Look is "trein" or "treinopen" ? cell.Label : cell.Look == "open" ? cell.Spec.Id : null;
        _open = cell.Look is "treinopen" or "open";
        var body = _carriage is null ? Models.Mesh(cell.Spec) : Models.Extra(_carriage);
        if (_carriage is null && cell.Spec.Heavy)
        {
            var plane = Airliner.Plane(true);
            plane.GetNode<Node3D>("Trap").Visible = true;
            _stage.AddChild(plane);
        }
        else if (_carriage is null) Add(body);
        (_pose, _victim) = (null, null);
        (_manned, _sitting) = (cell.Look is "bezet" or "gebarsten" ? cell.Spec : null, -1);
        if (cell.Look is ['d', 'e', 'u', 'r', var s] || cell.Look is ['u', 'i', 't', _])
        {
            var seat = cell.Look[^1] - '0';
            var t = double.Parse(cell.Label.Split(' ')[^1], System.Globalization.CultureInfo.CurrentCulture);
            var exit = cell.Look[0] == 'u';
            Board(cell.Spec, t, paint, exit, seat);
            // the chain is over: as the fleet draws it from then on
            if (!exit && _pose is null) (_manned, _sitting) = (cell.Spec, seat);
        }
        else if (cell.Look is "deur" or "uit") Board(cell.Spec, double.Parse(cell.Label.Split(' ')[^2], System.Globalization.CultureInfo.CurrentCulture), paint, cell.Look == "uit");
        else if (cell.Look == "jump") Jump(cell.Spec, double.Parse(cell.Label.Split(' ')[^1], System.Globalization.CultureInfo.CurrentCulture), paint);
        else if (cell.Look == "kaping") Jack(cell.Spec, double.Parse(cell.Label.Split(' ')[^1], System.Globalization.CultureInfo.CurrentCulture), paint);
        else if (cell.Look.StartsWith("stand", StringComparison.Ordinal)) Stand(cell.Spec, cell.Look[^1] - '0', double.Parse(cell.Label.Split(' ')[^1], System.Globalization.CultureInfo.CurrentCulture), paint);
        else if (cell.Look == "straat") _doors.Draw(1, null, default, 0, 0);
        else if (cell.Look == "muur") ByTheWall(cell.Spec, double.Parse(cell.Label.Split(' ')[^1], System.Globalization.CultureInfo.CurrentCulture), paint);
        else _doors.Draw(1, null, default, 0, 0);
        // bonnet and boot: "paneel" and the code of VehiclePanels, "los" also lays the torn off ones in the road
        if (cell.Look.StartsWith("paneel", StringComparison.Ordinal) || cell.Look.StartsWith("los", StringComparison.Ordinal) || cell.Look.StartsWith("gat", StringComparison.Ordinal))
        {
            var code = int.Parse(cell.Look.TrimStart("panelosgt".ToCharArray()), System.Globalization.CultureInfo.InvariantCulture);
            foreach (var child in _stage.GetChildren())
                if (child is MeshInstance3D { Mesh: var mesh } shut && mesh == body) shut.Visible = false;
            var gaps = 0;
            for (var d = 0; d < VehiclePanels.Doors; d++)
                if (d < Models.Doors(cell.Spec).Length && VehiclePanels.DoorState(code, d) != PanelState.Shut) gaps |= 1 << d;
            Add(Models.Opened(cell.Spec, gaps | (code & 15) << 4));
            for (var d = 0; d < Models.Doors(cell.Spec).Length; d++)
            {
                var state = VehiclePanels.DoorState(code, d);
                if (state == PanelState.Off && cell.Look[0] == 'l')
                {
                    var lost = Driving.LoosePartsView.LooseDoor(cell.Spec, d, paint);
                    lost.Position = new Vector3(Models.Doors(cell.Spec)[d].Side * 2.1f, 0.08f, (d < 2 ? 0.6f : -0.9f));
                    _stage.AddChild(lost);
                }
                if (state == PanelState.Off) continue;
                Add(Models.Leaf(cell.Spec, d));
                var leaf = (MeshInstance3D)_stage.GetChild(_stage.GetChildCount() - 1);
                if (state == PanelState.Sprung) leaf.Transform = DoorShapes.Hung(Models.Doors(cell.Spec)[d], 0);
            }
            // getting in by a door that is gone
            if (cell.Look[0] == 'g')
            {
                _gone = code;
                Board(cell.Spec, double.Parse(cell.Label.Split(' ')[^1], System.Globalization.CultureInfo.CurrentCulture), paint, false, 0);
                _gone = 0;
                if (_pose is null) (_manned, _sitting) = (cell.Spec, 0);
            }
            var (bonnet, boot) = VehiclePanels.Of(code);
            var lying = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.5f, CullMode = BaseMaterial3D.CullModeEnum.Disabled };
            if (cell.Look[0] == 'l')
                foreach (var (kind, state, z) in new[] { (PanelKind.Bonnet, bonnet, 1.9f), (PanelKind.Boot, boot, -1.9f) })
                    if (state == PanelState.Off)
                        _stage.AddChild(new MeshInstance3D { Mesh = Models.Loose(cell.Spec, kind, paint), MaterialOverride = lying, Position = new Vector3(1.9f, 0.12f, z), Rotation = new Vector3(0, z, 0) });
        }
        // every door swung this far
        if (cell.Look.StartsWith("zwaai", StringComparison.Ordinal))
        {
            var wide = int.Parse(cell.Look[5..], System.Globalization.CultureInfo.InvariantCulture) / 100f;
            foreach (var child in _stage.GetChildren())
                if (child is MeshInstance3D { Mesh: var mesh } shut && mesh == body) shut.Visible = false;
            var doors = Models.Doors(cell.Spec);
            Add(Models.Opened(cell.Spec, (1 << doors.Length) - 1));
            for (var d = 0; d < doors.Length; d++)
            {
                Add(Models.Leaf(cell.Spec, d));
                ((MeshInstance3D)_stage.GetChild(_stage.GetChildCount() - 1)).Transform = DoorShapes.Swung(doors[d], wide);
            }
        }
        // as the fleet draws a vehicle with a door open: the body with the opening, and the leaf on its hinge
        Span<float> swings = stackalloc float[4];
        var open = DoorStates.For(cell.Spec, 0, 0, swings, out _);
        if (open != 0 && _carriage is null)
        {
            foreach (var child in _stage.GetChildren())
                if (child is MeshInstance3D { Mesh: var mesh } shut && mesh == body) shut.Visible = false;
            Add(Models.Opened(cell.Spec, open));
            for (var d = 0; d < swings.Length; d++)
            {
                if ((open >> d & 1) == 0) continue;
                Add(Models.Leaf(cell.Spec, d));
                ((MeshInstance3D)_stage.GetChild(_stage.GetChildCount() - 1)).Transform = DoorShapes.Swung(Models.Doors(cell.Spec)[d], swings[d]);
            }
        }
        if (cell.Look.Contains('=')) Add(Models.Look(cell.Spec, cell.Look));
        if (cell.Kit != TuningParts.None) Add(Models.Kit(cell.Spec, cell.Kit));
        _insides.Begin();
        _insides.Add(1, cell.Spec, Transform3D.Identity, 0, 0);
        _insides.End();
        var box = body.GetAabb();
        var middle = box.GetCenter();
        var turn = Mathf.DegToRad(cell.Yaw);
        var far = box.Size.Length() / 2 / Mathf.Tan(Mathf.DegToRad(_camera.Fov) / 2) * (cell.Look is ['d', 'e', 'u', 'r', _] or ['u', 'i', 't', _] or "kaping" ? 1.25f : 0.85f);
        if (cell.Look == "kaping" && far < 10) far = 10;
        if (cell.Look is [.., '0' or '1'] && far < 9) far = 9;
        var from = new Vector3(Mathf.Sin(turn), 0.34f, Mathf.Cos(turn)).Normalized();
        if (cell.Look is "lamp" or "stuk")
        {
            // close to the end that faces the camera
            var nose = Mathf.Cos(turn) > 0;
            middle = new Vector3(middle.X, Mathf.Min(middle.Y, 0.95f), nose ? box.End.Z : box.Position.Z);
            far = Mathf.Clamp(box.Size.X * 1.25f, 1.4f, 3.4f);
            from = new Vector3(Mathf.Sin(turn), 0.22f, Mathf.Cos(turn)).Normalized();
        }
        // the cab only
        if (_carriage is not null) (middle, far) = (new Vector3(0, 2.2f, Models.ExtraLength(_carriage) / 2 - 1.5f), 16);
        if (_carriage is not null && _page < _pages.Count && _pages[_page].Page.StartsWith("treindeuren", StringComparison.Ordinal))
            (middle, far) = (new Vector3(0, 1.7f, 0), 30);
        if (cell.Look == "muur") far = 11;
        if (only == "klim" || only.StartsWith("klim,", StringComparison.Ordinal))
        {
            var door = Boarding.Door(cell.Spec, 0);
            (middle, far) = (new Vector3(-(float)(door.Side * door.Half), 1.3f, (float)door.Along), cell.Spec.Heavy ? 17 : 12);
            // from behind the door that is used, past its open leaf
            from = new Vector3(-door.Side, 0.3f, -0.55f).Normalized();
        }
        // the cockpit only
        if (only == "lucht") (middle, far) = (new Vector3(0, 1.7f, 0.3f), 7.5f);
        if (cell.Look == "jump") (middle, far) = (new Vector3(-1.2f, 1, 0.4f), 9);
        if (Flank)
        {
            var centre = new Vector3(0, 0.78f, 0);
            _camera.Projection = Camera3D.ProjectionType.Orthogonal;
            _camera.Size = (float)cell.Spec.Length * 1.06f * High / Wide;
            _camera.LookAtFromPosition(centre + new Vector3(Mathf.Sin(turn) * 12, 0, Mathf.Cos(turn) * 12), centre, Vector3.Up);
            _label.Text = cell.Label;
            return;
        }
        if (only.StartsWith("straat", StringComparison.Ordinal))
        {
            // eye height, a few steps away
            middle = new Vector3(0, 0.9f, 0);
            _camera.Fov = 42;
            _camera.LookAtFromPosition(new Vector3(Mathf.Sin(turn) * 5.6f, 1.65f, Mathf.Cos(turn) * 5.6f), middle, Vector3.Up);
            _label.Text = cell.Label;
            return;
        }
        var eye = middle + from * far;
        if (cell.Look is "bord" or "open")
        {
            var spots = Models.Displays(cell.Spec.Id);
            foreach (var spot in spots)
            {
                var label = BusLabel.In(spot);
                BusLabel.Write(label, spot, spot.Face == BusDisplay.Face.Front ? "12  Winsum Station" : "12");
                _stage.AddChild(label);
            }
            // eye height of somebody on the pavement, far enough for the whole bus
            middle = new Vector3(0, 1.7f, 0);
            var way = Mathf.Abs(Mathf.Sin(turn));
            var back = 7.5f + way * (float)cell.Spec.Length * 0.55f;
            eye = new Vector3(Mathf.Sin(turn) * back, 1.65f, Mathf.Cos(turn) * (back + (1 - way) * (float)cell.Spec.Length / 2));
        }
        _camera.LookAtFromPosition(eye, middle, Vector3.Up);
        _label.Text = cell.Label;
    }

    // the nose of a mesh is along +Z, which the simulation calls heading 90 degrees
    private void Board(VehicleSpec spec, double t, Color paint, bool exit, int seat = 0)
    {
        var car = new BoardVehicle(1, spec, new Gde.Core.WorldPos(0, 0, 0), Math.PI / 2, 0);
        var door = Boarding.Door(spec, seat);
        var approach = car.ToWorld(door.Approach);
        var from = new Gde.Core.WorldPos(approach.X + door.Side * -1.1, approach.Y - 0.6, 0);
        var aboard = spec.Family == VehicleFamily.Bus ? Boarding.AboardTime(car, door, seat) : 0;
        if (Boarding.Pose(new BoardChain(exit, 0.6, door.HasLeaf && !VehiclePanels.DoorGone(_gone, seat, door.Side < 0), door.Tall) { Stairs = door.Kind == BoardKind.Stairs, Aboard = aboard }, t, car, seat, from, out var pose)) _pose = pose;
        _doors.Draw(1, _pose, paint, 0, 0);
    }

    private static double Span(VehicleSpec spec, bool exit, int seat)
    {
        var door = Boarding.Door(spec, seat);
        var aboard = spec.Family == VehicleFamily.Bus ? Boarding.AboardTime(new BoardVehicle(1, spec, new Gde.Core.WorldPos(0, 0, 0), Math.PI / 2, 0), door, seat) : 0;
        return new BoardChain(exit, 0.6, door.HasLeaf, door.Tall) { Astep = door.Kind is BoardKind.Step or BoardKind.Edge, Stairs = door.Kind == BoardKind.Stairs, Aboard = aboard }.Duration;
    }

    private (BoardPose Pose, double Wait)? _victim;

    // the driver is pulled out while whoever takes the car stands at the door (StreetView)
    private void Jack(VehicleSpec spec, double t, Color paint)
    {
        var car = new BoardVehicle(1, spec, new Gde.Core.WorldPos(0, 0, 0), Math.PI / 2, 0);
        var door = Boarding.Door(spec, 0);
        var from = car.ToWorld((door.Along - 1.3, door.Approach.Right));
        var taking = new BoardChain(false, 0.6, door.HasLeaf, door.Tall) { Takes = true };
        if (Boarding.Pose(taking, t, car, 0, from, out var pose)) _pose = pose;
        _doors.Draw(1, _pose, paint, 0, 0);
        var away = car.ToWorld((door.Along - 0.9, door.Side * (door.Half + 1.6)));
        var pulled = new BoardChain(true, 0.6, false, door.Tall);
        _victim = Boarding.Pose(pulled, Math.Max(0, t - 1.3), car, 0, away, out var out_) ? (out_, t) : (out_ with { At = away, Vehicle = car, Body = null, Phase = BoardPhase.Away }, t);
    }

    // a door held at a part of its swing, nobody there
    private void Stand(VehicleSpec spec, int seat, double swing, Color paint)
    {
        var car = new BoardVehicle(1, spec, new Gde.Core.WorldPos(0, 0, 0), Math.PI / 2, 0);
        var door = Boarding.Door(spec, seat);
        _doors.Draw(1, new BoardPose(car.ToWorld(door.Approach), 0, BoardPhase.DoorOpen, 1, car, door, swing), paint, 0, 0);
    }

    // out of a vehicle that still rolls, as the watch plays it
    private void Jump(VehicleSpec spec, double t, Color paint)
    {
        var car = new BoardVehicle(1, spec, new Gde.Core.WorldPos(0, 0, 0), Math.PI / 2, 6);
        var door = Boarding.Door(spec, 0);
        var foot = car.ToWorld(door.Approach);
        var watch = new BoardingWatch();
        watch.Observe(1, car, 0, foot, 0);
        watch.Observe(1, null, 0, foot, 0.001);
        if (watch.TryPose(1, t + 0.001, out var pose)) _pose = pose;
        _doors.Draw(1, _pose, paint, 0, 0);
    }

    private void ByTheWall(VehicleSpec spec, double t, Color paint)
    {
        var car = new BoardVehicle(1, spec, new Gde.Core.WorldPos(0, 0, 0), Math.PI / 2, 0);
        var door = Boarding.Door(spec, 0);
        var near = car.ToWorld(door.Approach);
        var foot = car.ToWorld(Boarding.Door(spec, 1).Approach);
        var watch = new BoardingWatch { Blocked = (_, spot) => Math.Abs(spot.X - near.X) < 0.1 && Math.Abs(spot.Y - near.Y) < 0.1 };
        watch.Observe(1, null, 0, foot, 0);
        watch.Observe(1, car, 0, foot, 0.001);
        if (watch.TryPose(1, t, out var pose)) _pose = pose;
        else (_manned, _sitting) = (spec, 0);
        _doors.Draw(1, _pose, paint, 0, 0);
        var wall = car.ToWorld((0, door.Side * (spec.Width / 2 + 0.35)));
        _stage.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(0.15f, 2.2f, (float)spec.Length + 1), Material = new StandardMaterial3D { AlbedoColor = new Color(0.6f, 0.32f, 0.25f) } },
            Position = new Vector3((float)wall.X, 1.1f, (float)wall.Y),
        });
    }

    private (BusSheet Look, Node3D Node)? _bus;

    private readonly record struct BusSheet(Gde.Transit.BusLayout Layout, int View);

    // the inside as BusRideView shows it, half full, somebody standing in the aisle
    private void Inside(VehicleSpec spec, int view, string label)
    {
        _bus?.Node.QueueFree();
        var layout = Gde.Transit.BusInterior.Of(spec.Id);
        var node = Transit.BusInsideMesh.Build(layout, roof: view != 3);
        _view.AddChild(node);
        _bus = (new BusSheet(layout, view), node);
        var back = layout.Chairs[^1];
        var (from, to, fov) = view switch
        {
            0 => (new Vector3((float)layout.Rear + 0.2f, 2.07f, 0), new Vector3((float)layout.Front, 1.2f, 0), 70f),
            1 => (new Vector3((float)back.X + 2, 1.77f, (float)back.Z), new Vector3((float)layout.Front, 1.4f, 0), 75f),
            2 => (new Vector3((float)layout.Front - 0.3f, 2.07f, 0.4f), new Vector3((float)layout.Rear, 1f, 0), 70f),
            _ => (new Vector3(-1.5f, 10.5f, (float)layout.Length * 0.8f), new Vector3(0, 0.8f, 0), 45f),
        };
        _camera.Fov = fov;
        _camera.LookAtFromPosition(from, to, Vector3.Up);
        _label.Text = label;
    }

    private void Aboard(in BusSheet bus)
    {
        foreach (var p in Gde.Transit.BusInterior.Passengers(bus.Layout, 7, 0.4))
        {
            var chair = bus.Layout.Chairs[p.Index];
            // in the sheet x of the world is along the bus and y to the right, as in BusRideView
            _people.Set(100 + p.Index, new Gde.Core.WorldPos(chair.X, chair.Z, chair.Hip - 0.1 - _people.SeatContact(p.Seed)), 0, 0, p.Seed,
                Gde.Pedestrians.AgeGroup.Adult, Characters.CharacterAction.Sit);
        }
        _people.Set(99, new Gde.Core.WorldPos(1.2, 0, Gde.Transit.BusInterior.FloorY), Math.PI, 0, 4127, Gde.Pedestrians.AgeGroup.Adult,
            Characters.CharacterAction.Move);
    }

    public override void _Process(double delta)
    {
        _people.Begin();
        if (_bus is { } inside) Aboard(inside.Look);
        if (_carriage is not null)
        {
            _train ??= new ExtraFleet(_view, 4) { Drivers = _people };
        }
        if (_train is not null)
        {
            // the doors swing per tick: a second of them in every picture
            for (var tick = 0; tick < 50; tick++)
            {
                _train.Begin();
                if (_carriage is not null) _train.Set(1, _carriage, new Gde.Core.WorldPos(0, 0, 0), Math.PI / 2, Colors.White, _open);
            }
            _train.Draw(1, 0, 0, 0, 0);
        }
        if (_manned is { } full)
        {
            var key = 1;
            while (Gde.Traffic.Occupants.Passengers(key, full) != Gde.Traffic.Occupants.Places(full).Length - 1 && key < 4000) key++;
            _insides.Begin();
            _insides.Add(1, full, Transform3D.Identity, 0, 0, true);
            // the nose of a mesh is along +Z, heading 90 degrees
            if (_sitting < 0) _crew.Draw(_people, _insides, 1, full, Transform3D.Identity, Mathf.Pi / 2, 1, 5, true, false, null, false, new RiderWho(key));
            else if (full.TwoWheeled && _sitting > 0)
            {
                var back = Gde.Traffic.Occupants.Places(full)[_sitting];
                _people.Ride(2, full.Id, new Vector3(0, (float)back.Hip - 0.1f - Characters.RideSeats.HipOf(Characters.RideSeats.Pillion) * Characters.RideSeats.CabScale, (float)back.Along),
                    Mathf.Pi / 2, 0, new RiderWho(0, 1), Characters.RideSeats.Pillion);
            }
            else if (full.TwoWheeled) _people.Ride(1, full.Id, Vector3.Zero, Mathf.Pi / 2, 0, new RiderWho(4127));
            else
            {
                var aboard = new Gde.Core.PlayerId?[_sitting + 1];
                aboard[_sitting] = new Gde.Core.PlayerId(1);
                _crew.Draw(_people, _insides, 1, full, Transform3D.Identity, Mathf.Pi / 2, 1, 0, null, false, aboard, false, default);
            }
            _insides.End();
        }
        if (_pose is { } standing)
        {
            var (action, pace) = VehicleDoorView.ActionOf(standing);
            _people.Set(1, standing.At, standing.Heading, pace, 4127, Gde.Pedestrians.AgeGroup.Adult, action);
            _people.Limbs(1, standing.Body);
        }
        if (_victim is { } pulled)
        {
            var (action, pace) = VehicleDoorView.ActionOf(pulled.Pose);
            _people.Set(2, pulled.Pose.At, pulled.Pose.Heading, pace, 911, Gde.Pedestrians.AgeGroup.Adult, action);
            _people.Limbs(2, pulled.Pose.Body);
        }
        // a fixed step, so a pose has blended in by the time the picture is taken
        _people.Draw(1, 0, 0, _camera, 0.1);
        if (_page == _pages.Count)
        {
            GetTree().Quit();
            return;
        }
        var (page, columns, cells) = _pages[_page];
        if (_frame == 0) Put(cells[_cell]);
        if (++_frame < 8) return;
        _frame = 0;
        _sheet ??= Image.CreateEmpty(Wide * columns, High * ((cells.Count + columns - 1) / columns), false, Image.Format.Rgb8);
        var shot = _view.GetTexture().GetImage();
        shot.Convert(Image.Format.Rgb8);
        _sheet.BlitRect(shot, new Rect2I(0, 0, Wide, High), new Vector2I(_cell % columns * Wide, _cell / columns * High));
        if (++_cell < cells.Count) return;
        Directory.CreateDirectory(output);
        _sheet.SavePng(Path.Combine(output, page + ".png"));
        GD.Print("voertuigen: " + page);
        (_sheet, _cell) = (null, 0);
        _page++;
    }
}
