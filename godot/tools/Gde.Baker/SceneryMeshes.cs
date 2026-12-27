using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>Boards, signs, marinas and decor of one tile. Board text is stored apart (BakedSign) and drawn by the game.</summary>
internal sealed partial class TileBaker
{
    private static readonly uint SignWhite = Style.Rgb(0xf6f6f1), SignBlack = Style.Rgb(0x1d1d1b), SignBlue = Style.Rgb(0x1f4e9a),
        SignBack = Style.Rgb(0x8a9096), PostGrey = Style.Rgb(0x9aa0a4), DeckWood = Style.Rgb(0x8c6b45), PostWood = Style.Rgb(0x3a2e24);

    private void Scenery()
    {
        var tile = Heroes.Tile(originX + 500, originY + 500);
        foreach (var sign in scenery.Signs[tile]) Traffic(sign);
        foreach (var board in scenery.Places[tile]) PlaceName(board);
        foreach (var post in scenery.Posts[tile]) Signpost(post);
        foreach (var marina in scenery.Marinas[tile]) Jetties(marina);
        foreach (var item in scenery.Decor[tile]) Decorate(item);
        foreach (var neon in scenery.Neons[tile]) NeonSign(neon);
        foreach (var part in scenery.WaterParts[tile]) Waterside(part);
        foreach (var pitch in scenery.Pitches[tile]) Football(pitch);
    }

    // boxes, cylinders and cones of the harbours, piers, locks and dikes; the big ones also in the far tile
    private void Waterside(WaterPart part)
    {
        var at = Local(new Point(part.X, part.Y));
        var cell = Cell(at);
        var mesh = Mesh(cell, MeshKind.BuildingNear);
        Solid(mesh, part, at);
        if (part.Height >= 6 || part.Width * part.Depth >= 60) Solid(_far, part, at);
    }

    private static void Solid(BakedMesh mesh, WaterPart part, Vector2 at)
    {
        var colour = Style.Rgb(part.Colour);
        var sides = part.Shape == "box" ? 4 : 8;
        var (sin, cos) = MathF.SinCos(part.Yaw);
        // yaw as three.js turns about Y
        Vector3 P(float x, float y, float z) => Geometry.At(at, part.Base + y) + new Vector3(x * cos + z * sin, 0, -x * sin + z * cos);
        Vector2 Ring(int i) => part.Shape == "box"
            ? new Vector2(i is 1 or 2 ? 0.5f : -0.5f, i is 2 or 3 ? -0.5f : 0.5f) * new Vector2(part.Width, part.Depth)
            : new Vector2(MathF.Cos(i * MathF.Tau / sides) * part.Width, -MathF.Sin(i * MathF.Tau / sides) * part.Depth);
        var top = part.Shape == "cone" ? 0f : 1f;
        for (var i = 0; i < sides; i++)
        {
            Vector2 a = Ring(i), b = Ring((i + 1) % sides);
            Vector3 la = P(a.X, 0, a.Y), lb = P(b.X, 0, b.Y), ha = P(a.X * top, part.Height, a.Y * top), hb = P(b.X * top, part.Height, b.Y * top);
            var outward = (la + lb) / 2 - P(0, 0, 0);
            outward = Vector3.Normalize(outward with { Y = part.Shape == "cone" ? outward.Length() * 0.5f : 0 });
            if (top > 0) Geometry.Quad(mesh, la, lb, hb, ha, outward, colour);
            else Geometry.Triangle(mesh, la, lb, ha, outward, colour);
            if (top > 0) Geometry.Triangle(mesh, P(0, part.Height, 0), ha, hb, Vector3.UnitY, colour);
        }
    }

    private void Football(Pitch pitch)
    {
        var at = Local(new Point(pitch.X, pitch.Y));
        var ground = Terrain(at);
        var mesh = Mesh(Cell(at), MeshKind.BuildingNear);
        foreach (var (quads, both) in ((float[], bool)[])[(pitch.Turf, false), (pitch.Props, true)])
            for (var q = 0; q + 12 < quads.Length; q += 13)
            {
                Vector3 P(int k) => Geometry.At(at, ground) + new Vector3(quads[q + 3 * k], quads[q + 3 * k + 1], quads[q + 3 * k + 2]);
                Vector3 a = P(0), b = P(1), c = P(2), d = P(3);
                var normal = Vector3.Cross(b - a, c - a);
                if (normal.LengthSquared() < 1e-10f) continue;
                normal = Vector3.Normalize(normal);
                var colour = Style.Rgb((int)quads[q + 12]);
                if (!both && normal.Y < 0) (b, d, normal) = (d, b, -normal);
                Geometry.Quad(mesh, a, b, c, d, normal, colour);
                if (both) Geometry.Quad(mesh, a, d, c, b, -normal, colour);
            }
    }

    // a dark board on the facade, a glowing tube round it and the word in lit letters
    private void NeonSign(Neon neon)
    {
        var normal = new Vector2(MathF.Cos(neon.Angle), MathF.Sin(neon.Angle));
        var at = Local(new Point(neon.X, neon.Y)) + new Vector2(-normal.Y, normal.X) * neon.Side + normal * 0.16f;
        var height = Terrain(at) + neon.Height;
        var cell = Cell(at);
        var mesh = Mesh(cell, MeshKind.BuildingNear);
        float halfW = neon.Width / 2, halfH = 0.27f;
        var tube = Style.Rgb(neon.Colour, Surface.Neon);
        Rectangle(mesh, at, height, normal, 0, 0, 0, halfW + 0.08f, halfH, Style.Rgb(0x14161c));
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            Rectangle(mesh, at, height, normal, 0.02f, 0, side * (halfH - 0.035f), halfW + 0.05f, 0.018f, tube);
            Rectangle(mesh, at, height, normal, 0.02f, side * (halfW + 0.04f), 0, 0.018f, halfH - 0.035f, tube);
        }
        // alpha 1 marks lit letters for the streamer
        Text(cell, at + normal * 0.025f, height, normal, 0.3f, neon.Width - 0.1f, Style.Rgb(neon.Colour, 1), neon.Text);
    }

    // yaw that turns +Z, the front of a line of text, to the given direction
    private static float Facing(Vector2 normal) => MathF.Atan2(normal.X, normal.Y);

    private void Text(BakedCell cell, Vector2 at, float height, Vector2 normal, float letters, float maxWidth, uint color, string text) =>
        cell.Signs.Add(new BakedSign(at.X, height, at.Y, Facing(normal), letters, maxWidth, color, text));

    /// <summary>A flat convex shape on a board: u to the right of who reads it, v up, pushed <paramref name="lift"/> towards the reader.</summary>
    private static void Face(BakedMesh mesh, Vector2 at, float height, Vector2 normal, float lift, uint color, params ReadOnlySpan<Vector2> shape)
    {
        var right = new Vector2(normal.Y, -normal.X);
        var origin = Geometry.At(at + normal * lift, height);
        var n = new Vector3(normal.X, 0, normal.Y);
        var r = new Vector3(right.X, 0, right.Y);
        for (var i = 2; i < shape.Length; i++)
        {
            Vector3 P(Vector2 v) => origin + r * v.X + Vector3.UnitY * v.Y;
            Geometry.Triangle(mesh, P(shape[0]), P(shape[i - 1]), P(shape[i]), n, color);
        }
    }

    private static void Rectangle(BakedMesh mesh, Vector2 at, float height, Vector2 normal, float lift, float u, float v, float halfW, float halfH, uint color) =>
        Face(mesh, at, height, normal, lift, color, new(u - halfW, v - halfH), new(u + halfW, v - halfH), new(u + halfW, v + halfH), new(u - halfW, v + halfH));

    // a regular polygon that just fits a circle of the radius, first corner at the angle
    private static Vector2[] Regular(int corners, float radius, float from) =>
        Enumerable.Range(0, corners).Select(i => new Vector2(MathF.Cos(from + i * MathF.Tau / corners), MathF.Sin(from + i * MathF.Tau / corners)) * radius).ToArray();

    private static Vector2[] Outline(SignType type)
    {
        float w = type.Width / 2, h = type.Height / 2;
        return type.Shape switch
        {
            "round" => Regular(12, w, 0),
            "oct" => Regular(8, w, MathF.PI / 8),
            "tri" => [new(-w, -h), new(w, -h), new(0, h)],
            "tridown" => [new(0, -h), new(w, h), new(-w, h)],
            "diamond" => [new(0, -h), new(w, 0), new(0, h), new(-w, 0)],
            _ => [new(-w, -h), new(w, -h), new(w, h), new(-w, h)],
        };
    }

    private void Traffic(TrafficSign sign)
    {
        if (!scenery.Types.TryGetValue(sign.Id, out var type)) return;
        var at = Local(new Point(sign.X, sign.Y));
        var cell = Cell(at);
        var mesh = Mesh(cell, MeshKind.Detail);
        var normal = new Vector2(MathF.Cos(sign.Angle), MathF.Sin(sign.Angle));
        var ground = Standing(at);
        var middle = ground + sign.Clear + type.Height / 2;
        Geometry.Box(mesh, at - normal * 0.05f, ground, middle, 0.038f, 0.038f, 0, PostGrey);

        var outline = Outline(type);
        var background = Style.Rgb(type.Background);
        var rim = Style.Rgb(type.Rim);
        var centre = outline.Aggregate(Vector2.Zero, (sum, p) => sum + p) / outline.Length;
        Span<Vector2> inner = stackalloc Vector2[outline.Length];
        var shrink = type.Shape is "tri" or "tridown" ? 0.62f : type.Shape == "round" ? 0.76f : 0.88f;
        for (var i = 0; i < outline.Length; i++) inner[i] = centre + (outline[i] - centre) * shrink;
        Face(mesh, at, middle, normal, 0.02f, type.Rim == 0x808080 ? background : rim, outline);
        Face(mesh, at, middle, normal, 0.024f, background, inner);
        Face(mesh, at, middle, -normal, -0.016f, SignBack, outline.Select(p => new Vector2(-p.X, p.Y)).ToArray());

        const float top = 0.028f;
        var id = sign.Id;
        var half = type.Width / 2;
        if (id.StartsWith("A1-") || id.StartsWith("A2-"))
        {
            var number = id.Split('-')[1];
            var zone = id.EndsWith("ZB") || id.EndsWith("ZE");
            if (zone)
            {
                var ring = id.EndsWith("ZE") ? SignBack : Style.Rgb(0xc8161d);
                Face(mesh, at, middle + 0.14f, normal, top, ring, Regular(12, half * 0.85f, 0));
                Face(mesh, at, middle + 0.14f, normal, top + 0.003f, SignWhite, Regular(12, half * 0.66f, 0));
                Text(cell, at + normal * 0.036f, middle + 0.14f, normal, 0.24f, half, SignBlack, number);
                Text(cell, at + normal * 0.036f, middle - 0.28f, normal, 0.17f, half * 1.6f, SignBlack, "ZONE");
            }
            else Text(cell, at + normal * 0.036f, middle, normal, type.Height * 0.46f, half * 1.3f, SignBlack, number);
            return;
        }
        switch (id)
        {
            case "B1":
                Face(mesh, at, middle, normal, top, Style.Rgb(0xf0b400), inner.ToArray().Select(p => p * 0.7f).ToArray());
                break;
            case "B7":
                Text(cell, at + normal * 0.036f, middle, normal, 0.26f, type.Width * 0.8f, SignWhite, "STOP");
                break;
            case "C2":
                Rectangle(mesh, at, middle, normal, top, 0, 0, half * 0.64f, half * 0.16f, SignWhite);
                break;
            case "C3":
                Rectangle(mesh, at, middle, normal, top, 0, -0.06f, half * 0.16f, type.Height * 0.24f, SignWhite);
                Face(mesh, at, middle, normal, top, SignWhite, new(-half * 0.55f, type.Height * 0.14f), new(half * 0.55f, type.Height * 0.14f), new(0, type.Height * 0.4f));
                break;
            case "D1":
                Face(mesh, at, middle, normal, top, SignWhite, Regular(12, half * 0.55f, 0));
                Face(mesh, at, middle, normal, top + 0.003f, background, Regular(12, half * 0.34f, 0));
                break;
            case "L2":
                Face(mesh, at, middle, normal, top, SignWhite, new(-half * 0.75f, -half * 0.6f), new(half * 0.75f, -half * 0.6f), new(0, half * 0.72f));
                Rectangle(mesh, at, middle, normal, top + 0.003f, 0, -0.04f, half * 0.09f, half * 0.26f, SignBlack);
                Face(mesh, at, middle + half * 0.34f, normal, top + 0.003f, SignBlack, Regular(8, half * 0.1f, 0));
                break;
            case "L8":
                Rectangle(mesh, at, middle, normal, top, 0, -half * 0.15f, half * 0.16f, half * 0.6f, SignWhite);
                Rectangle(mesh, at, middle, normal, top + 0.003f, 0, half * 0.5f, half * 0.55f, half * 0.16f, Style.Rgb(0xc8161d));
                break;
            case "G11":
                Face(mesh, at, middle - half * 0.18f, normal, top, SignWhite, Regular(8, half * 0.3f, 0).Select(p => p - new Vector2(half * 0.38f, 0)).ToArray());
                Face(mesh, at, middle - half * 0.18f, normal, top, SignWhite, Regular(8, half * 0.3f, 0).Select(p => p + new Vector2(half * 0.38f, 0)).ToArray());
                Rectangle(mesh, at, middle, normal, top + 0.003f, 0, half * 0.12f, half * 0.4f, half * 0.06f, SignWhite);
                Rectangle(mesh, at, middle, normal, top + 0.003f, -half * 0.12f, half * 0.28f, half * 0.06f, half * 0.2f, SignWhite);
                break;
            case "J10" or "J32":
                Rectangle(mesh, at, middle, normal, top, 0, -type.Height * 0.14f, half * 0.12f, half * 0.28f, SignBlack);
                break;
            default:
                if (type.Shape == "rect")
                    foreach (var u in (ReadOnlySpan<float>)[-0.3f, 0.3f]) Rectangle(mesh, at, middle, normal, top, u * half, 0, half * 0.1f, half * 0.7f, SignWhite);
                break;
        }
    }

    private void PlaceName(PlaceBoard board)
    {
        var at = Local(new Point(board.X, board.Y));
        var cell = Cell(at);
        var mesh = Mesh(cell, MeshKind.Detail);
        var travel = new Vector2(MathF.Cos(board.Angle), MathF.Sin(board.Angle));
        var normal = -travel;
        var across = new Vector2(normal.Y, -normal.X);
        var ground = Standing(at);
        const float width = 2.2f, height = 0.64f, middle = 1.85f;
        foreach (var u in (ReadOnlySpan<float>)[-0.8f, 0.8f])
            Geometry.Box(mesh, at + across * u - normal * 0.05f, ground, ground + middle, 0.045f, 0.045f, 0, PostGrey);
        Rectangle(mesh, at, ground + middle, normal, 0.01f, 0, 0, width / 2, height / 2, SignWhite);
        Rectangle(mesh, at, ground + middle, normal, 0.014f, 0, 0, width / 2 - 0.035f, height / 2 - 0.035f, SignBlue);
        Rectangle(mesh, at, ground + middle, -normal, -0.006f, 0, 0, width / 2, height / 2, SignBack);
        Text(cell, at + normal * 0.03f, ground + middle, normal, 0.3f, width - 0.25f, SignWhite, board.Name);
        // leaving the place: the name struck through
        if (board.Leaving)
            Face(mesh, at, ground + middle, normal, 0.045f, Style.Rgb(0xc8161d),
                new(-width / 2 + 0.1f, -height / 2 + 0.04f), new(-width / 2 + 0.24f, -height / 2 + 0.04f), new(width / 2 - 0.1f, height / 2 - 0.04f), new(width / 2 - 0.24f, height / 2 - 0.04f));
    }

    private void Signpost(Post post)
    {
        var at = Local(new Point(post.X, post.Y));
        var cell = Cell(at);
        var mesh = Mesh(cell, MeshKind.Detail);
        var travel = new Vector2(MathF.Cos(post.Angle), MathF.Sin(post.Angle));
        var normal = -travel;
        var across = new Vector2(normal.Y, -normal.X);
        var ground = Standing(at);
        const float width = 2.4f, line = 0.24f, margin = 0.06f, gap = 0.04f;
        var top = 2.2f + post.Panels.Sum(p => p.Lines.Count * line + 2 * margin + gap);
        foreach (var u in (ReadOnlySpan<float>)[-0.9f, 0.9f])
            Geometry.Box(mesh, at + across * u - normal * 0.05f, ground, ground + top - gap, 0.045f, 0.045f, 0, PostGrey);
        var y = ground + top;
        foreach (var panel in post.Panels)
        {
            var height = panel.Lines.Count * line + 2 * margin;
            var middle = y - gap - height / 2;
            Rectangle(mesh, at, middle, normal, 0.01f, 0, 0, width / 2, height / 2, SignBlue);
            Rectangle(mesh, at, middle, -normal, -0.006f, 0, 0, width / 2, height / 2, SignBack);
            // the arrow: 0 degrees is straight on, positive to the right; on the side it points to
            var (sin, cos) = MathF.SinCos(panel.Degrees * MathF.PI / 180);
            var side = panel.Degrees > 20 ? 1 : -1;
            Vector2 Turn(float u, float v) => new(side * (width / 2 - 0.2f) + u * cos + v * sin, v * cos - u * sin);
            Face(mesh, at, middle, normal, 0.016f, SignWhite, Turn(-0.11f, 0.02f), Turn(0.11f, 0.02f), Turn(0, 0.14f));
            Face(mesh, at, middle, normal, 0.016f, SignWhite, Turn(-0.035f, -0.13f), Turn(0.035f, -0.13f), Turn(0.035f, 0.03f), Turn(-0.035f, 0.03f));
            for (var i = 0; i < panel.Lines.Count; i++)
            {
                var (name, km) = panel.Lines[i];
                var v = middle + (panel.Lines.Count - 1) * line / 2 - i * line;
                // the name and the distance in one line, clear of the arrow
                Text(cell, at + across * (-side * 0.18f) + normal * 0.022f, v, normal, 0.17f, width - 0.6f, SignWhite,
                    FormattableString.Invariant($"{name}  {km:0.#}").Replace('.', ','));
            }
            y -= height + gap;
        }
    }

    private void Jetties(Marina marina)
    {
        var deck = WaterDefault + 0.4f;
        foreach (var finger in marina.Fingers)
        {
            Vector2 a = Local(new Point(finger[0], finger[1])), b = Local(new Point(finger[2], finger[3]));
            var length = Vector2.Distance(a, b);
            if (length < 0.5f) continue;
            var yaw = MathF.Atan2((b - a).Y, (b - a).X);
            var level = WaterLevelAt(b, WaterDefault) + 0.4f;
            deck = level;
            var mesh = Mesh(Cell((a + b) / 2), MeshKind.Detail);
            Geometry.Box(mesh, (a + b) / 2, level - 0.12f, level, length / 2, 0.45f, yaw, DeckWood);
            foreach (var t in (ReadOnlySpan<float>)[0.12f, 0.98f]) Geometry.Box(mesh, Vector2.Lerp(a, b, t), level - 1, level + 0.55f, 0.08f, 0.08f, yaw, PostWood);
        }
        foreach (var (x, y, angle, kind) in marina.Berths) Boat(Local(new Point(x, y)), angle, kind);

        // the name on a board on the quay, read from the land
        var first = marina.Fingers[0];
        Vector2 foot = Local(new Point(first[0], first[1])), end = Local(new Point(first[2], first[3]));
        var normal = Vector2.Normalize(foot - end);
        var at = foot + normal * 1.2f;
        var cell = Cell(at);
        var board = Mesh(cell, MeshKind.Detail);
        var ground = Terrain(at);
        Geometry.Box(board, at - normal * 0.06f, ground, ground + 1.9f, 0.06f, 0.06f, 0, PostWood);
        Rectangle(board, at, ground + 1.9f, normal, 0.02f, 0, 0, 1.3f, 0.27f, SignWhite);
        Rectangle(board, at, ground + 1.9f, -normal, -0.01f, 0, 0, 1.3f, 0.27f, DeckWood);
        Text(cell, at + normal * 0.04f, ground + 1.9f, normal, 0.22f, 2.4f, SignBlue, marina.Name);
    }

    private void Boat(Vector2 at, float angle, string kind)
    {
        var (length, width, hull, inside, rise) = kind switch
        {
            "sloep" => (5.5f, 2.0f, 0xe8e4d8, 0x8c6b45, 0.55f),
            "sloepGrijs" => (5.8f, 2.1f, 0x6a737a, 0x8c6b45, 0.55f),
            "dinghy" => (2.8f, 1.25f, 0xf0f0ec, 0x5f7f9a, 0.35f),
            "rubberboot" => (3.4f, 1.6f, 0x4a4d50, 0x2c2e30, 0.35f),
            "kano" => (4.2f, 0.8f, 0xb0402c, 0x5a2a20, 0.25f),
            "waterfiets" => (2.6f, 1.6f, 0xe0a020, 0x2f6fb8, 0.4f),
            "kajak" => (3.6f, 0.66f, 0x2f7f50, 0x1c4a30, 0.22f),
            _ => (4.5f, 1.8f, 0xe8e4d8, 0x8c6b45, 0.45f),
        };
        var level = WaterLevelAt(at, WaterDefault);
        var mesh = Mesh(Cell(at), MeshKind.Detail);
        var forward = new Vector2(MathF.Cos(angle), MathF.Sin(angle));
        var side = new Vector2(-forward.Y, forward.X);
        Vector2 P(float f, float s) => at + forward * (f * length) + side * (s * width);
        Span<Vector2> ring = [P(0.5f, 0), P(0.22f, 0.5f), P(-0.5f, 0.42f), P(-0.5f, -0.42f), P(0.22f, -0.5f)];
        var color = Style.Rgb(hull);
        for (var i = 0; i < ring.Length; i++)
        {
            Vector2 a = ring[i], b = ring[(i + 1) % ring.Length];
            var outward = Vector2.Normalize(new Vector2((b - a).Y, -(b - a).X));
            if (Vector2.Dot(outward, (a + b) / 2 - at) < 0) outward = -outward;
            Geometry.Wall(mesh, a, b, level - 0.1f, level - 0.1f, level + rise, level + rise, outward, color);
        }
        Geometry.Polygon(mesh, ring.ToArray(), level + rise, color);
        Span<Vector2> well = [P(0.2f, 0), P(0.08f, 0.32f), P(-0.4f, 0.3f), P(-0.4f, -0.3f), P(0.08f, -0.32f)];
        Geometry.Polygon(mesh, well.ToArray(), level + rise + 0.015f, Style.Rgb(inside));
    }

    private void Decorate(Decor item)
    {
        var at = Local(new Point(item.X, item.Y));
        var ground = Terrain(at);
        var yaw = item.Angle;
        var mesh = Mesh(Cell(at), MeshKind.Detail);
        var forward = new Vector2(MathF.Cos(yaw), MathF.Sin(yaw));
        var side = new Vector2(-forward.Y, forward.X);
        var iron = Style.Rgb(0x2c2e30);
        var oak = Style.Rgb(0x6e4a2c);
        switch (item.Kind)
        {
            case "linde":
                Instance(InstanceKind.Tree, at, ground, 0.8f, yaw);
                break;
            case "lantaarn":
                Instance(InstanceKind.Lantern, at, ground, 1, yaw);
                break;
            case "bank":
                Instance(InstanceKind.Bench, at, ground, 1, MathF.PI / 2 - yaw);
                break;
            case "kanon":
                Geometry.Box(mesh, at + forward * 0.2f, ground + 0.55f, ground + 0.85f, 1, 0.16f, yaw, iron);
                Geometry.Box(mesh, at - forward * 0.3f, ground + 0.25f, ground + 0.55f, 0.6f, 0.25f, yaw, oak);
                foreach (var s in (ReadOnlySpan<float>)[-0.34f, 0.34f]) Geometry.Box(mesh, at - forward * 0.2f + side * s, ground, ground + 0.7f, 0.35f, 0.06f, yaw, oak);
                break;
            case "kogels":
                Geometry.Box(mesh, at, ground, ground + 0.22f, 0.36f, 0.36f, yaw, iron);
                Geometry.Box(mesh, at, ground + 0.22f, ground + 0.4f, 0.22f, 0.22f, yaw, iron);
                Geometry.Box(mesh, at, ground + 0.4f, ground + 0.54f, 0.09f, 0.09f, yaw, iron);
                break;
            case "ton":
                Geometry.Box(mesh, at, ground, ground + 0.9f, 0.32f, 0.32f, yaw, oak);
                Geometry.Box(mesh, at, ground, ground + 0.9f, 0.32f, 0.32f, yaw + MathF.PI / 4, oak);
                break;
            case "vaandel":
                Geometry.Box(mesh, at, ground, ground + 4.2f, 0.05f, 0.05f, 0, oak);
                Rectangle(mesh, at, ground + 3.55f, forward, 0, 0.45f, 0, 0.4f, 0.55f, Style.Rgb(0xd0652a));
                Rectangle(mesh, at, ground + 3.55f, -forward, 0, -0.45f, 0, 0.4f, 0.55f, Style.Rgb(0xd0652a));
                break;
        }
    }

    // the invented name on the sign band of a shop front (shopsign.js)
    private void ShopSign(House h, Edge e, float s, float y, float span, int colour, string name)
    {
        // a landmark stands here: no board of our own in front of it
        if (h.Near.Kind != MeshKind.BuildingNear || !h.Cell.Meshes.Contains(h.Near)) return;
        var light = 0.2126f * (colour >> 16 & 255) + 0.7152f * (colour >> 8 & 255) + 0.0722f * (colour & 255) > 140;
        var width = Math.Clamp(span - 0.6f, 0.8f, 5.5f);
        Text(h.Cell, e.At(s, 0.135f), h.Ground + y, e.N, 0.26f, width, light ? SignBlack : Style.Rgb(0xf6f1e4), name);
    }
}
