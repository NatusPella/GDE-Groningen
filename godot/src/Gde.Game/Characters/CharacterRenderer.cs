using Gde.Core;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Characters;

/// <summary>What a person is doing; picks the animation.</summary>
public enum CharacterAction : byte { Move, Sit, SitTalk, Talk, Wave, Crouch, Down, Dance }

/// <summary>
/// Draws all people: skinning on the GPU from a pose texture, one multimesh per body part and level of detail.
/// Walkers arrive once per simulation tick (<see cref="Feed"/> or <see cref="Begin"/>/<see cref="Set"/>) and are
/// smoothed between ticks; player characters arrive every frame (<see cref="Show"/>). Then <see cref="Draw"/> once
/// per frame. Presentation only: nothing here goes over the network, every client derives the same look from the seed.
/// </summary>
public partial class CharacterRenderer : Node3D
{
    private const float Near = 15, Middle = 45, Far = 170, Blend = 0.25f;
    private const int Stride = 20;
    private static readonly Aabb Everywhere = new(new Vector3(-5000, -20, -5000), new Vector3(10000, 200, 10000));

    private sealed class Batch
    {
        public required MultiMesh Mesh;
        public float[] Buffer = [];
        public int Count;
    }

    private sealed class Person
    {
        public long Id;
        public CharacterLook Look;
        public string Style = "";
        public CharacterExtras? Extras;
        public int Seed = int.MinValue;
        public AgeGroup Age;
        public WorldPos Position, Previous;
        public double Heading, PreviousHeading, Speed, Time, FromTime;
        public CharacterAction Action;
        public CharacterClip Clip = CharacterClip.Idle, From;
        public float Fade;
        public int Seen;
    }

    private CharacterRig[] _rigs = [];
    // rig, slot, part, level
    private Batch[][][][] _batches = [];
    private readonly Dictionary<long, Person> _walkers = [], _shown = [];
    private Material[] _materials = [];
    // the rigs and part meshes are baked once and shared by every renderer
    private static readonly Dictionary<string, CharacterRig[]> Baked = [];
    private static readonly Dictionary<PartMesh, ArrayMesh> Meshes = new(ReferenceEqualityComparer.Instance);
    private static Gde.Wardrobe.WardrobeCatalog? _wardrobe;
    private readonly List<long> _gone = [];
    private int _tick;

    /// <summary>Height of the seat above the feet when sitting, for a look: put a sitter this far below the seat.</summary>
    public float SeatContact(int seed, AgeGroup age = AgeGroup.Adult)
    {
        var look = CharacterLook.From(_rigs, seed, age);
        return _rigs[look.Rig].SeatContact * look.Scale;
    }

    /// <summary>Loads the rigs from game/models/mensen (outside the Godot project; nothing is copied).</summary>
    public static CharacterRenderer Create(string? modelDirectory = null)
    {
        var directory = modelDirectory ?? GamePaths.Asset("models", "mensen");
        if (!Baked.TryGetValue(directory, out var rigs)) Baked[directory] = rigs = [CharacterRig.Load(directory, "man"), CharacterRig.Load(directory, "vrouw")];
        _wardrobe ??= Gde.Wardrobe.WardrobeCatalog.Load(GamePaths.DataSource("wardrobe"));
        var renderer = new CharacterRenderer { _rigs = rigs };
        renderer.Build();
        return renderer;
    }

    private void Build()
    {
        var shader = GD.Load<Shader>("res://Characters/character.gdshader");
        _batches = new Batch[_rigs.Length][][][];
        _materials = new Material[_rigs.Length];
        for (var r = 0; r < _rigs.Length; r++)
        {
            var rig = _rigs[r];
            var bytes = new byte[rig.Poses.Length * sizeof(float)];
            System.Buffer.BlockCopy(rig.Poses, 0, bytes, 0, bytes.Length);
            var texture = ImageTexture.CreateFromImage(Image.CreateFromData(rig.BoneCount * CharacterRig.TexelsPerBone, rig.PoseRows, false, Image.Format.Rgbaf, bytes));
            var material = new ShaderMaterial { Shader = shader };
            material.SetShaderParameter("poses", texture);
            material.SetShaderParameter("skin_tones", CharacterLook.SkinPalette(_wardrobe).Select(c => new Vector3(c.R, c.G, c.B)).ToArray());
            material.SetShaderParameter("hair_colors", CharacterLook.HairPalette(_wardrobe).Select(c => new Vector3(c.R, c.G, c.B)).ToArray());
            _materials[r] = material;
            // a batch is made when the first person wears that part
            _batches[r] = rig.Slots.Select(parts => parts.Select(part => new Batch[part.Levels.Length]).ToArray()).ToArray();
        }
    }

    private static ArrayMesh PartArrayMesh(PartMesh data)
    {
        if (Meshes.TryGetValue(data, out var known)) return known;
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = data.Positions;
        arrays[(int)Mesh.ArrayType.Custom0] = data.Bones;
        arrays[(int)Mesh.ArrayType.Custom1] = data.Weights;
        arrays[(int)Mesh.ArrayType.Custom2] = data.Colors;
        arrays[(int)Mesh.ArrayType.Index] = data.Indices;
        var format = (Mesh.ArrayFormat)(((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift)
            | ((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom1Shift)
            | ((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom2Shift));
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays, flags: format);
        return Meshes[data] = mesh;
    }

    private Batch NewBatch(PartMesh data, Material material, int level)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = true, Mesh = PartArrayMesh(data) };
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = multi,
            MaterialOverride = material,
            CustomAabb = Everywhere,
            CastShadow = level == CharacterRig.Levels - 1 ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On,
        });
        return new Batch { Mesh = multi };
    }

    private readonly Dictionary<long, (Color Shirt, Color Trousers)> _dressed = [];

    /// <summary>Gives a walker fixed clothes (a team kit) instead of those of their look.</summary>
    public void Dress(long id, Color shirt, Color trousers) => _dressed[id] = (shirt, trousers);

    /// <summary>Starts a simulation tick: walkers that are not set again disappear.</summary>
    public void Begin() => _tick++;

    /// <summary>A person of this tick. Heading as the simulation has it: radians, 0 east, towards positive Y.</summary>
    public void Set(long id, WorldPos position, double heading, double speed, int seed, AgeGroup age = AgeGroup.Adult, CharacterAction action = CharacterAction.Move)
    {
        var fresh = !_walkers.TryGetValue(id, out var person);
        person ??= _walkers[id] = New(id);
        (person.Previous, person.PreviousHeading) = fresh ? (position, heading) : (person.Position, person.Heading);
        Update(person, position, heading, speed, seed, age, action);
        person.Seen = _tick;
    }

    /// <summary>All walkers of this tick, as the pedestrian system reports them.</summary>
    public void Feed(ReadOnlySpan<PedestrianView> walkers)
    {
        Begin();
        foreach (var w in walkers)
            Set(w.Id.Value, new WorldPos(w.X, w.Y), w.Heading, w.Speed, w.LookSeed, w.Age, ActionOf(w));
    }

    /// <summary>A player character, every frame, already smoothed by the caller. Stays until <see cref="Hide"/>.</summary>
    public void Show(PlayerId player, WorldPos position, double heading, double speed, int seed, CharacterAction action = CharacterAction.Move)
    {
        var person = _shown.GetValueOrDefault(player.Value) ?? (_shown[player.Value] = New(player.Value));
        (person.Previous, person.PreviousHeading) = (position, heading);
        person.Extras?.QueueFree();
        (person.Extras, person.Style) = (null, "");
        Update(person, position, heading, speed, seed, AgeGroup.Adult, action);
    }

    /// <summary>A dressed player character, every frame. Stays until <see cref="Hide"/>.</summary>
    public void Show(PlayerId player, WorldPos position, double heading, double speed, PersonStyle style, CharacterAction action = CharacterAction.Move)
    {
        var person = _shown.GetValueOrDefault(player.Value) ?? (_shown[player.Value] = New(player.Value));
        (person.Previous, person.PreviousHeading) = (position, heading);
        (person.Position, person.Heading, person.Speed, person.Action) = (position, heading, speed, action);
        if (person.Style == style.Key) return;
        (person.Style, person.Look, person.Seed) = (style.Key, CharacterLook.From(_rigs, style), int.MinValue);
        person.Extras?.QueueFree();
        AddChild(person.Extras = CharacterExtras.Build(_rigs[person.Look.Rig], style));
    }

    public void Hide(PlayerId player)
    {
        if (_shown.Remove(player.Value, out var person)) person.Extras?.QueueFree();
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
            Pose.Wave => CharacterAction.Wave,
            Pose.Talk or Pose.Gesture or Pose.Angry or Pose.Sing => CharacterAction.Talk,
            Pose.Music or Pose.Clap => CharacterAction.Dance,
            _ => CharacterAction.Move,
        },
    };

    private static Person New(long id) => new() { Id = id, Time = (id * 0.6180339887 % 1) * 8 };

    private void Update(Person person, WorldPos position, double heading, double speed, int seed, AgeGroup age, CharacterAction action)
    {
        if (person.Seed != seed || person.Age != age) (person.Look, person.Seed, person.Age) = (CharacterLook.From(_rigs, seed, age), seed, age);
        (person.Position, person.Heading, person.Speed, person.Action) = (position, heading, speed, action);
    }

    /// <summary>Call every frame. <paramref name="camera"/> in scene space, <paramref name="blend"/> between the last two ticks.</summary>
    public void Draw(float blend, double originX, double originY, Camera3D camera, double delta)
    {
        foreach (var rig in _batches)
            foreach (var slot in rig)
                foreach (var part in slot)
                    foreach (var batch in part) { if (batch is not null) batch.Count = 0; }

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
        foreach (var id in _gone) _walkers.Remove(id);
        foreach (var person in _shown.Values) Add(person, 1, originX, originY, eye, forward, delta);

        foreach (var rig in _batches)
            foreach (var slot in rig)
                foreach (var part in slot)
                    foreach (var batch in part)
                    {
                        if (batch is null) continue;
                        if (batch.Count > 0) batch.Mesh.Buffer = batch.Buffer;
                        batch.Mesh.VisibleInstanceCount = batch.Count;
                    }
    }

    private void Add(Person person, float blend, double originX, double originY, Vector3 eye, Vector3 forward, double delta)
    {
        var at = new Vector3(
            (float)(person.Previous.X + (person.Position.X - person.Previous.X) * blend - originX),
            (float)(person.Previous.Height + (person.Position.Height - person.Previous.Height) * blend),
            (float)(person.Previous.Y + (person.Position.Y - person.Previous.Y) * blend - originY));
        var rig = _rigs[person.Look.Rig];
        var (row, fromRow, share) = Animate(person, rig, delta);

        var to = at - eye;
        var distance = to.Length();
        // far behind the camera only the shadow would be left
        if (distance > Far || (distance > Near && to.Dot(forward) < 0))
        {
            if (person.Extras is not null) person.Extras.Visible = false;
            return;
        }
        var level = distance < Near ? 0 : distance < Middle ? 1 : 2;

        var heading = person.PreviousHeading + Math.IEEERemainder(person.Heading - person.PreviousHeading, Math.Tau) * blend;
        var (sin, cos) = MathF.SinCos((float)(Math.PI / 2 - heading));
        var look = person.Look;
        float wide = look.Scale * look.Width, high = look.Scale;
        for (var s = 0; s < 4; s++)
        {
            var slot = (PartSlot)s;
            var part = look.Part(slot);
            var batch = _batches[look.Rig][s][part][level] ??= NewBatch(rig.Slots[s][part].Levels[level], _materials[look.Rig], level);
            if ((batch.Count + 1) * Stride > batch.Buffer.Length) Grow(batch);
            var b = batch.Buffer.AsSpan(batch.Count++ * Stride, Stride);
            b[0] = cos * wide; b[1] = 0; b[2] = sin * wide; b[3] = at.X;
            b[4] = 0; b[5] = high; b[6] = 0; b[7] = at.Y;
            b[8] = -sin * wide; b[9] = 0; b[10] = cos * wide; b[11] = at.Z;
            var color = slot switch { PartSlot.Body => look.Shirt, PartSlot.Legs => look.Trousers, PartSlot.Feet => look.Shoes, _ => null };
            if (_dressed.Count > 0 && _dressed.TryGetValue(person.Id, out var kit))
                color = slot switch { PartSlot.Body => kit.Shirt, PartSlot.Legs => kit.Trousers, _ => color };
            b[12] = color?.R ?? 0; b[13] = color?.G ?? 0; b[14] = color?.B ?? 0; b[15] = color is null ? 0 : 1;
            b[16] = row; b[17] = fromRow; b[18] = share; b[19] = look.Skin * 128 + (int)look.Cover * 32 + look.Hair;
        }
        if (person.Extras is null) return;
        person.Extras.Visible = true;
        person.Extras.Place(new Transform3D(new Basis(new Vector3(cos * wide, 0, -sin * wide), new Vector3(0, high, 0), new Vector3(sin * wide, 0, cos * wide)), at), rig, row);
    }

    private static void Grow(Batch batch)
    {
        var capacity = Math.Max(8, batch.Buffer.Length / Stride * 2);
        Array.Resize(ref batch.Buffer, capacity * Stride);
        batch.Mesh.InstanceCount = capacity;
    }

    private static (int Row, int FromRow, float Share) Animate(Person person, CharacterRig rig, double delta)
    {
        var clip = person.Action switch
        {
            CharacterAction.Sit => CharacterClip.Sit,
            CharacterAction.SitTalk => CharacterClip.SitTalk,
            CharacterAction.Talk => CharacterClip.Talk,
            CharacterAction.Wave => CharacterClip.Wave,
            CharacterAction.Crouch => CharacterClip.Crouch,
            CharacterAction.Down => CharacterClip.Down,
            CharacterAction.Dance => CharacterClip.Dance,
            _ => person.Speed < 0.15 ? CharacterClip.Idle : person.Speed < 2.8 ? CharacterClip.Walk : CharacterClip.Run,
        };
        if (clip != person.Clip)
        {
            (person.From, person.FromTime, person.Fade) = (person.Clip, person.Time, 1);
            person.Clip = clip;
            // walking and running keep their phase, anything else starts at the beginning
            if (clip is CharacterClip.Down or CharacterClip.Wave) person.Time = 0;
        }
        // the clips are made for one walking and one running speed: play faster or slower so the feet do not slide
        var rate = clip switch
        {
            CharacterClip.Walk => person.Speed / (rig.WalkSpeed * person.Look.Scale),
            CharacterClip.Run => person.Speed / (rig.RunSpeed * person.Look.Scale),
            _ => 1,
        };
        person.Time += delta * rate;
        person.Fade = Math.Max(0, person.Fade - (float)delta / Blend);
        return (Row(rig, person.Clip, person.Time), Row(rig, person.From, person.FromTime), person.Fade);
    }

    private static int Row(CharacterRig rig, CharacterClip clip, double time)
    {
        var range = rig.Clips[(int)clip];
        var phase = time / range.Duration;
        // falling down happens once and stays; the last frame of every clip repeats the first
        phase = clip == CharacterClip.Down ? Math.Min(phase, (range.Frames - 2.0) / (range.Frames - 1)) : phase - Math.Floor(phase);
        return range.First + (int)(phase * (range.Frames - 1));
    }
}
