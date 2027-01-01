using Gde.Anim;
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
    // no highlight of its own: on a cap right below it, it read as a glint
    private readonly OmniLight3D _rim = new() { OmniRange = 7, OmniAttenuation = 1.8f, Visible = false, LightSpecular = 0 };
    // a soft lamp beside the camera, so that faces are not lost in a room or against the light
    private readonly OmniLight3D _fill = new() { OmniRange = 6, OmniAttenuation = 1.2f, LightEnergy = 0.45f, LightColor = new Color(1, 0.93f, 0.84f), LightSpecular = 0 };
    private double _last = -1;
    // the face a speaker pulls for their line, and until when
    private readonly Dictionary<string, (Expression Face, double Until)> _faces = [];
    private readonly Dictionary<string, (UpperAction Action, double From)> _gestures = [];
    private readonly List<(double X, double Y)> _targets = [];
    private double _base;
    private Node3D? _room;
    private BakedSet? _set;
    private readonly Func<double, double, double>? _ground;
    private bool _grounded;

    public Camera3D Camera { get; } = new() { Near = 0.15f, Far = 3000 };

    private static Gde.Game.VehicleModels.RollingVehicle? Rolling(Node node)
    {
        if (node is Gde.Game.VehicleModels.RollingVehicle found) return found;
        foreach (var child in node.GetChildren())
            if (Rolling(child) is { } deeper) return deeper;
        return null;
    }


    // who got in by the door drives it; a seated actor on screen leaves no room for another
    private void Seat(Gde.Game.VehicleModels.RollingVehicle car, int prop, Point at, double t)
    {
        car.Occupied = false;
        for (var a = 0; a < _def.Actors.Length; a++)
        {
            var actor = _choreography.Actor(a, t);
            if (actor.Visible && (actor.Sit > 0 || actor.Anim == "ride") && Math.Abs(actor.At.F - at.F) + Math.Abs(actor.At.S - at.S) < 2.5) car.Occupied = true;
        }
        if (_boarding is null) return;
        foreach (var ride in _boarding.Rides)
            if (ride.Prop == prop && ride.Seat == 0 && !ride.Chain.Exit && t >= ride.From) car.DriverSeed = _seeds[ride.Actor];
    }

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
        _choreography = new Choreography(def, _seeds.Select(s => people.Build(s, Age(def.Actors[Array.IndexOf(_seeds, s)].Id))).ToArray());
        _stood = new (double, double)[def.Actors.Length];
        _props = def.Props.Select(p => model(p.Kind) ?? Shapes.Prop(p.Kind, p.Foot)).ToArray();
        foreach (var p in _props) AddChild(p);
        _wings = new Node3D?[_props.Length];
        for (var i = 0; i < _props.Length; i++)
            if (def.Props[i].Kind == "duif") _props[i].AddChild(_wings[i] = ModelRegister.Node(ModelRegister.PigeonWings));
        AddChild(_rim);
        AddChild(_fill);
        AddChild(Camera);
        // nobody is dressed here: Tammo and Tessa wear what the player chose, the people of the story their own
        // clothes and a passer-by their own look; a fixed kit over all of them made everyone the same (#1659)
    }

    private (double X, double Y) _drawnFrom;

    /// <summary>The field work of the film: a machine per prop of the kind "veldwerk", where that prop is now.</summary>
    public void FieldWork(List<Gde.Countryside.FarmerView> into)
    {
        for (var i = 0; i < _props.Length; i++)
        {
            if (_def.Props[i].Kind != "veldwerk" || !_props[i].Visible) continue;
            var (at, ahead) = (_props[i].Position, _props[i].Basis.Z);
            into.Add(new Gde.Countryside.FarmerView(-1 - i, Gde.Countryside.FieldTask.Spray, _drawnFrom.X + at.X, _drawnFrom.Y + at.Z,
                Math.Atan2(ahead.Z, ahead.X), true, 0.4));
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
        // the line itself picks a gesture (cuegestures.js), unless the scene has its own
        if (actor is null) return;
        if (LineGesture(text) is { } chosen) _gestures[actor] = (chosen, -1);
        else _gestures.Remove(actor);
    }

    private static UpperAction? LineGesture(string text)
    {
        var words = text.TrimStart('"', '“', ' ');
        if (words.StartsWith("Nee", StringComparison.Ordinal) || words.StartsWith("Niet", StringComparison.Ordinal)) return UpperAction.Shake;
        if (words.StartsWith("Ja", StringComparison.Ordinal) || words.StartsWith("Precies", StringComparison.Ordinal)) return UpperAction.Nod;
        if (words.StartsWith("Haha", StringComparison.Ordinal)) return UpperAction.Laugh;
        if (words.Length < 24) return null;
        if (words.StartsWith("Daar", StringComparison.Ordinal) || words.StartsWith("Kijk", StringComparison.Ordinal) || words.StartsWith("Zie", StringComparison.Ordinal)) return UpperAction.Point;
        return words.TrimEnd()[^1] is '?' or '…' ? UpperAction.Shrug : words.Length >= 60 ? UpperAction.Gesture : null;
    }

    private static UpperAction? GestureOf(string anim) => anim switch
    {
        "nod" => UpperAction.Nod,
        "shake" => UpperAction.Shake,
        "shrug" => UpperAction.Shrug,
        "point" => UpperAction.Point,
        "laugh" => UpperAction.Laugh,
        "punch" => UpperAction.Punch,
        "hug" => UpperAction.Hug,
        "behind" => UpperAction.Behind,
        _ => null,
    };

    /// <summary>The same face as the one that walks about in the story (StoryStage).</summary>
    // "tammo-bank", "tammo-spiegel" and "tessa-lift" are the two themselves a second time: on the bench, in the pane of
    // the plane window, and at the other end of the phone
    // Evert says he has driven for twenty years: he may look it
    private static AgeGroup Age(string actor) => actor == "evert" ? AgeGroup.Elderly : AgeGroup.Adult;

    private static int Seed(string actor, bool female) =>
        FilmHeads.Seed("speaker." + actor switch { "tammo-bank" or "tammo-spiegel" => "tammo", "tessa-lift" => "tessa", _ => actor }, female);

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
            var height = _base + pose.At.H + (_def.Set is null ? Lift(Ground_(i, t, pose.At)) : 0);
            var action = pose.Anim switch
            {
                "walk" or "run" => CharacterAction.Move,
                // sits still while speaking: the gestures of the talking clip look like a knot of hands up close
                "rest" or "carry" => CharacterAction.Move,
                "wave" => CharacterAction.Wave,
                "phone" => CharacterAction.Phone,
                "clap" => CharacterAction.Clap,
                "cheer" or "klim" => CharacterAction.HandsUp,
                "look" => CharacterAction.LookAround,
                "talk" => CharacterAction.Talk,
                _ when GestureOf(pose.Anim) is not null => CharacterAction.Move,
                _ => pose.Speaking ? CharacterAction.Talk : CharacterAction.Move,
            };
            var gesture = GestureOf(pose.Anim);
            if (gesture is null && pose.Speaking && pose.Anim is not ("walk" or "run" or "wave" or "phone" or "clap" or "cheer" or "klim" or "look") && _gestures.TryGetValue(_def.Actors[i].Id, out var made))
            {
                if (made.From < 0) _gestures[_def.Actors[i].Id] = made = (made.Action, t);
                if (t - made.From is > 0.15 and < 1.7) gesture = made.Action;
            }
            var seated = pose.Sit > 0 || pose.Anim == "ride";
            if (seated)
            {
                height += (pose.Anim == "ride" ? 0.85 : pose.Sit) - _people.SeatContact(_seeds[i], Age(_def.Actors[i].Id));
                action = pose.Anim == "ride" ? CharacterAction.Passenger : action == CharacterAction.Talk ? CharacterAction.SitTalk : CharacterAction.Sit;
            }
            if (pose.Anim == "sprong") height += Math.Abs(Math.Sin(t * 4)) * 0.5;
            var carried = _choreography.Carried(i, t);
            CarryHold? hold = carried is { } item ? Carrying.Of(_def.Props[item].Kind) : null;
            // full hands do not gesture; a free hand may still phone or wave
            if (hold is not null && action is not (CharacterAction.Move or CharacterAction.Sit or CharacterAction.Passenger)
                && !(hold != CarryHold.Both && action is CharacterAction.Phone or CharacterAction.Wave or CharacterAction.LookAround))
                action = seated ? CharacterAction.Sit : CharacterAction.Move;
            // who plays wears sports clothes and carries no bag
            if (_def.Actors[i].Sport) _people.Dress(Cast + i, new Color(_def.Actors[i].Shirt), Colors.White, sport: true);
            else _people.Undress(Cast + i);
            _people.Set(Cast + i, new WorldPos(x, y, height), pose.Facing + _spot.Facing, seated ? 0 : speed, _seeds[i], Age(_def.Actors[i].Id), action);
            // the people of the story in their own clothes; Tammo and Tessa are dressed by the renderer
            if (CharacterRenderer.FigureFor(_def.Actors[i].Id) is { } own) _people.Portray(Cast + i, own);
            // the arms that go with what is held; a hanging thing wants a hanging arm
            if (hold == CarryHold.Both) _people.Busy(Cast + i, UpperAction.Carry, bare: true);
            else if (hold == CarryHold.Hand && action is not (CharacterAction.Phone or CharacterAction.Wave)) _people.Busy(Cast + i, UpperAction.Umbrella, bare: true);
            // a nod, a shrug, a pointing arm: each its own movement instead of one talking loop
            else if (gesture is { } move) _people.Busy(Cast + i, move, bare: true);
            _people.Watch(Cast + i, (float)pose.Gaze);
            if (_faces.TryGetValue(_def.Actors[i].Id, out var said) && t < said.Until) _people.Feel(Cast + i, said.Face);
            else if (Reacting(t, i) && _heard is { } heard) _people.Feel(Cast + i, LineMood.Answer(heard));
            else if (pose.Anim is "laugh" or "cheer") _people.Feel(Cast + i, Expression.Happy);
        }
        _people.Draw(1, originX, originY, Camera, delta);
        InHands(t);
    }

    // what is carried goes to the hands as they are drawn, whatever the height and the pose of the figure
    private void InHands(double t)
    {
        for (var i = 0; i < _props.Length; i++)
        {
            if (!_props[i].Visible || _choreography.CarrierOf(i, t) is not { } who) continue;
            var hold = Carrying.Of(_def.Props[i].Kind);
            if (!_people.Palm(Cast + who, left: true, out var left) || !_people.Palm(Cast + who, left: false, out var right)) continue;
            var (width, height, length) = PropShapes.Size(_def.Props[i].Kind, _def.Props[i].Foot);
            var yaw = _props[i].Rotation.Y;
            var forward = new Basis(Vector3.Up, Yaw(_choreography.Actor(who, t).Facing)) * Vector3.Back;
            var side = (left - right) with { Y = 0 };
            side = side.LengthSquared() > 1e-6f ? side.Normalized() : new Vector3(forward.Z, 0, -forward.X);
            Vector3 at;
            switch (hold)
            {
                case CarryHold.Hanging:
                    // the handle in the palm, the thing beside the leg
                    at = left + side * (width / 2 - 0.06f) + Vector3.Down * (height - 0.03f);
                    break;
                case CarryHold.Hand:
                    var hand = _choreography.Actor(who, t) is var pose && pose.Anim is "phone" or "wave" ? left : right;
                    at = hand + Vector3.Down * Math.Min(0.05f, height / 2);
                    break;
                default:
                    // between the palms, never back into the chest
                    var middle = (left + right) / 2;
                    var clear = Math.Max(0, 0.17f + Math.Min(width, length) / 2 - (middle - _people.Where(Cast + who)).Dot(forward));
                    // a wide load rests on the palms, a narrow one is held by its sides
                    at = middle + forward * clear + Vector3.Down * (Math.Max(width, length) >= 0.42f ? 0.02f : Math.Min(height * 0.5f, 0.3f));
                    break;
            }
            _props[i].Position = at;
            _props[i].Rotation = new Vector3(0, yaw, 0);
        }
    }

    public string? Hear(double t) => _def.Shots[_choreography.ShotIndex(t)].Hear;

    private static readonly HashSet<string> Ridden =
        ["auto", "taxi", "limo", "politie", "bestelbus", "streekbus", "tankwagen", "trekker", "stoptrein", "kantoorwagen", "snackwagen", "vliegtuigcabine", "lijnvliegtuig", "lijnvliegtuig_vlucht"];

    public string? Rides(Vector3 camera)
    {
        for (var i = 0; i < _props.Length; i++)
        {
            if (!Ridden.Contains(_def.Props[i].Kind) || !_props[i].IsVisibleInTree()) continue;
            var bounds = default(Aabb);
            foreach (var mesh in _props[i].FindChildren("*", nameof(MeshInstance3D), true, false).Append(_props[i]))
                if (mesh is MeshInstance3D part && part.Mesh is not null)
                {
                    var own = _props[i].GlobalTransform.AffineInverse() * part.GlobalTransform * part.GetAabb();
                    bounds = bounds.HasVolume() ? bounds.Merge(own) : own;
                }
            // a little inside the outline: a lens just past the roof rail is outside
            if (bounds.Grow(-0.1f).HasPoint(_props[i].GlobalTransform.AffineInverse() * camera)) return _def.Props[i].Kind;
        }
        return null;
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
        _people.Set(Cast + actor, pose.At, pose.Heading, pace, _seeds[actor], Age(_def.Actors[actor].Id), action);
        _people.Limbs(Cast + actor, pose.Body);
        if (CharacterRenderer.FigureFor(_def.Actors[actor].Id) is { } own) _people.Portray(Cast + actor, own);
        _doors.Draw(actor, pose, FilmModels.Paint(car.Spec.Id), originX, originY);
        return true;
    }

    /// <summary>For the film harness: whoever of the two is on screen in other clothes than the wardrobe has, or "".</summary>
    public string WrongClothes(double t)
    {
        for (var i = 0; i < _def.Actors.Length; i++)
        {
            var id = _def.Actors[i].Id;
            if (id is not ("tammo" or "tessa") || !_choreography.Visible(i, t)) continue;
            var hero = id == "tammo" ? Gde.Wardrobe.Hero.Tammo : Gde.Wardrobe.Hero.Anita;
            // no figure in this picture (a head the camera leaves out) wears nothing wrong
            if (CharacterRenderer.Leads?.Invoke(hero) is { } own && _people.StyleOf(Cast + i) is { Length: > 0 } worn && worn != own.Key) return $"wrong clothes: {id}";
        }
        return "";
    }

    public bool Black(double t) => _choreography.Black(t);

    /// <summary>Where the shot at t looks when it starts: the spot the world has to be loaded around.</summary>
    // A ride drives on (and jumps) within a shot, so there the ground follows the camera; its outside shot looks far off
    // while the car is right under it, so the ground stays under the lens. Elsewhere it stays put per shot.
    public (double X, double Y) Focus(double t)
    {
        if (_choreography.Seat(t) is not null) return World(_choreography.Camera(t).Look);
        var camera = _choreography.Camera(_def.Shots[_choreography.ShotIndex(t)].T);
        return World(_def.Interactive ? camera.At : camera.Look);
    }

    /// <summary>Where the picture jumps to next (a cut or a jump of the road), far from where it is just before, or null.</summary>
    public (double At, double X, double Y)? Coming(double t)
    {
        foreach (var next in _def.Shots.Select(x => x.T).Concat(_def.Cues.Select(c => c.T)).Order())
        {
            if (next <= t) continue;
            var (from, to) = (Focus(next - 0.02), Focus(next + 0.01));
            if (Math.Abs(to.X - from.X) + Math.Abs(to.Y - from.Y) > Jump) return (next, to.X, to.Y);
        }
        return null;
    }

    internal const double Jump = 250;

    /// <summary>Where another film that travels opens, to have its ground in before it starts.</summary>
    public (double X, double Y) Opens(CutsceneDef next, PlaceDef place)
    {
        var look = new Choreography(next, next.Actors.Select(a => _people.Build(Seed(a.Id, a.Female), Age(a.Id))).ToArray()).Camera(0).Look;
        var (sin, cos) = Math.SinCos(place.Facing);
        return (place.X + look.F * cos - look.S * sin, place.Y + look.F * sin + look.S * cos);
    }

    /// <summary>
    /// The spots whose ground the film asks for between two moments. Read ahead of the picture: a tile read on the frame
    /// of a cut was 36 to 120 ms.
    /// </summary>
    public IEnumerable<(double X, double Y)> Grounds(double from, double to)
    {
        for (var t = from; t <= Math.Min(to, _def.Duration); t += 0.5)
        {
            var camera = _choreography.Camera(t);
            yield return World(camera.At);
            yield return World(camera.Look);
            for (var i = 0; i < _props.Length; i++) yield return World(_choreography.Prop(i, t).At);
        }
    }

    /// <summary>The same for the start of the film after this one.</summary>
    public (double X, double Y)[] Grounds(CutsceneDef next, PlaceDef place, double span)
    {
        var film = new Choreography(next, next.Actors.Select(a => _people.Build(Seed(a.Id, a.Female), Age(a.Id))).ToArray());
        var (sin, cos) = Math.SinCos(place.Facing);
        (double, double) At(Point p) => (place.X + p.F * cos - p.S * sin, place.Y + p.F * sin + p.S * cos);
        var spots = new List<(double, double)>();
        for (var t = 0.0; t <= Math.Min(span, next.Duration); t += 0.5)
        {
            var camera = film.Camera(t);
            spots.Add(At(camera.At));
            spots.Add(At(camera.Look));
            for (var i = 0; i < next.Props.Length; i++) spots.Add(At(film.Prop(i, t).At));
        }
        return [.. spots];
    }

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
    private static void Inside(bool cab) => Gde.Game.VehicleModels.Models.GlassMaterial.SetShaderParameter("inside", cab ? 1f : 0f);

    // the world keeps its panes when the film is gone
    public override void _ExitTree() => Inside(false);

    public void Show(double t, double originX, double originY, Func<double, double, double, double, bool>? clear)
    {
        _drawnFrom = (originX, originY);
        // asked at the first picture: by then the world around a far place has been loaded
        if (!_grounded)
        {
            _base = FilmRules.Base(_def.Set is not null && !_spot.Grounded, InteriorHeight, _ground?.Invoke(_spot.X, _spot.Y) ?? 0);
            _grounded = true;
        }
        _origin = (originX, originY);
        for (var i = 0; i < _props.Length; i++)
        {
            var pose = _choreography.Prop(i, t);
            _props[i].Visible = pose.Visible;
            _props[i].Position = Place(pose.At, originX, originY) + (_def.Set is null ? Vector3.Up * Lift(pose.At) : Vector3.Zero);
            _props[i].Rotation = new Vector3(0, Yaw(pose.Facing), 0);
            _props[i].Scale = Vector3.One;
            if (_wings[i] is { } wings) wings.Visible = pose.At.H > 0.25 && _choreography.Prop(i, t + 0.05).At != pose.At;
            if (_choreography.PropAnim(i, t) is { } anim) Cat(_props[i], anim, (float)t);
            if (pose.Visible && Rolling(_props[i]) is { } car) Seat(car, i, pose.At, t);
        }
        var camera = _choreography.Camera(t);
        var at = Place(camera.At, originX, originY);
        var look = Place(camera.Look, originX, originY);
        var seat = _choreography.Seat(t);
        if (seat is { } ride)
        {
            var up = Vector3.Up * Lift(ride.At);
            (at, look) = (at + up, at + up + Turned(look - at));
        }
        if (seat is null && _def.Set is null && clear is not null && camera.At.H < 6)
        {
            _targets.Clear();
            foreach (var i in Subjects(t)) _targets.Add(World(_choreography.Head(i, t).At));
            // and whoever talks: a wall must not stand between them and the lens either (#1659)
            foreach (var line in _def.Lines)
                if (t >= line.At && t < line.At + line.Dur && Array.FindIndex(_def.Actors, x => x.Id == line.Actor) is var who && who >= 0 && _choreography.Visible(who, t))
                    _targets.Add(World(_choreography.Head(who, t).At));
            at = look.Lerp(at, (float)FilmSight.PullIn(World(camera.Look), World(camera.At), _targets, clear));
        }
        if (_def.Set is not null) PlaceRoom(originX, originY);
        else if (seat is null && Lift(camera.Look) is var up && up != 0) (at, look) = (at + Vector3.Up * up, look + Vector3.Up * up);
        // in a ride the player sits in, an outside shot is of what the driver names, not of the driver
        if (seat is null && !_def.Interactive) (at, look) = OnSpeaker(t, at, look, (float)camera.Fov, originX, originY, clear);
        Camera.Position = at;
        Camera.Fov = (float)camera.Fov;
        // from high up one sees far: the land must run on into the haze, not end at the far plane
        Camera.Far = (float)Math.Clamp(camera.At.H * 40, 3000, 25000);
        if (at.DistanceSquaredTo(look) > 1e-4f) Camera.LookAt(look);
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
        // well to one side and above: a lamp right beside the lens would press a face flat
        _fill.Position = look + towards * Mathf.Min(1.2f, at.DistanceTo(look)) + towards.Cross(Vector3.Up) * 1.2f + Vector3.Up * 0.8f;
        // in the cab of a ride the lamp sits inside with the lens, or the roof leaves the faces in the dark
        if (seat is not null && _def.Interactive) _fill.Position = at - towards * 0.25f + Vector3.Up * 0.08f;
        var cab = seat is not null && _def.Interactive;
        Inside(cab);
        // the edge light of the scene would stand in the back of the cab, as a blot on the rear window
        if (cab) _rim.Visible = false;
        var delta = _last < 0 ? 0 : (float)Math.Clamp(t - _last, 0, 0.1);
        _last = t;
        Stage(t, originX, originY, delta);
    }

    /// <summary>The baked meshes of the world, for what hides a face and what the feet stand on.</summary>
    public Action<Aabb, List<(Mesh, Transform3D)>>? Solids { get; set; }

    private readonly Dictionary<(int, int), float> _lifts = [];
    private (double X, double Y) _origin;

    /// <summary>How far the player turned their head in a seat shot: radians to the right and up.</summary>
    public (float Yaw, float Pitch) Glance { get; set; }

    private Vector3 Turned(Vector3 ahead)
    {
        var turned = ahead.Rotated(Vector3.Up, -Glance.Yaw);
        var right = turned.Cross(Vector3.Up).Normalized();
        return turned.Rotated(right, Glance.Pitch);
    }

    // somebody riding on a thing stands on the ground under that thing
    private Point Ground_(int actor, double t, Point at) =>
        _def.Actors[actor].On is { } on && Array.FindIndex(_def.Props, p => p.Id == on) is var i and >= 0 ? _choreography.Prop(i, t).At : at;

    // the film stands on one height; where the ground beside the spot lies higher, people stand on that and do not wade in it
    private float Lift(Point p)
    {
        if (!IsInsideTree()) return 0;
        var (x, y) = World(p);
        var cell = ((int)Math.Floor(x), (int)Math.Floor(y));
        if (_lifts.TryGetValue(cell, out var lift)) return lift;
        // a film over distances follows the land both ways, and takes the ground as mapped: a roof is not the road
        if (_def.Terrain)
        {
            var ground = _ground?.Invoke(x, y) ?? _base;
            var rise = (float)(ground - _base);
            // 0 is what a tile still on its way answers: kept, the camera stayed under the town for the whole shot
            if (ground != 0) _lifts[cell] = rise;
            return rise;
        }
        var at = new Vector3((float)(x - _origin.X), (float)_base, (float)(y - _origin.Y));
        // not the film's own things: a train that is lifted onto itself climbs into the air
        var drawn = new FilmEye(GetTree().Root, _people, Solids, at, 3, _props).Ground(at, at.Y + 2.2f, at.Y - 0.5f);
        var mapped = _ground?.Invoke(x, y) ?? _base;
        return _lifts[cell] = (float)Math.Clamp(Math.Max(mapped, drawn ?? _base) - _base, 0, 2.2);
    }

    private (int Shot, int Who) _framed = (-1, -1);

    public void Recheck()
    {
        _framed = (-1, -1);
        _lifts.Clear();
    }
    private Vector3? _retake;

    /// <summary>What the last check of a speaking shot had to do, for the film harness; empty when the shot was right.</summary>
    public string Complaint { get; private set; } = "";

    // whoever talks must be in frame and in plain sight; if the shot as written does not do that, the lens moves (#1659)
    private (Vector3 At, Vector3 Look) OnSpeaker(double t, Vector3 at, Vector3 look, float fov, double originX, double originY, Func<double, double, double, double, bool>? clear)
    {
        var who = -1;
        // the words stay on screen a moment after they are said, so the picture stays with whoever said them
        foreach (var line in _def.Lines)
            if (t >= line.At && t < line.At + line.Dur + 3 && Array.FindIndex(_def.Actors, x => x.Id == line.Actor) is var i && i >= 0 && _choreography.Visible(i, t)) who = i;
        // the opening is framed by hand and shows what is talked about, not only who talks (owner 31-12)
        if (who < 0 || !IsInsideTree() || _def.Id.StartsWith("opening-", StringComparison.Ordinal)) { Complaint = ""; return (at, look); }
        var pose = _choreography.Actor(who, t);
        var head = Place(_choreography.Head(who, t).At, originX, originY);
        if (_def.Set is null) head.Y += Lift(pose.At);
        var shot = _choreography.ShotIndex(t);
        // a reaction shot is about the listener on purpose
        if (_def.Shots[shot].Shot == "reaction") { Complaint = ""; return (at, look); }
        var frame = GetViewport().GetVisibleRect().Size;
        var aspect = frame.X / Math.Max(1, frame.Y);
        // somebody who rises or walks can leave a still shot halfway
        if (_framed != (shot, who) || _retake is null && Complaint.Length == 0 && !FilmEye.Framed(at, look, fov, aspect, head))
        {
            _framed = (shot, who);
            _retake = null;
            Complaint = "";
            var eye = new FilmEye(GetTree().Root, _people, Solids, head, 14);
            if (FilmEye.Framed(at, look, fov, aspect, head) && eye.Sees(at, head) && !eye.Crowded(at, look, fov, aspect)) return (at, look);
            Complaint = FilmEye.Framed(at, look, fov, aspect, head) ? "hidden" : "out of frame";
            var facing = pose.Facing + _spot.Facing;
            foreach (var (away, turn, rise) in Retakes)
            {
                var (sin, cos) = Math.SinCos(facing + turn * Math.PI / 180);
                var try_ = head + new Vector3((float)(cos * away), rise, (float)(sin * away));
                var aim = head + Vector3.Down * 0.12f;
                if (!FilmEye.Framed(try_, aim, fov, aspect, head) || !eye.Sees(try_, head) || eye.Crowded(try_, aim, fov, aspect)) continue;
                if (_def.Set is null && clear is not null && !clear(try_.X + originX, try_.Z + originY, head.X + originX, head.Z + originY)) continue;
                // not from behind somebody else's back
                if (Enumerable.Range(0, _def.Actors.Length).Any(o => o != who && _choreography.Visible(o, t) && Crowds(try_, head, Place(_choreography.Head(o, t).At, originX, originY)))) continue;
                // room around the lens: a wall at the elbow fills the picture as much as one in front of it
                if (Enumerable.Range(0, 4).Any(n => eye.First(try_, try_ + new Vector3(Mathf.Cos(n * Mathf.Pi / 2), 0, Mathf.Sin(n * Mathf.Pi / 2)) * 0.45f) < 1)) continue;
                _retake = try_ - head;
                break;
            }
            if (_retake is null) Complaint += ", no better spot";
        }
        return _retake is { } from ? (head + from, head + Vector3.Down * 0.12f) : (at, look);
    }

    private static readonly (float Away, int Turn, float Rise)[] Retakes =
        (from rise in new[] { 0.1f, 0.7f, 1.6f }
         from away in new[] { 2.2f, 3.2f, 1.5f }
         from turn in new[] { 25, -25, 0, 55, -55, 90, -90, 135, -135, 180 }
         select (away, turn, rise)).ToArray();

    private static bool Crowds(Vector3 eye, Vector3 head, Vector3 other)
    {
        var line = head - eye;
        var along = Mathf.Clamp((other - eye).Dot(line) / line.LengthSquared(), 0, 1);
        return along is > 0 and < 0.95f && (eye + line * along).DistanceTo(other) < 0.45f;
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
        // the other graves in their rows, clear of the mourners, the path, the maple and the church
        void Ball(double f, double s, double h, float r, float high, int rgb) => root.AddChild(new MeshInstance3D
        {
            Mesh = new SphereMesh { Radius = r, Height = high, RadialSegments = 7, Rings = 3 },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(((uint)rgb << 8) | 0xff), Roughness = 0.95f },
            Position = At(f, s, h),
        });
        var grave = 0;
        foreach (var f in (ReadOnlySpan<double>)[-4.4, -1.4, 1.9, 4.9, 8, 11])
            foreach (var s in (ReadOnlySpan<double>)[-13.5, -11, -8.5, -6, 3.9, 6, 13.8, 16])
            {
                // near the mourners nothing but grass, and here and there a place still free
                if (Math.Abs(s) < 7 && Math.Abs(f) < 2 || ++grave % 7 == 3 || f is 1.9 or 4.9 && s is -6 or -3.6) continue;
                var tall = 0.55 + grave % 4 * 0.14;
                var stone = (grave % 3) switch { 0 => 0x8d8f8b, 1 => 0x74767a, _ => 0xaaa596 };
                Block(f, s, 0, 0.16, 0.62, tall, stone);
                if (grave % 4 == 1) Block(f, s, tall, 0.16, 0.34, 0.16, stone);
                Block(f - 1.05, s, 0, 1.7, 0.8, 0.06, grave % 2 == 0 ? 0x6b6254 : 0x45702f);
                if (grave % 5 == 0) for (var i = -1; i <= 1; i++) Ball(f - 0.35, s + i * 0.18, 0.12, 0.09f, 0.16f, i == 0 ? 0xf4f0e8 : 0xd05060);
            }
        // a hedge round the other three sides, and old trees behind it
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            Block(3.5, side * 19, 0, 21, 0.8, 1.3, 0x2f5a2c);
            Block(-7, side * 16, 0, 0.35, 6, 1.1, 0x8a5a44);
        }
        Block(14, 0, 0, 0.8, 38.8, 1.3, 0x2f5a2c);
        foreach (var (f, s) in (ReadOnlySpan<(double, double)>)[(16, -16), (17, -8), (15.5, -1), (17.5, 6), (16, 17), (7, -22), (-1, -23), (6, 22), (-3, 21), (-11, -15), (-12, 14), (-13, -24), (-14, 24)])
        {
            var rise = Math.Abs(f * 7 + s * 3) % 3 * 0.5;
            Block(f, s, 0, 0.55, 0.55, 2.6 + rise, 0x5f4128);
            Ball(f, s, 3.8 + rise, 2.3f, 3.6f, 0x376f36);
            Ball(f + 0.9, s - 1.1, 3.1 + rise, 1.5f, 2.3f, 0x45803c);
            Ball(f - 0.7, s + 1.2, 3.3 + rise, 1.6f, 2.4f, 0x2f6431);
        }
        // the windows of the church, a bench by the path and tufts in the grass
        for (var i = 0; i < 3; i++) Block(2.2 + i * 1.8, 7.22, 1.3, 0.7, 0.08, 1.7, 0x3d5566);
        Block(-5.2, 2.2, 0.42, 0.5, 1.8, 0.08, 0x6e4a2c);
        Block(-5.45, 2.2, 0.5, 0.06, 1.8, 0.5, 0x6e4a2c);
        foreach (var leg in (ReadOnlySpan<double>)[1.4, 3]) Block(-5.2, leg, 0, 0.4, 0.1, 0.42, 0x3a3a3e);
        for (var i = 0; i < 160; i++)
        {
            double f = i * 7.31 % 19 - 6, s = i * 11.87 % 34 - 17;
            if (Math.Abs(s) > 1.2 || f > 0.8) Ball(f, s, 0.03, 0.09f, 0.14f + i % 3 * 0.04f, i % 11 == 0 ? 0xf0d040 : i % 2 == 0 ? 0x5c8f43 : 0x477536);
        }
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
                // who rides on a thing sits in it
                if (pose.Sit <= 0 || _def.Actors[i].On is not null) continue;
                _room!.AddChild(Shapes.Box(new Vector3(0.5f, (float)pose.Sit, 0.5f), Place(pose.At, originX, originY) - centre + Vector3.Up * (float)(pose.Sit / 2), wood.Darkened(0.2f)));
                break;
            }
        if (_def.Set is "keuken" or "omakeuken") _room!.AddChild(Shapes.Box(new Vector3(0.75f, 0.06f, 0.75f), Place(new Point(0, 0, 0.76), originX, originY) - centre, wood));
    }
}
