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

public sealed record Part(string Id, PartSlot Slot, PartMesh[] Levels, Vector3? Eyes = null)
{
    /// <summary>Lowest and highest point in bind space, to see whether trousers and shoes meet.</summary>
    public float Bottom { get; } = Levels[0].Positions.Min(p => p.Y);
    public float Top { get; } = Levels[0].Positions.Max(p => p.Y);
}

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
    /// <summary>The riding poses in the pose texture, index is the seat of <see cref="RideSeats"/>.</summary>
    public required ClipRange[] Rides { get; init; }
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
        RelaxHands(man, blob, positions, positionScale, names, inverses);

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
        FixRetargetedWrists(clips, skeleton);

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

        StraightenFeet(clips, skeleton.Copy(), Frame);
        EaseWrists(clips, skeleton.Copy(), Frame);

        var all = Gde.Anim.Clips.Count;
        var made = new PoseBaker.Made[all];
        var ranges = new ClipRange[all];
        var total = 0;
        for (var i = 0; i < all; i++)
        {
            if (i < Gde.Anim.Clips.Source && i != (int)Gde.Anim.Clip.SitTalk)
            {
                var clip = clips[Gde.Anim.Clips.SourceNames[i]];
                made[i] = new PoseBaker.Made(clip.Frames, clip.Duration, (s, frame) => Frame(s, clip, frame));
            }
            else made[i] = PoseBaker.Of((Gde.Anim.Clip)i, Sample);
            ranges[i] = new ClipRange(total, made[i].Frames, made[i].Duration);
            total += made[i].Frames;
        }
        // riders after the clips, for a figure drawn at the size of the rig
        var size = man.GetProperty("schaal").GetSingle();
        var riding = new PoseBaker.Made[RideSeats.Count];
        var rides = new ClipRange[RideSeats.Count];
        for (var i = 0; i < riding.Length; i++)
        {
            riding[i] = PoseBaker.Riding(i, size, Sample);
            rides[i] = new ClipRange(total, riding[i].Frames, riding[i].Duration);
            total += riding[i].Frames;
        }
        var poses = new float[total * bones.Length * TexelsPerBone * 4];
        var work = skeleton.Copy();
        for (var i = 0; i < all; i++)
            for (var frame = 0; frame < made[i].Frames; frame++)
            {
                made[i].Pose(work, frame);
                work.Write(poses, (ranges[i].First + frame) * bones.Length * TexelsPerBone * 4);
            }
        for (var i = 0; i < riding.Length; i++)
            for (var frame = 0; frame < riding[i].Frames; frame++)
            {
                riding[i].Pose(work, frame);
                work.Write(poses, (rides[i].First + frame) * bones.Length * TexelsPerBone * 4);
            }

        var walk = clips["Walk"].Contact;
        var run = clips["Run"].Contact;
        var bind = inverses.Select(m => m.AffineInverse().Origin).ToArray();
        int Index(string bone) => Array.IndexOf(names, bone);
        Vector3 Rested(string bone) => PoseAt(poses, bones.Length, 0, Index(bone)) * bind[Index(bone)];

        var female = name == "vrouw";
        var slots = Parts(man, blob, positions, fix);
        AddFaces(man, slots[(int)PartSlot.Head], (byte)Array.IndexOf(names, "Head"), female);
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
            Rides = rides,
            Poses = poses,
            Slots = slots,
            BoneNames = names,
            Heads = heads,
        };
    }

    /// <summary>How far an idle hand is curled towards the grip of the pack, and how large it is (also in wardrobe-bake).</summary>
    public const float HandCurl = 0.6f, HandSize = 0.86f;

    /// <summary>
    /// The pack's open hands are flat, spread and large: they read as claws. The fingers are curled part of the way to
    /// the grip the pack also has, and the whole hand is drawn a little smaller round the wrist.
    /// </summary>
    private static void RelaxHands(JsonElement man, byte[] blob, Vector3[] positions, float scale, string[] bones, Transform3D[] inverses)
    {
        var offsets = man.GetProperty("offsets");
        var count = man.TryGetProperty("grip", out var grip) ? grip.GetInt32() : 0;
        if (count > 0)
        {
            var at = MemoryMarshal.Cast<byte, uint>(blob.AsSpan(offsets.GetProperty("gripIdx").GetInt32(), count * 4));
            var to = MemoryMarshal.Cast<byte, short>(blob.AsSpan(offsets.GetProperty("gripPos").GetInt32(), count * 6));
            for (var i = 0; i < count; i++)
            {
                var v = (int)at[i];
                positions[v] = positions[v].Lerp(new Vector3(to[i * 3], to[i * 3 + 1], to[i * 3 + 2]) * scale, HandCurl);
            }
        }
        var palette = man.GetProperty("palette").EnumerateArray().Select(p => p.GetProperty("mat").GetString()!).ToArray();
        var colorAt = offsets.GetProperty("col").GetInt32();
        var boneAt = offsets.GetProperty("si").GetInt32();
        var weightAt = offsets.GetProperty("sw").GetInt32();
        foreach (var side in (string[])["WristL", "WristR"])
        {
            var bone = Array.IndexOf(bones, side);
            var wrist = inverses[bone].AffineInverse().Origin;
            for (var v = 0; v < positions.Length; v++)
            {
                if (!palette[blob[colorAt + v]].StartsWith("Skin", StringComparison.OrdinalIgnoreCase)) continue;
                var (heaviest, weight) = (0, -1);
                for (var k = 0; k < 4; k++)
                    if (blob[weightAt + v * 4 + k] > weight) (heaviest, weight) = (blob[boneAt + v * 4 + k], blob[weightAt + v * 4 + k]);
                if (heaviest == bone) positions[v] = wrist.Lerp(positions[v], HandSize);
            }
        }
    }

    /// <summary>Iris colour of the near heads; <see cref="FigurePack"/> swaps it for the eye colour of the appearance.</summary>
    public const float IrisRed = 0.11f, IrisGreen = 0.045f, IrisBlue = 0.018f;
    /// <summary>The lower half of an iris is this much lighter: the light that falls into an eye.</summary>
    public const float IrisGlow = 2.4f;

    // what a vertex of the face is (CUSTOM0.y, see character.gdshader)
    private const float UpperLip = -1, Brow = -2, LowerLid = -3, LowerLip = -4, Eye = -5;

    private sealed record FaceMarks((float[] C, float X)[] Eyes, float[] Mouth, byte Head, bool Woman);

    /// <summary>
    /// The face of the two near levels of every head: the pack has flat dark squares for eyes, heavy brows and no mouth.
    /// The pack's own eyes and brows take the skin colour; the nearest level gets finer, rounder skin. Depth and blush
    /// are baked into the skin, and on it come large eyes (white, iris, two glints, lash line), arched brows in the hair
    /// colour, lips with a relaxed smile, teeth, eyelids and a mouth opening (kind 4 and 5, which the shader keeps shut
    /// until this person blinks or speaks). The points are in bind space like the rest of the head.
    /// </summary>
    private static void AddFaces(JsonElement man, Part[] heads, byte head, bool woman)
    {
        foreach (var p in man.GetProperty("parts").EnumerateArray())
        {
            if (!p.TryGetProperty("face", out var face) || face.ValueKind != JsonValueKind.Object) continue;
            var part = Array.Find(heads, h => h.Id == p.GetProperty("id").GetString());
            if (part is null) continue;
            var mesh = part.Levels[0];
            var marks = new FaceMarks(
                face.GetProperty("eyes").EnumerateArray().Select(e => (C: Floats(e.GetProperty("c")), X: e.GetProperty("x").GetSingle())).ToArray(),
                Floats(face.GetProperty("mouth")), head, woman);
            var mouth = marks.Mouth;
            var eyes = marks.Eyes;

            // the pack's eyes and brows become skin; skin low on the face is marked for stubble. Eyes and brows are small
            // pieces of their own: a lock of hair that hangs past the eye is not one, and stays
            var small = SmallPieces(mesh, 0.06f);
            var colors = (float[])mesh.Colors.Clone();
            var brows = new HashSet<int>();
            for (var v = 0; v < mesh.Positions.Length; v++)
            {
                var at = mesh.Positions[v];
                var kind = (int)colors[v * 4 + 3];
                var around = false;
                foreach (var e in eyes)
                    around |= at.X > e.X - 0.035f && at.Y > e.C[1] - 0.025f && at.Y < e.C[1] + 0.034f && Math.Abs(at.Z - e.C[2]) < 0.034f;
                var brow = around && small[v] && kind == 2 && at.Y < eyes[0].C[1] + 0.028f;
                var eye = around && small[v] && kind == 0;
                if (brow || eye) (colors[v * 4], colors[v * 4 + 1], colors[v * 4 + 2], colors[v * 4 + 3]) = (1, 0, 0, 1);
                if (brow) brows.Add(v);
                else if (!eye && kind == 1)
                    colors[v * 4 + 1] = at.X > 0.09f && at.Y < mouth[1] + 0.02f && at.Y > mouth[1] - 0.125f && Math.Abs(at.Z - mouth[2]) < 0.11f ? 1 : 0;
            }
            // the pack's brows stand out from the head as pale ledges once they are skin: they go
            var kept = new List<int>(mesh.Indices.Length);
            for (var i = 0; i + 2 < mesh.Indices.Length; i += 3)
                if (!brows.Contains(mesh.Indices[i]) || !brows.Contains(mesh.Indices[i + 1]) || !brows.Contains(mesh.Indices[i + 2]))
                    kept.AddRange([mesh.Indices[i], mesh.Indices[i + 1], mesh.Indices[i + 2]]);
            var bare = mesh with { Colors = colors, Indices = [.. kept] };
            part.Levels[0] = Features(Shaded(Rounded(Rounded(bare)), marks), marks);
            part.Levels[1] = Features(Shaded(bare, marks), marks);
        }
    }

    private static Vector3I At(Vector3 p) => (Vector3I)(p * 4096).Round();

    /// <summary>The average direction of the faces around each place, across the seams between colours.</summary>
    private static Dictionary<Vector3I, Vector3> Outward(PartMesh mesh)
    {
        var sums = new Dictionary<Vector3I, Vector3>();
        for (var i = 0; i + 2 < mesh.Indices.Length; i += 3)
        {
            Vector3 a = mesh.Positions[mesh.Indices[i]], b = mesh.Positions[mesh.Indices[i + 1]], c = mesh.Positions[mesh.Indices[i + 2]];
            // clockwise is the front
            var face = (c - a).Cross(b - a);
            foreach (var corner in (ReadOnlySpan<Vector3>)[a, b, c]) sums[At(corner)] = sums.GetValueOrDefault(At(corner)) + face;
        }
        foreach (var key in sums.Keys.ToArray()) sums[key] = sums[key].Normalized();
        return sums;
    }

    /// <summary>
    /// Every triangle of skin in four, the new points bent towards the curve of the surface. An edge against hair or
    /// cloth stays straight, so nothing opens up there, and so does a sharp fold.
    /// </summary>
    private static PartMesh Rounded(PartMesh mesh)
    {
        bool Skin(int i) => mesh.Colors[mesh.Indices[i] * 4 + 3] == 1 && mesh.Colors[mesh.Indices[i + 1] * 4 + 3] == 1
            && mesh.Colors[mesh.Indices[i + 2] * 4 + 3] == 1;
        static (Vector3I, Vector3I) Edge(Vector3 a, Vector3 b)
        {
            Vector3I x = At(a), y = At(b);
            return x < y ? (x, y) : (y, x);
        }
        var straight = new HashSet<(Vector3I, Vector3I)>();
        for (var i = 0; i + 2 < mesh.Indices.Length; i += 3)
            if (!Skin(i))
                for (var k = 0; k < 3; k++) straight.Add(Edge(mesh.Positions[mesh.Indices[i + k]], mesh.Positions[mesh.Indices[i + (k + 1) % 3]]));
        var normals = Outward(mesh);
        var positions = new List<Vector3>(mesh.Positions);
        List<float> bones = [.. mesh.Bones], weights = [.. mesh.Weights], colors = [.. mesh.Colors];
        var indices = new List<int>(mesh.Indices.Length * 4);
        var made = new Dictionary<(int, int), int>();
        int Middle(int a, int b)
        {
            var key = a < b ? (a, b) : (b, a);
            if (made.TryGetValue(key, out var at)) return at;
            Vector3 from = mesh.Positions[a], to = mesh.Positions[b], middle = (from + to) / 2;
            Vector3 n = normals[At(from)], m = normals[At(to)];
            if (!straight.Contains(Edge(from, to)) && n.Dot(m) > 0.3f)
            {
                var bent = (middle - n * n.Dot(middle - from) + (middle - m * m.Dot(middle - to))) / 2;
                middle = middle.Lerp(bent, 0.7f);
            }
            positions.Add(middle);
            // half of each end, the four bones that count most
            Span<(float Bone, float Weight)> both = stackalloc (float, float)[8];
            var count = 0;
            foreach (var v in (ReadOnlySpan<int>)[a, b])
                for (var k = 0; k < 4; k++)
                {
                    var (bone, weight) = (mesh.Bones[v * 4 + k], mesh.Weights[v * 4 + k] / 2);
                    if (weight <= 0) continue;
                    var found = 0;
                    while (found < count && both[found].Bone != bone) found++;
                    if (found == count) both[count++] = (bone, weight);
                    else both[found].Weight += weight;
                }
            both[..count].Sort((x, y) => y.Weight.CompareTo(x.Weight));
            var total = 0f;
            for (var k = 0; k < Math.Min(4, count); k++) total += both[k].Weight;
            for (var k = 0; k < 4; k++)
            {
                bones.Add(k < count ? both[k].Bone : 0);
                weights.Add(k < count ? both[k].Weight / total : 0);
                colors.Add((mesh.Colors[a * 4 + k] + mesh.Colors[b * 4 + k]) / 2);
            }
            return made[key] = positions.Count - 1;
        }
        for (var i = 0; i + 2 < mesh.Indices.Length; i += 3)
        {
            int a = mesh.Indices[i], b = mesh.Indices[i + 1], c = mesh.Indices[i + 2];
            if (!Skin(i))
            {
                indices.AddRange([a, b, c]);
                continue;
            }
            int ab = Middle(a, b), bc = Middle(b, c), ca = Middle(c, a);
            indices.AddRange([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]);
        }
        return new PartMesh([.. positions], [.. bones], [.. weights], [.. colors], [.. indices]);
    }

    /// <summary>1 in the middle of an ellipse, 0 at its edge and beyond, soft in between.</summary>
    private static float Spot(float dz, float dy, float wide, float high)
    {
        var d = MathF.Sqrt(dz / wide * (dz / wide) + dy / high * (dy / high));
        return Mathf.SmoothStep(0, 1, Math.Clamp(1 - d, 0, 1));
    }

    /// <summary>
    /// Bakes depth and life into the skin of a head: shade under the chin, in the eye sockets, under nose and lip and
    /// where hair lies on it; light on nose, brow and cheekbones; a blush on the cheeks and the tip of the nose.
    /// </summary>
    private static PartMesh Shaded(PartMesh mesh, FaceMarks marks)
    {
        const float Reach = 0.02f;
        var hair = new Dictionary<Vector3I, List<Vector3>>();
        for (var v = 0; v < mesh.Positions.Length; v++)
        {
            if (mesh.Colors[v * 4 + 3] != 2) continue;
            var cell = (Vector3I)(mesh.Positions[v] / Reach).Floor();
            if (!hair.TryGetValue(cell, out var list)) hair[cell] = list = [];
            list.Add(mesh.Positions[v]);
        }
        var normals = Outward(mesh);
        var colors = (float[])mesh.Colors.Clone();
        var (eyeY, eyeX) = (marks.Eyes[0].C[1], marks.Eyes[0].X);
        var (my, mz) = (marks.Mouth[1], marks.Mouth[2]);
        var middle = (marks.Eyes[0].C[2] + marks.Eyes[1].C[2]) / 2;
        for (var v = 0; v < mesh.Positions.Length; v++)
        {
            if (mesh.Colors[v * 4 + 3] != 1) continue;
            var at = mesh.Positions[v];
            var normal = normals.GetValueOrDefault(At(at), Vector3.Up);
            var (y, z) = (at.Y, at.Z - middle);
            // under chin and jaw, and the neck in their shadow
            var shade = 1 - 0.2f * Math.Clamp(-normal.Y * 1.4f, 0, 1);
            shade *= 1 - 0.16f * Mathf.SmoothStep(my - 0.035f, my - 0.075f, y) * Mathf.SmoothStep(eyeX - 0.005f, eyeX - 0.04f, at.X);
            var blush = 0f;
            if (at.X > eyeX - 0.07f)
            {
                foreach (var e in marks.Eyes) shade -= 0.1f * Spot(at.Z - e.C[2], y - e.C[1] - 0.006f, 0.038f, 0.032f);
                shade -= 0.09f * Spot(at.Z - mz, y - (my + 0.02f), 0.018f, 0.011f);
                shade -= 0.1f * Spot(at.Z - mz, y - (my - 0.019f), 0.024f, 0.01f);
                shade += 0.06f * Spot(z, y - (eyeY - 0.022f), 0.012f, 0.04f);
                shade += 0.05f * Spot(z, y - (eyeY + 0.052f), 0.05f, 0.028f);
                foreach (var side in (ReadOnlySpan<float>)[-1, 1])
                {
                    shade += 0.04f * Spot(z - side * 0.055f, y - (eyeY - 0.022f), 0.028f, 0.016f);
                    blush = Math.Max(blush, 0.75f * Spot(z - side * 0.054f, y - (eyeY - 0.04f), 0.036f, 0.027f));
                }
                blush = Math.Max(blush, 0.3f * Spot(z, y - (eyeY - 0.045f), 0.018f, 0.016f));
                blush = Math.Max(blush, 0.2f * Spot(at.Z - mz, y - (my - 0.038f), 0.022f, 0.016f));
            }
            var near = Reach;
            var cell = (Vector3I)(at / Reach).Floor();
            for (var dx = -1; dx <= 1; dx++)
                for (var dy = -1; dy <= 1; dy++)
                    for (var dz = -1; dz <= 1; dz++)
                        if (hair.TryGetValue(cell + new Vector3I(dx, dy, dz), out var list))
                            foreach (var other in list) near = Math.Min(near, at.DistanceTo(other));
            shade *= 1 - 0.14f * (1 - near / Reach);
            colors[v * 4] *= shade;
            colors[v * 4 + 2] = blush;
        }
        return mesh with { Colors = colors };
    }

    /// <summary>Eyes, lids, brows, lips and mouth, each lying on the skin of this head.</summary>
    private static PartMesh Features(PartMesh mesh, FaceMarks marks)
    {
        var positions = new List<Vector3>(mesh.Positions);
        List<float> bones = [.. mesh.Bones], weights = [.. mesh.Weights], colors = [.. mesh.Colors];
        var indices = new List<int>(mesh.Indices);
        var front = marks.Eyes[0].X;
        var skin = new List<(Vector3 A, Vector3 B, Vector3 C)>();
        for (var i = 0; i + 2 < mesh.Indices.Length; i += 3)
        {
            int a = mesh.Indices[i], b = mesh.Indices[i + 1], c = mesh.Indices[i + 2];
            if (mesh.Colors[a * 4 + 3] == 1 && mesh.Positions[a].X > front - 0.08f) skin.Add((mesh.Positions[a], mesh.Positions[b], mesh.Positions[c]));
        }
        // how far forward the skin reaches at this height and side
        float Surface(float y, float z, float otherwise)
        {
            var found = float.MinValue;
            foreach (var (a, b, c) in skin)
            {
                var d = (b.Z - c.Z) * (a.Y - c.Y) + (c.Y - b.Y) * (a.Z - c.Z);
                if (Math.Abs(d) < 1e-9f) continue;
                var u = ((b.Z - c.Z) * (y - c.Y) + (c.Y - b.Y) * (z - c.Z)) / d;
                var v = ((c.Z - a.Z) * (y - c.Y) + (a.Y - c.Y) * (z - c.Z)) / d;
                if (u < -1e-4f || v < -1e-4f || u + v > 1.0001f) continue;
                found = Math.Max(found, u * a.X + v * b.X + (1 - u - v) * c.X);
            }
            return found == float.MinValue ? otherwise : found;
        }

        // what the points now being made belong to (see character.gdshader), and where along it they lie
        var (feature, along) = (0f, 0f);
        int Point(float x, float y, float z, (float R, float G, float B) colour, int kind)
        {
            positions.Add(new Vector3(x, y, z));
            bones.AddRange([marks.Head, feature, along, 0]);
            weights.AddRange([1, 0, 0, 0]);
            colors.AddRange([colour.R, colour.G, colour.B, kind]);
            return positions.Count - 1;
        }
        // Godot's front faces are clockwise; everything here faces forward (+x)
        void Triangle(int a, int b, int c)
        {
            if ((positions[c] - positions[a]).Cross(positions[b] - positions[a]).X < 0) (b, c) = (c, b);
            indices.AddRange([a, b, c]);
        }
        // the quads between two rows of points that were made in pairs
        void Join(int first, int pairs)
        {
            for (var i = 0; i < pairs - 1; i++)
            {
                var k = first + i * 2;
                Triangle(k, k + 2, k + 3);
                Triangle(k, k + 3, k + 1);
            }
        }
        // a line through points (z rising), as wide as half at each of them
        void Strip(Func<float, float, float> x, ReadOnlySpan<(float Y, float Z, float Half)> line, (float, float, float) colour, int kind, float inner = float.NaN, float reach = 1)
        {
            var first = positions.Count;
            for (var i = 0; i < line.Length; i++)
            {
                var (y, z, half) = line[i];
                along = i / (line.Length - 1f) * 2 - 1;
                along *= reach;
                // a brow is told from its inner end
                if (!float.IsNaN(inner)) along = Math.Abs(z - inner) < Math.Abs(line[line.Length - 1 - i].Z - inner) ? Math.Abs(along) : -Math.Abs(along);
                Point(x(y + half, z), y + half, z, colour, kind);
                Point(x(y - half, z), y - half, z, colour, kind);
            }
            along = 0;
            Join(first, line.Length);
        }

        var middle = (marks.Eyes[0].C[2] + marks.Eyes[1].C[2]) / 2;
        var woman = marks.Woman;
        var line = new (float, float, float)[5];
        foreach (var e in marks.Eyes)
        {
            var (cy, cz) = (e.C[1] - 0.001f, e.C[2]);
            // towards the outside of the face along z
            var side = cz > middle ? 1f : -1f;
            var high = woman ? 0.0147f : 0.0134f;
            var wide = 0.021f;

            // the eye lies flat on the face, turned along with it
            var inside = Surface(cy, cz - wide * 0.8f, e.X);
            var outside = Surface(cy, cz + wide * 0.8f, e.X);
            var turn = Math.Clamp((outside - inside) / (1.6f * wide), -0.45f, 0.45f);
            var deep = e.X - 0.004f;
            foreach (var dz in (ReadOnlySpan<float>)[-0.9f, -0.5f, 0, 0.5f, 0.9f])
                foreach (var dy in (ReadOnlySpan<float>)[-0.7f, 0, 0.7f])
                    deep = Math.Max(deep, Surface(cy + dy * high, cz + dz * wide, e.X - 0.004f) - turn * dz * wide);
            float Flat(float z, int layer) => deep + turn * (z - cz) + 0.0008f + layer * 0.00035f;

            void Fan((float Y, float Z) centre, ReadOnlySpan<(float Y, float Z)> rim, int layer, (float, float, float) colour, Func<float, (float, float, float)>? shaded = null)
            {
                var hub = Point(Flat(centre.Z, layer), centre.Y, centre.Z, colour, 0);
                var first = positions.Count;
                foreach (var (y, z) in rim) Point(Flat(z, layer), y, z, shaded?.Invoke((y - cy) / high) ?? colour, 0);
                for (var i = 0; i < rim.Length; i++) Triangle(hub, first + i, first + (i + 1) % rim.Length);
            }
            void Disc(float y, float z, float r, int layer, (float, float, float) colour, float squash = 1)
            {
                Span<(float, float)> rim = stackalloc (float, float)[14];
                for (var i = 0; i < rim.Length; i++)
                {
                    var angle = i * MathF.Tau / rim.Length;
                    rim[i] = (y + MathF.Sin(angle) * r * squash, z + MathF.Cos(angle) * r);
                }
                Fan((y, z), rim, layer, colour);
            }

            // almond: flatter below, the outer corner a little up; the shadow of the lid lies on its upper half. The
            // upper lid rests just over the iris: all of the iris in the white reads as staring
            var lid = high * 0.84f;
            (float Y, float Z)[] almond =
            [
                (cy, cz - wide), (cy + lid * 0.66f, cz - wide * 0.72f), (cy + lid * 0.95f, cz - wide * 0.34f), (cy + lid, cz),
                (cy + lid * 0.95f, cz + wide * 0.34f), (cy + lid * 0.7f, cz + wide * 0.72f), (cy + high * 0.08f, cz + wide),
                (cy - high * 0.55f, cz + wide * 0.68f), (cy - high * 0.82f, cz + wide * 0.3f), (cy - high * 0.85f, cz),
                (cy - high * 0.82f, cz - wide * 0.3f), (cy - high * 0.55f, cz - wide * 0.68f),
            ];
            feature = Eye;
            Fan((cy, cz), almond, 0, (0.78f, 0.75f, 0.72f), t => t > 0.4f ? (0.45f, 0.42f, 0.43f) : (0.74f, 0.71f, 0.68f));
            var (iy, iz) = (cy + 0.0006f, cz - side * 0.0016f);
            var iris = Math.Min(0.0126f, high * 0.9f);
            Disc(iy, iz, iris, 1, (IrisRed * 0.25f, IrisGreen * 0.25f, IrisBlue * 0.25f));
            Disc(iy, iz, iris - 0.0014f, 2, (IrisRed, IrisGreen, IrisBlue));
            Disc(iy - 0.0042f, iz, 0.0072f, 3, (IrisRed * IrisGlow, IrisGreen * IrisGlow, IrisBlue * IrisGlow), 0.62f);
            Disc(iy + 0.0006f, iz, 0.0064f, 4, (0.006f, 0.004f, 0.004f));
            Disc(iy + 0.0048f, iz - 0.0044f, 0.0034f, 5, (1, 1, 1));
            Disc(iy - 0.0038f, iz + 0.0042f, 0.0016f, 5, (1, 1, 1));

            // the lash line: a dark edge over the eye, for a woman heavier and with a flick
            var lash = woman ? 0.0024f : 0.0017f;
            (float Y, float Z, float Half)[] upper =
            [
                (cy + high * 0.02f, cz - wide * 1.02f, lash * 0.55f), (cy + lid * 0.7f, cz - wide * 0.72f, lash * 0.95f),
                (cy + lid * 0.99f, cz - wide * 0.34f, lash), (cy + lid * 1.05f, cz, lash), (cy + lid * 0.99f, cz + wide * 0.34f, lash),
                (cy + lid * 0.73f, cz + wide * 0.72f, lash), (cy + high * 0.1f, cz + wide * 1.02f, lash * 0.7f),
            ];
            var corner = side > 0 ? upper.Length - 1 : 0;
            var (ly, lz, lh) = upper[corner];
            upper[corner] = (ly + (woman ? 0.004f : 0.0005f), lz + side * (woman ? 0.005f : 0.0008f), lh * 0.8f);
            Strip((_, z) => Flat(z, 10), upper, (0.022f, 0.012f, 0.009f), 0);
            feature = 0;

            // the fold of the upper lid above it, and a soft edge of the lower one
            (float, float, float)[] fold =
            [
                (cy + high * 0.82f, cz - wide * 0.85f, 0.0005f), (cy + high * 1.36f, cz - wide * 0.45f, 0.0012f), (cy + high * 1.48f, cz, 0.0013f),
                (cy + high * 1.36f, cz + wide * 0.45f, 0.0012f), (cy + high * 0.85f, cz + wide * 0.9f, 0.0005f),
            ];
            Strip((y, z) => Math.Max(Surface(y, z, e.X) + 0.0012f, Flat(z, 0)), fold, (0.82f, 0, 0.25f), 1);
            (float, float, float)[] under =
            [
                (cy - high * 0.4f, cz - wide * 0.8f, 0.0002f), (cy - high * 0.93f, cz - wide * 0.35f, 0.0011f), (cy - high * 0.97f, cz, 0.0012f),
                (cy - high * 0.93f, cz + wide * 0.35f, 0.0011f), (cy - high * 0.4f, cz + wide * 0.8f, 0.0002f),
            ];
            feature = LowerLid;
            Strip((_, z) => Flat(z, 7), under, (0.9f, 0, 0.15f), 1);
            feature = 0;

            // the lid: skin in the shape of the eye, folded away until this person blinks
            var top = cy + high * 1.18f;
            var first = positions.Count;
            Point(Flat(cz, 9), cy, cz, (top - cy, 0, 0), 4);
            foreach (var (y, z) in almond)
                Point(Flat(cz + (z - cz) * 1.12f, 9), cy + (y - cy) * 1.16f, cz + (z - cz) * 1.12f, (top - cy - (y - cy) * 1.16f, 0, 0), 4);
            for (var i = 0; i < almond.Length; i++) Triangle(first, first + 1 + i, first + 1 + (i + 1) % almond.Length);

            // the brow: a soft arch, the inner end a little thicker; never slanting down to the nose
            var thick = woman ? 0.0029f : 0.0044f;
            var height = cy + high + (woman ? 0.0158f : 0.0142f);
            var inner = cz - side * 0.019f;
            var outer = cz + side * 0.025f;
            (float, float, float)[] brow =
            [
                (height - 0.0008f, inner, thick * 0.85f), (height + 0.0036f, inner + (outer - inner) * 0.3f, thick),
                (height + 0.0054f, inner + (outer - inner) * 0.6f, thick * 0.85f), (height + 0.0042f, inner + (outer - inner) * 0.82f, thick * 0.6f),
                (height - 0.0006f, outer, thick * 0.25f),
            ];
            if (side < 0) Array.Reverse(brow);
            feature = Brow;
            // in front of a fringe that hangs over it
            Strip((y, z) => Math.Max(e.X + 0.0075f, Surface(y, z, e.X) + 0.0035f), brow, (0.55f, 0, 0), 2, inner);
            feature = 0;
        }

        var (my, mz) = (marks.Mouth[1] - 0.001f, marks.Mouth[2]);
        var half = woman ? 0.0232f : 0.0255f;
        float Lip(float u) => my + 0.0078f * u * u - 0.002f;
        float Skinned(float y, float z) => Surface(y, z, front - 0.012f);
        var mouth = new (float, float, float)[9];
        float U(int i) => i / (mouth.Length - 1f) * 2 - 1;

        // the mouth opens downwards from the lips when this person speaks, with the upper teeth showing
        void Opening(float depth, int layer, float teeth)
        {
            var first = positions.Count;
            for (var i = 0; i < mouth.Length; i++)
            {
                var u = U(i) * 0.86f;
                var (top, z) = (Lip(u) - 0.0016f, mz + half * u);
                var drop = depth * (1 - u * u);
                along = u;
                var x = Math.Max(Skinned(top, z), Skinned(top - drop, z)) + 0.001f + layer * 0.0004f;
                feature = UpperLip;
                Point(x, top, z, (0, teeth, 0), 5);
                Point(x, top - drop, z, (drop, teeth, 0), 5);
            }
            (along, feature) = (0, 0);
            Join(first, mouth.Length);
        }
        Opening(0.019f, 0, 0);
        Opening(0.0068f, 1, 1);

        feature = UpperLip;
        for (var i = 0; i < mouth.Length; i++)
        {
            var u = U(i);
            mouth[i] = (Lip(u), mz + half * u, (woman ? 0.0031f : 0.0022f) * (1 - 0.75f * u * u) + 0.0006f);
        }
        // a man's lips are a darker, rosier shade of his own skin
        if (woman) Strip((y, z) => Skinned(y, z) + 0.0024f, mouth, (0.38f, 0.072f, 0.07f), 0);
        else Strip((y, z) => Skinned(y, z) + 0.0024f, mouth, (0.36f, 0, 0.8f), 1);
        for (var i = 0; i < mouth.Length; i++)
        {
            var u = U(i) * (woman ? 0.82f : 0.66f);
            mouth[i] = (Lip(u) - (woman ? 0.0048f : 0.0042f) * (1 - u * u), mz + half * u, (woman ? 0.0034f : 0.0024f) * (1 - u * u) + 0.0002f);
        }
        feature = LowerLip;
        if (woman) Strip((y, z) => Skinned(y, z) + 0.002f, mouth, (0.55f, 0.13f, 0.12f), 0, reach: 0.82f);
        else Strip((y, z) => Skinned(y, z) + 0.002f, mouth, (0.84f, 0, 0.7f), 1, reach: 0.66f);
        feature = 0;
        return new PartMesh([.. positions], [.. bones], [.. weights], [.. colors], [.. indices]);
    }

    /// <summary>Per vertex: does it belong to a connected piece of one paint that is nowhere larger than this?</summary>
    private static bool[] SmallPieces(PartMesh mesh, float size)
    {
        static (Vector3I, float, float, float, float) Key(PartMesh m, int v) =>
            ((Vector3I)(m.Positions[v] * 4096).Round(), m.Colors[v * 4], m.Colors[v * 4 + 1], m.Colors[v * 4 + 2], m.Colors[v * 4 + 3]);
        var node = new Dictionary<(Vector3I, float, float, float, float), int>();
        var of = new int[mesh.Positions.Length];
        for (var v = 0; v < of.Length; v++)
            of[v] = node.TryGetValue(Key(mesh, v), out var n) ? n : node[Key(mesh, v)] = node.Count;
        var parent = Enumerable.Range(0, node.Count).ToArray();
        int Find(int a)
        {
            while (parent[a] != a) a = parent[a] = parent[parent[a]];
            return a;
        }
        for (var i = 0; i + 2 < mesh.Indices.Length; i += 3)
        {
            parent[Find(of[mesh.Indices[i]])] = Find(of[mesh.Indices[i + 1]]);
            parent[Find(of[mesh.Indices[i + 2]])] = Find(of[mesh.Indices[i + 1]]);
        }
        var boxes = new Dictionary<int, Aabb>();
        for (var v = 0; v < of.Length; v++)
        {
            var root = Find(of[v]);
            boxes[root] = boxes.TryGetValue(root, out var box) ? box.Expand(mesh.Positions[v]) : new Aabb(mesh.Positions[v], Vector3.Zero);
        }
        return [.. of.Select(n => boxes[Find(n)].GetLongestAxisSize() < size)];
    }

    /// <summary>
    /// A coarser copy with every point drawn into its cell of a grid. Unlike the thinned levels of the pack it cannot
    /// open a hole: what was closed stays closed, a triangle only shrinks to nothing. Points that follow another bone
    /// keep their own cell, so that the legs do not grow together.
    /// </summary>
    internal static PartMesh Coarse(PartMesh near, float cell)
    {
        // the edge of a part (a hem, a waist) stays where it is: moved, it opens a slit between two parts
        var edge = Hems(near);
        var cells = new Dictionary<(Vector3I, int), (Vector3 Sum, int Count, int First)>();
        var keys = new (Vector3I, int)[near.Positions.Length];
        for (var v = 0; v < keys.Length; v++)
        {
            var heaviest = 0;
            for (var k = 1; k < 4; k++)
                if (near.Weights[v * 4 + k] > near.Weights[v * 4 + heaviest]) heaviest = k;
            var at = near.Positions[v];
            keys[v] = edge.Contains(at) ? ((Vector3I)(at * 100000).Round(), -1 - (int)near.Bones[v * 4 + heaviest]) : ((Vector3I)(at / cell).Floor(), (int)near.Bones[v * 4 + heaviest]);
            cells[keys[v]] = cells.TryGetValue(keys[v], out var c) ? (c.Sum + near.Positions[v], c.Count + 1, c.First) : (near.Positions[v], 1, v);
        }

        var made = new Dictionary<((Vector3I, int), float, float, float, float), int>();
        var positions = new List<Vector3>();
        List<float> bones = [], weights = [], colors = [];
        int Point(int v)
        {
            var key = (keys[v], near.Colors[v * 4], near.Colors[v * 4 + 1], near.Colors[v * 4 + 2], near.Colors[v * 4 + 3]);
            if (made.TryGetValue(key, out var at)) return at;
            var (sum, count, first) = cells[keys[v]];
            positions.Add(sum / count);
            for (var k = 0; k < 4; k++)
            {
                bones.Add(near.Bones[first * 4 + k]);
                weights.Add(near.Weights[first * 4 + k]);
                colors.Add(near.Colors[v * 4 + k]);
            }
            return made[key] = positions.Count - 1;
        }

        var indices = new List<int>();
        for (var i = 0; i + 2 < near.Indices.Length; i += 3)
        {
            int a = near.Indices[i], b = near.Indices[i + 1], c = near.Indices[i + 2];
            if (keys[a] == keys[b] || keys[b] == keys[c] || keys[a] == keys[c]) continue;
            indices.Add(Point(a));
            indices.Add(Point(b));
            indices.Add(Point(c));
        }
        return new PartMesh([.. positions], [.. bones], [.. weights], [.. colors], [.. indices]);
    }

    /// <summary>The points on an edge that only one triangle has: where a part ends.</summary>
    private static HashSet<Vector3> Hems(PartMesh mesh)
    {
        var uses = new Dictionary<(Vector3, Vector3), int>();
        for (var i = 0; i + 2 < mesh.Indices.Length; i += 3)
            for (var k = 0; k < 3; k++)
            {
                Vector3 a = mesh.Positions[mesh.Indices[i + k]], b = mesh.Positions[mesh.Indices[i + (k + 1) % 3]];
                var key = a < b ? (a, b) : (b, a);
                uses[key] = uses.GetValueOrDefault(key) + 1;
            }
        return [.. uses.Where(u => u.Value == 1).SelectMany(u => new[] { u.Key.Item1, u.Key.Item2 })];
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
                    // the second channel of skin marks where stubble grows and the third blushes; only a face sets them
                    if (kind == 1) (colors[v * 4 + 1], colors[v * 4 + 2]) = (0, 0);
                    colors[v * 4 + 3] = kind;
                }
                if (slot == PartSlot.Legs) SlimAnkles(vertices, colors);
                var indices = new int[level.GetProperty("iCount").GetInt32()];
                var from = level.GetProperty("iStart").GetInt32();
                for (var i = 0; i < indices.Length; i++)
                    indices[i] = wide ? BitConverter.ToInt32(blob, indexAt + (from + i) * 4) : BitConverter.ToUInt16(blob, indexAt + (from + i) * 2);
                // Godot's front faces are clockwise, the source's counter-clockwise
                for (var i = 0; i + 2 < indices.Length; i += 3) (indices[i + 1], indices[i + 2]) = (indices[i + 2], indices[i + 1]);
                return new PartMesh(vertices, bones, weights, colors, indices);
            }).ToArray();
            // the pack's own levels of the clothes are full of holes from the middle distance on
            if (slot != PartSlot.Head)
            {
                var fine = slot == PartSlot.Feet ? 0.022f : 0.03f;
                for (var level = 1; level < meshes.Length; level++) meshes[level] = Coarse(meshes[0], fine * (1 + 0.4f * (level - 1)));
            }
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

    /// <summary>
    /// The bare ankle of some legs is as wide as the collar of a shoe and came through it in black teeth: drawn in
    /// round its own middle where a shoe covers it.
    /// </summary>
    private static void SlimAnkles(Vector3[] vertices, float[] colors)
    {
        const float Top = 0.23f, Full = 0.175f, Slim = 0.72f;
        foreach (var side in (bool[])[false, true])
        {
            var ankle = Enumerable.Range(0, vertices.Length)
                .Where(v => vertices[v].Y < Top && colors[v * 4 + 3] == 1 && vertices[v].Z < 0 == side).ToList();
            if (ankle.Count == 0) continue;
            var middle = new Vector2((ankle.Min(v => vertices[v].X) + ankle.Max(v => vertices[v].X)) / 2,
                (ankle.Min(v => vertices[v].Z) + ankle.Max(v => vertices[v].Z)) / 2);
            foreach (var v in ankle)
            {
                var k = Mathf.Lerp(1, Slim, Math.Clamp((Top - vertices[v].Y) / (Top - Full), 0, 1));
                vertices[v] = new Vector3(middle.X + (vertices[v].X - middle.X) * k, vertices[v].Y, middle.Y + (vertices[v].Z - middle.Y) * k);
            }
        }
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
            var flat = rest[bone].Inverse() * Rotation(walk.Rotations, (frame * bones.Length + bone) * 4);
            foreach (var (name, clip) in clips)
                if (name.StartsWith("UAL_") || Enumerable.Range(0, clip.Frames)
                        .All(f => Math.Abs(Rotation(clip.Rotations, (f * bones.Length + bone) * 4).Dot(rest[bone])) >= 0.9998f))
                    Turn(clip, bones.Length, bone, flat);
        }
    }

    /// <summary>How far a foot that stands may turn away from straight ahead.</summary>
    private const float ToeOut = 0.04f;

    /// <summary>
    /// The feet hang from the root, not from the shin; the retargeted clips take the yaw of the other library's
    /// stance: a right foot turned out 45 degrees under a knee that points ahead. A foot that is about flat on the floor
    /// keeps within <see cref="ToeOut"/> of straight ahead; the idle clip says which way that is for each foot.
    /// </summary>
    private static void StraightenFeet(Dictionary<string, Source> clips, PoseSkeleton skeleton, Action<PoseSkeleton, Source, int> pose)
    {
        int hips = skeleton.Bone("Hips"), root = skeleton.Bone("Root");
        pose(skeleton, clips["Idle"], 0);
        var back = skeleton.Turned(hips).Inverse();
        int[] feet = [skeleton.Bone("FootL"), skeleton.Bone("FootR")];
        Quaternion[] ahead = [skeleton.Turned(feet[0]).Inverse(), skeleton.Turned(feet[1]).Inverse()];
        foreach (var (name, clip) in clips)
        {
            // in the water and dead the feet go where the body goes
            if (name.Contains("Swim") || name.Contains("Death")) continue;
            for (var frame = 0; frame < clip.Frames; frame++)
            {
                pose(skeleton, clip, frame);
                // lying or upside down there is no floor to stand on
                if ((skeleton.Turned(hips) * back * Vector3.Up).Y < 0.6f) continue;
                for (var k = 0; k < 2; k++)
                {
                    // the line across the foot says where it heads, however far the toes point down
                    var side = skeleton.Turned(feet[k]) * ahead[k] * Vector3.Right;
                    if (Math.Abs(side.Y) > 0.7f) continue;
                    var turned = MathF.Atan2(-side.Z, side.X);
                    var excess = turned - Math.Clamp(turned, -ToeOut, ToeOut);
                    if (excess == 0) continue;
                    var parent = skeleton.Turned(root);
                    var at = (frame * skeleton.Count + feet[k]) * 4;
                    var q = parent.Inverse() * new Quaternion(Vector3.Up, -excess) * parent * Rotation(clip.Rotations, at);
                    (clip.Rotations[at], clip.Rotations[at + 1], clip.Rotations[at + 2], clip.Rotations[at + 3]) = (q.X, q.Y, q.Z, q.W);
                }
            }
        }
    }

    /// <summary>
    /// The clips of the other library start from arms held out sideways; this rig's arms hang down. The import turned
    /// each hand as far from its rest as theirs was from theirs, so a hanging arm got its hand bent a right angle. Taking
    /// this rig's hand out sideways first, along with the forearm, puts it back in line with the arm.
    /// </summary>
    private static void FixRetargetedWrists(Dictionary<string, Source> clips, PoseSkeleton skeleton)
    {
        skeleton.Rest();
        foreach (var side in (string[])["L", "R"])
        {
            int wrist = skeleton.Bone("Wrist" + side), elbow = skeleton.Bone("LowerArm" + side);
            var forearm = (skeleton.Position(wrist) - skeleton.Position(elbow)).Normalized();
            var outward = skeleton.Position(skeleton.Bone("UpperArm" + side)).X > skeleton.Position(skeleton.Bone("Hips")).X ? Vector3.Right : Vector3.Left;
            var hand = skeleton.Turned(wrist);
            var turn = (hand.Inverse() * PoseSkeleton.FromTo(forearm, outward) * hand).Normalized();
            foreach (var (name, clip) in clips)
                if (name.StartsWith("UAL_")) Turn(clip, skeleton.Count, wrist, turn);
        }
    }

    /// <summary>How far a hand may bend away from its forearm.</summary>
    private const float WristBend = 0.62f;

    /// <summary>No hand of the retargeted clips bends further than a wrist does: the rest of a push or of getting up is eased.</summary>
    private static void EaseWrists(Dictionary<string, Source> clips, PoseSkeleton skeleton, Action<PoseSkeleton, Source, int> pose)
    {
        int[] wrists = [skeleton.Bone("WristL"), skeleton.Bone("WristR")], elbows = [skeleton.Bone("LowerArmL"), skeleton.Bone("LowerArmR")];
        skeleton.Rest();
        var along = new Vector3[2];
        for (var k = 0; k < 2; k++)
            along[k] = skeleton.Turned(wrists[k]).Inverse() * (skeleton.Position(wrists[k]) - skeleton.Position(elbows[k])).Normalized();
        foreach (var (name, clip) in clips)
        {
            if (!name.StartsWith("UAL_")) continue;
            for (var frame = 0; frame < clip.Frames; frame++)
            {
                pose(skeleton, clip, frame);
                for (var k = 0; k < 2; k++)
                {
                    var hand = skeleton.Turned(wrists[k]) * along[k];
                    var arm = (skeleton.Position(wrists[k]) - skeleton.Position(elbows[k])).Normalized();
                    var excess = hand.AngleTo(arm) - WristBend;
                    var axis = hand.Cross(arm);
                    if (excess <= 0 || axis.LengthSquared() < 1e-10f) continue;
                    var parent = skeleton.Turned(elbows[k]);
                    var at = (frame * skeleton.Count + wrists[k]) * 4;
                    var q = (parent.Inverse() * new Quaternion(axis.Normalized(), excess) * parent * Rotation(clip.Rotations, at)).Normalized();
                    (clip.Rotations[at], clip.Rotations[at + 1], clip.Rotations[at + 2], clip.Rotations[at + 3]) = (q.X, q.Y, q.Z, q.W);
                }
            }
        }
    }

    private static void Turn(Source clip, int bones, int bone, Quaternion by)
    {
        for (var f = 0; f < clip.Frames; f++)
        {
            var at = (f * bones + bone) * 4;
            var q = Rotation(clip.Rotations, at) * by;
            (clip.Rotations[at], clip.Rotations[at + 1], clip.Rotations[at + 2], clip.Rotations[at + 3]) = (q.X, q.Y, q.Z, q.W);
        }
    }

    private static float[] Floats(JsonElement array) => array.EnumerateArray().Select(v => v.GetSingle()).ToArray();
    private static Vector3 Vector(JsonElement array) { var v = Floats(array); return new Vector3(v[0], v[1], v[2]); }
    private static Quaternion Rotation(float[] q, int at) => new Quaternion(q[at], q[at + 1], q[at + 2], q[at + 3]).Normalized();
    private static Transform3D Matrix(float[] m) => new(
        new Basis(new Vector3(m[0], m[1], m[2]), new Vector3(m[4], m[5], m[6]), new Vector3(m[8], m[9], m[10])),
        new Vector3(m[12], m[13], m[14]));
}
