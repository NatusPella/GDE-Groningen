using Gde.Game.Ui;
using Gde.Core;
using Gde.Game;
using Gde.Game.Characters;
using Gde.Pedestrians;
using Godot;
using Expression = Gde.Cutscenes.Expression;

namespace Gde.Cutscenes;

/// <summary>The figures, props, set and camera of one running film.</summary>
public partial class CutsceneView : Node3D
{
    private const double InteriorHeight = 200;

    private readonly CutsceneDef _def;
    private readonly Choreography _choreography;
    private readonly CutsceneSpot _spot;
    private readonly CharacterRenderer _people;
    private readonly int[] _seeds;
    private readonly (double X, double Y)[] _stood;
    private readonly Node3D[] _props;
    private readonly Node3D?[] _wings;
    private readonly OmniLight3D _rim = new() { OmniRange = 7, OmniAttenuation = 1.8f, Visible = false };
    // a soft lamp beside the camera, so that faces are not lost in a room or against the light
    private readonly OmniLight3D _fill = new() { OmniRange = 6, OmniAttenuation = 1.2f, LightEnergy = 0.45f, LightColor = new Color(1, 0.93f, 0.84f), LightSpecular = 0 };
    private double _last = -1;
    // the face a speaker pulls for their line, and until when
    private readonly Dictionary<string, (Expression Face, double Until)> _faces = [];
    private readonly Dictionary<string, (CharacterAction Action, double From)> _gestures = [];
    private readonly List<(double X, double Y)> _targets = [];
    private double _base;
    private Node3D? _room;
    private BakedSet? _set;
    private readonly Func<double, double, double>? _ground;
    private bool _grounded;

    public Camera3D Camera { get; } = new() { Far = 3000 };

    // ids of the film's people in their renderer
    private const long Cast = 1;

    /// <summary>The light of the shot that is on screen; null is the light of the world.</summary>
    public ShotLight? Light { get; private set; }

    private FilmBoarding? _boarding;
    private Gde.Game.VehicleModels.VehicleDoorView? _doors;
    private Gde.Vehicles.VehicleCatalog? _vehicles;

    /// <summary>With the vehicles of the game, somebody who gets into one in a film uses its door (#1533).</summary>
    public void Boards(Gde.Vehicles.VehicleCatalog vehicles)
    {
        _vehicles = vehicles;
        _boarding = new FilmBoarding(_def, _choreography, vehicles);
        if (_boarding.Rides.Count > 0) AddChild(_doors = new());
    }

    /// <param name="people">Draws the figures; the view feeds it every frame and empties it when it closes.</param>
    /// <param name="model">The game's own model of a prop, null where the film draws it itself.</param>
    public CutsceneView(CutsceneDef def, CutsceneSpot spot, CharacterRenderer people, Func<string, Node3D?> model, Func<double, double, double>? ground = null)
    {
        _ground = ground;
        (_def, _spot, _people) = (def, spot, people);
        _seeds = def.Actors.Select(a => Seed(a.Id, a.Female)).ToArray();
        _choreography = new Choreography(def, _seeds.Select(s => people.Build(s)).ToArray());
        _stood = new (double, double)[def.Actors.Length];
        _props = def.Props.Select(p => model(p.Kind) ?? Shapes.Prop(p.Kind, p.Foot)).ToArray();
        foreach (var p in _props) AddChild(p);
        _wings = new Node3D?[_props.Length];
        for (var i = 0; i < _props.Length; i++)
            if (def.Props[i].Kind == "duif") _props[i].AddChild(_wings[i] = ModelRegister.Node(ModelRegister.PigeonWings));
        AddChild(_rim);
        AddChild(_fill);
        AddChild(Camera);
        for (var i = 0; i < def.Actors.Length; i++)
        {
            var shirt = new Color(def.Actors[i].Shirt);
            people.Dress(Cast + i, shirt, new Color(0.14f, 0.16f, 0.24f));
        }
    }

    private List<(double X, double Y)>? _walked;

    /// <summary>Where the actors are over the whole film, in world metres.</summary>
    public IReadOnlyList<(double X, double Y)> Walked()
    {
        if (_walked is not null) return _walked;
        _walked = [];
        for (var i = 0; i < _def.Actors.Length; i++)
            for (var t = 0.0; t <= _def.Duration; t += 0.25)
                if (_choreography.Actor(i, t) is { Visible: true } pose && (_walked.Count == 0 || _walked[^1] != World(pose.At)))
                    _walked.Add(World(pose.At));
        return _walked;
    }

    // the face the last line had, for who takes it in
    private Expression? _heard;

    /// <summary>The line this actor speaks sets their face until a moment after it (cutface.js).</summary>
    public void Say(string? actor, string text, double until)
    {
        _heard = LineMood.Of(text);
        if (actor is not null && _heard is { } face) _faces[actor] = (face, until + LineMood.Tail);
        // a line long enough for it gets a gesture that fits how it ends (cuegestures.js), unless the scene has its own
        if (actor is not null && text.Length >= 24)
        {
            var end = text.TrimEnd()[^1];
            CharacterAction? gesture = text.Contains('…') || end == '?' ? CharacterAction.LookAround
                : text.Contains('!') ? CharacterAction.Wave : text.Length >= 60 ? CharacterAction.Interact : null;
            if (gesture is { } chosen) _gestures[actor] = (chosen, -1);
            else _gestures.Remove(actor);
        }
    }

    /// <summary>The same face as the one that walks about in the story (StoryStage).</summary>
    private static int Seed(string actor, bool female) => FilmHeads.Seed("speaker." + actor, female);

    private void Stage(double t, double originX, double originY, float delta)
    {
        _people.Begin();
        var camera = _choreography.Camera(t);
        var subjects = Subjects(t);
        for (var i = 0; i < _def.Actors.Length; i++)
        {
            var pose = _choreography.Actor(i, t);
            if (Door(i, t, originX, originY)) continue;
            var (x, y) = World(pose.At);
            var (wasX, wasY) = _stood[i];
            _stood[i] = (x, y);
            if (!pose.Visible) continue;
            var (head, half) = _choreography.Head(i, t);
            if (subjects.Count > 0 && !subjects.Contains(i) && FilmSight.Looms(camera, head, half)) continue;
            var speed = delta > 0 ? Math.Min(6, Math.Sqrt((x - wasX) * (x - wasX) + (y - wasY) * (y - wasY)) / delta) : 0;
            var height = _base + pose.At.H;
            var action = pose.Anim switch
            {
                "walk" or "run" => CharacterAction.Move,
                // sits still while speaking: the gestures of the talking clip look like a knot of hands up close
                "rest" => CharacterAction.Move,
                "wave" => CharacterAction.Wave,
                "phone" => CharacterAction.Phone,
                "clap" => CharacterAction.Clap,
                "cheer" or "klim" => CharacterAction.HandsUp,
                "look" => CharacterAction.LookAround,
                "talk" or "shrug" or "point" or "laugh" or "nod" or "shake" => CharacterAction.Talk,
                _ => pose.Speaking ? CharacterAction.Talk : CharacterAction.Move,
            };
            if (pose.Speaking && pose.Anim is not ("walk" or "run" or "wave" or "phone" or "clap" or "cheer" or "klim" or "look") && _gestures.TryGetValue(_def.Actors[i].Id, out var made))
            {
                if (made.From < 0) _gestures[_def.Actors[i].Id] = made = (made.Action, t);
                if (t - made.From is > 0.35 and < 1.9) action = made.Action;
            }
            var seated = pose.Sit > 0 || pose.Anim == "ride";
            if (seated)
            {
                height += (pose.Anim == "ride" ? 0.85 : pose.Sit) - _people.SeatContact(_seeds[i]);
                action = pose.Anim == "ride" ? CharacterAction.Passenger : action == CharacterAction.Talk ? CharacterAction.SitTalk : CharacterAction.Sit;
            }
            if (pose.Anim == "sprong") height += Math.Abs(Math.Sin(t * 4)) * 0.5;
            _people.Set(Cast + i, new WorldPos(x, y, height), pose.Facing + _spot.Facing, seated ? 0 : speed, _seeds[i], AgeGroup.Adult, action);
            // the people of the story in their own clothes; Tammo and Tessa are dressed by the renderer
            if (CharacterRenderer.FigureOf(_def.Actors[i].Id) is { } own) _people.Portray(Cast + i, own);
            _people.Watch(Cast + i, (float)pose.Gaze);
            if (_faces.TryGetValue(_def.Actors[i].Id, out var said) && t < said.Until) _people.Feel(Cast + i, said.Face);
            else if (Reacting(t, i) && _heard is { } heard) _people.Feel(Cast + i, LineMood.Answer(heard));
            else if (pose.Anim is "laugh" or "cheer") _people.Feel(Cast + i, Expression.Happy);
        }
        _people.Draw(1, originX, originY, Camera, delta);
    }

    private bool Reacting(double t, int actor) =>
        _def.Shots[_choreography.ShotIndex(t)] is { Shot: "reaction", Target.Name: { } name } && name == _def.Actors[actor].Id;
    // somebody at a car door is drawn from the chain, not from the staging
    private bool Door(int actor, double t, double originX, double originY)
    {
        if (_doors is null) return false;
        if (!_boarding!.TryPose(actor, t, out var local))
        {
            _doors.Draw(actor, null, default, originX, originY);
            return false;
        }
        WorldPos Staged(WorldPos p)
        {
            var (x, y) = World(new Point(p.X, p.Y, 0));
            return new WorldPos(x, y, _base + p.Height);
        }
        var car = local.Vehicle with { Position = Staged(local.Vehicle.Position), Heading = local.Vehicle.Heading + _spot.Facing };
        var pose = local with { At = Staged(local.At), Heading = local.Heading + _spot.Facing, Vehicle = car };
        var (action, pace) = Gde.Game.VehicleModels.VehicleDoorView.ActionOf(pose);
        _people.Set(Cast + actor, pose.At, pose.Heading, pace, _seeds[actor], AgeGroup.Adult, action);
        if (CharacterRenderer.FigureOf(_def.Actors[actor].Id) is { } own) _people.Portray(Cast + actor, own);
        _doors.Draw(actor, pose, Gde.Game.VehicleModels.Models.DefaultPaint(car.Spec), originX, originY);
        return true;
    }

    public bool Black(double t) => _choreography.Black(t);

    /// <summary>Where the shot at t looks when it starts: the spot the world has to be loaded around.</summary>
    public (double X, double Y) Focus(double t) => World(_choreography.Camera(_def.Shots[_choreography.ShotIndex(t)].T).Look);

    /// <summary>Takes the figures off the screen.</summary>
    public void Strike()
    {
        foreach (var name in (ReadOnlySpan<string>)["gde_film_eye", "gde_film_a", "gde_film_b", "gde_film_c"]) Sight(name, null);
        _people.Begin();
        _people.Draw(1, 0, 0, Camera, 0);
    }

    private void Lights(double t, Vector3 at, Vector3 look)
    {
        Light = null;
        foreach (var shot in _def.Shots)
        {
            if (shot.T > t) break;
            Light = shot.Light;
        }
        var rim = Light?.Rim;
        _rim.Visible = rim?.Intensity is > 0;
        if (!_rim.Visible) return;
        var away = new Vector3(look.X - at.X, 0, look.Z - at.Z).Normalized();
        var (r, g, b) = ShotLight.Colour(rim!.Kelvin ?? 5500);
        _rim.LightColor = new Color(r, g, b);
        _rim.LightEnergy = (float)rim.Intensity!.Value;
        _rim.Position = look + away * 1.8f + Vector3.Up * 1.2f;
    }

    /// <summary>Where [f, s] of the staging is in the world; the anchor when there is none.</summary>
    public WorldPos At(double[]? local)
    {
        var (x, y) = local is { Length: >= 2 } ? World(new Point(local[0], local[1], 0)) : (_spot.X, _spot.Y);
        return new WorldPos(x, y, _base + 1);
    }

    private (double X, double Y) World(Point p)
    {
        var (sin, cos) = Math.SinCos(_spot.Facing);
        return (_spot.X + p.F * cos - p.S * sin, _spot.Y + p.F * sin + p.S * cos);
    }

    private Vector3 Place(Point p, double originX, double originY)
    {
        var (x, y) = World(p);
        return new Vector3((float)(x - originX), (float)(_base + p.H), (float)(y - originY));
    }

    private float Yaw(double facing) => (float)(Math.PI / 2 - (facing + _spot.Facing));

    /// <param name="clear">Is there a free line in the world from a to b? Used to keep the camera out of buildings.</param>
    public void Show(double t, double originX, double originY, Func<double, double, double, double, bool>? clear)
    {
        // asked at the first picture: by then the world around a far place has been loaded
        if (!_grounded)
        {
            _base = FilmRules.Base(_def.Set is not null && !_spot.Grounded, InteriorHeight, _ground?.Invoke(_spot.X, _spot.Y) ?? 0);
            _grounded = true;
        }
        for (var i = 0; i < _props.Length; i++)
        {
            var pose = _choreography.Prop(i, t);
            _props[i].Visible = pose.Visible;
            _props[i].Position = Place(pose.At, originX, originY);
            _props[i].Rotation = new Vector3(0, Yaw(pose.Facing), 0);
            _props[i].Scale = Vector3.One;
            if (_wings[i] is { } wings) wings.Visible = pose.At.H > 0.25 && _choreography.Prop(i, t + 0.05).At != pose.At;
            if (_choreography.PropAnim(i, t) is { } anim) Cat(_props[i], anim, (float)t);
        }
        var camera = _choreography.Camera(t);
        var at = Place(camera.At, originX, originY);
        var look = Place(camera.Look, originX, originY);
        if (_def.Set is null && clear is not null && camera.At.H < 6)
        {
            _targets.Clear();
            foreach (var i in Subjects(t)) _targets.Add(World(_choreography.Head(i, t).At));
            // and whoever talks: a wall must not stand between them and the lens either (#1659)
            foreach (var line in _def.Lines)
                if (t >= line.At && t < line.At + line.Dur && Array.FindIndex(_def.Actors, x => x.Id == line.Actor) is var who && who >= 0 && _choreography.Visible(who, t))
                    _targets.Add(World(_choreography.Head(who, t).At));
            at = look.Lerp(at, (float)FilmSight.PullIn(World(camera.Look), World(camera.At), _targets, clear));
        }
        Camera.Position = at;
        Camera.Fov = (float)camera.Fov;
        if (at.DistanceSquaredTo(look) > 1e-4f) Camera.LookAt(look);
        if (_def.Set is not null) PlaceRoom(originX, originY);
        if (_set is not null)
        {
            _wallFaces.Clear();
            for (var i = 0; i < _def.Actors.Length; i++)
                if (_choreography.Visible(i, t)) _wallFaces.Add(_room!.ToLocal(Place(_choreography.Head(i, t).At, originX, originY)));
            _set.Sink(_room!.ToLocal(at), _room.ToLocal(look), _wallFaces);
        }
        ClearSight(t, at, look, originX, originY);
        Lights(t, at, look);
        var towards = (at - look).Normalized();
        _fill.Position = look + towards * Mathf.Min(1.8f, at.DistanceTo(look)) + towards.Cross(Vector3.Up) * 0.7f + Vector3.Up * 0.6f;
        var delta = _last < 0 ? 0 : (float)Math.Clamp(t - _last, 0, 0.1);
        _last = t;
        Stage(t, originX, originY, delta);
    }

    private ((double X, double Y) Eye, (double X, double Y) Look)? _sight;
    private readonly List<Vector3> _wallFaces = [];

    /// <summary>Would something of this half width here be in the way of the shot that is on screen? Not in a room.</summary>
    public bool Near(double x, double y, double reach) => (x - _spot.X) * (x - _spot.X) + (y - _spot.Y) * (y - _spot.Y) < reach * reach;

    public bool Blocks(double x, double y, double reach) => _sight is var (eye, look)
        && FilmSight.Gap(eye.X, 0, eye.Y, look.X, 0, look.Y, x, y, reach, 1, 2) < 0;

    private IReadOnlyList<int> Subjects(double t) => _choreography.Subjects(_choreography.ShotIndex(t), t);

    // no plant between the camera and what the shot is about (FilmSight)
    private void ClearSight(double t, Vector3 eye, Vector3 look, double originX, double originY)
    {
        if (_def.Set is null)
            _sight = ((eye.X + originX, eye.Z + originY), (look.X + originX, look.Z + originY));
        var subjects = Subjects(t);
        Sight("gde_film_eye", eye);
        Sight("gde_film_a", look);
        Sight("gde_film_b", subjects.Count > 0 ? Place(_choreography.Head(subjects[0], t).At, originX, originY) : null);
        Sight("gde_film_c", subjects.Count > 1 ? Place(_choreography.Head(subjects[1], t).At, originX, originY) : null);
    }

    private static void Sight(string name, Vector3? at) =>
        RenderingServer.GlobalShaderParameterSet(name, at is { } a ? new Vector4(a.X, a.Y, a.Z, 1) : Vector4.Zero);

    // the cat of the films: what it does shows in its whole body
    private static void Cat(Node3D cat, string anim, float time)
    {
        switch (anim)
        {
            case "kat-kijken": cat.Rotation += new Vector3(0, Mathf.Sin(time * 1.3f) * 0.4f, 0); break;
            case "kat-poetsen": cat.Rotation += new Vector3(Mathf.Abs(Mathf.Sin(time * 5)) * 0.25f, 0, 0); break;
            case "kat-kopje": cat.Position += cat.Basis.Z * (Mathf.Sin(time * 2) * 0.12f); cat.Rotation += new Vector3(0, 0, Mathf.Sin(time * 4) * 0.2f); break;
            case "kat-spinnen": cat.Scale = Vector3.One * (1 + Mathf.Sin(time * 18) * 0.015f); break;
            case "kat-slapen": cat.Scale = new Vector3(1.1f, 0.6f, 0.9f); break;
            case "kat-zitten": cat.Rotation += new Vector3(-0.2f, 0, 0); break;
        }
    }

    // two who sit side by side in the living room share the couch, not a block each
    private bool Couch(double originX, double originY, Vector3 centre)
    {
        if (_def.Set != "woonkamer" || _def.Actors.Length != 2) return false;
        ActorPose a = _choreography.Actor(0, 0), b = _choreography.Actor(1, 0);
        var apart = new Vector2((float)(a.At.F - b.At.F), (float)(a.At.S - b.At.S)).Length();
        if (a.Sit <= 0 || b.Sit <= 0 || apart > 1.3f || Math.Abs(Math.IEEERemainder(a.Facing - b.Facing, Math.Tau)) > 0.3) return false;
        var couch = Shapes.Prop("zitbank", null);
        couch.Position = Place(new Point((a.At.F + b.At.F) / 2, (a.At.S + b.At.S) / 2, 0), originX, originY) - centre;
        couch.Rotation = new Vector3(0, Yaw(a.Facing), 0);
        _room!.AddChild(couch);
        return true;
    }

    private void PlaceRoom(double originX, double originY)
    {
        var centre = Place(default, originX, originY);
        // the room of the JavaScript game where there is one: its own floor, walls and furniture
        if (_room is null && BakedSet.Of(_def.Set!) is { } set)
        {
            (_set, _room) = (set, set);
            _room.Rotation = new Vector3(0, -(float)_spot.Facing, 0);
            _room.Position = centre;
            AddChild(_room);
        }
        if (_room is null && _def.Set == "oudwoude") AddChild(_room = Graveyard(originX, originY, centre));
        if (_room is null)
        {
            var floor = new Rect2(0, 0, 0, 0);
            var top = 0f;
            void Include(Point p)
            {
                var at = Place(p, originX, originY) - centre;
                floor = floor.Expand(new Vector2(at.X, at.Z));
            }
            for (var t = 0.0; t < _def.Duration; t += 0.25)
            {
                var camera = _choreography.Camera(t).At;
                top = Math.Max(top, (float)camera.H);
                Include(camera);
                for (var i = 0; i < _def.Actors.Length; i++) Include(_choreography.Actor(i, t).At);
            }
            // room for what stands against the walls
            _room = Shapes.Room(floor.Grow(0.9f), _def.Set!, Math.Max(2.9f, top + 0.4f));
            AddChild(_room);
            Furnish(originX, originY, centre);
        }
        _room.Position = centre;
    }

    // the churchyard of Oudwoude (game/js/oudwoude.js): wall with a gate, white church, maple, stone with flowers and the sign
    private Node3D Graveyard(double originX, double originY, Vector3 centre)
    {
        var root = new Node3D();
        Vector3 At(double f, double s, double h) => Place(new Point(f, s, h), originX, originY) - centre;
        void Block(double f, double s, double h, double deep, double wide, double high, int rgb)
        {
            var size = (At(f + deep / 2, s + wide / 2, 0) - At(f - deep / 2, s - wide / 2, 0)).Abs();
            root.AddChild(Shapes.Box(new Vector3(size.X, (float)high, size.Z), At(f, s, h + high / 2), new Color(((uint)rgb << 8) | 0xff)));
        }
        Block(0, 0, -0.5, 36, 44, 0.5, 0x4f7a3a);
        Block(-3.5, 0, 0, 8, 1.6, 0.02, 0xa89a80);                       // the path from the gate to the grave
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            Block(-7, side * 6.95, 0, 0.35, 12.1, 1.1, 0x8a5a44);       // the low wall, the gate in the middle
            Block(-7, side * 1, 0, 0.2, 0.2, 1.4, 0x5a3f2a);
        }
        Block(4, 10, 0, 7, 5.5, 4.2, 0xe8e4d8);                         // the church, west of the graves
        for (var step = 0; step < 5; step++) Block(4, 10, 4.2 + step * 0.34, 7.2, 5.8 - step * 1.15, 0.34, 0x8a3f30);
        Block(2.5, 7.22, 0, 1.1, 0.1, 2.2, 0x4a3524);
        Block(1.8, -3.6, 0, 0.68, 0.68, 4.2, 0x6e4a2c);                 // the maple
        foreach (var (f, s, h, r) in (ReadOnlySpan<(double, double, double, double)>)[(1.8, -3.6, 4.2, 4.4), (2.8, -2.4, 4.8, 3), (0.8, -4.8, 5, 2.8)])
            Block(f, s, h, r, r, r * 0.8, 0x3b7f40);
        Block(0.6, 0, 0, 0.28, 1.1, 0.95, 0x9a9a96);
        for (var i = 0; i < 7; i++) Block(0.25, -0.45 + i * 0.15, 0, 0.12, 0.12, 0.18, i % 3 == 0 ? 0xf0d040 : i % 3 == 1 ? 0xd05060 : 0xf4f0e8);
        Block(-7.7, -3.6, 0, 0.08, 0.08, 1.2, 0x4a4e52);
        Block(-7.7, -3.6, 1.2, 0.06, 1.5, 0.5, 0xf4f0e8);
        root.AddChild(new WorldSign { Font = global::Gde.Game.Ui.UiTheme.RoadSign, Text = "OUDWOUDE", Modulate = new Color(0.1f, 0.12f, 0.15f), FontSize = 64, PixelSize = 0.004f, DoubleSided = false,
            Position = At(-7.75, -3.6, 1.45), Rotation = new Vector3(0, (float)(-Math.PI / 2 - _spot.Facing), 0) });
        return root;
    }

    /// <summary>A seat under everyone who sits down and, in the kitchen, the table between them.</summary>
    private void Furnish(double originX, double originY, Vector3 centre)
    {
        var wood = new Color(0.4f, 0.26f, 0.14f);
        var couch = Couch(originX, originY, centre);
        for (var i = 0; i < _def.Actors.Length && !couch; i++)
            for (var t = 0.0; t < _def.Duration; t += 0.5)
            {
                var pose = _choreography.Actor(i, t);
                if (pose.Sit <= 0) continue;
                _room!.AddChild(Shapes.Box(new Vector3(0.5f, (float)pose.Sit, 0.5f), Place(pose.At, originX, originY) - centre + Vector3.Up * (float)(pose.Sit / 2), wood.Darkened(0.2f)));
                break;
            }
        if (_def.Set is "keuken" or "omakeuken") _room!.AddChild(Shapes.Box(new Vector3(0.75f, 0.06f, 0.75f), Place(new Point(0, 0, 0.76), originX, originY) - centre, wood));
    }
}
