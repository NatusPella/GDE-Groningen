using Godot;

namespace Gde.Game.Street;

/// <summary>
/// What makes the flat of the tower look lived in and finished, on top of the baked model: the roof door, the frames and
/// leaves of the inner doorways, the picture on the television, pictures on the walls, rugs and pillows. Whatever hangs
/// on a wall sinks or goes with it, so nothing floats over a wall that is down.
/// </summary>
public sealed partial class FlatScene
{
    // Doors keep standing in their wall and shrink with it; things that hang on it are taken away
    private readonly List<(int Wall, int Other, Node3D Node, bool Hang)> _onWalls = [];
    private readonly FlatPaint _paint = new();

    private static readonly Color Trim = new("ddd5c4"), Leaf = new("b9a184"), Brass = new("d9a53a"), Dark = new("2b2d30");

    private void Finish(IReadOnlyList<float[]> walls, double depth)
    {
        FrontDoor((float)depth);
        RoofDoor();
        Doorways(walls);
        Television();
        Pictures();
        Furnishings();
    }

    // two windows in the front wall of a home of the story
    private void Windows(float width)
    {
        foreach (var x in (ReadOnlySpan<float>)[width * 0.27f, width * 0.73f])
        {
            var window = On(x, 0, true);
            Box(window, x, 1.45f, 0.08f, 1.5f, 1.15f, 0.02f, Trim);
            Box(window, x, 1.45f, 0.095f, 1.34f, 0.99f, 0.012f, new Color("a9d3ee"));
            Box(window, x, 1.12f, 0.103f, 1.34f, 0.33f, 0.006f, new Color("6f9a4a"));
            Box(window, x, 1.45f, 0.11f, 0.05f, 0.99f, 0.01f, Trim);
            Box(window, x, 0.86f, 0.14f, 1.62f, 0.05f, 0.14f, Trim);
        }
    }

    // the yard round a home of the story: grass, a path to the front door, a hedge and trees beyond it
    private void Garden(float width, float depth)
    {
        var (cx, cz) = (width / 2, depth / 2);
        Box(this, cx, -0.14f, cz, 300, 0.1f, 300, new Color("6f8456"));
        Box(this, cx, -0.085f, cz, width + 1.2f, 0.02f, depth + 1.2f, new Color("9a958b"));
        Box(this, cx, -0.08f, depth + 5, 1.5f, 0.02f, 10, new Color("a8a299"));
        var hedge = new Color("46663a");
        float left = -6, right = width + 6, front = -7, back = depth + 9;
        Box(this, cx, 0.35f, front, right - left, 0.9f, 0.6f, hedge);
        foreach (var x in (ReadOnlySpan<float>)[left, right]) Box(this, x, 0.35f, (front + back) / 2, 0.6f, 0.9f, back - front, hedge);
        foreach (var half in (ReadOnlySpan<float>)[-1, 1])
            Box(this, cx + half * ((right - left) / 4 + 0.6f), 0.35f, back, (right - left) / 2 - 1.2f, 0.9f, 0.6f, hedge);
        var random = new Random((int)(width * 100 + depth));
        for (var i = 0; i < 46; i++)
        {
            var x = cx + random.Next(-28, 29);
            var z = cz + random.Next(-28, 29);
            if (x > left - 1.5f && x < right + 1.5f && z > front - 1.5f && z < back + 1.5f) continue;
            var size = 1.6f + random.NextSingle() * 1.4f;
            Box(this, x, 0.9f, z, 0.3f, 2, 0.3f, new Color("5b4632"));
            var leaves = new Color(i % 2 == 0 ? "4f7a3a" : "5d8a42");
            Box(this, x, 1.9f + size / 2, z, size * 1.3f, size, size * 1.3f, leaves);
            Box(this, x, 1.9f + size, z, size * 0.8f, size * 0.7f, size * 0.8f, leaves.Lightened(0.08f));
        }
    }

    private void FollowWalls()
    {
        foreach (var (wall, other, node, hang) in _onWalls)
        {
            var share = Math.Min(_walls[wall].Shown[0], _walls[other].Shown[0]);
            if (hang) node.Visible = share > 0.97f;
            else node.Scale = new Vector3(1, share, 1);
        }
    }

    /// <summary>Puts a thing in the room; against a wall it goes when that wall is down.</summary>
    public void Hang(Node3D thing, float x, float z) => On(x, z, true).AddChild(thing);

    // the wall of the plan a point lies against, or -1
    private int WallAt(float x, float z)
    {
        for (var i = 0; i < _walls.Count; i++)
        {
            var w = _walls[i].Line;
            Vector2 a = new(w[0], w[1]), b = new(w[2], w[3]), p = new(x, z);
            if (Geometry2D.GetClosestPointToSegment(p, a, b).DistanceTo(p) < 0.25f) return i;
        }
        return -1;
    }

    // a node that belongs to the wall at this point
    private Node3D On(float x, float z, bool hang)
    {
        var node = new Node3D();
        AddChild(node);
        if (WallAt(x, z) is var wall and >= 0) _onWalls.Add((wall, wall, node, hang));
        return node;
    }

    private void Box(Node3D on, float x, float y, float z, float w, float h, float d, Color colour) => _paint.Box(on, x, y, z, w, h, d, colour);

    private sealed class FlatPaint
    {
        private readonly Dictionary<Color, StandardMaterial3D> _materials = [];

        public void Box(Node3D on, float x, float y, float z, float w, float h, float d, Color colour)
        {
            if (!_materials.TryGetValue(colour, out var material))
                _materials[colour] = material = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.85f };
            on.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(w, h, d), Material = material }, Position = new Vector3(x, y, z) });
        }
    }

    // the lamp over the front door and the number beside it go when the back wall is down
    private void FrontDoor(float depth)
    {
        var hung = On(1.7f, depth, true);
        if (_parts.Remove("doorlamp", out var lamp))
        {
            RemoveChild(lamp);
            hung.AddChild(lamp);
        }
        Sign(hung, "11.03", new Vector3(2.5f, 1.55f, depth - 0.15f), Mathf.Pi, 0.0022f);
    }

    private void RoofDoor() => RoofDoor(On(0, RoofDoorZ, false), On(0, RoofDoorZ, true));

    internal const float RoofDoorZ = 6.6f;

    /// <summary>
    /// The door to the stairs up to the roof, in the west wall of the hall; the flat of the films has the same one. The
    /// door shrinks with its wall, the sign goes.
    /// </summary>
    internal static void RoofDoor(Node3D door, Node3D sign)
    {
        const float x = 0.09f, z = RoofDoorZ;
        var flat = new FlatPaint();
        flat.Box(door, x, 1.05f, z, 0.04f, 2.08f, 0.94f, new Color("5f7d8c"));
        foreach (var side in (ReadOnlySpan<float>)[-0.52f, 0.52f]) flat.Box(door, x, 1.08f, z + side, 0.1f, 2.16f, 0.1f, Trim);
        flat.Box(door, x, 2.2f, z, 0.1f, 0.1f, 1.14f, Trim);
        flat.Box(door, x + 0.05f, 1.05f, z - 0.32f, 0.06f, 0.05f, 0.14f, Brass);
        flat.Box(door, x + 0.03f, 0.3f, z, 0.01f, 0.32f, 0.72f, new Color("8a9096"));
        Sign(sign, "DAK", new Vector3(x + 0.035f, 1.68f, z), Mathf.Pi / 2, 0.0028f);
    }

    // a frame in every doorway of the plan and, where the gap is as wide as a door, the leaf standing open beside it
    private void Doorways(IReadOnlyList<float[]> walls)
    {
        for (var i = 0; i < walls.Count; i++)
        for (var j = 0; j < walls.Count; j++)
        {
            float[] a = walls[i], b = walls[j];
            var flat = a[1] == a[3];
            // two pieces on one line with a gap from the end of a to the start of b
            if (flat != (b[1] == b[3]) || (flat ? a[1] != b[1] : a[0] != b[0])) continue;
            var (from, to) = flat ? (a[2], b[0]) : (a[3], b[1]);
            if (to - from is not (> 0.7f and < 1.6f)) continue;
            var across = flat ? a[1] : a[0];
            var frame = new Node3D();
            AddChild(frame);
            _onWalls.Add((i, j, frame, false));
            Vector3 At(float along, float y, float off) => flat ? new(along, y, across + off) : new(across + off, y, along);
            void Piece(Node3D on, float along, float y, float off, float length, float height, float thick, Color colour)
            {
                var at = At(along, y, off);
                Box(on, at.X, at.Y, at.Z, flat ? length : thick, height, flat ? thick : length, colour);
            }
            foreach (var post in (ReadOnlySpan<float>)[from, to]) Piece(frame, post, 1.08f, 0, 0.1f, 2.16f, 0.2f, Trim);
            Piece(frame, (from + to) / 2, 2.2f, 0, to - from + 0.1f, 0.1f, 0.2f, Trim);
            var width = Math.Min(0.95f, to - from - 0.12f);
            // the leaf swung right round, flat against the wall past the opening, on the side away from the living room
            var side = flat ? 0.11f : 0.11f * (across < 5 ? 1 : -1);
            var past = to + width / 2 + 0.04f;
            var leaf = new Node3D();
            AddChild(leaf);
            _onWalls.Add((j, j, leaf, false));
            Piece(leaf, past, 1.04f, side, width, 2.06f, 0.045f, Leaf);
            foreach (var y in (ReadOnlySpan<float>)[0.55f, 1.5f]) Piece(leaf, past, y, side * 1.25f, width - 0.24f, 0.7f, 0.012f, Leaf.Darkened(0.1f));
            Piece(leaf, past + width / 2 - 0.12f, 1.05f, side * 1.45f, 0.14f, 0.05f, 0.05f, Brass);
        }
    }

    // a football match on the screen of the living room
    private void Television()
    {
        var picture = Paint(136, 74, image =>
        {
            for (var x = 0; x < 136; x += 17) image.FillRect(new Rect2I(x, 0, 17, 74), x / 17 % 2 == 0 ? new Color("2f8a45") : new Color("379a4f"));
            var line = new Color("e9efe6");
            foreach (var r in (ReadOnlySpan<Rect2I>)[new(4, 4, 128, 1), new(4, 69, 128, 1), new(4, 4, 1, 66), new(131, 4, 1, 66), new(67, 4, 1, 66),
                new(4, 22, 20, 1), new(4, 52, 20, 1), new(23, 22, 1, 31), new(112, 22, 20, 1), new(112, 52, 20, 1), new(112, 22, 1, 31)])
                image.FillRect(r, line);
            foreach (var (x, y) in (ReadOnlySpan<(int, int)>)[(30, 18), (42, 40), (55, 56), (60, 25), (12, 36)]) Player(image, x, y, new Color("d8342c"));
            foreach (var (x, y) in (ReadOnlySpan<(int, int)>)[(74, 33), (86, 14), (92, 50), (108, 30), (124, 37)]) Player(image, x, y, new Color("f4f2ec"));
            image.FillRect(new Rect2I(66, 37, 3, 3), Colors.White);
            image.FillRect(new Rect2I(7, 7, 34, 9), new Color("15202b"));
            image.FillRect(new Rect2I(10, 10, 9, 3), new Color("d8342c"));
            image.FillRect(new Rect2I(29, 10, 9, 3), new Color("f4f2ec"));
            image.FillRect(new Rect2I(23, 11, 2, 1), Colors.White);
        });
        Canvas(this, new Vector3(3.7f, 1.275f, 1.042f), new Vector2(1.34f, 0.73f), 0, picture);

        static void Player(Image image, int x, int y, Color shirt)
        {
            image.FillRect(new Rect2I(x, y, 3, 2), new Color("e2b48c"));
            image.FillRect(new Rect2I(x - 1, y + 2, 5, 4), shirt);
            image.FillRect(new Rect2I(x, y + 6, 3, 2), new Color("20242a"));
        }
    }

    private void Pictures()
    {
        // on the west wall over the desk, over both beds, over the desk of the second room and in the kitchen
        Hang(0.085f, 1.65f, 1.75f, Mathf.Pi / 2, 0.8f, 0.55f, City());
        Hang(6.6f, 1.6f, 8.915f, Mathf.Pi, 0.75f, 0.5f, Land());
        Hang(7.8f, 1.6f, 8.915f, Mathf.Pi, 0.55f, 0.7f, Shapes());
        Hang(9.9f, 1.55f, 8.915f, Mathf.Pi, 0.8f, 0.55f, City());
        Hang(3.485f, 1.6f, 8.2f, Mathf.Pi / 2, 0.5f, 0.65f, Shapes());
        Hang(10.915f, 1.65f, 3.4f, -Mathf.Pi / 2, 0.9f, 0.6f, Land());
        // a clock and a shelf with mugs in the kitchen
        var clock = On(11, 4.4f, true);
        Box(clock, 10.91f, 1.9f, 4.45f, 0.03f, 0.36f, 0.36f, Dark);
        Box(clock, 10.89f, 1.9f, 4.45f, 0.02f, 0.3f, 0.3f, Trim);
        Box(clock, 10.875f, 1.95f, 4.45f, 0.01f, 0.11f, 0.02f, Dark);
        Box(clock, 10.875f, 1.9f, 4.41f, 0.01f, 0.02f, 0.09f, Dark);
        var shelf = On(11, 2.5f, true);
        Box(shelf, 10.81f, 1.45f, 2.5f, 0.22f, 0.035f, 0.9f, new Color("7a5436"));
        var colours = new Color[] { new("d8342c"), new("2f6fb0"), new("d9a53a"), new("3c7a3a") };
        for (var i = 0; i < colours.Length; i++) Box(shelf, 10.81f, 1.53f, 2.18f + i * 0.2f, 0.09f, 0.12f, 0.09f, colours[i]);

        void Hang(float x, float y, float z, float turn, float w, float h, ImageTexture picture)
        {
            var on = On(x, z, true);
            var out_ = new Basis(Vector3.Up, turn).Z;
            var side = new Basis(Vector3.Up, turn).X.Abs();
            var at = new Vector3(x, y, z);
            var size = side * (w + 0.08f) + Vector3.Up * (h + 0.08f) + out_.Abs() * 0.025f;
            Box(on, x, y, z, size.X, size.Y, size.Z, Dark);
            Canvas(on, at + out_ * 0.016f, new Vector2(w, h), turn, picture);
        }
    }

    private void Furnishings()
    {
        // a rug beside each bed, and what makes a bed a bed: a pillow and a folded back duvet
        foreach (var (x, colour) in (ReadOnlySpan<(float, Color)>)[(5.2f, new("a8452f")), (9.2f, new("d9a53a"))])
        {
            Box(this, x, 0.026f, 7.0f, 1.3f, 0.012f, 1.7f, colour.Darkened(0.15f));
            Box(this, x, 0.034f, 7.0f, 1.1f, 0.012f, 1.5f, colour);
        }
        foreach (var (x, duvet) in (ReadOnlySpan<(float, Color)>)[(6.6f, new("2f6fb0")), (7.8f, new("3f8a6a"))])
        {
            Box(this, x, 0.54f, 8.5f, 0.62f, 0.12f, 0.36f, Trim);
            Box(this, x, 0.5f, 7.55f, 0.88f, 0.07f, 1.3f, duvet);
            Box(this, x, 0.545f, 8.13f, 0.88f, 0.04f, 0.18f, Trim.Darkened(0.06f));
        }
        // coats on pegs by the front door
        var coats = On(0, 8.6f, true);
        Box(coats, 0.1f, 1.72f, 7.7f, 0.04f, 0.08f, 0.8f, new Color("7a5436"));
        foreach (var (z, long_, colour) in (ReadOnlySpan<(float, float, Color)>)[(7.46f, 0.78f, new("3f5d4a")), (7.93f, 0.66f, new("a8452f"))])
        {
            // hood, shoulders, body and two sleeves
            Box(coats, 0.14f, 1.73f, z, 0.08f, 0.14f, 0.16f, colour.Darkened(0.15f));
            Box(coats, 0.14f, 1.61f, z, 0.1f, 0.1f, 0.3f, colour);
            Box(coats, 0.14f, 1.56f - long_ / 2, z, 0.09f, long_, 0.22f, colour);
            foreach (var side in (ReadOnlySpan<float>)[-0.15f, 0.15f]) Box(coats, 0.14f, 1.3f, z + side, 0.07f, 0.56f, 0.07f, colour.Darkened(0.08f));
        }
    }

    private static void Canvas(Node3D on, Vector3 at, Vector2 size, float turn, ImageTexture picture) => on.AddChild(new MeshInstance3D
    {
        Mesh = new QuadMesh
        {
            Size = size,
            Material = new StandardMaterial3D { AlbedoTexture = picture, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, TextureFilter = BaseMaterial3D.TextureFilterEnum.Nearest },
        },
        Position = at, Rotation = new Vector3(0, turn, 0),
    });

    private static ImageTexture Paint(int width, int height, Action<Image> draw)
    {
        var image = Image.CreateEmpty(width, height, false, Image.Format.Rgb8);
        draw(image);
        return ImageTexture.CreateFromImage(image);
    }

    // the skyline with the tower of the Martinikerk against an evening sky
    private static ImageTexture City() => Paint(80, 55, image =>
    {
        image.Fill(new Color("f2b774"));
        image.FillRect(new Rect2I(0, 0, 80, 18), new Color("e98a63"));
        var dark = new Color("3a2f4a");
        foreach (var r in (ReadOnlySpan<Rect2I>)[new(0, 38, 14, 17), new(13, 32, 9, 23), new(21, 41, 14, 14), new(48, 36, 12, 19), new(59, 42, 21, 13),
            new(36, 18, 10, 37), new(38, 10, 6, 8), new(40, 3, 2, 7), new(34, 34, 16, 21)])
            image.FillRect(r, dark);
        image.FillRect(new Rect2I(39, 22, 4, 5), new Color("f2d27a"));
    });

    // the flat land with a mill
    private static ImageTexture Land() => Paint(80, 55, image =>
    {
        image.Fill(new Color("9fcbe6"));
        image.FillRect(new Rect2I(8, 8, 22, 6), Colors.White);
        image.FillRect(new Rect2I(0, 32, 80, 23), new Color("6f9a4a"));
        image.FillRect(new Rect2I(0, 42, 80, 6), new Color("d9b84a"));
        image.FillRect(new Rect2I(54, 22, 9, 14), new Color("8a4a32"));
        for (var k = -12; k <= 12; k++)
        {
            image.FillRect(new Rect2I(58 + k, 21 + k, 2, 2), new Color("2b2d30"));
            image.FillRect(new Rect2I(58 + k, 21 - k, 2, 2), new Color("2b2d30"));
        }
    });

    private static ImageTexture Shapes() => Paint(50, 66, image =>
    {
        image.Fill(new Color("efe8da"));
        image.FillRect(new Rect2I(6, 8, 24, 30), new Color("2f6fb0"));
        image.FillRect(new Rect2I(20, 28, 24, 20), new Color("d8342c"));
        image.FillRect(new Rect2I(8, 46, 30, 12), new Color("d9a53a"));
    });
}
