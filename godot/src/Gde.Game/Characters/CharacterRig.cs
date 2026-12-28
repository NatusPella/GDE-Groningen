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
    public const float IrisRed = 0.075f, IrisGreen = 0.032f, IrisBlue = 0.014f;

    /// <summary>
    /// The face of the near level of every head: the pack has flat dark squares for eyes, heavy brows and no mouth.
    /// Eyes (white, iris, glint, lash line), soft arched brows in the hair colour, lips with a slight smile, two
    /// eyelids and a mouth opening (kind 4 and 5, which the shader keeps shut until this person blinks or speaks).
    /// The pack's own eyes and brows take the skin colour. The points are in bind space like the rest of the head.
    /// </summary>
    private static void AddFaces(JsonElement man, Part[] heads, byte head, bool woman)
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

            var mouth = Floats(face.GetProperty("mouth"));
            var eyes = face.GetProperty("eyes").EnumerateArray().Select(e => (C: Floats(e.GetProperty("c")),
                X: e.GetProperty("x").GetSingle(), H: e.GetProperty("h").GetSingle(), W: e.GetProperty("w").GetSingle())).ToArray();
            var middle = (eyes[0].C[2] + eyes[1].C[2]) / 2;

            // the pack's eyes and brows become skin; skin low on the face is marked for stubble. Eyes and brows are small
            // pieces of their own: a lock of hair that hangs past the eye is not one, and stays
            var small = SmallPieces(mesh, 0.06f);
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
                else if (kind == 1)
                    colors[v * 4 + 1] = at.X > 0.09f && at.Y < mouth[1] + 0.02f && at.Y > mouth[1] - 0.125f && Math.Abs(at.Z - mouth[2]) < 0.11f ? 1 : 0;
            }

            // what the points now being made belong to (see character.gdshader), and where along it they lie
            var (feature, along) = (0f, 0f);
            float innerZ = 0, outerZ = 1;
            int Point(float x, float y, float z, float r, float g, float b, int kind)
            {
                positions.Add(new Vector3(x, y, z));
                bones.AddRange([head, feature, along, 0]);
                weights.AddRange([1, 0, 0, 0]);
                colors.AddRange([r, g, b, kind]);
                return positions.Count - 1;
            }
            // Godot's front faces are clockwise; everything here faces forward (+x)
            void Triangle(int a, int b, int c)
            {
                if ((positions[c] - positions[a]).Cross(positions[b] - positions[a]).X < 0) (b, c) = (c, b);
                indices.AddRange([a, b, c]);
            }
            // a flat shape around its middle
            void Fan(float x, (float Y, float Z) centre, ReadOnlySpan<(float Y, float Z)> rim, float r, float g, float b, int kind = 0)
            {
                var hub = Point(x, centre.Y, centre.Z, r, g, b, kind);
                var first = positions.Count;
                foreach (var (y, z) in rim) Point(x, y, z, r, g, b, kind);
                for (var i = 0; i < rim.Length; i++) Triangle(hub, first + i, first + (i + 1) % rim.Length);
            }
            void Ellipse(float x, float y, float z, float high, float wide, int sides, float r, float g, float b)
            {
                var rim = new (float, float)[sides];
                for (var i = 0; i < sides; i++)
                {
                    var angle = i * MathF.Tau / sides;
                    rim[i] = (y + MathF.Sin(angle) * high, z + MathF.Cos(angle) * wide);
                }
                Fan(x, (y, z), rim, r, g, b);
            }
            // a line through points (z rising), as wide as half at each of them
            void Strip(float x, ReadOnlySpan<(float Y, float Z, float Half)> line, float r, float g, float b, int kind)
            {
                var first = positions.Count;
                for (var i = 0; i < line.Length; i++)
                {
                    var (y, z, half) = line[i];
                    // z rises along the line: -1 at its start, +1 at its end; a brow is told from its inner end
                    along = i / (line.Length - 1f) * 2 - 1;
                    if (feature == -2) along = (z - innerZ) / (outerZ - innerZ) * -2 + 1;
                    Point(x, y + half, z, r, g, b, kind);
                    Point(x, y - half, z, r, g, b, kind);
                }
                along = 0;
                for (var i = 0; i < line.Length - 1; i++)
                {
                    var k = first + i * 2;
                    Triangle(k, k + 2, k + 3);
                    Triangle(k, k + 3, k + 1);
                }
            }

            var line = new (float, float, float)[7];
            foreach (var e in eyes)
            {
                var (cy, cz) = (e.C[1], e.C[2]);
                // towards the outside of the face along z
                var out_ = cz > middle ? 1f : -1f;
                var high = woman ? 0.0125f : 0.0112f;
                var wide = 0.0185f;
                // almond: flatter below, the outer corner a little up
                (float, float)[] almond =
                [
                    (cy, cz - wide), (cy + high * 0.8f, cz - wide * 0.55f), (cy + high, cz), (cy + high * 0.85f, cz + wide * 0.55f),
                    (cy, cz + wide), (cy - high * 0.7f, cz + wide * 0.55f), (cy - high * 0.82f, cz), (cy - high * 0.7f, cz - wide * 0.55f),
                ];
                Fan(e.X + 0.0014f, (cy, cz), almond, 0.72f, 0.69f, 0.66f);
                Ellipse(e.X + 0.002f, cy + 0.0005f, cz - out_ * 0.001f, high * 0.95f, 0.0092f, 10, IrisRed, IrisGreen, IrisBlue);
                Ellipse(e.X + 0.0025f, cy + 0.0005f, cz - out_ * 0.001f, 0.0048f, 0.0045f, 8, 0.008f, 0.006f, 0.005f);
                Ellipse(e.X + 0.003f, cy + 0.0045f, cz - out_ * 0.001f - 0.0034f, 0.0022f, 0.0022f, 6, 0.95f, 0.95f, 0.95f);

                // the lash line: a dark edge over the eye, for a woman heavier and with a flick
                var lash = woman ? 0.0021f : 0.0012f;
                var flick = woman ? 0.006f : 0.001f;
                (float, float, float)[] upper =
                [
                    (cy + high * 0.05f, cz - wide, lash * 0.7f), (cy + high * 0.82f, cz - wide * 0.55f, lash), (cy + high * 1.04f, cz, lash),
                    (cy + high * 0.88f, cz + wide * 0.55f, lash), (cy + high * 0.05f, cz + wide, lash * 0.7f),
                ];
                var corner = out_ > 0 ? 4 : 0;
                var (ly, lz, lh) = upper[corner];
                upper[corner] = (ly + flick * 0.6f, lz + out_ * flick, lh);
                Strip(e.X + 0.0034f, upper, 0.018f, 0.011f, 0.008f, 0);

                // the lid: skin in the shape of the eye, folded away until this person blinks
                var top = cy + high * 1.15f;
                var first = positions.Count;
                Point(e.X + 0.0038f, cy, cz, top - cy, 0, 0, 4);
                foreach (var (y, z) in almond) Point(e.X + 0.0038f, cy + (y - cy) * 1.12f, cz + (z - cz) * 1.1f, top - cy - (y - cy) * 1.12f, 0, 0, 4);
                for (var i = 0; i < almond.Length; i++) Triangle(first, first + 1 + i, first + 1 + (i + 1) % almond.Length);

                // the brow: a soft arch, the inner end a little thicker; never slanting down to the nose
                var thick = woman ? 0.0024f : 0.0038f;
                var at = cy + high + (woman ? 0.0165f : 0.0145f);
                var inner = cz - out_ * 0.017f;
                var outer = cz + out_ * 0.022f;
                (float, float, float)[] brow =
                [
                    (at, inner, thick), (at + 0.0038f, inner + (outer - inner) * 0.35f, thick), (at + 0.0046f, inner + (outer - inner) * 0.68f, thick * 0.8f),
                    (at + 0.0005f, outer, thick * 0.35f),
                ];
                if (out_ < 0) Array.Reverse(brow);
                (innerZ, outerZ, feature) = (inner, outer, -2);
                Strip(e.X + 0.0095f, brow, 0.55f, 0, 0, 2);
                feature = 0;
            }

            var front = eyes[0].X + 0.0005f;
            var (my, mz) = (mouth[1] - 0.001f, mouth[2]);
            var half = woman ? 0.0215f : 0.0245f;
            for (var i = 0; i < line.Length; i++)
            {
                var u = i / (line.Length - 1f) * 2 - 1;
                line[i] = (my + 0.0065f * u * u - 0.0015f, mz + half * u, (woman ? 0.0032f : 0.0022f) * (1 - 0.7f * u * u) + 0.0006f);
            }
            feature = -1;
            if (woman)
            {
                Strip(front, line, 0.36f, 0.075f, 0.07f, 0);
                for (var i = 0; i < line.Length; i++)
                {
                    var u = i / (line.Length - 1f) * 2 - 1;
                    line[i] = (my + 0.0065f * u * u - 0.0068f + 0.003f * u * u, mz + half * 0.82f * u, 0.0032f * (1 - u * u) + 0.0004f);
                }
                Strip(front, line, 0.48f, 0.12f, 0.11f, 0);
            }
            // a man's lips are a darker shade of his own skin
            else Strip(front, line, 0.3f, 0, 0.3f, 1);
            feature = 0;

            // the mouth opens downwards from the lips when this person speaks
            {
                var top = my - 0.002f;
                Span<(float, float)> plate = [(top, mz - 0.012f), (top, mz + 0.012f), (top - 0.012f, mz + 0.008f), (top - 0.012f, mz - 0.008f)];
                var first = positions.Count;
                foreach (var (y, z) in plate) Point(front + 0.0006f, y, z, top - y, 0, 0, 5);
                Triangle(first, first + 1, first + 2);
                Triangle(first, first + 2, first + 3);
            }
            part.Levels[0] = new PartMesh([.. positions], [.. bones], [.. weights], [.. colors], [.. indices]);
        }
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
                    // the second channel of skin marks where stubble grows; only the near level of a face sets it
                    if (kind == 1) colors[v * 4 + 1] = 0;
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
