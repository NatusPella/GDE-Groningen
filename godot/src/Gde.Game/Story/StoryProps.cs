using Gde.Story;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The things the story puts down (game/js/storyprops3d.js): low-poly, each recognisably what it is. The lasers of
/// the museum are not here: <see cref="HeistView"/> draws the ones that bite.
/// </summary>
internal static class StoryProps
{
    private static readonly Dictionary<int, StandardMaterial3D> Paint = [];

    private const int White = 0xe9e6dc, Red = 0xc8362b, Gold = 0xf2b92e, Slate = 0x5a6678, Steel = 0x8d9196, Dark = 0x2a2c30,
        Wood = 0x8c6239, Plank = 0xb08556, Green = 0x2f7d4f, Orange = 0xe0842a, Brick = 0x9c4a32;

    private static StandardMaterial3D Material(int colour)
    {
        if (Paint.TryGetValue(colour, out var known)) return known;
        return Paint[colour] = new StandardMaterial3D { AlbedoColor = new Color((uint)colour << 8 | 0xff), Roughness = 0.8f };
    }

    /// <summary>"One mattress, three boxes and a pot of mustard": the whole inventory at the portiek.</summary>
    public static Node3D Belongings()
    {
        var node = new Node3D();
        void Box(float w, float h, float d, float x, float y, float z, int colour, Vector3 turn = default) =>
            node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(w, h, d) }, Position = new Vector3(x, y, z), Rotation = turn, MaterialOverride = Material(colour) });
        foreach (var (x, y, z, turn) in (ReadOnlySpan<(float, float, float, float)>)[(0, 0, 0, 0.1f), (0.66f, 0, 0.08f, -0.2f), (0.2f, 0.46f, 0.02f, 0.35f)])
        {
            var spin = new Vector3(0, turn, 0);
            Box(0.56f, 0.46f, 0.46f, x, y + 0.23f, z, Plank, spin);
            // the tape over the lid
            Box(0.1f, 0.006f, 0.47f, x, y + 0.463f, z, White, spin);
        }
        // the mattress leans against the wall
        Box(1.9f, 0.95f, 0.2f, -1.4f, 0.47f, -0.33f, White, new Vector3(-0.2f, 0, 0));
        Box(1.92f, 0.05f, 0.21f, -1.4f, 0.47f, -0.33f, Slate, new Vector3(-0.2f, 0, 0));
        // the mustard
        node.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.07f, BottomRadius = 0.08f, Height = 0.17f, RadialSegments = 8, Rings = 1 }, Position = new Vector3(0.62f, 0.55f, 0.1f), MaterialOverride = Material(Gold) });
        node.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.075f, BottomRadius = 0.075f, Height = 0.03f, RadialSegments = 8, Rings = 1 }, Position = new Vector3(0.62f, 0.65f, 0.1f), MaterialOverride = Material(Red) });
        return node;
    }

    public static Node3D Build(StoryPropKind kind)
    {
        var node = new Node3D();
        MeshInstance3D Part(Mesh mesh, float x, float y, float z, int colour, Vector3 turn = default)
        {
            var part = new MeshInstance3D { Mesh = mesh, Position = new Vector3(x, y, z), Rotation = turn, MaterialOverride = Material(colour) };
            node.AddChild(part);
            return part;
        }
        void Box(float w, float h, float d, float x, float y, float z, int colour, Vector3 turn = default) =>
            Part(new BoxMesh { Size = new Vector3(w, h, d) }, x, y, z, colour, turn);
        void Rod(float radius, float length, float x, float y, float z, int colour, Vector3 turn = default, float top = -1) =>
            Part(new CylinderMesh { TopRadius = top < 0 ? radius : top, BottomRadius = radius, Height = length, RadialSegments = 8, Rings = 1 }, x, y, z, colour, turn);
        void Ball(float radius, float x, float y, float z, int colour, float stretch = 1) =>
            Part(new SphereMesh { Radius = radius, Height = radius * 2 * stretch, RadialSegments = 8, Rings = 5 }, x, y, z, colour);

        var flat = new Vector3(Mathf.Pi / 2, 0, 0);
        switch (kind)
        {
            case StoryPropKind.Bird:
                node.AddChild(ModelRegister.Node(ModelRegister.Pigeon));
                break;
            case StoryPropKind.Safe:
                Box(0.9f, 0.95f, 0.75f, 0, 0.55f, 0, Dark);
                Box(0.76f, 0.81f, 0.04f, 0, 0.55f, 0.39f, Steel);
                Rod(0.13f, 0.06f, -0.08f, 0.62f, 0.43f, Gold, flat);
                for (var i = 0; i < 3; i++) Box(0.28f, 0.025f, 0.025f, 0.2f, 0.55f, 0.44f, White, new Vector3(0, 0, i * Mathf.Pi / 3));
                foreach (var y in (ReadOnlySpan<float>)[0.3f, 0.8f]) Rod(0.035f, 0.14f, -0.4f, y, 0.41f, White);
                foreach (var x in (ReadOnlySpan<float>)[-0.35f, 0.35f]) Box(0.14f, 0.08f, 0.6f, x, 0.04f, 0, Dark);
                break;
            case StoryPropKind.Cabinet:
                Box(0.9f, 0.12f, 0.45f, 0, 0.06f, 0, Steel);
                Box(0.8f, 1.3f, 0.35f, 0, 0.77f, 0, Green);
                Box(0.9f, 0.08f, 0.45f, 0, 1.46f, 0, Steel);
                Box(0.015f, 1.2f, 0.02f, 0, 0.77f, 0.19f, Dark);
                Box(0.04f, 0.16f, 0.05f, 0.08f, 0.8f, 0.2f, White);
                Box(0.22f, 0.22f, 0.02f, -0.2f, 1.1f, 0.19f, Gold, new Vector3(0, 0, Mathf.Pi / 4));
                Box(0.05f, 0.13f, 0.025f, -0.2f, 1.1f, 0.2f, Dark, new Vector3(0, 0, -0.35f));
                for (var i = 0; i < 4; i++) Box(0.26f, 0.025f, 0.02f, 0.2f, 0.3f + i * 0.07f, 0.19f, Dark);
                break;
            case StoryPropKind.Crate:
                foreach (var (x, y, size, turn) in (ReadOnlySpan<(float, float, float, float)>)[(0, 0, 0.8f, 0), (0.18f, 0.8f, 0.55f, 0.4f)])
                {
                    var spin = new Vector3(0, turn, 0);
                    Box(size * 0.94f, size * 0.7f, size * 0.94f, x, y + size * 0.37f, 0, Plank, spin);
                    Box(size, size * 0.09f, size, x, y + size * 0.05f, 0, Wood, spin);
                    Box(size, size * 0.09f, size, x, y + size * 0.72f, 0, Wood, spin);
                    Box(size * 0.1f, size * 0.7f, size, x, y + size * 0.38f, 0, Wood, spin);
                }
                break;
            case StoryPropKind.Oven:
                Box(1.4f, 0.88f, 0.7f, 0, 0.44f, 0, Steel);
                Box(1.44f, 0.05f, 0.74f, 0, 0.9f, 0, Dark);
                Box(0.66f, 0.45f, 0.03f, -0.28f, 0.4f, 0.36f, Dark);
                Box(0.56f, 0.03f, 0.04f, -0.28f, 0.68f, 0.39f, White);
                for (var i = 0; i < 4; i++) Rod(0.035f, 0.05f, 0.15f + i * 0.15f, 0.75f, 0.37f, White, flat);
                foreach (var x in (ReadOnlySpan<float>)[-0.4f, 0.1f]) Rod(0.16f, 0.02f, x, 0.935f, 0, Steel);
                Rod(0.15f, 0.18f, -0.4f, 1.04f, 0, Red, default, 0.17f);
                Rod(0.02f, 0.26f, -0.13f, 1.08f, 0, Dark, new Vector3(0, 0, Mathf.Pi / 2));
                Box(1.5f, 0.18f, 0.5f, 0, 2.0f, -0.1f, Steel);
                Box(0.3f, 0.5f, 0.25f, 0, 2.34f, -0.2f, Steel);
                break;
            case StoryPropKind.Ball:
                Ball(0.15f, 0, 0.15f, 0, White);
                foreach (var at in (ReadOnlySpan<Vector3>)[new(0, 1, 0), new(0.9f, 0.1f, 0.4f), new(-0.8f, 0, 0.6f), new(0.1f, -0.1f, -1)])
                {
                    var spot = at.Normalized() * 0.13f;
                    Ball(0.05f, spot.X, 0.15f + spot.Y, spot.Z, Dark);
                }
                break;
            case StoryPropKind.Net:
                foreach (var x in (ReadOnlySpan<float>)[-3, 3]) Rod(0.05f, 1.05f, x, 0.52f, 0, Steel);
                Box(6, 0.07f, 0.04f, 0, 0.95f, 0, White);
                for (var i = 0; i < 4; i++) Box(6, 0.012f, 0.012f, 0, 0.35f + i * 0.15f, 0, Dark);
                for (var i = 0; i <= 24; i++) Box(0.012f, 0.6f, 0.012f, -3 + i * 0.25f, 0.63f, 0, Dark);
                break;
            case StoryPropKind.Egg:
                Rod(0.3f, 0.08f, 0, 0.04f, 0, Dark);
                Rod(0.2f, 0.6f, 0, 0.38f, 0, Brick);
                Rod(0.27f, 0.06f, 0, 0.71f, 0, White);
                Ball(0.16f, 0, 0.93f, 0, Gold, 1.25f);
                break;
            case StoryPropKind.Container or StoryPropKind.ShortContainer:
                var length = kind == StoryPropKind.Container ? 12.2f : 6.1f;
                var paint = kind == StoryPropKind.Container ? 0x2d6a86 : 0xb8703a;
                Box(length, 2.5f, 2.44f, 0, 1.25f, 0, paint);
                // the ribs, so that a long box reads as a sea container
                for (var i = 1; i < length; i += 2) Box(0.12f, 2.3f, 2.52f, i - length / 2, 1.25f, 0, Dark);
                break;
            case StoryPropKind.Flag:
                Rod(0.04f, 2.4f, 0, 1.2f, 0, White);
                Ball(0.07f, 0, 2.45f, 0, Gold);
                // chequered, so that a waypoint of a race reads as one
                for (var i = 0; i < 4; i++)
                    for (var j = 0; j < 3; j++) Box(0.22f, 0.18f, 0.04f, 0.15f + i * 0.22f, 2.25f - j * 0.18f, 0, (i + j) % 2 == 0 ? Dark : White);
                Rod(0.18f, 0.08f, 0, 0.04f, 0, Dark);
                break;
            case StoryPropKind.Ring:
                Part(new TorusMesh { InnerRadius = 11, OuterRadius = 12.5f }, 0, 40, 0, Gold, new Vector3(Mathf.Pi / 2, -1.33f + Mathf.Pi / 2, 0));
                break;
        }
        return node;
    }
}
