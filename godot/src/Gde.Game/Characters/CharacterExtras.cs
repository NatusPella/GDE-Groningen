using Godot;

namespace Gde.Game.Characters;

/// <summary>
/// What a dressed character wears on top of the modelled parts: hats, glasses, beards, bags, skirts and long hair, as
/// small low-poly pieces on a bone (models3d_clothing.js, models3d_hair.js).
/// </summary>
public sealed partial class CharacterExtras : Node3D
{
    private static readonly Dictionary<int, StandardMaterial3D> Paints = [];
    private readonly List<(Node3D Node, int Bone)> _bones = [];

    public void Place(Transform3D instance, CharacterRig rig, in PoseMix mix, float[] live, int upperMask, int hips)
    {
        Transform = instance;
        // the pieces are modelled on the figure as it stands in the first frame of the idle clip
        foreach (var (node, bone) in _bones) node.Transform = mix.Bone(rig, live, bone, upperMask, hips) * rig.Pose(0, bone).AffineInverse();
    }

    public static CharacterExtras Build(CharacterRig rig, PersonStyle style)
    {
        var extras = new CharacterExtras();
        var head = rig.Heads.GetValueOrDefault(style.Head, rig.Heads.Values.First());
        // model space: feet on 0, facing +Z. Heights of the body as shares of the top of the head
        var top = head.End.Y;
        var centre = head.GetCenter();
        float wide = Math.Min(head.Size.X, 0.2f), deep = Math.Min(head.Size.Z, 0.22f);
        float front = centre.Z + deep / 2, back = centre.Z - deep / 2;
        float eyes = top - 0.14f, mouth = top - 0.205f, chest = top * 0.72f, hips = top * 0.52f;

        foreach (var (kind, color) in style.Extras)
        {
            var slot = kind[..kind.IndexOf('.')];
            var sort = kind[(slot.Length + 1)..];
            Node3D on(string bone) => extras.On(rig, bone);
            void Box(Node3D node, float x, float y, float z, float w, float h, float d, int c) => Part(node, new BoxMesh { Size = new Vector3(w, h, d) }, new Vector3(x, y, z), c);
            void Ball(Node3D node, float x, float y, float z, float r, int c) =>
                Part(node, new SphereMesh { Radius = r, Height = r * 2, RadialSegments = 7, Rings = 4 }, new Vector3(x, y, z), c);
            switch (slot)
            {
                case "hat":
                {
                    var n = on("Head");
                    if (sort == "band") Box(n, 0, top - 0.1f, centre.Z, wide + 0.02f, 0.035f, deep + 0.02f, color);
                    else if (sort is "tiara" or "krans") Box(n, 0, top - 0.02f, centre.Z, wide * 0.8f, 0.04f, deep * 0.8f, color);
                    else
                    {
                        var high = sort == "beanie" ? 0.13f : sort == "konijn" ? 0.19f : 0.085f;
                        Box(n, 0, top - 0.115f + high / 2, centre.Z - 0.01f, wide + 0.03f, high, deep + 0.03f, color);
                        if (sort is "cap" or "tammo" or "polhat") Box(n, 0, top - 0.105f, front + 0.05f, wide * 0.8f, 0.02f, 0.09f, color);
                        if (sort == "flatcap") Box(n, 0, top - 0.095f, front + 0.03f, wide * 0.9f, 0.03f, 0.07f, color);
                        if (sort == "sluier") Box(n, 0, top - 0.3f, back - 0.02f, wide + 0.04f, 0.5f, 0.03f, color);
                    }
                    break;
                }
                case "glasses":
                {
                    var n = on("Head");
                    for (var side = -1; side <= 1; side += 2) Box(n, side * 0.062f, eyes, front + 0.012f, 0.082f, 0.045f, 0.015f, sort == "shades" ? 0x15171a : color);
                    Box(n, 0, eyes + 0.012f, front + 0.012f, 0.05f, 0.012f, 0.012f, color);
                    break;
                }
                case "face":
                {
                    var n = on("Head");
                    if (sort is "moustache" or "goatee") Box(n, 0, mouth + 0.03f, front + 0.008f, 0.1f, 0.025f, 0.02f, color);
                    if (sort == "goatee") Box(n, 0, mouth - 0.035f, front, 0.06f, 0.05f, 0.03f, color);
                    if (sort == "beard") Box(n, 0, mouth - 0.025f, front - 0.04f, wide * 0.75f, 0.07f, 0.1f, color);
                    if (sort == "stubble") Box(n, 0, mouth - 0.055f, front - 0.04f, wide * 0.55f, 0.03f, 0.08f, color);
                    break;
                }
                case "neck":
                    Box(on("Neck"), 0, top - 0.36f, centre.Z, 0.2f, 0.07f, 0.2f, color);
                    break;
                case "jewel":
                    Box(on("Chest"), 0, chest + 0.1f, 0.14f, 0.13f, 0.018f, 0.015f, color);
                    break;
                case "back":
                    if (sort == "backpack") Box(on("Chest"), 0, chest, -0.19f, 0.28f, 0.34f, 0.14f, color);
                    else
                    {
                        Box(on("Hips"), 0.25f, hips, 0, 0.09f, 0.2f, 0.26f, color);
                        Box(on("Chest"), 0.19f, chest, 0.02f, 0.025f, top * 0.22f, 0.04f, color);
                    }
                    break;
                case "wrist" or "hands":
                {
                    // the hands hang beside the hips at rest
                    for (var side = -1; side <= 1; side += slot == "hands" ? 2 : 3)
                        Box(on(side < 0 ? "WristR" : "WristL"), side * 0.33f, hips + (slot == "hands" ? -0.04f : 0.05f), 0,
                            slot == "hands" ? 0.09f : 0.075f, slot == "hands" ? 0.1f : 0.03f, 0.09f, color);
                    break;
                }
                case "skirt":
                {
                    var low = sort == "coat" ? top * 0.3f : sort == "dress" ? top * 0.32f : top * 0.36f;
                    Part(on("Hips"), new CylinderMesh { TopRadius = 0.17f, BottomRadius = 0.25f, Height = hips - low, RadialSegments = 8, CapTop = false },
                        new Vector3(0, (hips + low) / 2, 0), color);
                    break;
                }
                case "hair":
                {
                    var n = on("Head");
                    if (sort == "bun") Ball(n, 0, top - 0.04f, back, 0.085f, color);
                    else if (sort == "ponytail") Box(n, 0, eyes - 0.1f, back - 0.05f, 0.09f, 0.26f, 0.08f, color);
                    else if (sort == "braid") for (var i = 0; i < 4; i++) Ball(n, 0, eyes - 0.06f - i * 0.085f, back - 0.04f, 0.05f - i * 0.006f, color);
                    else if (sort == "pigtails") for (var side = -1; side <= 1; side += 2) Box(n, side * (wide / 2 + 0.03f), eyes - 0.08f, centre.Z - 0.05f, 0.07f, 0.2f, 0.07f, color);
                    else if (sort == "mohawk") for (var i = 0; i < 4; i++) Box(n, 0, top + 0.02f, front - 0.06f - i * 0.075f, 0.04f, 0.09f, 0.06f, color);
                    else
                    {
                        var r = sort == "afro" ? 0.11f : 0.06f;
                        foreach (var (x, y, z) in ((float, float, float)[])[(0, 1, 0), (1, 0.4f, 0), (-1, 0.4f, 0), (0, 0.6f, -1), (0.7f, 0.8f, -0.6f), (-0.7f, 0.8f, -0.6f), (0.6f, 0.8f, 0.5f), (-0.6f, 0.8f, 0.5f)])
                            Ball(n, x * wide * 0.45f, top - 0.14f + y * 0.12f, centre.Z - 0.02f + z * deep * 0.4f, r, color);
                    }
                    break;
                }
            }
        }
        return extras;
    }

    private Node3D On(CharacterRig rig, string bone)
    {
        var node = new Node3D();
        AddChild(node);
        _bones.Add((node, Math.Max(0, Array.IndexOf(rig.BoneNames, bone))));
        return node;
    }

    private static void Part(Node3D parent, Mesh mesh, Vector3 at, int color)
    {
        if (!Paints.TryGetValue(color, out var paint))
            Paints[color] = paint = new StandardMaterial3D { AlbedoColor = new Color((uint)color << 8 | 0xff), Roughness = 0.8f };
        parent.AddChild(new MeshInstance3D { Mesh = mesh, Position = at, MaterialOverride = paint });
    }
}
