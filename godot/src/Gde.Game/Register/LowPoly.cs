using Godot;
using B = Gde.Game.City.FaunaMeshes.Builder;
using static Gde.Game.City.FaunaMeshes;

namespace Gde.Game;

/// <summary>
/// The things no converted model exists for, built in the style of <see cref="City.FaunaMeshes"/>. They look along +Z
/// and stand on y = 0. Only <see cref="ModelRegister"/> hands them out, so there is one of each.
/// </summary>
internal static class LowPoly
{
    private static readonly Color Black = new(0.09f, 0.085f, 0.08f), White = new(0.93f, 0.91f, 0.86f), Orange = new(0.9f, 0.52f, 0.14f),
        Metal = new(0.62f, 0.64f, 0.67f), Rubber = new(0.07f, 0.07f, 0.08f);

    public static B Sheep()
    {
        Color wool = new(0.87f, 0.84f, 0.76f), shade = new(0.8f, 0.77f, 0.69f), face = new(0.17f, 0.15f, 0.14f);
        var b = new B()
            .Lump(new(0, 0.62f, -0.04f), new(0.6f, 0.52f, 0.96f), wool)
            .Lump(new(0, 0.72f, 0.2f), new(0.56f, 0.46f, 0.46f), shade)
            .Lump(new(0, 0.68f, -0.3f), new(0.56f, 0.46f, 0.46f), wool)
            .Lump(new(0, 0.84f, -0.06f), new(0.42f, 0.24f, 0.56f), wool)
            .Lump(new(0, 0.84f, 0.5f), new(0.24f, 0.28f, 0.28f), face)
            .Lump(new(0, 0.76f, 0.66f), new(0.15f, 0.14f, 0.2f), face, Body, 0.35f)
            .Lump(new(0, 0.98f, 0.46f), new(0.2f, 0.11f, 0.18f), wool)
            .Lump(new(0, 0.62f, -0.54f), new(0.14f, 0.2f, 0.14f), shade, Tail);
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Lump(new(x * 0.17f, 0.9f, 0.45f), new(0.18f, 0.06f, 0.1f), face)
                .Lump(new(x * 0.085f, 0.87f, 0.62f), new(0.035f, 0.035f, 0.03f), White);
            foreach (var z in (ReadOnlySpan<float>)[-0.28f, 0.26f])
                b.Lump(new(x * 0.18f, 0.24f, z), new(0.11f, 0.52f, 0.11f), face, Leg);
        }
        return b;
    }

    /// <summary>A greylag goose on its feet; hens of the farm are the same bird in other colours.</summary>
    public static B Goose() => Fowl(new(0.56f, 0.53f, 0.48f), new(0.78f, 0.75f, 0.69f), new(0.46f, 0.43f, 0.39f), Orange, 0.26f, 1);

    public static B Chicken()
    {
        var b = Fowl(new(0.66f, 0.36f, 0.16f), new(0.78f, 0.5f, 0.24f), new(0.72f, 0.42f, 0.18f), new(0.92f, 0.7f, 0.2f), 0.05f, 0.62f);
        b.Lump(new(0, 0.46f, 0.19f), new(0.03f, 0.06f, 0.09f), new(0.8f, 0.1f, 0.07f));
        return b;
    }

    private static B Fowl(Color flank, Color chest, Color head, Color bill, float neck, float size)
    {
        var lift = 0.2f * size;
        var b = new B()
            .Lump(new(0, lift + 0.11f * size, -0.05f * size), new Vector3(0.28f, 0.27f, 0.52f) * size, flank)
            .Lump(new(0, lift + 0.11f * size, 0.13f * size), new Vector3(0.23f, 0.23f, 0.23f) * size, chest)
            .Lump(new(0, lift + (0.18f + neck / 2) * size, 0.2f * size), new Vector3(0.11f, neck + 0.2f, 0.11f) * size, head, Body, 0.2f)
            .Lump(new(0, lift + (0.27f + neck) * size, 0.26f * size), new Vector3(0.12f, 0.12f, 0.16f) * size, head)
            .Lump(new(0, lift + (0.25f + neck) * size, 0.36f * size), new Vector3(0.06f, 0.05f, 0.12f) * size, bill)
            .Lump(new(0, lift + 0.17f * size, -0.33f * size), new Vector3(0.15f, 0.1f, 0.24f) * size, chest, Tail, -0.45f);
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Lump(new(x * 0.055f * size, lift + (0.29f + neck) * size, 0.31f * size), new Vector3(0.025f, 0.025f, 0.02f) * size, Black)
                .Lump(new(x * 0.07f * size, lift / 2, -0.02f), new Vector3(0.035f, 0.24f, 0.035f) * size, bill, Leg)
                .Lump(new(x * 0.07f * size, 0.012f, 0.04f * size), new Vector3(0.08f, 0.025f, 0.11f) * size, bill, Leg);
        }
        return b;
    }

    public static B Hare()
    {
        Color fur = new(0.56f, 0.42f, 0.26f), pale = new(0.82f, 0.74f, 0.6f), inner = new(0.3f, 0.21f, 0.14f);
        var b = new B()
            .Lump(new(0, 0.2f, -0.06f), new(0.19f, 0.22f, 0.34f), fur, Body, -0.25f)
            .Lump(new(0, 0.25f, 0.1f), new(0.15f, 0.17f, 0.17f), pale)
            .Lump(new(0, 0.37f, 0.17f), new(0.13f, 0.13f, 0.16f), fur)
            .Lump(new(0, 0.34f, 0.26f), new(0.07f, 0.06f, 0.06f), pale)
            .Lump(new(0, 0.22f, -0.25f), new(0.08f, 0.09f, 0.08f), White, Tail);
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Lump(new(x * 0.035f, 0.53f, 0.13f), new(0.05f, 0.24f, 0.035f), fur, Body, -0.2f)
                .Lump(new(x * 0.035f, 0.63f, 0.108f), new(0.03f, 0.08f, 0.025f), inner, Body, -0.2f)
                .Lump(new(x * 0.06f, 0.39f, 0.22f), new(0.025f, 0.025f, 0.025f), Black)
                .Lump(new(x * 0.05f, 0.09f, 0.12f), new(0.045f, 0.2f, 0.05f), fur, Leg)
                .Lump(new(x * 0.09f, 0.11f, -0.13f), new(0.07f, 0.18f, 0.2f), fur, Leg)
                .Lump(new(x * 0.09f, 0.025f, -0.09f), new(0.055f, 0.05f, 0.2f), pale, Leg);
        }
        return b;
    }

    private static readonly Color PigeonBody = new(0.56f, 0.59f, 0.66f), PigeonDark = new(0.3f, 0.32f, 0.4f);

    /// <summary>A town pigeon, wings folded: grey-blue with the green and purple neck.</summary>
    public static B Pigeon()
    {
        Color breast = new(0.46f, 0.4f, 0.56f), green = new(0.22f, 0.46f, 0.38f), beak = new(0.18f, 0.16f, 0.17f), red = new(0.82f, 0.3f, 0.26f);
        // tail stump to crown in one skin, so the neck flows out of the body
        var b = new B().Loft([
            (new(0, 0.122f, -0.15f), 0.008f, 0.006f, PigeonDark),
            (new(0, 0.122f, -0.105f), 0.038f, 0.03f, PigeonBody),
            (new(0, 0.128f, -0.05f), 0.062f, 0.055f, PigeonBody),
            (new(0, 0.135f, 0.01f), 0.07f, 0.068f, PigeonBody),
            (new(0, 0.15f, 0.06f), 0.06f, 0.064f, PigeonBody),
            (new(0, 0.18f, 0.084f), 0.045f, 0.048f, breast),
            (new(0, 0.212f, 0.093f), 0.034f, 0.036f, green),
            (new(0, 0.242f, 0.099f), 0.033f, 0.033f, green),
            (new(0, 0.266f, 0.112f), 0.037f, 0.035f, PigeonDark),
            (new(0, 0.27f, 0.135f), 0.033f, 0.032f, PigeonDark),
            (new(0, 0.265f, 0.155f), 0.019f, 0.019f, PigeonDark),
            (new(0, 0.261f, 0.162f), 0.008f, 0.008f, PigeonDark),
        ]);
        b.Loft([(new(0, 0.262f, 0.155f), 0.009f, 0.008f, beak), (new(0, 0.257f, 0.176f), 0.006f, 0.006f, beak), (new(0, 0.249f, 0.19f), 0.001f, 0.001f, beak)], 6)
            .Lump(new(0, 0.27f, 0.162f), new(0.022f, 0.014f, 0.024f), White)
            .Lump(new(0, 0.114f, -0.168f), new(0.085f, 0.022f, 0.16f), PigeonDark, Tail, -0.22f);
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Lump(new(x * 0.056f, 0.142f, -0.035f), new(0.042f, 0.085f, 0.2f), Metal, Body, -0.24f, 10, 5)
                .Lump(new(x * 0.066f, 0.125f, -0.075f), new(0.026f, 0.017f, 0.12f), PigeonDark, Body, -0.5f)
                .Lump(new(x * 0.068f, 0.147f, -0.062f), new(0.024f, 0.015f, 0.11f), PigeonDark, Body, -0.5f)
                .Lump(new(x * 0.033f, 0.275f, 0.132f), new(0.008f, 0.016f, 0.016f), Orange, Body, 0, 8, 4)
                .Lump(new(x * 0.037f, 0.275f, 0.134f), new(0.004f, 0.007f, 0.007f), Black)
                .Lump(new(x * 0.03f, 0.042f, 0), new(0.016f, 0.09f, 0.016f), red, Leg)
                .Lump(new(x * 0.03f, 0.006f, 0.02f), new(0.014f, 0.01f, 0.055f), red, Leg)
                .Lump(new(x * 0.045f, 0.006f, 0.014f), new(0.012f, 0.009f, 0.042f), red, Leg)
                .Lump(new(x * 0.016f, 0.006f, 0.014f), new(0.012f, 0.009f, 0.042f), red, Leg);
        }
        return b;
    }

    /// <summary>The spread wings of a pigeon in flight, around the back of <see cref="Pigeon"/>.</summary>
    public static B PigeonWings() => AddWings(new B());

    /// <summary>A pigeon with the wings on, for the flocks: the fauna shader folds and beats them.</summary>
    public static B FlyingPigeon() => AddWings(Pigeon());

    private static B AddWings(B b)
    {
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector3 front = new(x * 0.05f, 0.17f, 0.07f), back = new(x * 0.05f, 0.16f, -0.08f), elbow = new(x * 0.2f, 0.21f, 0.04f),
                trail = new(x * 0.2f, 0.19f, -0.09f), tip = new(x * 0.36f, 0.22f, -0.07f);
            var under = new Vector3(0, -1, 0);
            b.Face(front, elbow, trail, under, Metal, Wing).Face(front, trail, back, under, PigeonBody, Wing).Face(elbow, tip, trail, under, PigeonDark, Wing);
        }
        return b;
    }

    /// <summary>A herring gull in the air: white with grey wings and black tips, for the shader of the flocks at sea.</summary>
    public static B Gull()
    {
        Color grey = new(0.62f, 0.66f, 0.72f), white = new(0.96f, 0.96f, 0.93f), yellow = new(0.95f, 0.74f, 0.12f);
        var b = new B()
            .Lump(new(0, 0.34f, -0.04f), new(0.2f, 0.19f, 0.56f), white)
            .Lump(new(0, 0.39f, -0.07f), new(0.17f, 0.11f, 0.42f), grey)
            .Lump(new(0, 0.42f, 0.25f), new(0.13f, 0.13f, 0.17f), white)
            .Lump(new(0, 0.405f, 0.37f), new(0.04f, 0.04f, 0.13f), yellow)
            .Face(new(0, 0.34f, -0.24f), new(-0.13f, 0.34f, -0.48f), new(0.13f, 0.34f, -0.48f), new(0, -1, -0.3f), white, Tail);
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector3 front = new(x * 0.07f, 0.39f, 0.13f), back = new(x * 0.07f, 0.38f, -0.15f), elbow = new(x * 0.48f, 0.42f, 0.09f),
                trail = new(x * 0.46f, 0.41f, -0.13f), wrist = new(x * 0.74f, 0.41f, 0), rear = new(x * 0.72f, 0.405f, -0.14f), tip = new(x * 1.02f, 0.4f, -0.2f);
            var under = new Vector3(0, -1, 0);
            b.Face(front, elbow, trail, under, grey, Wing).Face(front, trail, back, under, grey, Wing)
                .Face(elbow, wrist, rear, under, grey, Wing).Face(elbow, rear, trail, under, white, Wing)
                .Face(wrist, tip, rear, under, Black, Wing);
        }
        foreach (var x in (ReadOnlySpan<float>)[-0.06f, 0.06f]) b.Lump(new(x * 0.85f, 0.44f, 0.29f), new(0.015f, 0.022f, 0.022f), Black);
        return b;
    }

    /// <summary>A meadow bird: body, head, beak and long legs.</summary>
    public static B Wader(Color back, Color belly, Color legs, Color bill, float leg, float beak, float size)
    {
        var y = leg + 0.09f * size;
        var b = new B()
            .Lump(new(0, y, -0.02f * size), new Vector3(0.16f, 0.16f, 0.34f) * size, back)
            .Lump(new(0, y - 0.03f * size, 0.02f * size), new Vector3(0.14f, 0.12f, 0.24f) * size, belly)
            .Lump(new(0, y + 0.1f * size, 0.14f * size), new Vector3(0.07f, 0.17f, 0.07f) * size, belly, Body, 0.4f)
            .Lump(new(0, y + 0.18f * size, 0.19f * size), new Vector3(0.1f, 0.095f, 0.11f) * size, back)
            .Lump(new(0, y + 0.17f * size, (0.24f + beak / 2) * size), new Vector3(0.022f, 0.022f, beak) * size, bill)
            .Lump(new(0, y + 0.02f * size, -0.21f * size), new Vector3(0.08f, 0.04f, 0.18f) * size, back, Tail, -0.15f);
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Lump(new(x * 0.045f * size, y + 0.19f * size, 0.22f * size), new Vector3(0.018f, 0.018f, 0.018f) * size, Black)
                .Lump(new(x * 0.04f * size, (leg + 0.04f) / 2, 0), new(0.02f * size, leg + 0.06f, 0.02f * size), legs, Leg)
                .Lump(new(x * 0.04f * size, 0.008f, 0.03f * size), new(0.05f * size, 0.016f, 0.08f * size), legs, Leg);
        }
        return b;
    }

    /// <summary>Both wings of a meadow bird, spread.</summary>
    public static B WaderWings(Color colour, float leg, float size)
    {
        var b = new B();
        var y = leg + 0.12f * size;
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector3 front = new(x * 0.06f * size, y, 0.08f * size), back = new(x * 0.06f * size, y, -0.1f * size),
                elbow = new(x * 0.26f * size, y + 0.04f * size, 0.04f * size), tip = new(x * 0.48f * size, y + 0.03f * size, -0.09f * size);
            var under = new Vector3(0, -5, 0);
            b.Face(front, elbow, back, under, colour, Wing).Face(elbow, tip, back, under, colour, Wing);
        }
        return b;
    }

    public static B Apples()
    {
        var b = new B();
        for (var i = 0; i < 18; i++)
        {
            // spread over the outside of the crown by the golden angle
            float y = 1 - (i + 0.5f) / 12, r = MathF.Sqrt(MathF.Max(0, 1 - y * y)), a = i * 2.39996f;
            b.Lump(new(MathF.Cos(a) * r * 2, 3 + y * 1.3f, MathF.Sin(a) * r * 2), new(0.22f, 0.22f, 0.22f), i % 4 == 0 ? new(0.95f, 0.6f, 0.1f) : new(0.85f, 0.14f, 0.1f));
        }
        return b;
    }

    /// <summary>A bumper car: rubber ring, shell, seat back, wheel and the pole to the roof.</summary>
    public static B BumperCar(Color paint)
    {
        var shine = paint.Lightened(0.25f);
        var b = new B();
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Box(new(x * 0.62f, 0.3f, -0.05f), new(0.16f, 0.2f, 1.45f), Rubber)
                .Box(new(x * 0.5f, 0.56f, -0.1f), new(0.14f, 0.34f, 1.2f), paint)
                .Box(new(x * 0.5f, 0.75f, -0.1f), new(0.16f, 0.05f, 1.2f), Metal)
                .Lump(new(x * 0.28f, 0.58f, 0.87f), new(0.16f, 0.13f, 0.08f), new(1f, 0.92f, 0.6f));
            foreach (var z in (ReadOnlySpan<float>)[-0.76f, 0.7f])
                b.Box(new(x * 0.5f, 0.3f, z), new(0.34f, 0.2f, 0.3f), Rubber, Body, new Basis(Vector3.Up, x * z > 0 ? 0.7f : -0.7f));
        }
        return b.Box(new(0, 0.3f, 0.86f), new(0.95f, 0.2f, 0.16f), Rubber)
            .Box(new(0, 0.3f, -0.9f), new(0.95f, 0.2f, 0.16f), Rubber)
            .Box(new(0, 0.36f, -0.05f), new(1.1f, 0.14f, 1.55f), paint.Darkened(0.35f))
            .Lump(new(0, 0.55f, 0.6f), new(1.05f, 0.42f, 0.7f), paint)
            .Box(new(0, 0.74f, 0.42f), new(0.7f, 0.08f, 0.14f), shine)
            .Box(new(0, 0.55f, -0.72f), new(1.0f, 0.34f, 0.2f), paint)
            .Box(new(0, 0.85f, -0.72f), new(0.84f, 0.34f, 0.14f), paint, Body, new Basis(Vector3.Right, -0.12f))
            .Box(new(0, 0.52f, -0.42f), new(0.78f, 0.1f, 0.44f), Rubber)
            .Box(new(0, 0.82f, 0.28f), new(0.36f, 0.06f, 0.06f), Rubber, Body, new Basis(Vector3.Right, -0.5f))
            .Box(new(0, 0.72f, 0.36f), new(0.05f, 0.26f, 0.05f), Metal, Body, new Basis(Vector3.Right, -0.5f))
            .Box(new(0, 2.0f, -0.82f), new(0.05f, 2.4f, 0.05f), Metal)
            .Lump(new(0, 3.24f, -0.82f), new(0.2f, 0.12f, 0.2f), new(1f, 0.85f, 0.35f));
    }

    /// <summary>A racing kart; the driver is a figure of the character renderer.</summary>
    public static B Kart(Color paint)
    {
        var b = new B()
            .Box(new(0, 0.2f, 0), new(0.82f, 0.08f, 1.6f), Rubber)
            .Lump(new(0, 0.33f, 0.66f), new(0.7f, 0.3f, 0.6f), paint)
            .Box(new(0, 0.24f, 0.9f), new(1.15f, 0.1f, 0.14f), paint)
            .Box(new(0, 0.55f, -0.42f), new(0.46f, 0.5f, 0.1f), paint.Darkened(0.3f), Body, new Basis(Vector3.Right, -0.2f))
            .Box(new(0, 0.33f, -0.2f), new(0.46f, 0.08f, 0.42f), Rubber)
            .Box(new(0, 0.42f, -0.68f), new(0.6f, 0.3f, 0.3f), Metal.Darkened(0.3f))
            .Box(new(0, 0.55f, 0.3f), new(0.05f, 0.4f, 0.05f), Metal, Body, new Basis(Vector3.Right, -0.7f))
            .Box(new(0, 0.7f, 0.18f), new(0.32f, 0.04f, 0.2f), Rubber, Body, new Basis(Vector3.Right, -0.7f))
            .Box(new(0, 0.36f, -0.86f), new(1.1f, 0.07f, 0.07f), Metal);
        // the driver: overall in the colour of the kart and a white helmet
        b.Lump(new(0, 0.72f, -0.24f), new(0.42f, 0.52f, 0.3f), paint.Lightened(0.3f))
            .Lump(new(0, 1.12f, -0.2f), new(0.34f, 0.32f, 0.34f), White)
            .Box(new(0, 1.12f, -0.035f), new(0.24f, 0.09f, 0.02f), Rubber);
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Box(new(x * 0.17f, 0.74f, -0.03f), new(0.09f, 0.09f, 0.42f), paint.Lightened(0.3f), Body, new Basis(Vector3.Right, 0.15f))
                .Box(new(x * 0.14f, 0.4f, 0.2f), new(0.13f, 0.12f, 0.62f), Rubber.Lightened(0.15f), Body, new Basis(Vector3.Right, -0.1f));
            b.Box(new(x * 0.44f, 0.3f, -0.02f), new(0.2f, 0.14f, 0.82f), paint);
            foreach (var (z, r) in (ReadOnlySpan<(float, float)>)[(0.56f, 0.17f), (-0.6f, 0.2f)])
            {
                for (var k = 0; k < 4; k++) b.Box(new(x * 0.56f, r, z), new(0.2f, r * 1.85f, r * 0.77f), Rubber, Body, new Basis(Vector3.Right, k * Mathf.Pi / 4));
                b.Box(new(x * 0.665f, r, z), new(0.015f, r * 0.8f, r * 0.8f), Metal, Body, new Basis(Vector3.Right, Mathf.Pi / 4));
            }
        }
        return b;
    }

    /// <summary>A trailer with a serving hatch, awning and chimney: the frying trailer, drawbar towards +Z.</summary>
    public static B FryTrailer()
    {
        Color wall = White, trim = new(0.75f, 0.12f, 0.1f), dark = new(0.16f, 0.17f, 0.19f), glass = new(0.3f, 0.42f, 0.52f);
        var b = new B()
            .Box(new(0, 1.55f, -0.2f), new(2.1f, 1.9f, 3.4f), wall)
            .Box(new(0, 2.56f, -0.2f), new(2.22f, 0.14f, 3.52f), Metal)
            .Box(new(0, 0.86f, -0.2f), new(2.14f, 0.36f, 3.44f), trim)
            .Box(new(1.055f, 1.75f, -0.35f), new(0.02f, 0.95f, 2.2f), dark)
            .Box(new(1.14f, 1.27f, -0.35f), new(0.32f, 0.06f, 2.3f), Metal)
            .Box(new(1.5f, 2.38f, -0.35f), new(0.95f, 0.06f, 2.4f), trim, Body, new Basis(Vector3.Back, -0.2f))
            .Box(new(0, 1.8f, 1.51f), new(1.4f, 0.55f, 0.02f), glass)
            .Box(new(-0.5f, 2.95f, -1.3f), new(0.28f, 0.75f, 0.28f), Metal)
            .Box(new(-0.5f, 3.36f, -1.3f), new(0.4f, 0.08f, 0.4f), dark)
            .Box(new(0, 0.62f, 2.2f), new(0.12f, 0.12f, 1.5f), dark)
            .Box(new(0, 0.33f, 2.75f), new(0.07f, 0.5f, 0.07f), Metal)
            .Box(new(0, 0.12f, 2.75f), new(0.14f, 0.2f, 0.2f), Rubber);
        for (var i = 0; i < 5; i++) b.Box(new(1.075f, 2.1f, -1.28f + i * 0.46f), new(0.012f, 0.2f, 0.2f), i % 2 == 0 ? trim : new(0.95f, 0.75f, 0.15f));
        foreach (var x in (ReadOnlySpan<float>)[-1, 1])
        {
            for (var k = 0; k < 4; k++) b.Box(new(x * 0.98f, 0.38f, -0.45f), new(0.24f, 0.7f, 0.29f), Rubber, Body, new Basis(Vector3.Right, k * Mathf.Pi / 4));
            b.Box(new(x * 1.11f, 0.38f, -0.45f), new(0.02f, 0.28f, 0.28f), Metal)
                .Box(new(x * 1.02f, 0.8f, -0.45f), new(0.34f, 0.08f, 0.95f), dark);
        }
        return b;
    }
}
