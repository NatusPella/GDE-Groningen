using System.Runtime.InteropServices;
using System.Text.Json;
using Gde.Anim;
using Godot;

namespace Gde.Game.Characters;

/// <summary>Body parts of one person; every person is one instance of each.</summary>
public enum PartSlot { Head, Body, Legs, Feet }

/// <summary>Where a clip sits in the pose texture.</summary>
public readonly record struct ClipRange(int First, int Frames, double Duration);

/// <summary>Vertex data of one part at one level of detail, ready for upload.</summary>
public sealed record PartMesh(Vector3[] Positions, float[] Bones, float[] Weights, float[] Colors, int[] Indices);

public sealed record Part(string Id, PartSlot Slot, PartMesh[] Levels, Vector3? Eyes = null);

/// <summary>The box around one head and the middle of its eyes, in model space (modularpeople.js measures the face from the eyes).</summary>
public readonly record struct HeadShape(Aabb Box, Vector3 Eyes);

/// <summary>
/// Reads the game's own person format (game/models/mensen, made by scripts/people/quaternius_import.mjs) and bakes
/// every clip into bone matrices. No engine calls, only Godot's math types, so it also runs outside Godot.
/// Model space after baking: feet on height 0, facing +Z.
/// </summary>
public sealed class CharacterRig
{
    public const int Levels = 3;
    public const int TexelsPerBone = 3;
    /// <summary>Height of the seat above the feet in the sit clip, at scale 1 (modularpeople.js SEAT_CONTACT).</summary>
    public required float SeatContact { get; init; }
    public required float WalkSpeed { get; init; }
    public required float RunSpeed { get; init; }
    public required float Scale { get; init; }
    public required float Variation { get; init; }
    public required int BoneCount { get; init; }
    /// <summary>Index is <see cref="Clip"/>.</summary>
    public required ClipRange[] Clips { get; init; }
    public required ClipTimes Times { get; init; }
    public required int[] Parents { get; init; }
    /// <summary>Where each bone sits in bind space: a skinning matrix moves it to where it is in a pose.</summary>
    public required Vector3[] BindPositions { get; init; }
    /// <summary>A skeleton of this rig to solve poses with; take a <see cref="PoseSkeleton.Copy"/>.</summary>
    public required PoseSkeleton Skeleton { get; init; }
    /// <summary>Half the width of the hips and of the shoulders, for the ragdoll.</summary>
    public required float HipHalf { get; init; }
    public required float ShoulderHalf { get; init; }
    /// <summary>Row per frame, three texels (the rows of a 3x4 matrix) per bone.</summary>
    public required float[] Poses { get; init; }
    public required Part[][] Slots { get; init; }
    public required string[] BoneNames { get; init; }
    /// <summary>Box and eyes of each part of the head slot, in model space.</summary>
    public required Dictionary<string, HeadShape> Heads { get; init; }

    /// <summary>The matrix that moves a bind space point of <paramref name="bone"/> in the frame of <paramref name="row"/>.</summary>
    public Transform3D Pose(int row, int bone) => PoseAt(Poses, BoneCount, row, bone);

    public static Transform3D PoseAt(float[] p, int bones, int row, int bone)
    {
        var at = (row * bones + bone) * TexelsPerBone * 4;
        return new Transform3D(
            new Basis(new Vector3(p[at], p[at + 4], p[at + 8]), new Vector3(p[at + 1], p[at + 5], p[at + 9]), new Vector3(p[at + 2], p[at + 6], p[at + 10])),
            new Vector3(p[at + 3], p[at + 7], p[at + 11]));
    }
    public int PoseRows => Poses.Length / (BoneCount * TexelsPerBone * 4);

    private sealed class Source
    {
        public required float[] Rotations; // frames * bones * 4
        public required int[] Moving;
        public required float[][] Positions;
        public required int Frames;
        public required double Duration;
        public double[]? Contact;
    }

    public static CharacterRig Load(string directory, string name)
    {
        using var document = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, name + ".json")));
        var man = document.RootElement;
        var blob = File.ReadAllBytes(Path.Combine(directory, name + ".bin"));
        var offsets = man.GetProperty("offsets");
        var vertexCount = man.GetProperty("vertices").GetInt32();
        var positionScale = man.GetProperty("posQ").GetSingle();

        var positions = new Vector3[vertexCount];
        var quantised = MemoryMarshal.Cast<byte, short>(blob.AsSpan(offsets.GetProperty("pos").GetInt32(), vertexCount * 6));
        for (var i = 0; i < vertexCount; i++)
            positions[i] = new Vector3(quantised[i * 3], quantised[i * 3 + 1], quantised[i * 3 + 2]) * positionScale;

        var bones = man.GetProperty("bones").EnumerateArray().ToArray();
        var names = bones.Select(b => b.GetProperty("name").GetString()!).ToArray();
        var parents = bones.Select(b => b.GetProperty("parent").GetInt32()).ToArray();
        var restPositions = bones.Select(b => Vector(b.GetProperty("pos"))).ToArray();
        var restRotations = bones.Select(b => Rotation(Floats(b.GetProperty("quat")), 0)).ToArray();
        var inverses = bones.Select(b => Matrix(Floats(b.GetProperty("inv")))).ToArray();
        var armature = Matrix(Floats(man.GetProperty("armature")));

        var clips = new Dictionary<string, Source>();
        foreach (var c in man.GetProperty("clips").EnumerateArray())
        {
            var frames = c.GetProperty("frames").GetInt32();
            var raw = MemoryMarshal.Cast<byte, short>(blob.AsSpan(c.GetProperty("quats").GetInt32(), frames * bones.Length * 8));
            var rotations = new float[raw.Length];
            for (var i = 0; i < raw.Length; i++) rotations[i] = raw[i] / 32767f;
            clips[c.GetProperty("name").GetString()!] = new Source
            {
                Frames = frames,
                Duration = c.GetProperty("dur").GetDouble(),
                Rotations = rotations,
                Moving = c.GetProperty("moving").EnumerateArray().Select(m => m.GetInt32()).ToArray(),
                Positions = c.GetProperty("pos").EnumerateArray()
                    .Select(o => MemoryMarshal.Cast<byte, float>(blob.AsSpan(o.GetInt32(), frames * 12)).ToArray()).ToArray(),
                Contact = c.TryGetProperty("contact", out var contact) && contact.ValueKind == JsonValueKind.Array
                    ? contact.EnumerateArray().Select(v => v.GetDouble()).ToArray() : null,
            };
        }
        FixRetargetedFeet(clips, names, restRotations);

        // The person is modelled facing +X and a little off the origin: centre on the hips and turn to +Z.
        var hips = inverses[Array.IndexOf(names, "Hips")].AffineInverse().Origin;
        var turn = new Basis(Vector3.Up, -Mathf.Pi / 2);
        var fix = new Transform3D(turn, turn * new Vector3(-hips.X, 0, -hips.Z));

        var skeleton = new PoseSkeleton(names, parents, fix * armature, inverses, restPositions, restRotations);

        // a source clip at a frame, on top of the rest pose
        void Frame(PoseSkeleton into, Source clip, int frame)
        {
            into.Rest();
            for (var m = 0; m < clip.Moving.Length; m++)
            {
                var p = clip.Positions[m];
                into.Local[clip.Moving[m]] = new Vector3(p[frame * 3], p[frame * 3 + 1], p[frame * 3 + 2]);
            }
            for (var b = 0; b < bones.Length; b++) into.Rotation[b] = Rotation(clip.Rotations, (frame * bones.Length + b) * 4);
            into.Changed();
        }

        void Sample(PoseSkeleton into, Gde.Anim.Clip id, float phase)
        {
            var clip = clips[Gde.Anim.Clips.SourceNames[(int)id]];
            Frame(into, clip, (int)Math.Round(phase * (clip.Frames - 1)));
        }

        var all = Gde.Anim.Clips.Count;
        var made = new PoseBaker.Made[all];
        var ranges = new ClipRange[all];
        var total = 0;
        for (var i = 0; i < all; i++)
        {
            if (i < Gde.Anim.Clips.Source)
            {
                var clip = clips[Gde.Anim.Clips.SourceNames[i]];
                made[i] = new PoseBaker.Made(clip.Frames, clip.Duration, (s, frame) => Frame(s, clip, frame));
            }
            else made[i] = PoseBaker.Of((Gde.Anim.Clip)i, Sample);
            ranges[i] = new ClipRange(total, made[i].Frames, made[i].Duration);
            total += made[i].Frames;
        }
        var poses = new float[total * bones.Length * TexelsPerBone * 4];
        var work = skeleton.Copy();
        for (var i = 0; i < all; i++)
            for (var frame = 0; frame < made[i].Frames; frame++)
            {
                made[i].Pose(work, frame);
                work.Write(poses, (ranges[i].First + frame) * bones.Length * TexelsPerBone * 4);
            }

        var walk = clips["Walk"].Contact;
        var run = clips["Run"].Contact;
        var bind = inverses.Select(m => m.AffineInverse().Origin).ToArray();
        int Index(string bone) => Array.IndexOf(names, bone);
        Vector3 Rested(string bone) => PoseAt(poses, bones.Length, 0, Index(bone)) * bind[Index(bone)];

        var female = name == "vrouw";
        var slots = Parts(man, blob, positions, fix);
        AddFaces(man, slots[(int)PartSlot.Head], (byte)Array.IndexOf(names, "Head"), inverses[Array.IndexOf(names, "Head")]);
        var heads = slots[(int)PartSlot.Head].ToDictionary(part => part.Id, part =>
        {
            var rest = PoseAt(poses, bones.Length, 0, Array.IndexOf(names, "Head"));
            var box = new Aabb(rest * part.Levels[0].Positions[0], Vector3.Zero);
            foreach (var point in part.Levels[0].Positions) box = box.Expand(rest * point);
            return new HeadShape(box, part.Eyes is { } eyes ? rest * eyes : box.GetCenter() with { Y = box.End.Y - 0.17f, Z = box.End.Z });
        });
        return new CharacterRig
        {
            SeatContact = female ? 0.476f : 0.444f,
            WalkSpeed = female ? 1.3f : 1.45f,
            RunSpeed = female ? 4.2f : 4.6f,
            Times = new ClipTimes([.. ranges.Select(r => (float)r.Duration)], female ? 1.3f : 1.45f, female ? 4.2f : 4.6f,
                (float)(walk?[0] ?? 0), (float)(run?[0] ?? 0)),
            Parents = parents,
            BindPositions = bind,
            Skeleton = skeleton,
            HipHalf = Rested("UpperLegL").DistanceTo(Rested("UpperLegR")) / 2,
            ShoulderHalf = Rested("UpperArmL").DistanceTo(Rested("UpperArmR")) / 2,
            Scale = man.GetProperty("schaal").GetSingle(),
            Variation = man.GetProperty("variatie").GetSingle(),
            BoneCount = bones.Length,
            Clips = ranges,
            Poses = poses,
            Slots = slots,
            BoneNames = names,
            Heads = heads,
        };
    }

    /// <summary>
    /// Two eyelids and a mouth opening on the near level of every head (modularpeople.js): kind 4 and 5, which the shader
    /// keeps shut until this person blinks or speaks. The points are in bind space like the rest of the head.
    /// </summary>
    private static void AddFaces(JsonElement man, Part[] heads, byte head, Transform3D inverse)
    {
        foreach (var p in man.GetProperty("parts").EnumerateArray())
        {
            if (!p.TryGetProperty("face", out var face) || face.ValueKind != JsonValueKind.Object) continue;
            var part = Array.Find(heads, h => h.Id == p.GetProperty("id").GetString());
            if (part is null) continue;
            var mesh = part.Levels[0];
            var positions = new List<Vector3>(mesh.Positions);
            List<float> bones = [.. mesh.Bones], weights = [.. mesh.Weights], colors = [.. mesh.Colors];
            var indices = new List<int>(mesh.Indices);

            // the face is measured in the person's own axes (x forward), as the bind space of the model is
            void Quad(float x, float y0, float y1, float z0, float z1, int kind, float shade)
            {
                var first = positions.Count;
                foreach (var (y, z) in (ReadOnlySpan<(float, float)>)[(y1, z0), (y1, z1), (y0, z1), (y0, z0)])
                {
                    positions.Add(new Vector3(x, y, z));
                    bones.AddRange([head, 0, 0, 0]);
                    weights.AddRange([1, 0, 0, 0]);
                    // the shader opens the plate from its upper edge: red carries the height below that edge
                    colors.AddRange([y1 - y, shade, 0, kind]);
                }
                // both windings: the plate is flat and its facing does not matter
                foreach (var i in (ReadOnlySpan<int>)[0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) indices.Add(first + i);
            }

            var mouth = Floats(face.GetProperty("mouth"));
            Quad(mouth[0] + 0.0025f, mouth[1] - 0.016f, mouth[1], mouth[2] - 0.014f, mouth[2] + 0.014f, 5, 0);
            foreach (var eye in face.GetProperty("eyes").EnumerateArray())
            {
                var c = Floats(eye.GetProperty("c"));
                float x = eye.GetProperty("x").GetSingle(), h = eye.GetProperty("h").GetSingle(), w = eye.GetProperty("w").GetSingle();
                Quad(x + 0.003f, c[1] - h / 2 - 0.002f, c[1] + h / 2 + 0.002f, c[2] - w / 2 - 0.003f, c[2] + w / 2 + 0.003f, 4, 0);
            }
            part.Levels[0] = new PartMesh([.. positions], [.. bones], [.. weights], [.. colors], [.. indices]);
        }
    }

    private static Part[][] Parts(JsonElement man, byte[] blob, Vector3[] positions, Transform3D fix)
    {
        var offsets = man.GetProperty("offsets");
        var palette = man.GetProperty("palette").EnumerateArray()
            .Select(p => (Material: p.GetProperty("mat").GetString()!, Rgb: Floats(p.GetProperty("rgb")))).ToArray();
        var skinEntry = palette.First(p => p.Material == "Skin").Rgb;
        var colorAt = offsets.GetProperty("col").GetInt32();
        var boneAt = offsets.GetProperty("si").GetInt32();
        var weightAt = offsets.GetProperty("sw").GetInt32();
        var indexAt = offsets.GetProperty("idx").GetInt32();
        var wide = man.GetProperty("idx32").GetBoolean();
        var slots = new[] { new List<Part>(), new List<Part>(), new List<Part>(), new List<Part>() };

        foreach (var p in man.GetProperty("parts").EnumerateArray())
        {
            var id = p.GetProperty("id").GetString()!;
            var slot = p.GetProperty("slot").GetString() switch { "hoofd" => PartSlot.Head, "romp" => PartSlot.Body, "benen" => PartSlot.Legs, _ => PartSlot.Feet };

            // the most common material that is not skin, hair or eyes is the clothing that takes this person's colour
            var count = new Dictionary<string, int>();
            var first = p.GetProperty("vStart").GetInt32();
            for (var v = first; v < first + p.GetProperty("vCount").GetInt32(); v++)
            {
                var material = palette[blob[colorAt + v]].Material;
                if (!IsBody(material)) count[material] = count.GetValueOrDefault(material) + 1;
            }
            var main = slot == PartSlot.Head || count.Count == 0 ? null : count.MaxBy(c => c.Value).Key;

            var levels = new List<JsonElement> { p };
            levels.AddRange(p.GetProperty("lods").EnumerateArray());
            var meshes = levels.Select(level =>
            {
                var start = level.GetProperty("vStart").GetInt32();
                var n = level.GetProperty("vCount").GetInt32();
                var vertices = new Vector3[n];
                float[] bones = new float[n * 4], weights = new float[n * 4], colors = new float[n * 4];
                for (var v = 0; v < n; v++)
                {
                    // positions stay in bind space: the baked matrices carry the turn and the centring
                    vertices[v] = positions[start + v];
                    for (var k = 0; k < 4; k++)
                    {
                        bones[v * 4 + k] = blob[boneAt + (start + v) * 4 + k];
                        weights[v * 4 + k] = blob[weightAt + (start + v) * 4 + k] / 255f;
                    }
                    var (material, rgb) = palette[blob[colorAt + start + v]];
                    // alpha = what the shader paints it with: 0 as is, 1 skin, 2 hair, 3 the person's clothing colour
                    var (kind, shade) = Kind(id, slot, material, main);
                    if (kind == 1) shade = Math.Min(1.2f, (rgb[0] + rgb[1] + rgb[2] + 1) / (skinEntry[0] + skinEntry[1] + skinEntry[2] + 1));
                    for (var k = 0; k < 3; k++) colors[v * 4 + k] = kind is 1 or 2 ? shade : rgb[k] / 255f;
                    colors[v * 4 + 3] = kind;
                }
                var indices = new int[level.GetProperty("iCount").GetInt32()];
                var from = level.GetProperty("iStart").GetInt32();
                for (var i = 0; i < indices.Length; i++)
                    indices[i] = wide ? BitConverter.ToInt32(blob, indexAt + (from + i) * 4) : BitConverter.ToUInt16(blob, indexAt + (from + i) * 2);
                // Godot's front faces are clockwise, the source's counter-clockwise
                for (var i = 0; i + 2 < indices.Length; i += 3) (indices[i + 1], indices[i + 2]) = (indices[i + 2], indices[i + 1]);
                return new PartMesh(vertices, bones, weights, colors, indices);
            }).ToArray();
            // the eyes are "Eye" on most heads and "Brown" on the women's
            Vector3? eyes = null;
            if (slot == PartSlot.Head)
                foreach (var name in (string[])["Eye", "Brown"])
                {
                    var (sum, found) = (Vector3.Zero, 0);
                    for (var v = first; v < first + p.GetProperty("vCount").GetInt32(); v++)
                        if (palette[blob[colorAt + v]].Material == name) (sum, found) = (sum + positions[v], found + 1);
                    if (found == 0) continue;
                    eyes = sum / found;
                    break;
                }
            slots[(int)slot].Add(new Part(id, slot, meshes, eyes));
        }
        return slots.Select(s => s.ToArray()).ToArray();
    }

    private static bool IsBody(string material) =>
        new[] { "skin", "hair", "eye", "moustache", "beard" }.Any(w => material.Contains(w, StringComparison.OrdinalIgnoreCase));

    private static (int Kind, float Shade) Kind(string part, PartSlot slot, string material, string? main)
    {
        if (material.StartsWith("Skin", StringComparison.OrdinalIgnoreCase)) return (1, 1);
        if (material.Contains("eyebrow", StringComparison.OrdinalIgnoreCase)) return (2, 0.8f);
        if (material.Contains("moustache", StringComparison.OrdinalIgnoreCase) || material.Contains("beard", StringComparison.OrdinalIgnoreCase)) return (2, 1);
        // two heads of the pack do not call their hair "Hair"
        if (material.Contains("hair", StringComparison.OrdinalIgnoreCase) || (part, material) is ("Formad_Head", "Red") or ("Worker_Head", "DarkBrown")) return (2, 1);
        // the rest of a shoe follows its colour, darker: left as modelled, a dressed shoe stays the purple or red of the pack
        if (material == main) return (3, 1);
        return (slot == PartSlot.Feet ? 6 : 0, 1);
    }

    /// <summary>The left foot of the retargeted clips points outwards: take a flat reference from the walk clip (modularpeople.js).</summary>
    private static void FixRetargetedFeet(Dictionary<string, Source> clips, string[] bones, Quaternion[] rest)
    {
        var walk = clips["Walk"];
        if (walk.Contact is null) return;
        string[] feet = ["FootL", "FootR"];
        for (var k = 0; k < 2; k++)
        {
            var bone = Array.IndexOf(bones, feet[k]);
            var frame = (int)Math.Round((walk.Contact[k] + 0.25) % 1 * (walk.Frames - 1));
            var fix = rest[bone].Inverse() * Rotation(walk.Rotations, (frame * bones.Length + bone) * 4);
            foreach (var (name, clip) in clips)
            {
                if (!name.StartsWith("UAL_") && !Enumerable.Range(0, clip.Frames)
                        .All(f => Math.Abs(Rotation(clip.Rotations, (f * bones.Length + bone) * 4).Dot(rest[bone])) >= 0.9998f)) continue;
                for (var f = 0; f < clip.Frames; f++)
                {
                    var o = (f * bones.Length + bone) * 4;
                    var q = Rotation(clip.Rotations, o) * fix;
                    (clip.Rotations[o], clip.Rotations[o + 1], clip.Rotations[o + 2], clip.Rotations[o + 3]) = (q.X, q.Y, q.Z, q.W);
                }
            }
        }
    }

    private static float[] Floats(JsonElement array) => array.EnumerateArray().Select(v => v.GetSingle()).ToArray();
    private static Vector3 Vector(JsonElement array) { var v = Floats(array); return new Vector3(v[0], v[1], v[2]); }
    private static Quaternion Rotation(float[] q, int at) => new Quaternion(q[at], q[at + 1], q[at + 2], q[at + 3]).Normalized();
    private static Transform3D Matrix(float[] m) => new(
        new Basis(new Vector3(m[0], m[1], m[2]), new Vector3(m[4], m[5], m[6]), new Vector3(m[8], m[9], m[10])),
        new Vector3(m[12], m[13], m[14]));
}
