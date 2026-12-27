using Gde.Countryside;
using Godot;
using N = System.Numerics;

namespace Gde.Game.Countryside;

/// <summary>Meshes, skeletons and clips of the animals: the converted models, and low-poly shapes where there is none.</summary>
public sealed class AnimalMeshes(string modelDirectory)
{
    public sealed record Rig(AnimalModel Model, ArrayMesh Skinned, Skin Skin, AnimationLibrary Clips);

    private static readonly Dictionary<AnimalKind, string> Files = new()
    {
        [AnimalKind.Cow] = "koe", [AnimalKind.RedCow] = "koe", [AnimalKind.Horse] = "paard", [AnimalKind.Donkey] = "ezel",
        [AnimalKind.Alpaca] = "alpaca", [AnimalKind.Pig] = "varken", [AnimalKind.Deer] = "ree", [AnimalKind.Fox] = "vos",
        [AnimalKind.Wolf] = "wolf", [AnimalKind.Dog] = "hond",
    };

    private const int DarkHide = 0x232326, RedHide = 0x7a3520;

    private readonly StandardMaterial3D _material = new() { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f };
    private readonly Dictionary<AnimalKind, Rig?> _rigs = [];
    private readonly Dictionary<AnimalKind, Mesh> _still = [];

    /// <summary>A horse in one coat, with tack for the police, and its rig.</summary>
    public sealed record HorseRig(Horses.Horse Horse, Rig Rig, Mesh Still);

    private readonly Dictionary<(int Coat, bool Police), HorseRig?> _horses = [];
    private AnimalModel? _horse;

    /// <summary>The horse of the models in a coat of <see cref="Horses"/>, or null without the models.</summary>
    public HorseRig? HorseOf(int coat, bool police = false)
    {
        var coats = police ? Horses.Police : Horses.Field;
        coat = (int)((uint)coat % coats.Length);
        if (_horses.TryGetValue((coat, police), out var made)) return made;
        var path = Path.Combine(modelDirectory, "paard.json");
        if (_horse is null && File.Exists(path)) _horse = AnimalModel.Load(path);
        if (_horse is null) return _horses[(coat, police)] = null;
        var horse = Horses.Build(_horse, coats[coat], police);
        var rig = Build(horse.Model, AnimalKind.Horse);
        return _horses[(coat, police)] = new HorseRig(horse, rig, Surface(horse.Model, horse.Model.RestPose(), AnimalKind.Horse, false));
    }

    public Rig? RigOf(AnimalKind kind)
    {
        if (kind == AnimalKind.Horse) return HorseOf(0)?.Rig;
        if (_rigs.TryGetValue(kind, out var rig)) return rig;
        rig = null;
        if (Files.TryGetValue(kind, out var file))
        {
            var path = Path.Combine(modelDirectory, file + ".json");
            if (File.Exists(path)) rig = Build(AnimalModel.Load(path), kind);
        }
        return _rigs[kind] = rig;
    }

    /// <summary>One static mesh, feet on the ground and nose to +X: for multimeshes.</summary>
    public Mesh Still(AnimalKind kind)
    {
        if (kind == AnimalKind.Horse && HorseOf(0) is { } horse) return horse.Still;
        if (_still.TryGetValue(kind, out var mesh)) return mesh;
        if (RigOf(kind) is { } rig) mesh = Surface(rig.Model, rig.Model.RestPose(), kind, false);
        else mesh = Shape(kind);
        return _still[kind] = mesh;
    }

    public static Transform3D Convert(N.Matrix4x4 m) =>
        new(new Vector3(m.M11, m.M12, m.M13), new Vector3(m.M21, m.M22, m.M23), new Vector3(m.M31, m.M32, m.M33), new Vector3(m.M41, m.M42, m.M43));

    private ArrayMesh Surface(AnimalModel model, N.Vector3[] source, AnimalKind kind, bool skinned)
    {
        var positions = source.Select(p => new Vector3(p.X, p.Y, p.Z)).ToArray();
        var normals = new Vector3[positions.Length];
        var indices = new int[model.Indices.Length];
        for (var i = 0; i + 2 < indices.Length; i += 3)
        {
            int a = model.Indices[i], b = model.Indices[i + 1], c = model.Indices[i + 2];
            var face = (positions[b] - positions[a]).Cross(positions[c] - positions[a]);
            normals[a] += face;
            normals[b] += face;
            normals[c] += face;
            // Godot's front faces run clockwise
            (indices[i], indices[i + 1], indices[i + 2]) = (a, c, b);
        }
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = positions;
        arrays[(int)Mesh.ArrayType.Normal] = normals.Select(n => n.Normalized()).ToArray();
        arrays[(int)Mesh.ArrayType.Color] = model.Colors.Select(c => Rgb(kind == AnimalKind.RedCow && c == DarkHide ? RedHide : c)).ToArray();
        arrays[(int)Mesh.ArrayType.Index] = indices;
        if (skinned)
        {
            arrays[(int)Mesh.ArrayType.Bones] = model.Bones4;
            arrays[(int)Mesh.ArrayType.Weights] = model.Weights4;
        }
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(0, _material);
        return mesh;
    }

    /// <summary>A node with skeleton, skinned mesh and the clips of a rig.</summary>
    public static (Node3D Root, Skeleton3D Skeleton, AnimationPlayer Player) Figure(Rig rig)
    {
        var model = rig.Model;
        var root = new Node3D();
        var fit = new Node3D { Transform = Convert(model.Fit) };
        var skeleton = new Skeleton3D { Name = "Skeleton", Transform = Convert(model.Armature) };
        for (var i = 0; i < model.Bones.Length; i++) skeleton.AddBone($"b{i}");
        for (var i = 0; i < model.Bones.Length; i++)
        {
            var b = model.Bones[i];
            skeleton.SetBoneParent(i, b.Parent);
            var rotation = new Quaternion(b.Rotation.X, b.Rotation.Y, b.Rotation.Z, b.Rotation.W).Normalized();
            skeleton.SetBoneRest(i, new Transform3D(new Basis(rotation).ScaledLocal(new Vector3(b.Scale.X, b.Scale.Y, b.Scale.Z)), new Vector3(b.Position.X, b.Position.Y, b.Position.Z)));
        }
        skeleton.ResetBonePoses();
        root.AddChild(fit);
        fit.AddChild(skeleton);
        var mesh = new MeshInstance3D { Mesh = rig.Skinned, Skin = rig.Skin };
        skeleton.AddChild(mesh);
        mesh.Skeleton = new NodePath("..");
        var player = new AnimationPlayer();
        fit.AddChild(player);
        player.AddAnimationLibrary("", rig.Clips);
        return (root, skeleton, player);
    }

    public static Color Rgb(int hex) => Color.Color8((byte)(hex >> 16), (byte)(hex >> 8), (byte)hex);

    private Rig Build(AnimalModel model, AnimalKind kind)
    {
        var skin = new Skin();
        for (var i = 0; i < model.Bones.Length; i++) skin.AddBind(i, Convert(model.Bones[i].Bind));
        var library = new AnimationLibrary();
        foreach (var (name, clip) in model.Clips)
        {
            var animation = new Animation { Length = clip.Length, LoopMode = name is "death" or "hit" ? Animation.LoopModeEnum.None : Animation.LoopModeEnum.Linear };
            foreach (var track in clip.Tracks)
            {
                var type = track.Kind switch { TrackKind.Rotation => Animation.TrackType.Rotation3D, TrackKind.Position => Animation.TrackType.Position3D, _ => Animation.TrackType.Scale3D };
                var t = animation.AddTrack(type);
                animation.TrackSetPath(t, $"Skeleton:b{track.Bone}");
                var v = track.Values;
                for (var k = 0; k < track.Times.Length; k++)
                    if (track.Kind == TrackKind.Rotation) animation.RotationTrackInsertKey(t, track.Times[k], new Quaternion(v[k * 4], v[k * 4 + 1], v[k * 4 + 2], v[k * 4 + 3]).Normalized());
                    else if (track.Kind == TrackKind.Position) animation.PositionTrackInsertKey(t, track.Times[k], new Vector3(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]));
                    else animation.ScaleTrackInsertKey(t, track.Times[k], new Vector3(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]));
            }
            library.AddAnimation(name, animation);
        }
        return new Rig(model, Surface(model, model.Positions, kind, true), skin, library);
    }

    // sheep, goose, hare and cat have no model: boxes, nose to +X
    private Mesh Shape(AnimalKind kind)
    {
        var shape = new Shapes();
        switch (kind)
        {
            case AnimalKind.Sheep:
                shape.Box(0, 0.55f, 0, 0.9f, 0.5f, 0.55f, 0xdcd6c6).Box(0.55f, 0.78f, 0, 0.28f, 0.26f, 0.22f, 0x2a2624);
                shape.Legs(0.3f, 0.18f, 0.32f, 0.1f, 0x2a2624);
                break;
            case AnimalKind.Goose:
                shape.Box(0, 0.32f, 0, 0.45f, 0.24f, 0.24f, 0x9b968a).Box(0.24f, 0.55f, 0, 0.08f, 0.3f, 0.08f, 0x7d786d).Box(0.31f, 0.7f, 0, 0.16f, 0.1f, 0.09f, 0x7d786d);
                shape.Box(0.42f, 0.69f, 0, 0.08f, 0.04f, 0.05f, 0xd98a2b).Legs(0, 0.07f, 0.2f, 0.04f, 0xd98a2b);
                break;
            case AnimalKind.Hare:
                shape.Box(0, 0.2f, 0, 0.36f, 0.22f, 0.18f, 0x8a6d4a).Box(0.2f, 0.34f, 0, 0.16f, 0.15f, 0.14f, 0x8a6d4a);
                shape.Box(0.17f, 0.5f, 0.04f, 0.05f, 0.2f, 0.04f, 0x6f573a).Box(0.17f, 0.5f, -0.04f, 0.05f, 0.2f, 0.04f, 0x6f573a).Box(-0.2f, 0.24f, 0, 0.08f, 0.09f, 0.09f, 0xeeeae0);
                break;
            default:
                shape.Box(0, 0.19f, 0, 0.36f, 0.16f, 0.14f, 0x55504c).Box(0.22f, 0.3f, 0, 0.14f, 0.13f, 0.13f, 0x55504c).Box(-0.23f, 0.3f, 0, 0.05f, 0.26f, 0.05f, 0x55504c);
                shape.Legs(0.12f, 0.05f, 0.12f, 0.04f, 0x55504c);
                break;
        }
        return shape.Build(_material);
    }

    public sealed class Shapes
    {
        private readonly SurfaceTool _tool = new();

        public Shapes() => _tool.Begin(Mesh.PrimitiveType.Triangles);

        public Shapes Box(float x, float y, float z, float width, float height, float depth, int color)
        {
            var arrays = new BoxMesh { Size = new Vector3(width, height, depth) }.GetMeshArrays();
            var positions = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            var normals = arrays[(int)Mesh.ArrayType.Normal].AsVector3Array();
            foreach (var i in arrays[(int)Mesh.ArrayType.Index].AsInt32Array())
            {
                _tool.SetColor(Rgb(color));
                _tool.SetNormal(normals[i]);
                _tool.AddVertex(positions[i] + new Vector3(x, y, z));
            }
            return this;
        }

        public Shapes Legs(float x, float z, float height, float width, int color) =>
            Box(x, height / 2, z, width, height, width, color).Box(x, height / 2, -z, width, height, width, color)
                .Box(-x, height / 2, z, width, height, width, color).Box(-x, height / 2, -z, width, height, width, color);

        public Mesh Build(Material material)
        {
            var mesh = _tool.Commit();
            mesh.SurfaceSetMaterial(0, material);
            return mesh;
        }
    }
}
