using Gde.Game.Ui;
using Gde.Anim;
using Gde.Core;
using Gde.Countryside;
using Gde.Game.Characters;
using Gde.Game.Countryside;
using Gde.Game.VehicleModels;
using Gde.Leisure;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Leisure;

/// <summary>
/// Draws the outdoor life round the camera (<see cref="OutdoorLife"/>). People and bicycles go through the renderers
/// of the passers-by and the vehicles, with their instancing and levels of detail; the things on the ground are a
/// handful of multimeshes; only the dogs and horses nearby have a node of their own. Every screen works this out for
/// itself from the shared clock and sky.
/// The hook for clothing is <see cref="Outdoor.Wear"/>: a wardrobe by age and weather only has to give the styles
/// for Swim and Sport (and may take Street too); the simulation knows nothing of garments.
/// </summary>
public partial class OutdoorView : Node3D
{
    private const long First = 1L << 50;
    private const int MaxProps = 96, Outfits = 12;
    private MultiMesh _leads = null!;

    private readonly OutdoorLife _life;
    private readonly Func<double, double, Outing> _sky;
    private readonly Func<double, double, double> _ground, _water;
    private readonly AnimalMeshes _animals;
    private readonly OutdoorFrame _tick = new(), _frame = new();
    private readonly PersonStyle[] _swim = new PersonStyle[Outfits], _sport = new PersonStyle[Outfits];
    private readonly Dictionary<PropKind, MultiMesh> _things = [];
    private readonly int[] _counts = new int[Enum.GetValues<PropKind>().Length];
    private readonly Label3D[] _signs = new Label3D[4];
    private MultiMesh _poles = null!;

    private sealed class Beast
    {
        public Node3D Root = null!;
        public AnimationPlayer Player = null!;
        public (AnimalKind Kind, int Coat) Is;
        public string Clip = "";
        public int Seen;
    }

    private readonly Dictionary<long, Beast> _beasts = [];
    private readonly Dictionary<(AnimalKind, int), Stack<Beast>> _spare = [];
    private readonly List<long> _gone = [];
    private int _pass;

    public OutdoorView(OutdoorLife life, Func<double, double, Outing> sky, Func<double, double, double> ground, Func<double, double, double> water,
        AnimalMeshes animals, string iceSign)
    {
        (_life, _sky, _ground, _water, _animals) = (life, sky, ground, water, animals);
        for (var i = 0; i < _signs.Length; i++)
            AddChild(_signs[i] = new WorldSign
            {
                Text = iceSign, FontSize = 64, PixelSize = 0.005f, OutlineSize = 16, Modulate = new Color("d94f70"), OutlineModulate = Colors.White,
                Billboard = BaseMaterial3D.BillboardModeEnum.FixedY, Visible = false,
            });
        Dressing();
        Things();
    }

    /// <summary>The last sample: for tests and the beeldtest.</summary>
    public OutdoorFrame Current => _tick;

    // adults only, all of them; a fixed pool, so that there are never more meshes than this
    private void Dressing()
    {
        string[] trunks = ["marine", "turquoise", "felrood", "zwart", "oranje", "blauw"], bikinis = ["koraal", "turquoise", "knalroze", "geel", "zwart", "lavendel"],
            suits = ["zwart", "marine", "felrood", "turquoise"], shirts = ["wit", "rood", "blauw", "geel", "mint", "zwart"],
            tops = ["bikinitop_triangel", "bikinitop_bandeau", "bikinitop_sport"], towels = ["wit", "turquoise", "knalroze", "geel", "marine"];
        string[] hairMen = ["short", "quiff", "wavy", "buzz", "curly"], hairWomen = ["long", "ponytail", "bob", "bun", "braid"];
        for (var i = 0; i < Outfits; i++)
        {
            var female = i % 2 == 1;
            var j = i / 2;
            var hair = female ? hairWomen[j % hairWomen.Length] : hairMen[j % hairMen.Length];
            var cover = !female && hair == "buzz" ? HairCover.Buzz : HairCover.Full;
            string[] swim = female
                ? j % 3 == 0 ? [$"badpak.{suits[j / 3 % suits.Length]}"]
                    : [$"{tops[j % tops.Length]}.{bikinis[j % bikinis.Length]}", $"{(j % 4 == 1 ? "bikinibroekje_hoog" : "bikinibroekje")}.{bikinis[j % bikinis.Length]}"]
                : [$"{(j % 2 == 0 ? "zwembroek_boxer" : "zwembroek_board")}.{trunks[j % trunks.Length]}"];
            // some have their things on: a towel over the shoulder, glasses, slippers
            if (j % 4 == 1) swim = [.. swim, $"handdoek.{towels[j % towels.Length]}"];
            if (j % 3 == 1) swim = [.. swim, "zonnebril.zwart"];
            else if (j % 7 == 5) swim = [.. swim, "zwembril.turquoise"];
            if (j % 2 == 1) swim = [.. swim, $"teenslippers.{towels[(j + 2) % towels.Length]}"];
            string[] sport = [$"tshirt.{shirts[j % shirts.Length]}", female && j % 2 == 0 ? "sportlegging.zwart" : "hardloopshort.marine", "hardloopschoen.blauw"];
            _swim[i] = new PersonStyle(female, hair, j % 4, j % 3, cover, 1, 1, swim);
            _sport[i] = new PersonStyle(female, hair, (j + 1) % 4, (j + 2) % 3, cover, 1, 1, sport);
        }
    }

    private void Things()
    {
        var white = new StandardMaterial3D { VertexColorUseAsAlbedo = true, Roughness = 0.9f };
        Mesh Painted(PrimitiveMesh mesh)
        {
            mesh.Material = white;
            return mesh;
        }
        MultiMesh Add(Mesh mesh, int capacity = MaxProps)
        {
            var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = mesh, InstanceCount = capacity, VisibleInstanceCount = 0 };
            AddChild(new MultiMeshInstance3D { Multimesh = multi, CustomAabb = new Aabb(new Vector3(-600, -40, -600), new Vector3(1200, 100, 1200)) });
            return multi;
        }
        _things[PropKind.Towel] = Add(Painted(new BoxMesh { Size = new Vector3(2, 0.03f, 0.9f) }));
        _things[PropKind.Blanket] = Add(Painted(new BoxMesh { Size = new Vector3(1.7f, 0.02f, 1.7f) }), 48);
        _things[PropKind.Basket] = Add(Painted(new BoxMesh { Size = new Vector3(0.45f, 0.22f, 0.3f) }), 48);
        _things[PropKind.Parasol] = Add(Painted(new CylinderMesh { TopRadius = 0.02f, BottomRadius = 1.15f, Height = 0.38f, RadialSegments = 8, Rings = 1 }), 48);
        _poles = Add(Painted(new CylinderMesh { TopRadius = 0.025f, BottomRadius = 0.025f, Height = 2, RadialSegments = 5, Rings = 1 }), 48);
        _things[PropKind.Ball] = Add(Painted(new SphereMesh { Radius = 0.13f, Height = 0.26f, RadialSegments = 10, Rings = 5 }), 32);
        _things[PropKind.Rod] = Add(Painted(new BoxMesh { Size = new Vector3(2.4f, 0.02f, 0.02f) }), 16);
        var cart = new AnimalMeshes.Shapes().Box(0, 0.65f, 0, 1.4f, 0.75f, 0.8f, 0xf4efe2).Box(0, 1.05f, 0, 1.5f, 0.06f, 0.9f, 0xd94f70)
            .Box(-0.45f, 0.22f, 0.43f, 0.42f, 0.42f, 0.08f, 0x2b2b2b).Box(0.45f, 0.22f, 0.43f, 0.42f, 0.42f, 0.08f, 0x2b2b2b)
            .Box(-0.45f, 0.22f, -0.43f, 0.42f, 0.42f, 0.08f, 0x2b2b2b).Box(0.45f, 0.22f, -0.43f, 0.42f, 0.42f, 0.08f, 0x2b2b2b)
            .Box(-0.65f, 1.6f, 0, 0.05f, 1.1f, 0.05f, 0x9aa0a6).Box(0.65f, 1.6f, 0, 0.05f, 1.1f, 0.05f, 0x9aa0a6)
            .Box(-0.5f, 2.2f, 0, 0.5f, 0.12f, 1.1f, 0xd94f70).Box(0, 2.2f, 0, 0.5f, 0.12f, 1.1f, 0xf4efe2).Box(0.5f, 2.2f, 0, 0.5f, 0.12f, 1.1f, 0xd94f70)
            .Build(white);
        _things[PropKind.IceCart] = Add(cart, 4);
        var line = new BoxMesh { Size = new Vector3(0.015f, 0.015f, 1) };
        line.Material = new StandardMaterial3D { AlbedoColor = new Color(0.16f, 0.1f, 0.07f) };
        _leads = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = line, InstanceCount = OutdoorLife.MaxDogs, VisibleInstanceCount = 0 };
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = _leads, CustomAabb = new Aabb(new Vector3(-600, -40, -600), new Vector3(1200, 100, 1200)),
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
        });
    }

    private Outdoor? OwnerOf(long id)
    {
        foreach (var p in _frame.People)
            if (p.Id == id) return p;
        return null;
    }

    // from the hand of the owner to the collar, as the dogs of the city have it (WildlifeView)
    private void Lead(int slot, in Outdoor owner, in Dog dog, Func<double, double, double, Vector3> at)
    {
        var (sin, cos) = Math.SinCos(owner.Heading);
        var side = (dog.X - owner.X) * -sin + (dog.Y - owner.Y) * cos >= 0 ? 0.24 : -0.24;
        var hand = at(owner.X - sin * side, owner.Y + cos * side, _ground(owner.X, owner.Y) + 0.85);
        var collar = at(dog.X + 0.24 * Math.Cos(dog.Heading), dog.Y + 0.24 * Math.Sin(dog.Heading), _ground(dog.X, dog.Y) + 0.55);
        var along = collar - hand;
        var basis = Basis.LookingAt(along.Normalized(), Vector3.Up);
        basis.Z *= along.Length();
        _leads.SetInstanceTransform(slot, new Transform3D(basis, hand + along / 2));
    }

    /// <summary>Per tick (a guest: per frame), between Begin and Draw of the renderers: people and bicycles.</summary>
    public void AddActors(CharacterRenderer people, VehicleFleet fleet, double seconds, double focusX, double focusY, Func<WorldPos, double, bool> hidden)
    {
        _life.Sample(_sky, seconds, focusX, focusY, _tick);
        foreach (var p in _tick.People)
        {
            var at = new WorldPos(p.X, p.Y);
            if (hidden(at, 1)) continue;
            var age = p.Seed % 3 == 0 ? AgeGroup.Student : AgeGroup.Adult;
            var height = p.Doing == Doing.Swim ? _water(p.X, p.Y) : _ground(p.X, p.Y);
            var action = p.Doing switch
            {
                Doing.Eat or Doing.Drink or Doing.Sit or Doing.Talk when p.Seated => CharacterAction.SitGround,
                Doing.Sit or Doing.Read => CharacterAction.SitGround,
                Doing.Talk => CharacterAction.Talk,
                Doing.Eat => CharacterAction.Eat,
                Doing.Lie => CharacterAction.Down,
                Doing.Cheer => CharacterAction.HandsUp,
                Doing.Crouch => CharacterAction.Crouch,
                Doing.Phone => CharacterAction.Phone,
                Doing.Vend => CharacterAction.Talk,
                _ => CharacterAction.Move,
            };
            var id = First + p.Id;
            var style = p.Wear switch { Wear.Swim => _swim[p.Seed % Outfits], Wear.Sport => _sport[p.Seed % Outfits], _ => null };
            people.Set(id, new WorldPos(p.X, p.Y, height), p.Heading, p.Speed, p.Seed, age, action);
            if (style is not null) people.Clothe(id, style);
            if (p.Seated && p.Doing is Doing.Eat or Doing.Drink or Doing.Talk)
                people.Busy(id, p.Doing == Doing.Eat ? UpperAction.Eat : p.Doing == Doing.Drink ? UpperAction.Drink : UpperAction.Talk);
            if (p.Doing == Doing.Swim) people.Afloat(id);
            if (action is CharacterAction.SitGround or CharacterAction.Move) people.Casual(id, Role.Group);
        }
        foreach (var r in _tick.Riders)
        {
            if (r.Mount == Mount.Horse || hidden(new WorldPos(r.X, r.Y), 2) || Taken?.Invoke(RiderKey(r.Id)) == true) continue;
            fleet.Set(First + r.Id, ModelOf(r.Mount, r.Seed), new WorldPos(r.X, r.Y, _ground(r.X, r.Y)), r.Heading,
                PaintOf(r.Seed), r.Speed, rider: true, who: new RiderWho(r.Seed));
        }
    }

    /// <summary>Whether the rider with this key was taken off the bicycle.</summary>
    public Func<long, bool>? Taken { get; set; }

    // no kind of prop has the number 127, so these keys meet no other
    private static long RiderKey(long id) => unchecked((long)0x7F00000000000000 | (id & 0xFFFFFFFFFFFF));

    private static string ModelOf(Mount mount, int seed) => mount switch
    {
        Mount.RoadBike => "racefiets",
        Mount.Motorcycle => (seed % 3) switch { 0 => "stormvogel", 1 => "klassieker", _ => "landloper" },
        _ => (seed % 3) switch { 0 => "stadsfiets", 1 => "herenfiets", _ => "omafiets" },
    };

    private static Color PaintOf(int seed) => Color.FromHsv(seed % 97 / 97f, 0.55f, 0.65f);

    /// <summary>The nearest rider on two wheels within reach: what is taken when somebody pulls them off.</summary>
    public (long Key, WorldPos At, double Heading, string Model, int Colour, bool Motor)? RiderNear(double x, double y, double reach)
    {
        (long, WorldPos, double, string, int, bool)? best = null;
        var nearest = reach * reach;
        foreach (var r in _tick.Riders)
        {
            var d = (r.X - x) * (r.X - x) + (r.Y - y) * (r.Y - y);
            if (r.Mount == Mount.Horse || d > nearest || Taken?.Invoke(RiderKey(r.Id)) == true) continue;
            nearest = d;
            best = (RiderKey(r.Id), new WorldPos(r.X, r.Y, _ground(r.X, r.Y)), r.Heading, ModelOf(r.Mount, r.Seed),
                (int)(PaintOf(r.Seed).ToRgba32() >> 8), r.Mount == Mount.Motorcycle);
        }
        return best;
    }

    /// <summary>Every frame, before the people are drawn: dogs, horses with their riders, and the things on the ground.</summary>
    public void Frame(CharacterRenderer people, double seconds, double focusX, double focusY, double originX, double originY, Func<WorldPos, double, bool> hidden)
    {
        _life.Sample(_sky, seconds, focusX, focusY, _frame);
        _pass++;
        Vector3 At(double x, double y, double height) => new((float)(x - originX), (float)height, (float)(y - originY));
        var led = 0;
        foreach (var d in _frame.Dogs)
        {
            if (hidden(new WorldPos(d.X, d.Y), 1) || BeastFor(First + d.Id, AnimalKind.Dog, 0) is not { } dog) continue;
            Move(dog, At(d.X, d.Y, _ground(d.X, d.Y)), d.Heading, "walk", Math.Clamp(d.Speed / 1.2, 0.6, 1.6));
            if (led < OutdoorLife.MaxDogs && OwnerOf(d.Id) is { } owner) Lead(led++, owner, d, At);
        }
        _leads.VisibleInstanceCount = led;
        foreach (var r in _frame.Riders)
        {
            if (r.Mount != Mount.Horse || hidden(new WorldPos(r.X, r.Y), 2)) continue;
            var coat = r.Seed % Horses.Field.Length;
            if (BeastFor(First + r.Id, AnimalKind.Horse, coat) is not { } horse) continue;
            var at = At(r.X, r.Y, _ground(r.X, r.Y));
            var gait = Horses.Gait(r.Speed);
            Move(horse, at, r.Heading, gait.Clip, gait.Pace);
            people.Ride(First + r.Id, "politiepaard", at, (float)r.Heading, 0, new RiderWho(r.Seed));
        }
        _gone.Clear();
        foreach (var (id, beast) in _beasts)
            if (beast.Seen != _pass) _gone.Add(id);
        foreach (var id in _gone)
        {
            var beast = _beasts[id];
            _beasts.Remove(id);
            beast.Root.Visible = false;
            beast.Player.Pause();
            if (!_spare.TryGetValue(beast.Is, out var stack)) _spare[beast.Is] = stack = new Stack<Beast>();
            stack.Push(beast);
        }
        Draw(At, hidden);
    }

    private void Draw(Func<double, double, double, Vector3> at, Func<WorldPos, double, bool> hidden)
    {
        Array.Clear(_counts);
        var poles = 0;
        var signs = 0;
        foreach (var p in _frame.Props)
        {
            if (hidden(new WorldPos(p.X, p.Y), 1)) continue;
            var multi = _things[p.Kind];
            var n = _counts[(int)p.Kind];
            if (n >= multi.InstanceCount) continue;
            var ground = _ground(p.X, p.Y);
            var turn = new Basis(Vector3.Up, -(float)p.Heading);
            var lift = p.Lift;
            var colour = Color.FromHsv(p.Colour % 89 / 89f, 0.6f, 0.9f);
            switch (p.Kind)
            {
                case PropKind.Parasol:
                    lift = 1.95;
                    if (poles < _poles.InstanceCount)
                    {
                        _poles.SetInstanceTransform(poles, new Transform3D(turn, at(p.X, p.Y, ground + 1)));
                        _poles.SetInstanceColor(poles++, new Color(0.85f, 0.85f, 0.83f));
                    }
                    break;
                case PropKind.Basket:
                    lift = 0.13;
                    colour = new Color(0.55f, 0.36f, 0.18f);
                    break;
                case PropKind.Rod:
                    turn *= new Basis(Vector3.Back, 0.45f);
                    colour = new Color(0.2f, 0.18f, 0.12f);
                    break;
                case PropKind.IceCart:
                    colour = Colors.White;
                    if (signs < _signs.Length)
                    {
                        _signs[signs].Position = at(p.X, p.Y, ground + 2.5);
                        _signs[signs++].Visible = true;
                    }
                    break;
            }
            multi.SetInstanceTransform(n, new Transform3D(turn, at(p.X, p.Y, ground + lift)));
            multi.SetInstanceColor(n, colour);
            _counts[(int)p.Kind] = n + 1;
        }
        foreach (var (kind, multi) in _things) multi.VisibleInstanceCount = _counts[(int)kind];
        _poles.VisibleInstanceCount = poles;
        for (var i = signs; i < _signs.Length; i++) _signs[i].Visible = false;
    }

    private Beast? BeastFor(long id, AnimalKind kind, int coat)
    {
        if (_beasts.TryGetValue(id, out var beast) && beast.Is == (kind, coat)) return beast;
        if (_spare.TryGetValue((kind, coat), out var stack) && stack.Count > 0)
        {
            beast = stack.Pop();
            beast.Root.Visible = true;
            beast.Clip = "";
        }
        else
        {
            if ((kind == AnimalKind.Horse ? _animals.HorseOf(coat)?.Rig : _animals.RigOf(kind)) is not { } rig) return null;
            (var root, _, var player) = AnimalMeshes.Figure(rig);
            AddChild(root);
            beast = new Beast { Root = root, Player = player, Is = (kind, coat) };
        }
        return _beasts[id] = beast;
    }

    private void Move(Beast beast, Vector3 at, double heading, string clip, double pace)
    {
        beast.Seen = _pass;
        // the models face +X
        beast.Root.Transform = new Transform3D(new Basis(Vector3.Up, -(float)heading), at);
        if (!beast.Player.HasAnimation(clip)) clip = "idle";
        beast.Player.SpeedScale = (float)pace;
        if (beast.Clip == clip) return;
        beast.Clip = clip;
        beast.Player.Play(clip);
    }
}
