using System.Collections.Concurrent;
using Gde.Anim;
using Gde.Combat;
using Gde.Core;
using Gde.Cutscenes;
using Gde.Game.VehicleModels;
using Gde.Pedestrians;
using Godot;
using Pose = Gde.Pedestrians.Pose;
using Expression = Gde.Cutscenes.Expression;

namespace Gde.Game.Characters;

/// <summary>What a person is doing; picks the animation.</summary>
public enum CharacterAction : byte
{
    Move, Sit, SitTalk, Talk, Wave, Crouch, Down, Dance, Phone, Drink, Eat, Photo, Clap, HandsUp, Read, LookAround, Interact, ReadProne,
    /// <summary>Getting in, and then not drawn: the vehicle shows who is in it.</summary>
    Drive,
    /// <summary>A passenger sitting with the hands on the lap.</summary>
    Passenger,
    /// <summary>Sitting on the ground: the feet of the figure stay where it is put.</summary>
    SitGround,
    /// <summary>Swinging the leg at a ball.</summary>
    Kick,
    /// <summary>Resting on the seat of a rollator, which stands behind the figure.</summary>
    SitRollator,
}

/// <summary>
/// Draws all people: skinning on the GPU from a pose texture, one multimesh per outfit and level of detail.
/// Walkers arrive once per simulation tick (<see cref="Feed"/> or <see cref="Begin"/>/<see cref="Set"/>) and are
/// smoothed between ticks; player characters arrive every frame (<see cref="Show"/>). Then <see cref="Draw"/> once
/// per frame. Presentation only: nothing here goes over the network, every client derives the same look from the seed.
/// </summary>
public partial class CharacterRenderer : Node3D, IRiderSink
{
    private static float Near => 15 * FilmRender.Far;
    private static float Middle => 45 * FilmRender.Far;
    private static float Far => 170 * FilmRender.Far;
    private const int Stride = 20;
    private static readonly Aabb Everywhere = new(new Vector3(-5000, -20, -5000), new Vector3(10000, 200, 10000));

    private sealed class Batch
    {
        public required MultiMesh Mesh;
        public MultiMeshInstance3D? Node;
        public float[] Buffer = [];
        public int Count;
    }

    private sealed class Person
    {
        public float UntilStep;
        // for the lean in a bend (gait.js)
        public double LeanHeading, LeanX, LeanZ, Lean;
        /// <summary>A rider whose vehicle has its nose up, in radians.</summary>
        public float Nose;
        public long Id;
        public CharacterLook Look;
        public string Style = "";
        /// <summary>The wardrobe style behind <see cref="Style"/>.</summary>
        public PersonStyle? Own;
        /// <summary>The clothes: one mesh of the figure pack.</summary>
        public Outfit Outfit = null!;
        /// <summary>The colours of <see cref="Dress"/> this person wears now.</summary>
        public (Color Shirt, Color Trousers, bool Sport)? Kit;
        /// <summary>A walker who is a person of the story or the police.</summary>
        public string? Cast;
        /// <summary>The role whose clothes this walker wears, and the seed that was asked about.</summary>
        public string? Role;
        public int Judged = int.MinValue;
        public int Seed = int.MinValue;
        public AgeGroup Age;
        public WorldPos Position, Previous;
        public double Heading, PreviousHeading, Speed;
        public CharacterAction Action;
        public int Seen;
        public required Animator Anim;
        public bool Fresh = true, Player, Airborne, Floating;
        public double Height, VerticalSpeed, LastHeading;
        public float Turn, Gaze, Override, Time, Interacting;
        public float? Watch;
        /// <summary>The face of this moment; null is the face of the look.</summary>
        public Expression? Felt;
        public UpperAction Doing;
        /// <summary>What they do with their hands is for show: the thing itself is drawn by somebody else.</summary>
        public bool Bare;
        /// <summary>Where the last <see cref="Draw"/> put this figure.</summary>
        public Transform3D Placed;
        public Gde.Anim.Clip OverrideClip;
        public PoseMix Mix;
        /// <summary>The <see cref="Draw"/> that put this person on screen last.</summary>
        public int Drawn;
        public CharacterRagdolls.Body? Body;
        /// <summary>The last blow: which way it threw and how.</summary>
        public Vector2 Blow;
        public RagdollKind BlowKind = RagdollKind.Collapse;
        public bool Struck;
        public float BlowAge = 10, Using;
        /// <summary>What this walker has on or with them for the weather.</summary>
        public Gear Gear;
        public Company? Company;
        /// <summary>Getting in or out: where the limbs are.</summary>
        public Gde.Vehicles.BoardBody? Limbs;
    }

    /// <summary>What a player does besides walking, heard from the events every client gets.</summary>
    private sealed class Cue
    {
        public Posture Posture;
        public bool Down, Right;
        public float PickingUp;
        public float Meal;
        public UpperAction Food;
    }

    private readonly Dictionary<int, Cue> _cues = [];

    /// <summary>Streek "Grote koppen": how large every head is drawn.</summary>
    public float HeadScale
    {
        set
        {
            if (value == _headScale) return;
            _headScale = value;
            foreach (var material in _materials) ((ShaderMaterial)material).SetShaderParameter("head_scale", value);
        }
    }
    private float _headScale = 1;

    /// <summary>Nobody blinks: for the pictures of the catalogue.</summary>
    public void HoldEyesOpen()
    {
        foreach (var material in _materials) ((ShaderMaterial)material).SetShaderParameter("blinking", 0f);
    }

    /// <summary>Streek "Kleine mensjes": the size of walkers, not of players.</summary>
    public float WalkerScale { get; set; } = 1;

    /// <summary>Rain now 0..1: umbrellas of walkers who carry one are up.</summary>
    public double Rain { get; set; }

    /// <summary>
    /// Dresses a walker (after <see cref="Set"/>) for the weather they came out in. Kept as long as they are there;
    /// a role (club shirt, uniform) wins.
    /// </summary>
    public void Attire(long id, Gear gear)
    {
        if (!_walkers.TryGetValue(id, out var person) || person.Gear == gear) return;
        person.Gear = gear;
        if (person.Role is not null || person.Cast is not null || person.Style.Length > 0) return;
        var (seed, age) = (person.Seed, person.Age);
        if ((gear & Gear.Raincoat) != 0)
        {
            Wear(person, RoleOutfits.Rainwear(seed), seed);
            (person.Seed, person.Age) = (seed, age);
        }
        else if ((gear & Gear.Light) != 0) person.Look = person.Look.Light(_rigs, seed);
    }

    /// <summary>The hour of the game clock, for what walkers have in their hands.</summary>
    public double Hour { get; set; } = 12;

    /// <summary>An ordinary passer-by (after <see cref="Set"/>): phones, drinks, eats or chats now and then.</summary>
    public void Casual(long id, Role role)
    {
        if (!_walkers.TryGetValue(id, out var person)) return;
        person.Company = person.Action is CharacterAction.Sit or CharacterAction.SitGround ? Gde.Anim.Company.Sitting : role switch
        {
            Role.Companion => Gde.Anim.Company.Follower,
            Role.Group or Role.Nightlife => Gde.Anim.Company.Group,
            _ => Gde.Anim.Company.Alone,
        };
    }
    private CharacterRagdolls _ragdolls = null!;
    private HandItems _items = null!;
    private Umbrellas _umbrellas = null!;
    private NearBodies _near = null!;

    /// <summary>The people posed by Godot close by, for measuring what they cost.</summary>
    public NearBodies Near3D => _near;
    private int _upperMask, _hips;

    /// <summary>Ground height and water under a point, for jumping, swimming and falling; without it everyone stands on their feet.</summary>
    public Func<WorldPos, (double Ground, bool Water)>? Surface { get; set; }

    internal static readonly string[] UpperBones =
        ["Abdomen", "Torso", "Chest", "Neck", "Head", "ShoulderL", "UpperArmL", "LowerArmL", "WristL", "ShoulderR", "UpperArmR", "LowerArmR", "WristR"];

    private CharacterRig[] _rigs = [];
    private readonly Dictionary<long, Person> _walkers = [], _shown = [];
    private Material[] _materials = [];
    // the rigs are baked once and shared by every renderer
    private static readonly Dictionary<string, CharacterRig[]> Baked = [];
    private static Gde.Wardrobe.WardrobeCatalog? _wardrobe;
    private static FigurePack? _figures;
    // an outfit is one mesh, built when first seen and shared by everyone who wears the same
    private sealed record Outfit(string Key, int Rig, string Head, Func<FigureMesh, int, Figure> Build);
    // beyond these, outfits that nobody has on are dropped; the whole street pool fits in both
    private const int OutfitCache = 400, MeshCache = 600;
    // the street pool, put together off the main thread so that a new face in the street costs no frame
    private static readonly ConcurrentDictionary<(string Key, int Level), Figure> Prepared = new();
    private static Task? _prewarm;
    private static readonly Dictionary<(int Rig, string Key, int Level), ArrayMesh> FigureMeshes = [];
    private readonly Dictionary<(string Key, int Level), Batch> _outfits = [];
    private readonly List<long> _gone = [];
    private int _tick;

    /// <summary>
    /// How Tammo and Tessa look on this screen: their own clothes, hair and face from the wardrobe. Whoever is set
    /// with the seed of one of them (the companion, a film) is drawn like this, not as a passer-by.
    /// </summary>
    public static Func<Gde.Wardrobe.Hero, PersonStyle>? Leads { get; set; }

    private static readonly int TammoSeed = Gde.Cutscenes.FilmHeads.Seed("speaker.tammo", false);
    private static readonly int TessaSeed = Gde.Cutscenes.FilmHeads.Seed("speaker.tessa", true);

    /// <summary>Which of the two this player plays, for a scene that stands in for them (a game, a match, a dive).</summary>
    public static Func<Gde.Wardrobe.Hero>? OwnHero { get; set; }

    /// <summary>The seed that draws this player's own figure; null where no game runs.</summary>
    public static int? OwnSeed => OwnHero is null ? null : OwnHero() == Gde.Wardrobe.Hero.Tammo ? TammoSeed : TessaSeed;

    private static PersonStyle? Lead(int seed) =>
        seed == TammoSeed ? Leads?.Invoke(Gde.Wardrobe.Hero.Tammo) : seed == TessaSeed ? Leads?.Invoke(Gde.Wardrobe.Hero.Anita) : null;

    /// <summary>Height of the seat above the feet when sitting, for a look: put a sitter this far below the seat.</summary>
    public float SeatContact(int seed, AgeGroup age = AgeGroup.Adult)
    {
        if (Lead(seed) is { } lead) return _rigs[lead.Female ? 1 : 0].SeatContact * CharacterLook.From(_rigs, lead).Scale;
        var look = CharacterLook.From(_rigs, seed, age);
        return _rigs[look.Rig].SeatContact * look.Scale;
    }

    /// <summary>The head of the figure with this look, for framing it.</summary>
    public Gde.Cutscenes.ActorBuild Build(int seed, AgeGroup age = AgeGroup.Adult)
    {
        if (Lead(seed) is { } lead)
        {
            var theirs = CharacterLook.From(_rigs, lead);
            return Gde.Cutscenes.FilmHeads.Measure(_rigs[theirs.Rig], _figures!.HeadOf(lead.Female, lead.HairStyle), theirs.Scale);
        }
        var look = CharacterLook.From(_rigs, seed, age);
        return Gde.Cutscenes.FilmHeads.Measure(_rigs[look.Rig], Street(_rigs, StreetOutfits.Choose(seed, age)).Head, look.Scale);
    }

    /// <summary>Loads the rigs from game/models/mensen (outside the Godot project; nothing is copied).</summary>
    public static CharacterRenderer Create(string? modelDirectory = null)
    {
        var directory = modelDirectory ?? GamePaths.Asset("models", "mensen");
        if (!Baked.TryGetValue(directory, out var rigs)) Baked[directory] = rigs = [CharacterRig.Load(directory, "man"), CharacterRig.Load(directory, "vrouw")];
        _figures ??= FigurePack.Load(GamePaths.DataSource("wardrobe", "figures.bin.gz"));
        _wardrobe ??= Gde.Wardrobe.WardrobeCatalog.Load(GamePaths.DataSource("wardrobe"));
        var renderer = new CharacterRenderer { _rigs = rigs };
        renderer.Build();
        _prewarm ??= Prewarm(rigs);
        return renderer;
    }

    private static Task Prewarm(CharacterRig[] rigs) => Task.Run(() =>
    {
        foreach (var pick in StreetOutfits.All())
        {
            var outfit = Street(rigs, pick);
            // short of memory the near level, the largest, is made when somebody is first seen close by
            for (var level = MemoryGuard.Less ? 1 : 0; level < CharacterRig.Levels; level++)
                Prepared.TryAdd((outfit.Key, level), Assemble(rigs, outfit, level));
        }
    });

    private static Outfit Street(CharacterRig[] rigs, StreetOutfits.Pick pick) =>
        Worn(rigs, StreetOutfits.Style(pick), $"street:{pick.Female},{pick.Kind},{pick.Variant}");

    private static Outfit Worn(CharacterRig[] rigs, PersonStyle style, string? key = null)
    {
        var rig = style.Female ? 1 : 0;
        return new Outfit(key ?? style.MeshKey, rig, _figures!.HeadOf(style.Female, style.HairStyle),
            (head, level) => _figures.Dressed(style.Female, style.HairStyle, style.Pieces, head, level, Grip(rigs[rig], false), Grip(rigs[rig], true), style.Eyes, BagGrip(rigs[rig])));
    }

    private static Figure Assemble(CharacterRig[] rigs, Outfit outfit, int level)
    {
        var head = rigs[outfit.Rig].Slots[(int)PartSlot.Head];
        // the two near levels carry the face of CharacterRig.AddFaces, the middle one without the fine skin
        var data = (Array.Find(head, p => p.Id == outfit.Head) ?? head[0]).Levels[level];
        return outfit.Build(Flat(data), level);
    }

    private void Build()
    {
        var shader = GD.Load<Shader>("res://Characters/character.gdshader");
        _materials = new Material[_rigs.Length];
        _ragdolls = new CharacterRagdolls(_rigs);
        _near = new NearBodies(this, _rigs, _ragdolls.Rows, CharacterRagdolls.Slots);
        _items = new HandItems(this);
        _umbrellas = new Umbrellas(this);
        // both rigs have the same skeleton
        var names = _rigs[0].BoneNames;
        _hips = Array.IndexOf(names, "Hips");
        _upperMask = UpperBones.Aggregate(0, (mask, bone) => mask | 1 << Array.IndexOf(names, bone));
        for (var r = 0; r < _rigs.Length; r++)
        {
            var rig = _rigs[r];
            var bytes = new byte[rig.Poses.Length * sizeof(float)];
            System.Buffer.BlockCopy(rig.Poses, 0, bytes, 0, bytes.Length);
            var texture = ImageTexture.CreateFromImage(Image.CreateFromData(rig.BoneCount * CharacterRig.TexelsPerBone, rig.PoseRows, false, Image.Format.Rgbaf, bytes));
            var material = new ShaderMaterial { Shader = shader };
            material.SetShaderParameter("poses", texture);
            material.SetShaderParameter("live_poses", _ragdolls.Textures[r]);
            material.SetShaderParameter("upper_mask", _upperMask);
            material.SetShaderParameter("hips_bone", _hips);
            var (wrist, palm) = BagPalm(rig);
            material.SetShaderParameter("bag_pivot", rig.Pose(0, wrist).AffineInverse() * palm);
            foreach (var (uniform, bone) in (ReadOnlySpan<(string, string)>)[("abdomen", "Abdomen"), ("neck", "Neck"), ("head", "Head")])
            {
                var index = Array.IndexOf(rig.BoneNames, bone);
                material.SetShaderParameter(uniform + "_bone", index);
                if (uniform != "head") material.SetShaderParameter(uniform + "_bind", rig.BindPositions[index]);
            }
            material.SetShaderParameter("skin_tones", CharacterLook.SkinPalette(_wardrobe).Select(c => new Vector3(c.R, c.G, c.B)).ToArray());
            material.SetShaderParameter("hair_colors", CharacterLook.HairPalette(_wardrobe).Select(c => new Vector3(c.R, c.G, c.B)).ToArray());
            _materials[r] = material;
        }
    }

    private static ArrayMesh ArrayMeshOf(Vector3[] positions, float[] bones, float[] weights, float[] colors, int[] indices)
    {
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = positions;
        arrays[(int)Mesh.ArrayType.Normal] = Normals(positions, indices);
        arrays[(int)Mesh.ArrayType.Custom0] = bones;
        arrays[(int)Mesh.ArrayType.Custom1] = weights;
        arrays[(int)Mesh.ArrayType.Custom2] = colors;
        arrays[(int)Mesh.ArrayType.Index] = indices;
        var format = (Mesh.ArrayFormat)(((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift)
            | ((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom1Shift)
            | ((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom2Shift));
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays, flags: format);
        return mesh;
    }

    // the average of the faces around each point, also across the seams between colours: the shader blends it with
    // the facet it is on, so that faces and cloth are rounded without losing the low-poly shape
    private static Vector3[] Normals(Vector3[] positions, int[] indices)
    {
        static Vector3I Key(Vector3 p) => (Vector3I)(p * 4096).Round();
        var sums = new Dictionary<Vector3I, Vector3>(positions.Length);
        for (var i = 0; i + 2 < indices.Length; i += 3)
        {
            Vector3 a = positions[indices[i]], b = positions[indices[i + 1]], c = positions[indices[i + 2]];
            // clockwise is the front
            var face = (c - a).Cross(b - a);
            foreach (var corner in (ReadOnlySpan<Vector3>)[a, b, c])
            {
                var key = Key(corner);
                sums[key] = sums.GetValueOrDefault(key) + face;
            }
        }
        var normals = new Vector3[positions.Length];
        for (var i = 0; i < positions.Length; i++)
        {
            var sum = sums.GetValueOrDefault(Key(positions[i]));
            normals[i] = sum.LengthSquared() > 1e-16f ? sum.Normalized() : Vector3.Up;
        }
        return normals;
    }

    private Batch NewBatch(ArrayMesh mesh, Material material, int level)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = true, Mesh = mesh };
        var node = new MultiMeshInstance3D
        {
            Multimesh = multi,
            MaterialOverride = material,
            CustomAabb = Everywhere,
            CastShadow = level == CharacterRig.Levels - 1 ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On,
        };
        AddChild(node);
        return new Batch { Mesh = multi, Node = node };
    }

    private readonly Dictionary<long, (Color Shirt, Color Trousers, bool Sport)> _dressed = [];

    /// <summary>Gives a walker fixed colours (a team kit, the shirt of a shop) instead of their own clothes.</summary>
    public void Dress(long id, Color shirt, Color trousers, bool sport = false) => _dressed[id] = (shirt, trousers, sport);

    /// <summary>Takes the fixed colours away again: who wore them is back in their own clothes at the next <see cref="Set"/>.</summary>
    public void Undress(long id)
    {
        if (!_dressed.Remove(id) || !_walkers.TryGetValue(id, out var person)) return;
        (person.Kit, person.Style, person.Seed) = (null, "", int.MinValue);
    }

    // a person of the story, the police and a role keep their own clothes; who wears a wardrobe style keeps head,
    // hair and body, and changes only for a sport
    private void Kit(Person person)
    {
        if (person.Player || person.Cast is not null || person.Role is not null || !_dressed.TryGetValue(person.Id, out var kit) || person.Kit == kit) return;
        if (person.Style.Length > 0 && (!kit.Sport || person.Own is null)) return;
        static int Rgb(Color c) => (int)(c.ToRgba32() >> 8);
        var female = person.Look.Rig == 1;
        var plain = StreetOutfits.Colours(_wardrobe!, female, female ? "ponytail" : "short", Rgb(kit.Shirt), Rgb(kit.Trousers), kit.Sport);
        person.Outfit = Worn(_rigs, person.Style.Length > 0 ? StreetOutfits.SportOn(person.Own!, plain) : plain);
        person.Kit = kit;
    }

    /// <summary>
    /// A pattern in a second colour on the shirt of a dressed figure (brede-streep, helften, smalle-streep, hoepels,
    /// kruis); it travels in the alpha of the shirt colour as 2 + colour in 12 bits + pattern * 4096 (character.gdshader).
    /// </summary>
    public void Stripe(long id, string pattern, Color accent)
    {
        var kind = Array.IndexOf(Patterns, pattern);
        if (kind < 0 || !_dressed.TryGetValue(id, out var kit)) return;
        var packed = (int)MathF.Round(accent.R * 15) * 256 + (int)MathF.Round(accent.G * 15) * 16 + (int)MathF.Round(accent.B * 15);
        kit.Shirt.A = 2 + packed + (kind + 1) * 4096;
        _dressed[id] = kit;
    }

    private static readonly string[] Patterns = ["brede-streep", "helften", "smalle-streep", "hoepels", "kruis"];

    /// <summary>Puts a walker (after <see cref="Set"/>) in the clothes of a person of the story or the police.</summary>
    public void Portray(long id, string figure)
    {
        if (_walkers.TryGetValue(id, out var person) && person.Cast != figure) Portray(person, figure);
    }

    private void Portray(Person person, string figure)
    {
        var who = _figures!.Cast(figure);
        (person.Cast, person.Look) = (figure, CharacterLook.From(_rigs, who, _wardrobe));
        person.Outfit = new Outfit($"cast:{figure}", person.Look.Rig, who.Head,
            (head, level) => _figures.CastDressed(figure, head, level));
    }

    /// <summary>Puts a walker in the police uniform.</summary>
    public void Police(long id)
    {
        if (_walkers.TryGetValue(id, out var person)) Portray(id, person.Look.Rig == 1 ? "politie_vrouw" : "politie");
    }

    /// <summary>Puts a walker (after <see cref="Set"/>) in the clothes of a role (<see cref="RoleOutfits"/>).</summary>
    public void Clothe(long id, string role)
    {
        if (!_walkers.TryGetValue(id, out var person) || person.Role == role && person.Style.Length > 0) return;
        var (seed, age) = (person.Seed, person.Age);
        Wear(person, RoleOutfits.For(_wardrobe!, role, seed), seed);
        (person.Seed, person.Age, person.Role, person.Cast) = (seed, age, role, null);
    }

    /// <summary>Puts a walker (after <see cref="Set"/>) in these clothes: swimwear on the beach, sports clothes in the park.</summary>
    public void Clothe(long id, PersonStyle style)
    {
        if (!_walkers.TryGetValue(id, out var person) || person.Style == style.Key) return;
        var (seed, age) = (person.Seed, person.Age);
        Wear(person, style, seed);
        (person.Seed, person.Age, person.Cast, person.Role) = (seed, age, null, null);
    }

    /// <summary>A walker (after <see cref="Set"/>) that swims; its height is the water surface.</summary>
    public void Afloat(long id)
    {
        if (_walkers.TryGetValue(id, out var person)) person.Floating = true;
    }

    /// <summary>True once for each new person behind a walker: a choice about their clothes is made only then.</summary>
    public bool Newcomer(long id)
    {
        if (!_walkers.TryGetValue(id, out var person) || person.Judged == person.Seed) return false;
        person.Judged = person.Seed;
        return true;
    }

    /// <summary>The figure of the story for a speaker ("sander-poelman"), or null.</summary>
    public static string? FigureOf(string speaker) => _figures?.FigureOf(speaker);

    /// <summary>The figure of the story for an actor of a film ("jelle", "veldkamp"), or null.</summary>
    public static string? FigureFor(string actor) => _figures?.FigureFor(actor);

    /// <summary>The key of the clothes a walker wears now, for the checks; "" for a passer-by.</summary>
    public string StyleOf(long id) => _walkers.TryGetValue(id, out var person) ? person.Style : "";

    /// <summary>Where the feet of a walker stood in the last picture.</summary>
    public Vector3 Where(long id) => _walkers.TryGetValue(id, out var person) ? person.Placed.Origin : default;

    /// <summary>The palm of a walker as the last <see cref="Draw"/> showed it; false for who was not drawn.</summary>
    public bool Palm(long id, bool left, out Vector3 at)
    {
        at = default;
        if (!_walkers.TryGetValue(id, out var person) || person.Drawn != _draws) return false;
        var rig = _rigs[person.Look.Rig];
        var side = left ? "L" : "R";
        int wrist = Array.IndexOf(rig.BoneNames, "Wrist" + side), elbow = Array.IndexOf(rig.BoneNames, "LowerArm" + side);
        Vector3 Bone(int bone) => person.Mix.Bone(rig, _ragdolls.Rows[person.Look.Rig], bone, _upperMask, _hips) * rig.BindPositions[bone];
        var hand = Bone(wrist);
        at = person.Placed * (hand + (hand - Bone(elbow)).Normalized() * 0.075f);
        return true;
    }

    /// <summary>A foot of a nearby walker comes down: where and how fast it goes.</summary>
    public Action<WorldPos, double>? Stepped { get; set; }

    /// <summary>Starts a simulation tick: walkers that are not set again disappear.</summary>
    public void Begin() => _tick++;

    /// <summary>The limbs of somebody getting in or out; say it again after every Set or Show, null lets the clips play.</summary>
    public void Limbs(long id, Gde.Vehicles.BoardBody? body)
    {
        if (_walkers.TryGetValue(id, out var person)) person.Limbs = body;
    }

    /// <inheritdoc cref="Limbs(long, Gde.Vehicles.BoardBody?)"/>
    public void Limbs(PlayerId player, Gde.Vehicles.BoardBody? body)
    {
        if (_shown.TryGetValue(player.Value, out var person)) person.Limbs = body;
    }

    private PoseSkeleton[]? _posers;
    private int[] _posed = [];

    // the row of a figure posed to its points, or -1 when all rows of its rig are taken this frame
    private int Posed(Person person, CharacterRig rig, in Transform3D instance, double originX, double originY)
    {
        var index = person.Look.Rig;
        if (_posed[index] >= BoardPoser.Slots) return -1;
        var skeleton = (_posers ??= new PoseSkeleton[_rigs.Length])[index] ??= rig.Skeleton.Copy();
        BoardPoser.Pose(skeleton, instance.AffineInverse(), person.Limbs!.Value, p => new Vector3((float)(p.X - originX), (float)p.Height, (float)(p.Y - originY)));
        var row = CharacterRagdolls.BoardRow + _posed[index]++;
        skeleton.Write(_ragdolls.Rows[index], row * rig.BoneCount * CharacterRig.TexelsPerBone * 4);
        _ragdolls.Changed(index);
        return row;
    }

    /// <summary>
    /// Set for a renderer of people who stand in the street and are not simulated: cars hit them. The channel keeps
    /// the ids of the different views apart and must be the same on every computer.
    /// </summary>
    public static Gde.Breakables.BystanderSystem? Cars { get; set; }

    /// <summary>0 for people no car can reach (indoors, a film, a preview).</summary>
    public StreetChannel Channel { get; set; }

    /// <summary>A renderer for people who stand or walk in the street.</summary>
    public static CharacterRenderer CreateStreet(StreetChannel channel)
    {
        var renderer = Create();
        renderer.Channel = channel;
        return renderer;
    }

    /// <summary>A person of this tick. Heading as the simulation has it: radians, 0 east, towards positive Y.</summary>
    public void Set(long id, WorldPos position, double heading, double speed, int seed, AgeGroup age = AgeGroup.Adult, CharacterAction action = CharacterAction.Move)
    {
        Gde.Breakables.Bystander hit = default;
        var struck = false;
        if (Channel != StreetChannel.None && Cars is { } cars)
        {
            var key = (long)Channel << 56 ^ id;
            cars.Present(key, position.X, position.Y);
            // a police officer is downed by the police itself
            if ((struck = cars.TryHit(key, out hit)) && Channel != StreetChannel.Police)
            {
                if (hit.Speed >= Gde.Pedestrians.PedestrianSystem.HitMinSpeed) (action, speed) = (CharacterAction.Down, 0);
                else position = position with { X = hit.X, Y = hit.Y };
            }
        }
        var fresh = !_walkers.TryGetValue(id, out var person);
        person ??= _walkers[id] = New(id);
        person.Felt = null;
        person.Doing = UpperAction.None;
        person.Bare = false;
        person.Limbs = null;
        person.Floating = false;
        (person.Previous, person.PreviousHeading) = fresh ? (position, heading) : (person.Position, person.Heading);
        if (Lead(seed) is { } lead)
        {
            (person.Position, person.Heading, person.Speed, person.Action) = (position, heading, speed, action);
            Wear(person, lead, seed);
            (person.Seed, person.Age, person.Cast) = (seed, age, null);
        }
        else Update(person, position, heading, speed, seed, age, action);
        if (struck && action == CharacterAction.Down && !person.Struck) Blow(person, hit.Nx, hit.Ny, DamageKind.Vehicle);
        person.Struck = struck && action == CharacterAction.Down;
        person.Seen = _tick;
    }

    /// <summary>All walkers of this tick, as the pedestrian system reports them.</summary>
    public void Feed(ReadOnlySpan<PedestrianView> walkers)
    {
        Begin();
        foreach (var w in walkers)
        {
            Set(w.Id.Value, new WorldPos(w.X, w.Y), w.Heading, w.Speed, w.LookSeed, w.Age, ActionOf(w));
            if (FaceOf(w) is { } face) Feel(w.Id.Value, face);
        }
    }

    /// <summary>The face a walker (after <see cref="Set"/>) pulls until it is set again.</summary>
    public void Feel(long id, Expression face)
    {
        if (_walkers.TryGetValue(id, out var person)) person.Felt = face;
    }

    /// <summary>Startled when fleeing, cross when angry, cheerful when talking or making merry (scene3d.js, models3d_people.js).</summary>
    public static Expression? FaceOf(in PedestrianView w) => w.Mood switch
    {
        Mood.Flee or Mood.Cower or Mood.Gawk => Expression.Surprised,
        Mood.Angry => Expression.Sulky,
        _ => w.Pose switch
        {
            Pose.Angry => Expression.Sulky,
            Pose.Talk or Pose.Gesture or Pose.Music or Pose.Sing or Pose.Clap or Pose.Wave or Pose.Frisbee or Pose.HandsUp => Expression.Happy,
            _ => null,
        },
    };

    /// <summary>What a walker (after <see cref="Set"/>) eats or drinks until it is set again.</summary>
    public void Busy(long id, UpperAction what, bool bare = false)
    {
        if (_walkers.TryGetValue(id, out var person)) (person.Doing, person.Bare) = (what, bare);
    }

    /// <summary>Turns a walker's head (radians, positive to the right) instead of what they would look at themselves.</summary>
    public void Watch(long id, float turn)
    {
        if (_walkers.TryGetValue(id, out var person)) person.Watch = turn;
    }

    /// <summary>A player character, every frame, already smoothed by the caller. Stays until <see cref="Hide"/>.</summary>
    public void Show(PlayerId player, WorldPos position, double heading, double speed, int seed, CharacterAction action = CharacterAction.Move)
    {
        var person = Shown(player);
        person.Limbs = null;
        (person.Previous, person.PreviousHeading) = (position, heading);
        if (person.Style.Length > 0) (person.Style, person.Seed) = ("", int.MinValue);
        Update(person, position, heading, speed, seed, AgeGroup.Adult, action);
    }

    /// <summary>A dressed player character, every frame. Stays until <see cref="Hide"/>.</summary>
    public void Show(PlayerId player, WorldPos position, double heading, double speed, PersonStyle style, CharacterAction action = CharacterAction.Move)
    {
        var person = Shown(player);
        person.Limbs = null;
        (person.Previous, person.PreviousHeading) = (position, heading);
        (person.Position, person.Heading, person.Speed, person.Action) = (position, heading, speed, action);
        Wear(person, style, player.Value);
    }

    private void Wear(Person person, PersonStyle style, int identity)
    {
        if (person.Style == style.Key) return;
        (person.Style, person.Own, person.Kit, person.Look, person.Seed) = (style.Key, style, null, CharacterLook.From(_rigs, style), int.MinValue);
        Identify(person, identity);
        person.Outfit = Worn(_rigs, style);
    }

    // a bag hangs in the left hand, so the right one stays free; its mesh is already turned like the figure
    private static Grip BagGrip(CharacterRig bones)
    {
        var (bone, palm) = BagPalm(bones);
        var back = bones.Pose(0, bone).AffineInverse();
        return new Grip(bone, (x, y, z) =>
        {
            var p = back * (palm + new Vector3(x, y, z));
            return (p.X, p.Y, p.Z);
        });
    }

    // the left wrist and the palm below it in the idle pose
    private static (int Bone, Vector3 Palm) BagPalm(CharacterRig bones)
    {
        var bone = Array.IndexOf(bones.BoneNames, "WristL");
        var hand = bones.Pose(0, bone) * bones.BindPositions[bone];
        var elbow = Array.IndexOf(bones.BoneNames, "LowerArmL");
        return (bone, hand + (hand - bones.Pose(0, elbow) * bones.BindPositions[elbow]).Normalized() * 0.075f);
    }

    /// <summary>Where a carried thing sits: in the right hand or on the ground before the feet, upright in the idle pose.</summary>
    private static Grip Grip(CharacterRig bones, bool ground)
    {
        var bone = Array.IndexOf(bones.BoneNames, ground ? "Hips" : "WristR");
        var rest = bones.Pose(0, bone);
        var hand = rest * bones.BindPositions[bone];
        var origin = ground ? new Vector3(0, 0, 0.46f) : hand + (hand - bones.Pose(0, Array.IndexOf(bones.BoneNames, "LowerArmR")) * bones.BindPositions[Array.IndexOf(bones.BoneNames, "LowerArmR")]).Normalized() * 0.075f;
        // the things are modelled facing +X, the figures face +Z
        var turn = new Basis(Vector3.Up, -Mathf.Pi / 2);
        var back = rest.AffineInverse();
        return new Grip(bone, (x, y, z) =>
        {
            var p = back * (origin + turn * new Vector3(x, y, z));
            return (p.X, p.Y, p.Z);
        });
    }

    private Person Shown(PlayerId player)
    {
        if (_shown.TryGetValue(player.Value, out var person)) return person;
        person = _shown[player.Value] = New(player.Value);
        person.Player = true;
        return person;
    }

    public void Hide(PlayerId player)
    {
        if (!_shown.Remove(player.Value, out var person)) return;
        if (person.Body is { } body) _ragdolls.Release(body);
    }

    private readonly Dictionary<long, Person> _thrown = [];

    /// <summary>Somebody knocked off their bicycle: the same person as the rider, falling and lying until <see cref="PickUp"/>.</summary>
    public void Throw(long id, WorldPos where, double heading, double speed, int seed, double dirX, double dirY)
    {
        PickUp(id);
        var person = _thrown[id] = New(id);
        Update(person, where, heading, speed, seed, AgeGroup.Adult, CharacterAction.Down);
        person.Previous = where;
        person.PreviousHeading = heading;
        Blow(person, dirX, dirY, DamageKind.Vehicle);
    }

    public void PickUp(long id)
    {
        if (_thrown.Remove(id, out var person) && person.Body is { } body) _ragdolls.Release(body);
    }

    /// <summary>Where the chest of somebody thrown is, for what comes out of them.</summary>
    public WorldPos ChestOf(long id)
    {
        if (!_thrown.TryGetValue(id, out var person)) return default;
        if (person.Body is not { } body) return person.Position;
        var chest = body.Ragdoll.Points[Ragdoll.ST];
        return new WorldPos(body.Anchor.X + chest.X, body.Anchor.Y + chest.Z, person.Position.Height);
    }

    /// <summary>
    /// Blows, shots, falls and postures, from the events a host and a guest both get: nothing extra goes over the network.
    /// </summary>
    public void Hear(IEvent happened)
    {
        if (Meals.Of(happened) is var (eater, food))
        {
            var meal = CueOf(eater);
            (meal.Food, meal.Meal) = (food, Meals.Seconds);
        }
        switch (happened)
        {
            case MeleeSwung swung:
                var fighter = CueOf(swung.Player);
                fighter.Right = !fighter.Right;
                StrikePlayer(swung.Player, fighter.Right ? Gde.Anim.Clip.PunchCross : Gde.Anim.Clip.PunchJab, 0.6f);
                break;
            case WeaponFired fired:
                if (_shown.TryGetValue(fired.Player.Value, out var shooter))
                {
                    shooter.Anim.Request(UpperAction.Aim, 2);
                    shooter.Anim.Strike(Gde.Anim.Clip.PistolShoot, 0.35f);
                }
                break;
            case PlayerHurt hurt:
                StrikePlayer(hurt.Player, Gde.Anim.Clip.HitChest, 0.33f);
                if (_shown.TryGetValue(hurt.Player.Value, out var struck)) Blow(struck, hurt.DirX, hurt.DirY, hurt.Kind);
                break;
            case PlayerKnockedDown down:
                CueOf(down.Player).Down = true;
                break;
            case PlayerRevived up:
                CueOf(up.Player).Down = false;
                break;
            case WeaponPickedUp picked:
                CueOf(picked.Player).PickingUp = 1.1f;
                break;
            case PostureChanged posture:
                CueOf(posture.Player).Posture = posture.Posture;
                break;
            case NpcHit npc:
                if (!_walkers.TryGetValue(npc.Target.Value, out var walker)) break;
                Blow(walker, npc.DirX, npc.DirY, npc.Kind);
                walker.Anim.Strike(npc.Kind == DamageKind.Bullet ? Gde.Anim.Clip.HitHead : Gde.Anim.Clip.HitChest, 0.4f);
                break;
        }
    }

    private Cue CueOf(PlayerId player) => _cues.TryGetValue(player.Value, out var cue) ? cue : _cues[player.Value] = new Cue();

    private void StrikePlayer(PlayerId player, Gde.Anim.Clip clip, float seconds)
    {
        if (_shown.TryGetValue(player.Value, out var person)) person.Anim.Strike(clip, seconds);
    }

    private static void Blow(Person person, double x, double y, DamageKind kind)
    {
        person.Blow = new Vector2((float)x, (float)y);
        (person.BlowKind, person.BlowAge) = (kind switch
        {
            DamageKind.Vehicle => RagdollKind.Hit,
            DamageKind.Bullet => RagdollKind.Shot,
            DamageKind.Melee => RagdollKind.Punch,
            DamageKind.Blast => RagdollKind.Blast,
            _ => RagdollKind.Collapse,
        }, 0);
    }

    public static CharacterAction ActionOf(in PedestrianView w) => w.Mood switch
    {
        Mood.Down => CharacterAction.Down,
        Mood.Cower => CharacterAction.Crouch,
        _ => w.Pose switch
        {
            Pose.Down => CharacterAction.Down,
            Pose.Crouch => CharacterAction.Crouch,
            Pose.Sit => CharacterAction.Sit,
            Pose.SitGround => CharacterAction.SitGround,
            Pose.RestRollator => CharacterAction.SitRollator,
            Pose.Wave or Pose.Frisbee => CharacterAction.Wave,
            Pose.Talk or Pose.Gesture or Pose.Angry or Pose.Sing or Pose.Vend => CharacterAction.Talk,
            Pose.Music => CharacterAction.Dance,
            Pose.Clap => CharacterAction.Clap,
            Pose.Phone or Pose.Call => CharacterAction.Phone,
            Pose.Drink => CharacterAction.Drink,
            Pose.Eat => CharacterAction.Eat,
            Pose.Photo => CharacterAction.Photo,
            Pose.HandsUp => CharacterAction.HandsUp,
            Pose.Read => CharacterAction.Read,
            Pose.ReadProne => CharacterAction.ReadProne,
            Pose.LookAround or Pose.Watch => CharacterAction.LookAround,
            Pose.HandOver => CharacterAction.Interact,
            _ => w.Mood == Mood.Film ? CharacterAction.Photo : w.Mood == Mood.Call ? CharacterAction.Phone
                : w.Mood == Mood.Angry ? CharacterAction.Talk : CharacterAction.Move,
        },
    };

    // the golden ratio spreads the clocks, so that nobody moves in step
    private static Person New(long id)
    {
        var offset = (float)(Math.Abs(id * 0.6180339887) % 1);
        var person = new Person { Id = id, Time = offset * 8, Anim = new Animator(offset * 8) };
        return person;
    }

    // one in ten is left handed; half take the other idle
    private static void Identify(Person person, int seed)
    {
        var hash = unchecked((uint)seed * 2654435761u);
        person.Anim.LeftHanded = hash % 10 == 0;
        person.Anim.IdleClip = (hash >> 8 & 1) == 0 ? Gde.Anim.Clip.Idle : Gde.Anim.Clip.IdleNeutral;
    }

    private void Update(Person person, WorldPos position, double heading, double speed, int seed, AgeGroup age, CharacterAction action)
    {
        if (person.Seed != seed || person.Age != age)
        {
            Ordinary(person, seed, age);
            Identify(person, seed);
        }
        (person.Position, person.Heading, person.Speed, person.Action) = (position, heading, speed, action);
    }

    // a passer-by in the clothes of the street
    private void Ordinary(Person person, int seed, AgeGroup age)
    {
        (person.Look, person.Seed, person.Age) = (CharacterLook.From(_rigs, seed, age), seed, age);
        (person.Cast, person.Style, person.Role, person.Kit, person.Gear) = (null, "", null, null, Gear.None);
        person.Outfit = Street(_rigs, StreetOutfits.Choose(seed, age));
    }

    /// <summary>Call every frame. <paramref name="camera"/> in scene space, <paramref name="blend"/> between the last two ticks.</summary>
    public void Draw(float blend, double originX, double originY, Camera3D camera, double delta)
    {
        _draws++;
        foreach (var batch in _outfits.Values) batch.Count = 0;
        _data?.Begin();
        _items.Begin();
        _umbrellas.Begin();
        _near.Begin();
        if (_posed.Length != _rigs.Length) _posed = new int[_rigs.Length];
        Array.Clear(_posed);

        // in the space of this node, which need not be the scene's
        var view = IsInsideTree() ? GlobalTransform.AffineInverse() * camera.GlobalTransform : camera.Transform;
        var eye = view.Origin;
        var forward = -view.Basis.Z;
        _gone.Clear();
        foreach (var (id, person) in _walkers)
        {
            if (person.Seen != _tick) _gone.Add(id);
            else Add(person, blend, originX, originY, eye, forward, delta);
        }
        foreach (var id in _gone)
        {
            if (_walkers[id].Body is { } body) _ragdolls.Release(body);
            _walkers.Remove(id);
        }
        foreach (var person in _shown.Values) Add(person, 1, originX, originY, eye, forward, delta);
        foreach (var person in _thrown.Values) Add(person, 1, originX, originY, eye, forward, delta);
        _helmetCount = 0;
        _crateCount = 0;
        foreach (var ride in _riding)
        {
            var seat = ride.Place >= 0 ? ride.Place : RideSeats.For(ride.Model);
            Seat(ride, seat, eye, forward);
            // some who ride by take a friend or a crate along (issue 1715)
            if (ride.Who.Player != 0 || ride.Who.Police || seat > 1) continue;
            var extra = Gde.Traffic.RiderExtras.Of(ride.Who.Seed);
            if (extra == Gde.Traffic.RiderExtra.Passenger)
                Seat(ride with { Id = ride.Id | PassengerIds, Who = new VehicleModels.RiderWho(ride.Who.Seed ^ 0x5a5a) }, RideSeats.Rack, eye, forward);
            else if (extra == Gde.Traffic.RiderExtra.Crate) Crate(ride, eye);
        }
        if (_crates is not null) _crates.Multimesh.VisibleInstanceCount = _crateCount;
        Crowd(eye, forward);
        if (_helmets is not null) _helmets.Multimesh.VisibleInstanceCount = _helmetCount;
        // whoever got off or rode out of sight is forgotten now and then
        if (_riders.Count > _riding.Count * 2 + 32) _riders.Clear();
        _riding.Clear();
        _near.End();
        _ragdolls.Upload();
        _items.End();
        _umbrellas.End();

        foreach (var batch in _outfits.Values)
        {
            if (batch.Count > 0) batch.Mesh.Buffer = batch.Buffer;
            batch.Mesh.VisibleInstanceCount = batch.Count;
        }
        _data?.Upload(_materials);
        if (_outfits.Count > OutfitCache) Prune();
    }

    private readonly record struct Rider(long Id, string Model, Vector3 At, float Heading, float Spin, RiderWho Who, int Place = -1, float Nose = 0);
    private readonly List<Rider> _riding = [];
    private readonly Dictionary<long, Person> _riders = [];
    private MultiMeshInstance3D? _helmets;
    private int _helmetCount;
    private const int MostHelmets = 64;

    /// <summary>How a player is dressed, for the one behind the handlebars.</summary>
    public Func<int, PersonStyle>? Dresser { get; set; }

    /// <summary>A player whose own figure is not drawn on their vehicle (first person), or 0.</summary>
    public int HiddenRider { get; set; }

    /// <summary>Somebody on a two wheeler this frame; drawn by the next <see cref="Draw"/>.</summary>
    public void Ride(long id, string model, Vector3 at, float heading, float spin, in RiderWho who, int seat = -1, float nose = 0)
    {
        if (who.Player == 0 || who.Player != HiddenRider && !Boarding.Contains(who.Player)) _riding.Add(new Rider(id, model, at, heading, spin, who, seat, nose));
    }

    /// <summary>Players who are still getting in or out: their own figure shows them, not the one in the seat.</summary>
    public HashSet<int> Boarding { get; } = [];

    // riders take a ready pose from the texture: no state machine, so a street full of bicycles costs next to nothing
    private void Seat(in Rider ride, int seat, Vector3 eye, Vector3 forward)
    {
        var to = ride.At - eye;
        var distance = to.Length();
        if (distance > Far || (distance > Near && to.Dot(forward) < 0)) return;
        if (!_riders.TryGetValue(ride.Id, out var person)) person = _riders[ride.Id] = New(ride.Id);
        var who = ride.Who;
        var cab = seat is >= RideSeats.Wheel and not RideSeats.Paddle;
        // on a bike or a motorbike the backpack stays on; what hangs from a hand or a shoulder stood before the leg
        var saddle = seat is RideSeats.Saddle or RideSeats.Pillion;
        PersonStyle Dressed(PersonStyle style) => cab ? style.WithoutBag() : saddle ? Helmeted(style, seat).WithoutHandBag() : Helmeted(style, seat);
        if (who.Player != 0 && Dresser is not null) Wear(person, Dressed(Dresser(who.Player)), who.Player);
        else if (Lead(who.Seed) is { } lead && !who.Police) Wear(person, Dressed(lead), who.Seed);
        else
        {
            if (person.Seed != who.Seed || (person.Cast is null) == who.Police)
            {
                Ordinary(person, who.Seed, AgeGroup.Adult);
                if (who.Police) Portray(person, person.Look.Rig == 1 ? "politie_vrouw" : "politie");
                else if ((cab || saddle) && StreetOutfits.Style(StreetOutfits.Choose(who.Seed, AgeGroup.Adult)) is var street && (cab ? street.WithoutBag() : street.WithoutHandBag()) is var bare && bare != street)
                    person.Outfit = Worn(_rigs, bare);
            }
        }
        var rig = _rigs[person.Look.Rig];
        // drawn at the size of the rig, so that hands and feet are where the vehicle has them
        var size = rig.Scale * RideSeats.ScaleOf(seat);
        var range = rig.Rides[seat];
        var row = range.First;
        if (range.Frames > 1) row += (int)(Mathf.PosMod(ride.Spin * 0.5f, Mathf.Tau) / Mathf.Tau * range.Frames) % range.Frames;
        var (sin, cos) = MathF.SinCos((float)(Math.PI / 2) - ride.Heading);
        var level = distance < Near ? 0 : distance < Middle ? 1 : 2;
        var look = person.Look;
        person.Nose = ride.Nose;
        Emit(person, level, ride.At, sin, cos, size, size, row * 4096f, 0, 0, look.Skin * 128 + (int)look.Cover * 32 + look.Hair + (32 + (cab ? OverTheShoulder(ride) : 0)) * 2048 + (int)look.Face * 2097152);
        if (level < 2 && RideSeats.Helmet(seat)) Helmet(rig, row, new Transform3D(new Basis(new Vector3(cos * size, 0, -sin * size), new Vector3(0, size, 0), new Vector3(sin * size, 0, cos * size)), ride.At), who.Police);
    }

    // somebody driving a farm machine looks back at the implement now and then; in steps of the head turn of Look
    private static int OverTheShoulder(in Rider ride)
    {
        if (!ride.Model.StartsWith("trekker", StringComparison.Ordinal) && ride.Model is not ("maaidorser" or "bietenrooier")) return 0;
        var swing = Math.Sin(Engine.GetProcessFrames() / 60.0 * 0.7 + (uint)ride.Who.Seed % 63 / 10.0);
        return (int)Math.Round(Math.Clamp((swing - 0.65) * 4, 0, 1) * 31);
    }

    private static PersonStyle Helmeted(PersonStyle style, int seat) => RideSeats.Helmet(seat) ? style.UnderHelmet() : style;

    private const long PassengerIds = 1L << 45;
    private MultiMeshInstance3D? _crates;
    private int _crateCount;

    // a crate on the luggage rack, seen from up close only
    private void Crate(in Rider ride, Vector3 eye)
    {
        if ((ride.At - eye).LengthSquared() > Middle * Middle) return;
        if (_crates is null)
        {
            var mesh = new BoxMesh { Size = new Vector3(0.36f, 0.24f, 0.42f), Material = new StandardMaterial3D { AlbedoColor = new Color(0.23f, 0.54f, 0.38f), Roughness = 0.8f } };
            _crates = new MultiMeshInstance3D
            {
                Multimesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = MostHelmets, VisibleInstanceCount = 0 },
                CustomAabb = Everywhere,
            };
            AddChild(_crates);
        }
        if (_crateCount == MostHelmets) return;
        var turn = new Basis(Vector3.Up, (float)(Math.PI / 2) - ride.Heading);
        _crates.Multimesh.SetInstanceTransform(_crateCount++, new Transform3D(turn, ride.At + turn * new Vector3(0, 0.88f, -0.62f)));
    }

    private void Helmet(CharacterRig rig, int row, Transform3D figure, bool police)
    {
        if (_helmets is null)
        {
            // a dome a little wider than a head, cut off above the eyes
            var mesh = new SphereMesh
            {
                Radius = 0.162f, Height = 0.162f, IsHemisphere = true, RadialSegments = 14, Rings = 5,
                Material = new StandardMaterial3D { VertexColorUseAsAlbedo = true, Roughness = 0.35f, CullMode = BaseMaterial3D.CullModeEnum.Disabled },
            };
            _helmets = new MultiMeshInstance3D
            {
                Multimesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = mesh, InstanceCount = MostHelmets, VisibleInstanceCount = 0 },
                CustomAabb = Everywhere,
            };
            AddChild(_helmets);
        }
        if (_helmetCount == MostHelmets) return;
        var bone = Array.IndexOf(rig.BoneNames, "Head");
        var shape = rig.Heads.Values.First();
        var turned = rig.Pose(row, bone) * rig.Pose(0, bone).AffineInverse();
        var middle = turned * new Vector3(shape.Box.GetCenter().X, shape.Eyes.Y + 0.022f, shape.Box.GetCenter().Z);
        _helmets.Multimesh.SetInstanceTransform(_helmetCount, figure * new Transform3D(turned.Basis.Orthonormalized(), middle));
        _helmets.Multimesh.SetInstanceColor(_helmetCount++, police ? new Color(0.9f, 0.9f, 0.88f) : new Color(0.09f, 0.09f, 0.1f));
    }

    // outfits that were tried on and taken off again
    private void Prune()
    {
        foreach (var (key, batch) in _outfits.Where(o => o.Value.Count == 0).ToList())
        {
            batch.Node!.QueueFree();
            _outfits.Remove(key);
        }
    }

    /// <summary>One step of this person's state machine, from what is known of them.</summary>
    private AnimParams Animate(Person person, CharacterRig rig, WorldPos at, float delta)
    {
        var action = person.Action;
        var cue = person.Player ? _cues.GetValueOrDefault((int)person.Id) : null;
        if (cue is not null)
        {
            if (cue.Down) action = CharacterAction.Down;
            else if (action == CharacterAction.Move && (cue.Posture & Posture.Crouch) != 0) action = CharacterAction.Crouch;
            else if (action == CharacterAction.Move && (cue.Posture & Posture.Wave) != 0) action = CharacterAction.Wave;
            else if (action == CharacterAction.Move && (cue.Posture & Posture.Sit) != 0) action = CharacterAction.Sit;
        }

        var p = new AnimParams
        {
            Speed = (float)person.Speed / person.Look.Scale,
            Crouch = action == CharacterAction.Crouch,
            Seated = action is CharacterAction.Sit or CharacterAction.SitTalk or CharacterAction.Passenger or CharacterAction.SitGround or CharacterAction.SitRollator,
            Talk = action is CharacterAction.Talk or CharacterAction.SitTalk,
            Knocked = action == CharacterAction.Down,
            Vehicle = action == CharacterAction.Drive ? VehicleSeat.Car : VehicleSeat.None,
        };
        if (delta > 0)
        {
            person.Turn = (float)(Math.IEEERemainder(person.Heading - person.LastHeading, Math.Tau) / delta);
            person.LastHeading = person.Heading;
        }
        p.Turn = person.Fresh ? 0 : person.Turn;

        // players jump and swim: both follow from where they are
        if (person.Player && Surface is not null && delta > 0 && !p.Seated && p.Vehicle == VehicleSeat.None)
        {
            var (ground, water) = Surface(at);
            // more than a jump above the ground is an upper floor, not the air
            var airborne = at.Height - ground is > 0.08 and < 2 && !water;
            var rise = person.Fresh ? 0 : (at.Height - person.Height) / delta;
            person.VerticalSpeed = rise;
            p.VerticalSpeed = (float)rise;
            p.Jump = airborne && !person.Airborne && rise > 1;
            p.Airborne = airborne && !p.Jump;
            p.Water = water && at.Height - ground < 0.5;
            person.Airborne = airborne;
            person.Height = at.Height;
        }

        if (person.Floating) p.Water = true;

        if (action == CharacterAction.Wave) p.Emote = person.Speed < 0.3;
        if (action == CharacterAction.Interact && (person.Interacting += delta) < 0.9f) p.Interact = InteractKind.Open;
        else if (action != CharacterAction.Interact) person.Interacting = 0;
        if (cue is not null)
        {
            // only the press counts: the hand goes to the door or the thing once
            var used = (cue.Posture & Posture.Use) != 0;
            person.Using = !used ? 0 : person.Using + delta;
            if (used && person.Using < 0.9f) p.Interact = InteractKind.Open;
            if (cue.PickingUp > 0)
            {
                cue.PickingUp -= delta;
                p.Interact = InteractKind.PickUp;
            }
        }

        if (person.Fresh)
        {
            // who appears sitting, lying or driving did not just sit down, fall or get in
            if (p.Knocked) person.Anim.Force(AnimState.Knockdown);
            else if (p.Seated) person.Anim.Force(AnimState.Sit);
            else if (p.Vehicle != VehicleSeat.None) person.Anim.Force(AnimState.Drive);
            person.Fresh = false;
        }
        person.Anim.Step(p, delta, rig.Times);
        // one swing per kick, over the whole body
        if (action == CharacterAction.Kick && !person.Anim.Striking) person.Anim.Strike(Gde.Anim.Clip.Kick, 0.5f);

        var upper = action switch
        {
            CharacterAction.Phone => UpperAction.Phone,
            CharacterAction.Drink => UpperAction.Drink,
            CharacterAction.Eat => UpperAction.Eat,
            CharacterAction.Photo => UpperAction.Photo,
            CharacterAction.Clap => UpperAction.Clap,
            CharacterAction.HandsUp => UpperAction.HandsUp,
            CharacterAction.Read => UpperAction.Read,
            CharacterAction.Talk => UpperAction.Talk,
            CharacterAction.Wave => UpperAction.Wave,
            _ => person.Doing,
        };
        if (cue is { Meal: > 0 } && action is CharacterAction.Move or CharacterAction.Sit or CharacterAction.SitGround)
        {
            cue.Meal -= delta;
            upper = cue.Food;
        }
        // an elderly passer-by with a stick or a rollator has that before anything else in their hands
        if (upper == UpperAction.None && action == CharacterAction.Move && person.Age == AgeGroup.Elderly
            && person.Company is not (null or Gde.Anim.Company.Sitting))
            upper = Habits.AidOf(person.Seed);
        // one hand holds the umbrella up
        if (UmbrellaUp(person) && action is CharacterAction.Move or CharacterAction.Talk or CharacterAction.LookAround) upper = UpperAction.Umbrella;
        if (upper == UpperAction.None && person.Company is { } company && action is CharacterAction.Move or CharacterAction.Sit or CharacterAction.SitGround)
            upper = Habits.Of(person.Seed, Hour, company);
        // a lease: it runs out by itself when the reason is gone
        if (upper != UpperAction.None) person.Anim.Request(upper, 0.15f);

        // dancing and sitting with the hands on the lap are not states of the machine: a clip that fades over it
        var clip = action switch
        {
            CharacterAction.Dance => Gde.Anim.Clip.Dance,
            CharacterAction.Passenger or CharacterAction.SitRollator => Gde.Anim.Clip.Passenger,
            CharacterAction.ReadProne => Gde.Anim.Clip.ReadProne,
            CharacterAction.SitGround => (person.Id & 1) == 0 ? Gde.Anim.Clip.GroundLean : Gde.Anim.Clip.GroundHug,
            _ => (Gde.Anim.Clip?)null,
        };
        if (clip is { } wanted) person.OverrideClip = wanted;
        // somebody who appears on the grass was not on a chair a moment before
        if (delta == 0 && action is CharacterAction.SitGround or CharacterAction.SitRollator) person.Override = 1;
        person.Override = Mathf.MoveToward(person.Override, clip is null ? 0 : 1, delta * 4);
        return p;
    }

    /// <summary>The three heaviest clips of the body and the upper layer, as rows of the pose texture.</summary>
    private static PoseMix Mixed(Person person, CharacterRig rig, in AnimParams p)
    {
        Span<ClipSample> samples = stackalloc ClipSample[Animator.MaxSamples + 1];
        var count = person.Anim.Sample(samples[..Animator.MaxSamples], p, rig.Times);
        if (person.Override > 0)
        {
            for (var i = 0; i < count; i++) samples[i] = samples[i] with { Weight = samples[i].Weight * (1 - person.Override) };
            var seconds = rig.Times.Seconds[(int)person.OverrideClip];
            samples[count++] = new ClipSample(person.OverrideClip, person.Time / seconds % 1, person.Override);
        }
        var all = samples[..count];
        for (var i = 0; i < Math.Min(3, count); i++)
            for (var j = i + 1; j < count; j++)
                if (all[j].Weight > all[i].Weight) (all[i], all[j]) = (all[j], all[i]);
        var total = 0f;
        for (var i = 0; i < Math.Min(3, count); i++) total += all[i].Weight;

        var mix = new PoseMix { Row0 = count > 0 ? Row(rig, all[0]) : 0 };
        if (count > 1) (mix.Row1, mix.Weight1) = (Row(rig, all[1]), all[1].Weight / total);
        if (count > 2) (mix.Row2, mix.Weight2) = (Row(rig, all[2]), all[2].Weight / total);
        var upper = person.Anim.SampleUpper(rig.Times);
        if (upper.Weight > 0) (mix.UpperRow, mix.UpperWeight) = (Row(rig, upper), upper.Weight);
        return mix;
    }

    private static int Row(CharacterRig rig, in ClipSample sample)
    {
        var range = rig.Clips[(int)sample.Clip];
        return range.First + (int)(Math.Clamp(sample.Phase, 0, 0.9999f) * (range.Frames - 1));
    }

    /// <summary>Starts, moves or ends the ragdoll of who is down; true while it owns the figure.</summary>
    private bool Fall(Person person, WorldPos at, bool near, float delta)
    {
        var down = person.Action == CharacterAction.Down || (person.Player && _cues.GetValueOrDefault((int)person.Id) is { Down: true });
        if (person.Body is not { } body)
        {
            // only who is seen falling: somebody already lying plays the last frame of the falling clip
            if (!down || !near || Surface is null || person.Anim.State != AnimState.Knockdown || person.Anim.Time > 0.05f) return false;
            body = _ragdolls.Start(person.Look.Rig, person.Mix, at, person.Heading, person.Look.Scale * person.Look.Width, person.Look.Scale, _upperMask, _hips);
            if (body is null) return false;
            person.Body = body;
            var blow = person.BlowAge < 0.5f ? person.Blow.Normalized() : Vector2.Zero;
            var speed = person.BlowKind switch { RagdollKind.Hit => 5f, RagdollKind.Blast => 6f, RagdollKind.Collapse => 0f, _ => 2.5f };
            // without a blow the legs carry on in the direction they went
            var carry = blow == Vector2.Zero ? Vector2.FromAngle((float)person.Heading) * (float)person.Speed : blow * speed;
            body.Ragdoll.Push(new System.Numerics.Vector3(carry.X, person.BlowKind is RagdollKind.Blast or RagdollKind.Hit ? 2 : 0, carry.Y),
                person.BlowAge < 0.5f ? person.BlowKind : RagdollKind.Collapse, ((person.Id * 0.754877f) % 1f - 0.5f) * 0.8f);
        }

        var (height, _) = Surface!(at);
        body.Down += delta;
        if (down)
        {
            if (body.Ragdoll.Rising) return Stand(person, body);
            Advance(body, delta);
        }
        else
        {
            if (!body.Ragdoll.Rising) body.Ragdoll.BeginGetUp((float)(height - body.Anchor.Height));
            if (body.Ragdoll.StepGetUp(delta)) return Stand(person, body);
        }
        _ragdolls.Write(body);
        return true;
    }

    // on its own: inside Fall the closure would be made for every person of every frame
    private void Advance(CharacterRagdolls.Body body, float delta) => body.Ragdoll.Advance(delta, (x, z) =>
    {
        var (ground, water) = Surface!(new WorldPos(body.Anchor.X + x, body.Anchor.Y + z, body.Anchor.Height));
        return ((float)(ground - body.Anchor.Height), water);
    });

    private bool Stand(Person person, CharacterRagdolls.Body body)
    {
        _ragdolls.Release(body);
        person.Body = null;
        person.Anim.Force(person.Action == CharacterAction.Down ? AnimState.Knockdown : AnimState.Idle);
        return false;
    }

    // one delegate for everybody: a closure per near walker per frame fills the heap
    private Func<Vector3, float>? _lift;
    private Basis _liftTurned;
    private WorldPos _liftAt;
    private float _liftTall;

    private float Lift(Vector3 foot)
    {
        var offset = _liftTurned * foot;
        var there = Surface!(new WorldPos(_liftAt.X + offset.X, _liftAt.Y + offset.Z, _liftAt.Height));
        return there.Water ? 0 : (float)(there.Ground - _liftAt.Height) / _liftTall;
    }

    private void Add(Person person, float blend, double originX, double originY, Vector3 eye, Vector3 forward, double delta)
    {
        var world = new WorldPos(
            person.Previous.X + (person.Position.X - person.Previous.X) * blend,
            person.Previous.Y + (person.Position.Y - person.Previous.Y) * blend,
            person.Previous.Height + (person.Position.Height - person.Previous.Height) * blend);
        var at = new Vector3((float)(world.X - originX), (float)world.Height, (float)(world.Y - originY));
        if (_dressed.Count > 0) Kit(person);
        var rig = _rigs[person.Look.Rig];
        var step = (float)Math.Min(delta, 0.1);
        person.Time += step;
        person.BlowAge += step;
        var p = Animate(person, rig, world, step);

        var to = at - eye;
        var distance = to.Length();
        // far behind the camera only the shadow would be left; who is behind the wheel is shown by the vehicle
        if (distance > Far || (distance > Near && to.Dot(forward) < 0) || person.Limbs is null && person.Anim.State is AnimState.Drive or AnimState.Ride)
        {
            if (person.Body is { } unseen) Stand(person, unseen);
            return;
        }
        var level = distance < Near ? 0 : distance < Middle ? 1 : 2;
        if (level == 0 && p.Speed > 0.6 && !p.Seated && !p.Knocked && !p.Airborne && (person.UntilStep -= step) <= 0)
        {
            person.UntilStep = p.Speed > 3 ? 0.3f : 0.48f;
            Stepped?.Invoke(world, p.Speed);
        }

        person.Mix = Mixed(person, rig, p);
        // far away one clip is all anyone can see
        if (level == 2) person.Mix = new PoseMix { Row0 = person.Mix.Row0 };

        var heading = person.PreviousHeading + Math.IEEERemainder(person.Heading - person.PreviousHeading, Math.Tau) * blend;
        var lying = Fall(person, world, level < 2, step);
        if (lying)
        {
            var body = person.Body!;
            heading = body.Heading;
            at = new Vector3((float)(body.Anchor.X - originX), (float)body.Anchor.Height, (float)(body.Anchor.Y - originY));
            person.Mix = new PoseMix { Row0 = PoseMix.Live + body.Slot };
        }
        var (sin, cos) = MathF.SinCos((float)(Math.PI / 2 - heading));
        var look = person.Look;
        var shrink = person.Player ? 1 : WalkerScale;
        float wide = look.Scale * look.Width * shrink, high = look.Scale * shrink;
        var posed = false;
        if (!lying && level < 2 && person.Limbs is { } limbs)
        {
            // as large as the clips draw them outside, as the vehicle draws them once seated
            var seatedSize = rig.Scale * RideSeats.ScaleOf(RideSeats.Wheel);
            (wide, high) = (Mathf.Lerp(wide, seatedSize, (float)limbs.Cab), Mathf.Lerp(high, seatedSize, (float)limbs.Cab));
            var turned = new Basis(new Vector3(cos * wide, 0, -sin * wide), new Vector3(0, high, 0), new Vector3(sin * wide, 0, cos * wide));
            var row = Posed(person, rig, new Transform3D(turned, at), originX, originY);
            if (row >= 0)
            {
                person.Mix = new PoseMix { Row0 = PoseMix.Live + row };
                (posed, person.Lean) = (true, 0);
            }
        }
        // close by, Godot mixes the clips and puts the feet on the ground
        if (!lying && !posed && level == 0 && distance < NearBodies.Range && person.Anim.State != AnimState.Swim)
        {
            var tall = look.Scale * (person.Player ? 1 : WalkerScale);
            var turned = new Basis(Vector3.Up, (float)(Math.PI / 2 - heading)).Scaled(new Vector3(tall * look.Width, tall, tall * look.Width));
            if (step > 0)
            {
                double movedX = at.X - person.LeanX, movedZ = at.Z - person.LeanZ;
                var pace = Math.Min(8, Math.Sqrt(movedX * movedX + movedZ * movedZ) / step);
                var bend = Math.Clamp(Math.IEEERemainder(heading - person.LeanHeading, Math.Tau) / step * pace * 0.015, -0.14, 0.14);
                person.Lean += (bend - person.Lean) * Math.Min(1, step * 6);
                (person.LeanHeading, person.LeanX, person.LeanZ) = (heading, at.X, at.Z);
                if (p.Seated || lying) person.Lean = 0;
            }
            Func<Vector3, float>? lift = null;
            if (Surface is { } surface && !p.Seated && !p.Knocked && !p.Airborne && !p.Jump && Math.Abs(world.Height - surface(world).Ground) < 0.3)
            {
                (_liftTurned, _liftAt, _liftTall) = (turned, world, tall);
                lift = _lift ??= Lift;
            }
            var row = _near.Pose(person.Id * 2 + (person.Player ? 1 : 0), look.Rig, person.Mix, lift, step);
            if (row >= 0)
            {
                person.Mix = new PoseMix { Row0 = PoseMix.Live + row };
                _ragdolls.Changed(look.Rig);
            }
        }
        // the swimming clips are measured at the origin: under way the body rides higher than treading water
        if (person.Anim.State == AnimState.Swim) at.Y += p.Speed > 0.4f ? 0.22f : 0;

        var gaze = lying || posed ? 0 : Look(person, world, heading, level, step);
        var face = person.Felt ?? look.Face;
        var jaw = 0;
        if (level == 0 && p.Talk && !lying)
            jaw = (int)Math.Round(7 * Math.Max(0, Math.Sin(person.Time * 11) * 0.6 + Math.Sin(person.Time * 4.3) * 0.4));
        // somebody startled has their mouth open
        if (face == Expression.Surprised) jaw = Math.Max(jaw, 5);
        var mix = person.Mix;
        var extra = (look.Skin * 128 + (int)look.Cover * 32 + look.Hair)
            + Math.Clamp((int)Math.Round(gaze * 26) + 32, 0, 63) * 2048 + jaw * 131072
            + (person.Age == AgeGroup.Elderly && !lying && !p.Seated && !p.Knocked ? 1048576 : 0) + (int)face * 2097152;
        static int Byte(float share) => Math.Clamp((int)(share * 255 + 0.5f), 0, 255);
        float rows0 = mix.Row0 * 4096 + mix.Row1, rows1 = mix.Row2 * 4096 + mix.UpperRow;
        float shares = Byte(mix.Weight1) * 65536 + Math.Min(Byte(mix.Weight2), 255 - Byte(mix.Weight1)) * 256 + Byte(mix.UpperWeight);

        person.Drawn = _draws;
        if (Audit.AuditProbe.Movers is { } movers && level < 2 && !lying && person.Body is null && !person.Floating && !person.Airborne
            && person.Anim.State is AnimState.Idle or AnimState.Locomotion)
        {
            var bones = _rigs[look.Rig];
            var feet = new float[6];
            for (var k = 0; k < 2; k++)
            {
                var bone = Array.IndexOf(bones.BoneNames, k == 0 ? "FootL" : "FootR");
                if (bone < 0) continue;
                var foot = mix.Bone(bones, _ragdolls.Rows[look.Rig], bone, _upperMask, _hips) * bones.BindPositions[bone];
                (feet[k * 3], feet[k * 3 + 1], feet[k * 3 + 2]) = (foot.X, foot.Y, foot.Z);
            }
            movers.Add(new(("people" + GetHashCode(), person.Id), "persoon", person.Position.X, person.Position.Y, person.Position.Height, feet));
        }
        Emit(person, level, at, sin, cos, wide, high, rows0, rows1, shares, extra);

        var instance = person.Placed = new Transform3D(new Basis(new Vector3(cos * wide, 0, -sin * wide), new Vector3(0, high, 0), new Vector3(sin * wide, 0, cos * wide)), at);
        var live = _ragdolls.Rows[look.Rig];
        if (UmbrellaUp(person) && !lying && person.Anim.State != AnimState.Swim) HoldUmbrella(person, rig, instance, live);
        else if (level < 2 && !lying) Hold(person, rig, instance, live);
    }

    private int _draws;

    /// <summary>
    /// The people the last <see cref="Draw"/> showed, for the audit: where they are and how far the line from hips to
    /// head leans from upright, as drawn. Upright: standing or walking, so a lean is a fault. Grounded: feet on the floor.
    /// </summary>
    public IEnumerable<(long Id, WorldPos Position, double Tilt, bool Upright, bool Grounded)> OnScreen()
    {
        foreach (var person in _walkers.Values.Concat(_shown.Values))
        {
            if (person.Drawn != _draws) continue;
            var rig = _rigs[person.Look.Rig];
            int head = Array.IndexOf(rig.BoneNames, "Head"), hips = Array.IndexOf(rig.BoneNames, "Hips");
            var live = _ragdolls.Rows[person.Look.Rig];
            Vector3 At(int bone) => person.Mix.Bone(rig, live, bone, _upperMask, _hips) * rig.BindPositions[bone];
            var spine = At(head) - At(hips);
            var tilt = spine.LengthSquared() < 1e-6f ? 0 : (new Basis(Vector3.Back, (float)person.Lean) * spine).AngleTo(Vector3.Up);
            var onFeet = person.Body is null && !person.Floating && !person.Airborne && person.Anim.State is AnimState.Idle or AnimState.Locomotion;
            var upright = onFeet && person.Speed < 2.5 && person.Action is CharacterAction.Move or CharacterAction.Talk or CharacterAction.LookAround or CharacterAction.Phone or CharacterAction.Wave;
            yield return (person.Id, person.Position, tilt, upright && person.Age != AgeGroup.Elderly, onFeet);
        }
    }

    private void Emit(Person person, int level, Vector3 at, float sin, float cos, float wide, float high, float rows0, float rows1, float shares, int extra)
    {
        var look = person.Look;
        var batch = Dressed(person.Outfit, level);
        if ((batch.Count + 1) * Stride > batch.Buffer.Length) Grow(batch);
        var b = batch.Buffer.AsSpan(batch.Count++ * Stride, Stride);
        // into the bend: a roll round the way the figure faces
        var (tip, up) = MathF.SinCos((float)person.Lean);
        b[0] = cos * up * wide; b[1] = -cos * tip * high; b[2] = sin * wide; b[3] = at.X;
        b[4] = tip * wide; b[5] = up * high; b[6] = 0; b[7] = at.Y;
        b[8] = -sin * up * wide; b[9] = sin * tip * high; b[10] = cos * wide; b[11] = at.Z;
        if (person.Nose != 0)
        {
            // about the line through both wheels: back with the head, up with the knees
            var (rise, flat) = MathF.SinCos(person.Nose);
            for (var row = 0; row < 12; row += 4)
            {
                float y = b[row + 1] / high, z = b[row + 2] / wide;
                (b[row + 1], b[row + 2]) = ((y * flat - z * rise) * high, (z * flat + y * rise) * wide);
            }
        }
        // the colours are in the mesh; only a shirt pattern travels with the instance
        var shirt = _dressed.Count > 0 && _dressed.TryGetValue(person.Id, out var kit) && kit.Shirt.A > 1.5f ? kit.Shirt : new Color(0, 0, 0, 0);
        if (_data is not null)
        {
            var slot = _data.Add(rows0, rows1, shares, extra, shirt);
            // whole numbers a half float still holds exactly
            b[12] = b[13] = b[14] = b[15] = 1;
            (b[16], b[17], b[18], b[19]) = (slot % 2048, slot / 2048, 0, 0);
            return;
        }
        b[12] = shirt.R; b[13] = shirt.G; b[14] = shirt.B; b[15] = shirt.A;
        b[16] = rows0; b[17] = rows1; b[18] = shares; b[19] = extra;
    }

    // OpenGL keeps the colour and the custom data of a multimesh as half floats, which cannot hold the pose rows: there
    // they travel in a texture and the instance only says which two texels are its own (character.gdshader)
    private readonly InstanceTexture? _data = Instancing.Colours ? new InstanceTexture() : null;

    private Batch Dressed(Outfit outfit, int level)
    {
        var key = (outfit.Key, level);
        if (_outfits.TryGetValue(key, out var batch)) return batch;
        if (!FigureMeshes.TryGetValue((outfit.Rig, outfit.Key, level), out var mesh))
        {
            if (FigureMeshes.Count > MeshCache) FigureMeshes.Clear();
            if (!Prepared.TryRemove(key, out var ready)) ready = Assemble(_rigs, outfit, level);
            var figure = ready.Mesh;
            FigureMeshes[(outfit.Rig, outfit.Key, level)] = mesh = ArrayMeshOf(
                [.. Enumerable.Range(0, figure.Positions.Length / 3).Select(i => new Vector3(figure.Positions[i * 3], figure.Positions[i * 3 + 1], figure.Positions[i * 3 + 2]))],
                figure.Bones, figure.Weights, figure.Colors, figure.Indices);
        }
        return _outfits[key] = NewBatch(mesh, _materials[outfit.Rig], level);
    }

    private static FigureMesh Flat(PartMesh data)
    {
        var positions = new float[data.Positions.Length * 3];
        for (var i = 0; i < data.Positions.Length; i++)
            (positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]) = (data.Positions[i].X, data.Positions[i].Y, data.Positions[i].Z);
        return new FigureMesh(positions, data.Bones, data.Weights, data.Colors, data.Indices);
    }

    /// <summary>How far the nearest open umbrella is from here, for its sound.</summary>
    public double UmbrellaNear(WorldPos at)
    {
        var best = Gde.Game.Audio.RainScene.Far;
        foreach (var person in _walkers.Values)
            if (UmbrellaUp(person)) best = Math.Min(best, person.Position.DistanceTo(at));
        return best;
    }

    private bool UmbrellaUp(Person person) => (person.Gear & Gear.Umbrella) != 0 && Rain > WeatherDress.Raining && person.Role is null or RoleOutfits.Supporter;

    private void HoldUmbrella(Person person, CharacterRig rig, Transform3D instance, float[] live)
    {
        int wrist = Array.IndexOf(rig.BoneNames, "WristR"), head = Array.IndexOf(rig.BoneNames, "Head");
        Vector3 At(int bone) => person.Mix.Bone(rig, live, bone, _upperMask, _hips) * rig.BindPositions[bone];
        var hand = At(wrist);
        // above the head, a little to the side of the hand that holds it
        var top = At(head);
        top = new Vector3(top.X * 0.7f + hand.X * 0.3f, top.Y + 0.42f, top.Z * 0.7f + hand.Z * 0.3f);
        _umbrellas.Add(instance * hand, instance * top, person.Look.Scale, person.Seed);
    }

    private void Hold(Person person, CharacterRig rig, Transform3D instance, float[] live)
    {
        // the rollator somebody rests on stands turned round, with its seat under them
        if (person.Action == CharacterAction.SitRollator)
        {
            _items.Add(UpperAction.Rollator, instance * new Vector3(0, 0, HandItems.SeatAhead), instance.Basis * new Basis(Vector3.Up, Mathf.Pi));
            return;
        }
        var action = person.Anim.Upper;
        if (action == UpperAction.None || person.Bare && action == person.Doing || person.Anim.UpperWeight < 0.5f || !AnimTable.Allows(action, person.Anim.State)) return;
        var side = person.Anim.LeftHanded && action is UpperAction.Phone or UpperAction.Drink or UpperAction.Eat or UpperAction.Bag ? "L" : "R";
        int wrist = Array.IndexOf(rig.BoneNames, "Wrist" + side), elbow = Array.IndexOf(rig.BoneNames, "LowerArm" + side);
        Vector3 At(int bone) => person.Mix.Bone(rig, live, bone, _upperMask, _hips) * rig.BindPositions[bone];
        var hand = At(wrist);
        var palm = hand + (hand - At(elbow)).Normalized() * 0.075f;
        // a rollator stands on its own wheels in front of the walker, the other things are held at the palm
        _items.Add(action, action == UpperAction.Rollator ? instance.Origin : instance * palm, instance.Basis);
    }

    /// <summary>A glance at a player close by (gait.js glanceAt), or looking around.</summary>
    private float Look(Person person, WorldPos at, double heading, int level, float delta)
    {
        var target = 0.0;
        if (person.Watch is { } watched) target = watched;
        else if (level == 0 && !person.Player)
        {
            if (person.Action == CharacterAction.LookAround) target = Math.Sin(person.Time * 0.7) * 0.9;
            else
                foreach (var player in _shown.Values)
                {
                    double dx = player.Position.X - at.X, dy = player.Position.Y - at.Y;
                    if (dx * dx + dy * dy > 16) continue;
                    // positive is to the right; heading runs from east towards +y, which is clockwise seen from above
                    var turn = Math.IEEERemainder(Math.Atan2(dy, dx) - heading, Math.Tau);
                    if (Math.Abs(turn) < 1.9) target = Math.Clamp(turn, -1.2, 1.2);
                    break;
                }
        }
        person.Gaze += ((float)target - person.Gaze) * Math.Min(1, delta * 6);
        return person.Gaze;
    }

    private static void Grow(Batch batch)
    {
        var capacity = Math.Max(8, batch.Buffer.Length / Stride * 2);
        Array.Resize(ref batch.Buffer, capacity * Stride);
        batch.Mesh.InstanceCount = capacity;
    }
}
