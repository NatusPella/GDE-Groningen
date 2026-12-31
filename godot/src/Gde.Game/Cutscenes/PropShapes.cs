namespace Gde.Cutscenes;

/// <summary>Box, upright cylinder, wheel (cylinder lying across) or ball.</summary>
public enum Solid { Box, Post, Wheel, Ball }

/// <summary>
/// One piece of a prop: width (x), height (y) and length (z, the heading) in metres, its centre and its colour.
/// </summary>
public readonly record struct Part(Solid Solid, float W, float H, float L, float X, float Y, float Z, int Rgb);

/// <summary>What every prop and set of the films looks like (the props of game/js/cutprops.js, as a few solids each).</summary>
public static class PropShapes
{
    private const int Dark = 0x121214, Wood = 0x6b4423, Oak = 0x9a6b3a, White = 0xe8e6df, Paper = 0xf0ead8, Metal = 0x9aa0a6,
        Steel = 0x6f757c, Red = 0xa52a22, Green = 0x1f6b3a, Blue = 0x2a4f7a, Yellow = 0xd9a41e, Glass = 0x9fc4d8, Skin = 0xd89c7a,
        Card = 0xa87c4a, Leather = 0x59381f, Cream = 0xe6d9b0, Black = 0x0b0b0c;

    private static Part B(float w, float h, float l, float y, int rgb, float x = 0, float z = 0) => new(Solid.Box, w, h, l, x, y, z, rgb);
    private static Part P(float d, float h, float y, int rgb, float x = 0, float z = 0) => new(Solid.Post, d, h, d, x, y, z, rgb);
    private static Part Wh(float width, float d, float x, float z, int rgb = Dark) => new(Solid.Wheel, width, d, d, x, d / 2, z, rgb);
    private static Part O(float d, float y, int rgb, float x = 0, float z = 0) => new(Solid.Ball, d, d, d, x, y, z, rgb);

    // four legs under a top
    private static IEnumerable<Part> Legs(float w, float l, float h, int rgb, float thick = 0.06f)
    {
        foreach (var x in new[] { -w / 2 + thick, w / 2 - thick })
            foreach (var z in new[] { -l / 2 + thick, l / 2 - thick })
                yield return B(thick, h, thick, h / 2, rgb, x, z);
    }

    private static Part[] Table(float w, float l, float h, int top, params Part[] on) =>
        [B(w, 0.05f, l, h, top), .. Legs(w, l, h, Dark), .. on];

    private static Part[] Fence(float length, int rgb) =>
    [
        B(0.1f, 1.0f, 0.1f, 0.5f, rgb, z: -length / 2), B(0.1f, 1.0f, 0.1f, 0.5f, rgb, z: length / 2), B(0.1f, 1.0f, 0.1f, 0.5f, rgb),
        B(0.05f, 0.1f, length, 0.85f, rgb), B(0.05f, 0.1f, length, 0.5f, rgb),
    ];

    private static Part[] Bike() =>
    [
        Wh(0.06f, 0.66f, 0, 0.6f), Wh(0.06f, 0.66f, 0, -0.6f), B(0.07f, 0.07f, 1.2f, 0.6f, 0x1a4d40), B(0.06f, 0.5f, 0.06f, 0.6f, 0x1a4d40, z: -0.25f),
        B(0.14f, 0.05f, 0.25f, 0.88f, Dark, z: -0.3f), B(0.5f, 0.05f, 0.05f, 1.0f, Dark, z: 0.5f), B(0.05f, 0.5f, 0.05f, 0.75f, 0x1a4d40, z: 0.52f),
    ];

    private static Part[] Mug(float d, float h, int rgb) => [P(d, h, h / 2, rgb), B(0.02f, h * 0.6f, 0.04f, h / 2, rgb, x: d / 2 + 0.015f)];

    private static Part[] Mudflat()
    {
        const int Sand = 0x77746a, Bank = 0x8f8b7e, Wet = 0x5c5a52, Sheen = 0xa3b4ba, Gully = 0x4d6a74, Sea = 0x4f7284;
        // the flats with the open sea along the north side, so that the horizon is not one more stretch of sand
        var parts = new List<Part> { B(9000, 0.4f, 8000, -0.2f, Sand), B(9000, 0.1f, 1900, 0.04f, Sea, z: -3000) };
        var seed = 7u;
        float Next(float from, float to)
        {
            seed = seed * 1103515245 + 12345;
            return from + (to - from) * ((seed >> 8 & 0xffff) / 65535f);
        }
        // round, so that nothing out here has a corner
        void Disc(float d, float y, int colour, float x, float z) => parts.Add(new(Solid.Ball, d, 0.04f, d, x, y, z, colour));
        // banks, wet hollows and the pools that mirror the sky; thickest where the plane flies
        for (var i = 0; i < 520; i++)
        {
            var near = i < 380;
            var colour = i % 3 == 0 ? Bank : i % 3 == 1 ? Wet : Sheen;
            float x = near ? Next(-700, 700) : Next(-4300, 4300), z = near ? Next(2100, 3900) : Next(-2100, 3900);
            var size = colour == Sheen ? Next(8, 34) : Next(25, 90);
            var y = 0.02f + i % 7 * 0.004f;
            Disc(size, y, colour, x, z);
            Disc(size * 0.7f, y + 0.002f, colour, x + size * 0.34f, z + size * 0.22f);
            Disc(size * 0.45f, y + 0.003f, colour, x - size * 0.36f, z - size * 0.3f);
        }
        // gullies that wind to the sea, wider on the way, with side arms: a wet rim, the water and its shine
        for (var g = 0; g < 9; g++)
        {
            float x = g < 5 ? -500 + g * 260 + Next(-60, 60) : Next(-3500, 3500), z = 3950, width = Next(9, 20), drift = 0;
            for (var k = 0; k < 260 && z > -2100; k++)
            {
                drift = Math.Clamp(drift + Next(-2.6f, 2.6f), -8, 8);
                var dz = width * 0.4f;
                Disc(width * 2.1f, 0.05f, Wet, x, z);
                Disc(width, 0.07f, Gully, x, z);
                if (k % 3 == 0) Disc(width * 0.35f, 0.09f, Sheen, x + width * 0.2f, z);
                if (k % 14 == 7)
                    for (var arm = 1; arm < 12; arm++)
                        Disc(width * (0.6f - arm * 0.035f), 0.072f, Gully, x + (k % 28 == 7 ? 1 : -1) * arm * width * 0.3f, z - arm * width * 0.22f);
                x += drift * dz / 9;
                z -= dz;
                width = Math.Min(width * 1.007f, 40);
            }
        }
        return [.. parts];
    }

    // what stands before the two in the cab, in the taxi's own metres (x to the driver's side, z ahead): the dashboard with its
    // meter and vents, the wheel before the driver, and his forearms and hands on it
    private static Part[] Cockpit()
    {
        const float Wheel = 0.38f, Height = 0.95f, Ahead = 0.3f, Radius = 0.17f;
        const int Trim = 0x2a2d33, Sleeve = 0x1c2740;
        List<Part> parts =
        [
            B(1.5f, 0.13f, 0.24f, 0.82f, Trim, z: 0.58f), B(1.5f, 0.02f, 0.3f, 0.895f, Dark, z: 0.6f),
            B(0.34f, 0.07f, 0.1f, 0.92f, Trim, Wheel, 0.52f), B(0.11f, 0.035f, 0.01f, 0.925f, White, Wheel - 0.07f, 0.468f), B(0.11f, 0.035f, 0.01f, 0.925f, White, Wheel + 0.07f, 0.468f),
            // the taxi meter and the screen in the middle
            B(0.2f, 0.09f, 0.07f, 0.95f, Black, 0.02f, 0.5f), B(0.11f, 0.035f, 0.01f, 0.955f, 0xff7a30, 0.02f, 0.462f),
            B(0.05f, 0.05f, 0.22f, 0.83f, Dark, Wheel, 0.42f), B(0.09f, 0.07f, 0.03f, Height, Black, Wheel, Ahead),
            B(Radius * 2, 0.022f, 0.022f, Height, Black, Wheel, Ahead),
        ];
        for (var i = 0; i < 24; i++)
        {
            var (sin, cos) = MathF.SinCos(i * MathF.Tau / 24);
            parts.Add(O(0.042f, Height + Radius * sin, Black, Wheel + Radius * cos, Ahead));
        }
        foreach (var side in new[] { -1f, 1f })
        {
            var x = Wheel + side * 0.155f;
            parts.Add(O(0.075f, Height + 0.075f, Skin, x, Ahead - 0.015f));
            parts.Add(B(0.065f, 0.065f, 0.3f, Height + 0.055f, Sleeve, x + side * 0.02f, Ahead - 0.19f));
        }
        return [.. parts];
    }

    private static Part[] Fields()
    {
        var parts = new List<Part>();
        for (var i = -4; i <= 4; i++)
            for (var j = -5; j <= 5; j++)
            {
                var kind = (i * 7 + j * 3 + 100) % 4;
                var (x, z) = (i * 150f, j * 110f);
                parts.Add(B(144, 0.3f, 104, 0f, kind == 3 ? 0xb09c62 : 0x6e5e4c, x, z));
                if (kind == 3) continue;
                // thin ridges close together: from up here a field, not a row of slabs
                for (var row = -15; row <= 15; row++)
                    parts.Add(B(1.7f, 0.25f, 102, 0.2f, kind == 0 ? 0x4a6636 : kind == 1 ? 0x57713c : 0x657a44, x + row * 4.6f, z));
            }
        return [.. parts];
    }

    // things small enough to hold, and everything else with a size of its own
    private static Part[]? Own(string kind) => kind switch
    {
        "fiets" => Bike(),
        // the present from the beach: a shell with two googly eyes
        "schelp" => [O(0.09f, 0.035f, 0xf2c9a8), B(0.11f, 0.02f, 0.07f, 0.012f, 0xe8a888), O(0.03f, 0.085f, White, -0.022f, 0.02f), O(0.03f, 0.085f, White, 0.022f, 0.02f), O(0.013f, 0.088f, Black, -0.018f, 0.033f), O(0.013f, 0.088f, Black, 0.026f, 0.033f)],
        "koekdoos" => [B(0.3f, 0.12f, 0.22f, 0.06f, Blue), B(0.31f, 0.03f, 0.23f, 0.135f, Cream), B(0.14f, 0.002f, 0.1f, 0.152f, Yellow)],
        "windzak" => [P(0.12f, 5f, 2.5f, Metal), B(0.45f, 0.45f, 0.5f, 4.85f, 0xff7a30, z: 0.3f), B(0.35f, 0.35f, 0.5f, 4.8f, White, z: 0.8f), B(0.25f, 0.25f, 0.5f, 4.72f, 0xff7a30, z: 1.3f)],
        // a small arrivals building: brick ends, a long glass front with the doors in the middle, a flat roof
        "terminal" => [B(5f, 3.6f, 22f, 1.8f, 0xdcd5c3), B(0.1f, 2.4f, 18f, 1.4f, Glass, -2.56f), B(0.12f, 2.6f, 2.4f, 1.3f, Glass, -2.58f), B(0.14f, 2.6f, 0.08f, 1.3f, Steel, -2.59f), B(0.14f, 0.08f, 2.5f, 2.62f, Steel, -2.59f), B(5.06f, 0.45f, 22.06f, 0.22f, 0x3b5a78), B(5.04f, 0.3f, 22.04f, 3.0f, Blue), .. Enumerable.Range(-4, 9).Select(i => B(0.14f, 2.4f, 0.12f, 1.4f, Steel, -2.6f, i * 2.2f)), B(0.1f, 2.4f, 18f, 1.4f, Glass, 2.56f), B(0.12f, 2.6f, 2.4f, 1.3f, Dark, 2.58f), B(7f, 0.25f, 23f, 3.72f, 0x3b5a78, 0.8f), B(0.15f, 0.8f, 6f, 4.3f, Blue, 3.9f), B(3.6f, 1.4f, 0.1f, 1.9f, Glass, z: 11.05f), B(3.6f, 1.4f, 0.1f, 1.9f, Glass, z: -11.05f), .. Enumerable.Range(-4, 9).Select(i => B(0.14f, 2.4f, 0.12f, 1.4f, Steel, 2.6f, i * 2.2f))],
        "bagageband" => [B(1.2f, 0.5f, 6f, 0.25f, Steel), B(1.0f, 0.06f, 5.8f, 0.53f, Black), B(0.3f, 0.55f, 0.6f, 0.84f, 0x1f6b3a, z: -1.6f), B(0.6f, 0.28f, 0.4f, 0.7f, 0x2a4f7a, z: 0.4f), B(0.5f, 0.1f, 0.7f, 0.6f, 0xe76fa0, z: 2.0f)],
        // the little lift of the flat, open at the top so that the daylight reaches in
        "lift" => [B(2.0f, 0.08f, 2.0f, -0.04f, 0x8a6a4c), B(0.08f, 2.6f, 2.0f, 1.3f, 0xe8d9b4, -1.04f), B(0.08f, 2.6f, 2.0f, 1.3f, 0xe8d9b4, 1.04f), B(2.16f, 2.6f, 0.08f, 1.3f, 0xe8d9b4, z: -1.04f),
            // wooden panels to hip height with a red stripe above them: a lift of an old flat
            B(0.02f, 0.95f, 1.98f, 0.48f, Oak, -0.99f), B(0.02f, 0.95f, 1.98f, 0.48f, Oak, 0.99f), B(1.98f, 0.95f, 0.02f, 0.48f, Oak, z: -0.99f),
            B(0.025f, 0.08f, 1.98f, 0.99f, Red, -0.985f), B(0.025f, 0.08f, 1.98f, 0.99f, Red, 0.985f), B(1.98f, 0.08f, 0.025f, 0.99f, Red, z: -0.985f), B(2.16f, 2.6f, 0.08f, 1.3f, Steel, z: 1.04f), B(0.03f, 2.2f, 0.02f, 1.1f, Dark, z: 0.99f), B(1.9f, 0.3f, 0.02f, 1.9f, Black, z: -0.99f), B(1.9f, 0.06f, 0.06f, 1.0f, Steel, z: -0.97f),
            // the mirror at the back, rails, the buttons, a notice nobody reads, floor tiles, a lamp rim and the doors
            B(1.5f, 1.1f, 0.01f, 1.62f, Glass, z: -0.995f), B(1.56f, 0.04f, 0.02f, 2.19f, Steel, z: -0.99f), B(1.56f, 0.04f, 0.02f, 1.05f, Steel, z: -0.99f),
            B(0.05f, 0.05f, 1.7f, 1.0f, Steel, -0.96f), B(0.05f, 0.05f, 1.7f, 1.0f, Steel, 0.96f),
            B(0.02f, 0.7f, 0.26f, 1.35f, Black, -0.99f, 0.55f), .. Enumerable.Range(0, 12).Select(i => B(0.015f, 0.05f, 0.05f, 1.62f - i / 2 * 0.1f, i == 3 ? Yellow : White, -0.975f, 0.5f + i % 2 * 0.1f)),
            B(0.02f, 0.45f, 0.34f, 1.6f, Paper, 0.99f, -0.2f), .. Enumerable.Range(0, 4).Select(i => B(0.01f, 0.03f, 0.26f - i % 2 * 0.06f, 1.74f - i * 0.08f, i == 0 ? Red : Dark, 0.978f, -0.2f)),
            .. Enumerable.Range(-1, 3).SelectMany(i => new[] { B(1.98f, 0.006f, 0.02f, 0.005f, Dark, z: i * 0.5f), B(0.02f, 0.006f, 1.98f, 0.005f, Dark, i * 0.5f) }),
            B(2.16f, 0.06f, 2.16f, 2.63f, 0xd8d2c2), B(0.9f, 0.02f, 0.5f, 2.59f, 0xfff4d0), B(2.0f, 0.1f, 0.16f, 2.5f, White, z: -0.92f), B(2.0f, 0.1f, 0.16f, 2.5f, White, z: 0.92f),
            B(0.04f, 2.1f, 0.03f, 1.05f, Dark, 0.62f, 0.985f), B(0.04f, 2.1f, 0.03f, 1.05f, Dark, -0.62f, 0.985f), B(1.28f, 0.05f, 0.03f, 2.12f, Dark, z: 0.985f),
            B(0.5f, 0.2f, 0.02f, 2.33f, Black, z: 0.985f), B(0.07f, 0.11f, 0.01f, 2.33f, Red, -0.05f, 0.972f), B(0.07f, 0.11f, 0.01f, 2.33f, Red, 0.06f, 0.972f)],
        // Eelde under foot: the road past the rank, pavement on both sides of it, a zebra and the parking bays
        "eeldeplein" => [B(4.4f, 0.04f, 185f, 0.005f, 0x3a3c40, z: 27.5f), .. Enumerable.Range(0, 30).Select(i => B(0.14f, 0.005f, 2.5f, 0.028f, White, z: -62f + i * 6f)),
            B(14f, 0.04f, 40f, 0.0f, 0xaaa69c, -9.2f, -7f), B(0.25f, 0.12f, 185f, 0.05f, 0xc9c6bc, -2.3f, 27.5f), B(0.25f, 0.12f, 185f, 0.05f, 0xc9c6bc, 2.3f, 27.5f),
            B(6f, 0.04f, 44f, 0.0f, 0xaaa69c, 5.4f, 0f), .. Enumerable.Range(0, 18).Select(i => B(13.9f, 0.004f, 0.05f, 0.022f, 0x8f8b82, -9.2f, -26f + i * 2.2f)),
            .. Enumerable.Range(0, 5).Select(i => B(0.55f, 0.006f, 3.2f, 0.03f, White, -1.8f + i * 0.9f, -9f)),
            B(12f, 0.042f, 16f, 0.004f, 0x45474b, -11f, 19f), .. Enumerable.Range(0, 6).Select(i => B(5f, 0.006f, 0.12f, 0.03f, White, -12.5f, 11.5f + i * 3f))],
        "kaartje" => [B(0.02f, 0.2f, 0.28f, 0, Yellow), B(0.025f, 0.07f, 0.22f, 0.04f, Blue), B(0.025f, 0.015f, 0.18f, -0.04f, Dark)],
        "lampje" => [B(0.1f, 0.14f, 0.03f, 0, 0xffc23a)],
        "matrasstaand" => [B(0.24f, 2.0f, 0.9f, 1.0f, Cream), B(0.1f, 0.35f, 0.6f, 1.75f, White, 0.13f)],
        // the empty room eleven floors up: floor, walls, a wide window ahead, the sink on the left and the fridge on the right
        "kamer" => [B(5f, 0.1f, 5.4f, -0.05f, Oak), B(0.12f, 2.8f, 5.4f, 1.4f, Cream, -2.56f), B(0.12f, 2.8f, 5.4f, 1.4f, Cream, 2.56f), B(5.24f, 2.8f, 0.12f, 1.4f, Cream, z: -2.76f),
            B(5.24f, 0.75f, 0.12f, 0.37f, Cream, z: 2.76f), B(5.24f, 0.45f, 0.12f, 2.58f, Cream, z: 2.76f), B(0.7f, 1.6f, 0.12f, 1.55f, Cream, -2.27f, 2.76f), B(0.7f, 1.6f, 0.12f, 1.55f, Cream, 2.27f, 2.76f),
            B(0.07f, 1.6f, 0.14f, 1.55f, White, z: 2.76f), B(3.9f, 0.06f, 0.24f, 0.77f, White, z: 2.74f), B(1f, 2.2f, 0.02f, 1.1f, Oak, 0.9f, -2.69f),
            B(0.65f, 0.9f, 2.0f, 0.45f, White, -2.15f, 0.6f), B(0.7f, 0.05f, 2.05f, 0.92f, Dark, -2.13f, 0.6f), B(0.75f, 1.85f, 0.7f, 0.92f, White, 2.1f, 1.2f), B(0.03f, 0.5f, 0.04f, 1.2f, Steel, 1.71f, 0.95f)],
        // the arrivals hall, open to the runway: a back wall with a blue band, short sides, pillars and a floor
        "aankomsthal" => [B(9f, 0.06f, 14f, 0.0f, 0xbfbab0, 1.5f), B(7.4f, 0.16f, 14.6f, 3.68f, 0x3b5a78, 1.6f), B(0.2f, 3.6f, 14f, 1.8f, 0xdcd5c3, 4.6f), B(0.06f, 0.6f, 14f, 3.0f, Blue, 4.47f), B(0.06f, 1.2f, 3f, 1.5f, Glass, 4.47f, -4.5f), B(0.06f, 1.2f, 3f, 1.5f, Glass, 4.47f, 4.5f), B(0.06f, 2.3f, 2f, 1.15f, Glass, 4.47f), B(0.07f, 2.3f, 0.08f, 1.15f, Steel, 4.46f), B(0.07f, 0.08f, 2.08f, 2.32f, Steel, 4.46f),
            B(3f, 3.6f, 0.2f, 1.8f, 0xdcd5c3, 3.1f, -7f), B(3f, 3.6f, 0.2f, 1.8f, 0xdcd5c3, 3.1f, 7f), B(0.25f, 3.6f, 0.25f, 1.8f, Steel, 1.8f, -7f), B(0.25f, 3.6f, 0.25f, 1.8f, Steel, 1.8f, 7f), B(0.1f, 0.5f, 3.2f, 3.55f, Yellow, 4.4f),
            // the board with what is late, a clock, plants, benches and a machine for a sad coffee
            B(0.06f, 1.0f, 2.4f, 2.35f, Black, 4.44f, -2.3f), .. Enumerable.Range(0, 4).Select(i => B(0.02f, 0.07f, 1.9f - i * 0.2f, 2.7f - i * 0.22f, i == 2 ? Red : Yellow, 4.39f, -2.3f)),
            O(0.55f, 2.55f, White, 4.45f, 1.9f), B(0.02f, 0.22f, 0.04f, 2.63f, Black, 4.16f, 1.9f), B(0.02f, 0.04f, 0.18f, 2.55f, Black, 4.16f, 1.97f),
            P(0.5f, 0.5f, 0.25f, 0x8a5a3c, 4.0f, -6.2f), O(0.8f, 0.85f, Green, 4.0f, -6.2f), P(0.5f, 0.5f, 0.25f, 0x8a5a3c, 4.0f, 6.2f), O(0.8f, 0.85f, Green, 4.0f, 6.2f),
            B(0.45f, 0.08f, 2.0f, 0.45f, Blue, 4.1f, -4.4f), B(0.08f, 0.45f, 2.0f, 0.72f, Blue, 4.32f, -4.4f), B(0.45f, 0.08f, 2.0f, 0.45f, Blue, 4.1f, 4.4f), B(0.08f, 0.45f, 2.0f, 0.72f, Blue, 4.32f, 4.4f),
            B(0.7f, 1.9f, 0.9f, 0.95f, Red, 4.1f, 2.9f), B(0.05f, 0.8f, 0.6f, 1.35f, Glass, 3.72f, 2.9f),
            .. Enumerable.Range(-3, 7).Select(i => B(0.05f, 3.6f, 0.07f, 1.8f, Steel, 4.47f, i * 2f + 1f))],
        "breitas" => [B(0.34f, 0.22f, 0.2f, 0.11f, 0x7a4a6a), O(0.12f, 0.24f, Red, -0.06f), O(0.1f, 0.24f, Green, 0.08f), B(0.015f, 0.3f, 0.015f, 0.34f, Wood, 0.03f)],
        "vliegtuig" or "lijnvliegtuig" or "lijnvliegtuig_vlucht" => [B(1.1f, 1.1f, 6.0f, 1.3f, White), B(8.5f, 0.12f, 1.4f, 1.9f, White, z: 0.6f), B(3.0f, 0.1f, 0.8f, 1.5f, Blue, z: -2.6f), B(0.1f, 1.1f, 0.8f, 2.1f, Blue, z: -2.6f), Wh(0.2f, 0.6f, -1.0f, 0.8f), Wh(0.2f, 0.6f, 1.0f, 0.8f)],
        "vliegtuigcabine" => PlaneCabin(),
        "zitbank" => Sofa(0x7a2f2a),
        "fietsenrek" => [B(1.8f, 0.05f, 0.05f, 0.4f, Steel), .. Enumerable.Range(-2, 5).Select(i => B(0.05f, 0.45f, 0.5f, 0.23f, Steel, i * 0.4f))],
        "matras" => [B(1.5f, 0.22f, 2.0f, 0.11f, Cream), B(0.6f, 0.1f, 0.35f, 0.27f, White, z: 0.75f)],
        "deken" => [B(1.2f, 0.07f, 1.6f, 0.04f, Red), B(1.2f, 0.02f, 0.2f, 0.09f, Cream, z: 0.5f)],
        // wings folded along the body; in flight the view spreads them
        "duif" => [B(0.12f, 0.11f, 0.22f, 0.08f, 0x8c92a0), O(0.085f, 0.17f, 0x6f7688, z: 0.11f), B(0.02f, 0.07f, 0.18f, 0.09f, 0x737985, -0.07f, -0.02f), B(0.02f, 0.07f, 0.18f, 0.09f, 0x737985, 0.07f, -0.02f), B(0.025f, 0.015f, 0.045f, 0.165f, Yellow, z: 0.165f), B(0.1f, 0.02f, 0.1f, 0.08f, 0x555b66, z: -0.15f)],
        "kat" => [B(0.18f, 0.18f, 0.4f, 0.2f, 0xc8781f), O(0.17f, 0.36f, 0xd2852a, z: 0.22f), B(0.04f, 0.06f, 0.03f, 0.46f, 0xc8781f, -0.05f, 0.22f), B(0.04f, 0.06f, 0.03f, 0.46f, 0xc8781f, 0.05f, 0.22f), B(0.05f, 0.3f, 0.05f, 0.38f, 0xc8781f, z: -0.22f), .. Legs(0.18f, 0.36f, 0.12f, 0xd2852a, 0.05f)],
        "koe" => [B(0.7f, 0.75f, 1.6f, 1.0f, White), B(0.71f, 0.45f, 0.6f, 1.1f, Black, z: 0.2f), B(0.71f, 0.3f, 0.35f, 0.9f, Black, z: -0.55f), B(0.42f, 0.42f, 0.5f, 1.35f, White, z: 1.0f), B(0.3f, 0.2f, 0.12f, 1.22f, 0xd9a0a0, z: 1.29f), B(0.6f, 0.06f, 0.06f, 1.6f, Cream, z: 0.92f), B(0.3f, 0.15f, 0.3f, 0.58f, 0xe2a5a5, z: -0.35f), .. Legs(0.62f, 1.45f, 0.65f, Black, 0.16f)],
        "schaap" => [B(0.55f, 0.55f, 0.9f, 0.7f, 0xdedacb), B(0.25f, 0.28f, 0.3f, 0.92f, Dark, z: 0.55f), .. Legs(0.48f, 0.8f, 0.45f, Dark, 0.1f)],
        "tas" => [B(0.4f, 0.28f, 0.18f, 0.14f, Leather), B(0.2f, 0.08f, 0.03f, 0.32f, Dark)],
        "aktetas" => [B(0.42f, 0.3f, 0.1f, 0.15f, Black), B(0.12f, 0.05f, 0.03f, 0.33f, Metal), B(0.05f, 0.04f, 0.02f, 0.24f, Yellow, z: 0.06f)],
        "koelbox" => [B(0.45f, 0.32f, 0.3f, 0.16f, 0x2f6fb0), B(0.47f, 0.07f, 0.32f, 0.35f, White)],
        "koffer" => [B(0.3f, 0.55f, 0.7f, 0.28f, 0x731f1f), B(0.04f, 0.07f, 0.24f, 0.59f, Dark), B(0.31f, 0.05f, 0.72f, 0.28f, Leather)],
        "doos" => [B(0.5f, 0.4f, 0.5f, 0.2f, Card), B(0.1f, 0.41f, 0.51f, 0.2f, 0xc9a574)],
        "krat" => [B(0.5f, 0.04f, 0.35f, 0.02f, Oak), B(0.5f, 0.24f, 0.03f, 0.14f, Oak, z: -0.17f), B(0.5f, 0.24f, 0.03f, 0.14f, Oak, z: 0.17f), B(0.03f, 0.24f, 0.35f, 0.14f, Wood, -0.25f), B(0.03f, 0.24f, 0.35f, 0.14f, Wood, 0.25f), O(0.12f, 0.12f, Cream, -0.12f), O(0.12f, 0.12f, Cream, 0.03f), O(0.12f, 0.12f, Cream, 0.16f)],
        "klembord" => [B(0.23f, 0.015f, 0.32f, 0.01f, Wood), B(0.2f, 0.01f, 0.27f, 0.022f, Paper), B(0.08f, 0.025f, 0.03f, 0.03f, Metal, z: 0.14f)],
        "briefje" => [B(0.15f, 0.008f, 0.2f, 0.005f, Paper), B(0.1f, 0.003f, 0.015f, 0.011f, Dark, z: 0.04f), B(0.1f, 0.003f, 0.015f, 0.011f, Dark)],
        "map" => [B(0.24f, 0.03f, 0.32f, 0.015f, Yellow), B(0.08f, 0.031f, 0.04f, 0.015f, 0xb8860b, z: 0.17f)],
        "kaart" => [B(0.5f, 0.008f, 0.36f, 0.005f, Cream), B(0.4f, 0.004f, 0.03f, 0.012f, Blue), B(0.03f, 0.004f, 0.28f, 0.012f, Red, 0.1f)],
        "tablet" => [B(0.18f, 0.015f, 0.26f, 0.01f, Black), B(0.15f, 0.005f, 0.21f, 0.02f, 0x4a8fc0)],
        "pinpas" => [B(0.086f, 0.006f, 0.054f, 0.004f, 0x1e6bb8), B(0.015f, 0.003f, 0.012f, 0.008f, Yellow, -0.02f)],
        "stempel" => [B(0.08f, 0.03f, 0.05f, 0.015f, Black), P(0.025f, 0.08f, 0.07f, Wood), O(0.05f, 0.13f, Wood)],
        "bierviltje" => [P(0.11f, 0.008f, 0.004f, Cream), P(0.06f, 0.004f, 0.01f, Red)],
        "theekop" => [P(0.14f, 0.012f, 0.006f, White), .. Mug(0.08f, 0.08f, White)],
        "wijnglas" => [P(0.07f, 0.008f, 0.004f, Glass), P(0.012f, 0.09f, 0.05f, Glass), P(0.08f, 0.09f, 0.14f, 0x7a1830)],
        "bierglas" => [P(0.08f, 0.14f, 0.07f, Yellow), P(0.082f, 0.03f, 0.155f, White)],
        "mosterdpot" => [P(0.11f, 0.12f, 0.06f, 0xc9a12a), P(0.115f, 0.025f, 0.132f, Wood)],
        "emmer" => [P(0.3f, 0.3f, 0.15f, Metal), P(0.32f, 0.025f, 0.3f, Steel), B(0.015f, 0.09f, 0.015f, 0.35f, Dark, -0.15f), B(0.015f, 0.09f, 0.015f, 0.35f, Dark, 0.15f), B(0.31f, 0.015f, 0.015f, 0.4f, Dark)],
        // a coil of rope in the hands
        "touw" => [P(0.34f, 0.05f, 0.03f, 0xb89a62), P(0.18f, 0.051f, 0.03f, 0x6b5432), P(0.32f, 0.04f, 0.075f, 0xc9ac72), P(0.16f, 0.041f, 0.076f, 0x6b5432), B(0.05f, 0.05f, 0.16f, 0.06f, 0xb89a62, 0.14f, 0.12f)],
        "sokken" => [B(0.08f, 0.045f, 0.24f, 0.023f, 0xd8d8d0, -0.05f), B(0.08f, 0.045f, 0.1f, 0.023f, 0xd8d8d0, -0.05f, -0.1f), B(0.08f, 0.045f, 0.24f, 0.023f, 0x8a3a30, 0.05f), B(0.081f, 0.046f, 0.04f, 0.023f, White, 0.05f, 0.09f)],
        "pan" => [P(0.28f, 0.1f, 0.05f, Steel), B(0.04f, 0.025f, 0.2f, 0.09f, Dark, z: -0.23f)],
        "soepketel" => [P(0.5f, 0.45f, 0.23f, Metal), P(0.52f, 0.04f, 0.47f, Steel), O(0.07f, 0.52f, Dark)],
        "broodtrommel" => [B(0.3f, 0.14f, 0.18f, 0.07f, Metal), B(0.31f, 0.03f, 0.19f, 0.15f, Red)],
        "dienblad" => [B(0.45f, 0.02f, 0.32f, 0.01f, Wood), P(0.07f, 0.09f, 0.065f, White, -0.1f), P(0.07f, 0.09f, 0.065f, White, 0.1f)],
        "radio" => [B(0.4f, 0.24f, 0.14f, 0.12f, Leather), P(0.1f, 0.02f, 0.245f, Metal, -0.1f), B(0.14f, 0.14f, 0.01f, 0.12f, Dark, -0.1f, 0.075f), B(0.01f, 0.3f, 0.01f, 0.38f, Metal, 0.16f)],
        "bal" => [O(0.22f, 0.11f, White), O(0.09f, 0.19f, Black)],
        "kaars" => [P(0.08f, 0.02f, 0.01f, Metal), P(0.04f, 0.18f, 0.11f, White), O(0.035f, 0.23f, 0xffb030)],
        "zakhorloge" => [P(0.06f, 0.012f, 0.006f, Yellow), P(0.045f, 0.004f, 0.014f, White)],
        "koeienbel" => [B(0.16f, 0.18f, 0.12f, 0.09f, 0xa88a3a), B(0.08f, 0.04f, 0.03f, 0.2f, Leather)],
        "klomp" => [B(0.11f, 0.09f, 0.3f, 0.05f, 0xd9a441, -0.08f), B(0.11f, 0.09f, 0.3f, 0.05f, 0xd9a441, 0.08f), B(0.09f, 0.05f, 0.1f, 0.11f, Wood, -0.08f, -0.08f), B(0.09f, 0.05f, 0.1f, 0.11f, Wood, 0.08f, -0.08f)],
        "handschoen" => [B(0.11f, 0.04f, 0.14f, 0.02f, Leather), B(0.03f, 0.035f, 0.07f, 0.02f, Leather, 0.07f), B(0.1f, 0.035f, 0.07f, 0.02f, Leather, z: 0.1f)],
        "jas" => [B(0.5f, 0.1f, 0.7f, 0.05f, 0x274460), B(0.18f, 0.08f, 0.55f, 0.04f, 0x1e3650, 0.32f), B(0.18f, 0.08f, 0.55f, 0.04f, 0x1e3650, -0.32f)],
        "hesjes" => [B(0.4f, 0.03f, 0.5f, 0.015f, 0xf28c1a), B(0.4f, 0.03f, 0.5f, 0.05f, 0xf28c1a, 0.05f, 0.03f), B(0.41f, 0.032f, 0.05f, 0.052f, 0xd8d8d8, 0.05f, 0.03f)],
        "melkbus" => [P(0.34f, 0.5f, 0.25f, Metal), P(0.22f, 0.14f, 0.57f, Metal), P(0.26f, 0.05f, 0.66f, Steel)],
        "vetvat" => [P(0.55f, 0.8f, 0.4f, 0x2e4a66), P(0.57f, 0.04f, 0.22f, Dark), P(0.57f, 0.04f, 0.6f, Dark)],
        "jerrycan" => [B(0.16f, 0.4f, 0.3f, 0.2f, Red), B(0.05f, 0.06f, 0.16f, 0.43f, Red), P(0.05f, 0.05f, 0.43f, Dark, z: 0.13f)],
        "hooibaal" => [B(0.55f, 0.45f, 1.0f, 0.23f, 0xcaa74a), B(0.56f, 0.46f, 0.04f, 0.23f, Wood, z: -0.25f), B(0.56f, 0.46f, 0.04f, 0.23f, Wood, z: 0.25f)],
        "afvalbak" => [P(0.45f, 0.85f, 0.43f, 0x35503a), P(0.48f, 0.07f, 0.9f, Dark)],
        "vuurwerk" => [P(0.06f, 0.3f, 0.45f, Red, -0.12f), P(0.06f, 0.3f, 0.5f, Blue), P(0.06f, 0.3f, 0.45f, Green, 0.12f), B(0.02f, 0.4f, 0.02f, 0.2f, Wood, -0.12f), B(0.02f, 0.4f, 0.02f, 0.2f, Wood), B(0.02f, 0.4f, 0.02f, 0.2f, Wood, 0.12f)],
        "picknickkleed" => [.. Enumerable.Range(0, 16).Select(i => B(0.6f, 0.024f, 0.6f, 0.012f, (i / 4 + i % 4) % 2 == 0 ? 0xc94b3a : White, -0.9f + i % 4 * 0.6f, -0.9f + i / 4 * 0.6f)), B(0.4f, 0.18f, 0.3f, 0.12f, 0xb08a52, 0.1f, 0.1f), B(0.5f, 0.07f, 0.09f, 0.25f, 0xd9a95a, 0.06f, 0.1f), P(0.08f, 0.1f, 0.08f, 0x3f5c8a, -0.5f, -0.3f), P(0.08f, 0.1f, 0.08f, White, -0.4f, 0.5f)],
        "wegwerpbarbecue" => [B(0.34f, 0.07f, 0.26f, 0.19f, Metal), B(0.3f, 0.02f, 0.22f, 0.23f, 0x4a3a30), B(0.32f, 0.012f, 0.24f, 0.255f, Dark), .. Legs(0.3f, 0.22f, 0.16f, Steel, 0.02f), B(0.1f, 0.04f, 0.06f, 0.28f, Red, 0.06f, 0.06f), B(0.1f, 0.04f, 0.06f, 0.28f, Red, 0.06f, -0.06f)],
        "gitaarkoffer" => [B(0.42f, 0.1f, 1.05f, 0.05f, Black), B(0.34f, 0.02f, 0.95f, 0.11f, 0x6b1f2a), P(0.03f, 0.006f, 0.125f, Yellow, 0.05f, 0.2f), P(0.03f, 0.006f, 0.125f, Metal, -0.08f, -0.1f)],
        "fietskrat" => [B(0.4f, 0.03f, 0.3f, 0.03f, 0x2f6a4a), B(0.4f, 0.22f, 0.02f, 0.16f, 0x3a8a60, z: -0.14f), B(0.4f, 0.22f, 0.02f, 0.16f, 0x3a8a60, z: 0.14f), B(0.02f, 0.22f, 0.3f, 0.16f, 0x3a8a60, -0.19f), B(0.02f, 0.22f, 0.3f, 0.16f, 0x3a8a60, 0.19f), B(0.26f, 0.2f, 0.2f, 0.2f, 0xd9a95a), B(0.06f, 0.1f, 0.06f, 0.34f, Green, 0.1f, 0.05f)],
        "podium" => [B(3.0f, 0.12f, 6.0f, 0.06f, Dark), B(0.3f, 0.7f, 0.5f, 0.47f, Black, -1.1f, -2.4f), B(0.3f, 0.7f, 0.5f, 0.47f, Black, -1.1f, 2.4f), B(0.03f, 1.4f, 0.03f, 0.82f, Metal, 0.35f), P(0.5f, 0.35f, 0.3f, Red, -1.0f)],
        "paaltje" => [P(0.14f, 0.9f, 0.45f, 0x2b3a2e), P(0.16f, 0.08f, 0.84f, White)],
        "statief" => [B(0.03f, 1.3f, 0.03f, 0.65f, Dark, -0.2f, -0.15f), B(0.03f, 1.3f, 0.03f, 0.65f, Dark, 0.2f, -0.15f), B(0.03f, 1.3f, 0.03f, 0.65f, Dark, z: 0.2f), B(0.18f, 0.14f, 0.22f, 1.38f, Black), P(0.08f, 0.02f, 1.38f, Glass, z: 0.12f)],
        "wielklem" => [B(0.5f, 0.12f, 0.3f, 0.06f, Yellow), B(0.08f, 0.4f, 0.3f, 0.26f, Yellow, -0.2f), B(0.5f, 0.06f, 0.08f, 0.45f, Red)],
        "ladder" => [B(0.05f, 2.4f, 0.05f, 1.2f, Oak, -0.22f), B(0.05f, 2.4f, 0.05f, 1.2f, Oak, 0.22f), .. Enumerable.Range(1, 7).Select(i => B(0.44f, 0.04f, 0.05f, i * 0.31f, Wood))],
        // the Wad at low water: wet sand, banks, gullies and the shine of the last of the sea
        "wadplaat" => Mudflat(),
        // potato country seen from the air: blocks of brown earth with green ridges
        "akkers" => Fields(),
        "zeilboot" => [B(1.6f, 0.6f, 5.5f, 0.3f, White), B(1.5f, 0.12f, 5.3f, 0.66f, Oak), B(0.14f, 7f, 0.14f, 4f, Wood, z: 0.5f), .. Enumerable.Range(0, 8).Select(i => B(0.05f, 0.7f, 2.8f - i * 0.33f, 1.5f + i * 0.7f, White, z: -0.9f + i * 0.16f))],
        // head and arms of somebody in the water
        // a young tree in a bed of flowers, as they stand before every station
        "boompje" => [P(0.22f, 2.2f, 1.1f, Wood), O(2.0f, 3.0f, 0x3b7f40), O(1.3f, 3.8f, 0x4c9446, 0.35f, 0.2f), B(1.5f, 0.3f, 1.5f, 0.15f, 0x8a857c), B(1.3f, 0.05f, 1.3f, 0.32f, 0x45702f), .. Enumerable.Range(0, 10).Select(i => O(0.16f, 0.4f, i % 2 == 0 ? Yellow : Red, -0.55f + i % 5 * 0.27f, i < 5 ? 0.5f : -0.5f))],
        // potatoes as they stand: ridges of clay 75 cm apart with a plant every step
        "aardappels" => [B(26f, 0.04f, 7.6f, 0.02f, 0x6b5a48), .. Enumerable.Range(-17, 35).SelectMany(i => new[] { B(0.34f, 0.16f, 7.4f, 0.1f, 0x7a6650, i * 0.75f) }
            .Concat(Enumerable.Range(0, 11).Select(k => O(0.24f + (i * 3 + k * 5 & 3) * 0.03f, 0.25f, (i + k) % 3 == 0 ? 0x557a34 : 0x46682c, i * 0.75f, -3.4f + k * 0.68f))))],
        // grass behind them with a ditch along the far side: where the cows belong
        "weiland" => [B(34f, 0.14f, 20f, 0.07f, 0x6c8c40), B(34f, 0.03f, 1.6f, 0.15f, 0x4d6a74, z: 9f)],
        // the platform beside the runway and the way from it onto the runway, with its yellow line
        "platform" => [B(22f, 0.05f, 90f, 0.02f, 0x55575b), B(36f, 0.05f, 14f, 0.03f, 0x45474b, -27f, 20f), B(0.3f, 0.01f, 90f, 0.055f, Yellow), B(36f, 0.01f, 0.3f, 0.065f, Yellow, -18f, 20f)],
        // the paved way from the road to the door of the flat
        "tegelpad" => [B(2.4f, 0.16f, 8.4f, 0.02f, 0xa9a49a), .. Enumerable.Range(0, 14).Select(i => B(2.4f, 0.004f, 0.03f, 0.102f, 0x8a857c, z: -3.9f + i * 0.6f))],
        "cockpit" => Cockpit(),
        "wachtbank" => [B(2.0f, 0.07f, 0.45f, 0.44f, Oak), B(2.0f, 0.4f, 0.06f, 0.78f, Oak, z: -0.24f), B(0.08f, 0.44f, 0.4f, 0.22f, Steel, -0.85f), B(0.08f, 0.44f, 0.4f, 0.22f, Steel, 0.85f)],
        "zwemmer" => [O(0.28f, 0.14f, Skin), O(0.3f, 0.22f, 0x4a2f1a, z: -0.03f), B(0.09f, 0.06f, 0.5f, 0.03f, Skin, -0.28f, 0.2f), B(0.09f, 0.06f, 0.5f, 0.03f, Skin, 0.28f, 0.1f), B(1.1f, 0.01f, 1.3f, 0.01f, 0xcfe0e4)],
        // the front of a bank: pillars, a dark door, a gold coin above it and the shutter half down
        "bankgevel" => [B(9f, 5.2f, 0.6f, 2.6f, 0xd9d2c0), B(9.6f, 0.5f, 1.2f, 5.45f, 0x6f757c, z: 0.3f), .. Enumerable.Range(-2, 5).Where(i => i != 0).Select(i => P(0.45f, 4.4f, 2.2f, White, i * 1.9f, 0.7f)), B(2.2f, 3.0f, 0.1f, 1.5f, Glass, z: 0.33f), B(0.08f, 3.0f, 0.12f, 1.5f, Steel, z: 0.34f), B(12f, 0.06f, 5f, 0.03f, 0xa9a49a, z: 2.6f), B(2.3f, 0.9f, 0.12f, 2.6f, Red, z: 0.36f), O(1.0f, 4.3f, Yellow, z: 0.35f), B(9f, 0.25f, 2f, 0.12f, 0x8a857c, z: 0.9f)],
        // the control tower of the little airport
        "verkeerstoren" => [B(7f, 3.4f, 9f, 1.7f, 0xdcd5c3), B(7.2f, 0.4f, 9.2f, 3.45f, Blue), .. Enumerable.Range(0, 4).Select(i => B(2.64f, 0.8f, 1.1f, 5.2f + i * 2.2f, Glass)), B(2.6f, 14f, 2.6f, 7f, 0xdcd5c3), B(4.4f, 2.4f, 4.4f, 15.2f, Glass), B(4.8f, 0.35f, 4.8f, 16.5f, Blue), B(4.8f, 0.3f, 4.8f, 13.9f, Steel), B(0.1f, 2.2f, 0.1f, 17.8f, Dark)],
        "bagagekar" => [B(1.2f, 0.12f, 2.2f, 0.5f, Yellow), Wh(0.12f, 0.45f, -0.55f, 0.8f), Wh(0.12f, 0.45f, 0.55f, 0.8f), Wh(0.12f, 0.45f, -0.55f, -0.8f), Wh(0.12f, 0.45f, 0.55f, -0.8f), B(0.9f, 0.4f, 0.6f, 0.76f, 0x2a4f7a, z: -0.5f), B(0.8f, 0.3f, 0.5f, 0.71f, Red, z: 0.35f), B(0.05f, 0.6f, 0.05f, 0.85f, Metal, z: 1.1f)],
        "bord" => [B(0.08f, 1.6f, 0.08f, 0.8f, Dark), B(0.9f, 0.6f, 0.06f, 1.7f, White), B(0.7f, 0.06f, 0.01f, 1.8f, Dark, z: 0.035f), B(0.6f, 0.06f, 0.01f, 1.64f, Dark, z: 0.035f)],
        "standplaatsbord" => [B(0.08f, 1.4f, 0.08f, 0.7f, Steel), B(0.7f, 0.5f, 0.05f, 1.55f, Blue), B(0.4f, 0.1f, 0.01f, 1.55f, White, z: 0.03f)],
        "prikbord" => [B(1.2f, 0.85f, 0.05f, 1.5f, 0xb98a52), B(1.28f, 0.06f, 0.07f, 1.95f, Wood), B(1.28f, 0.06f, 0.07f, 1.05f, Wood), B(0.22f, 0.3f, 0.01f, 1.6f, Paper, -0.3f, 0.035f), B(0.3f, 0.2f, 0.01f, 1.45f, Yellow, 0.1f, 0.035f), B(0.2f, 0.26f, 0.01f, 1.62f, White, 0.38f, 0.035f)],
        "krijtbord" => [B(0.7f, 0.95f, 0.05f, 0.75f, 0x1e2a24), B(0.76f, 0.06f, 0.07f, 1.24f, Oak), B(0.05f, 1.3f, 0.05f, 0.65f, Oak, -0.36f), B(0.05f, 1.3f, 0.05f, 0.65f, Oak, 0.36f), B(0.45f, 0.04f, 0.01f, 1.0f, White, z: 0.03f), B(0.5f, 0.04f, 0.01f, 0.8f, White, z: 0.03f), B(0.35f, 0.04f, 0.01f, 0.6f, Yellow, z: 0.03f)],
        "fotolijst" => [B(0.24f, 0.3f, 0.025f, 0.15f, Oak), B(0.18f, 0.23f, 0.005f, 0.15f, 0x8a9bb0, z: 0.016f), B(0.08f, 0.1f, 0.006f, 0.12f, Skin, z: 0.017f)],
        "scherm" => [B(0.9f, 0.55f, 0.06f, 1.9f, Black), B(0.82f, 0.47f, 0.01f, 1.9f, 0x20364a, z: 0.035f), B(0.3f, 0.14f, 0.005f, 1.9f, 0xff7a30, z: 0.042f), B(0.06f, 1.6f, 0.06f, 0.8f, Steel)],
        "omroepbel" => [P(0.18f, 0.08f, 2.3f, Yellow), P(0.09f, 0.08f, 2.38f, Yellow), B(0.02f, 0.25f, 0.02f, 2.54f, Dark)],
        "bewakingscamera" => [B(0.05f, 2.6f, 0.05f, 1.3f, Steel), B(0.14f, 0.12f, 0.32f, 2.65f, White, z: 0.1f), P(0.07f, 0.02f, 2.65f, Black, z: 0.27f), O(0.025f, 2.73f, Red)],
        // the front of a farm cottage: whoever says "come in" stands before a door
        "gevel" => [B(7f, 2.8f, 0.3f, 1.4f, 0x9c5a44), B(7.4f, 0.25f, 0.9f, 2.92f, 0x5a3b34), B(7.4f, 0.9f, 0.3f, 3.45f, 0x6a3a32, z: -0.2f), B(1.1f, 2.1f, 0.06f, 1.05f, 0x2f5d46, z: 0.17f), B(1.1f, 0.9f, 0.05f, 1.55f, 0xf2e6c2, -2.2f, 0.17f), B(1.1f, 0.9f, 0.05f, 1.55f, 0xf2e6c2, 2.2f, 0.17f)],
        "hek" => Fence(1.8f, Metal),
        "weidehek" => Fence(2.6f, Wood),
        "terrastafel" => [P(0.7f, 0.04f, 0.74f, Metal), P(0.07f, 0.72f, 0.36f, Steel), P(0.4f, 0.04f, 0.02f, Steel), .. Mug(0.07f, 0.09f, White).Select(p => p with { Y = p.Y + 0.76f, X = p.X + 0.15f })],
        "koffietafel" => Table(0.9f, 0.6f, 0.42f, Oak, P(0.09f, 0.1f, 0.5f, White, -0.2f), P(0.09f, 0.1f, 0.5f, White, 0.15f, 0.1f)),
        "bank" => [B(1.6f, 0.08f, 0.45f, 0.45f, Oak), B(1.6f, 0.4f, 0.06f, 0.72f, Oak, z: -0.22f), .. Legs(1.6f, 0.45f, 0.45f, Dark, 0.07f)],
        "balie" => [B(2.0f, 1.0f, 0.55f, 0.5f, Oak), B(2.1f, 0.05f, 0.65f, 1.03f, Wood), B(0.25f, 0.2f, 0.02f, 1.2f, Black, 0.5f)],
        "marktkraam" => [B(2.2f, 0.06f, 1.0f, 0.9f, Oak), .. Legs(2.2f, 1.2f, 2.1f, Steel), B(2.4f, 0.06f, 1.35f, 2.15f, Red), B(0.6f, 0.061f, 1.36f, 2.155f, White, -0.6f), B(0.6f, 0.061f, 1.36f, 2.155f, White, 0.6f), B(0.4f, 0.22f, 0.3f, 1.04f, Card, -0.5f), O(0.18f, 1.0f, Yellow, 0.2f), O(0.18f, 1.0f, Red, 0.45f)],
        "pandkraam" => [B(2.0f, 0.06f, 0.9f, 0.9f, Wood), .. Legs(2.0f, 0.9f, 0.9f, Dark), B(0.3f, 0.25f, 0.2f, 1.05f, Leather, -0.6f), P(0.2f, 0.3f, 1.08f, Yellow, -0.1f), B(0.35f, 0.22f, 0.05f, 1.04f, Black, 0.35f), B(0.25f, 0.06f, 0.2f, 0.96f, Metal, 0.75f)],
        "vitrinedoek" => Table(0.8f, 0.8f, 1.0f, White, B(0.9f, 0.5f, 0.9f, 0.82f, 0x6b1f2a)),
        "winkelpui" => [B(3.2f, 2.8f, 0.25f, 1.4f, 0x7a4a3a), B(2.0f, 1.6f, 0.02f, 1.25f, Glass, -0.45f, 0.14f), B(0.8f, 2.1f, 0.03f, 1.05f, Green, 1.1f, 0.14f), B(3.0f, 0.45f, 0.1f, 2.45f, Dark, z: 0.16f)],
        "bushokje" => [B(2.4f, 0.08f, 1.3f, 2.3f, Dark), B(2.3f, 1.8f, 0.04f, 1.2f, Glass, z: -0.6f), .. Legs(2.4f, 1.3f, 2.3f, Steel), B(1.6f, 0.06f, 0.35f, 0.5f, Oak, z: -0.35f), B(0.35f, 0.45f, 0.05f, 2.0f, Yellow, 1.25f, 0.6f)],
        "kopieermachine" => [B(0.7f, 0.9f, 0.6f, 0.45f, 0xcfd2d4), B(0.72f, 0.14f, 0.62f, 0.98f, Steel), B(0.3f, 0.03f, 0.35f, 0.85f, Paper, 0.45f), B(0.2f, 0.02f, 0.1f, 1.06f, Green, -0.2f, 0.2f)],
        "friteuse" => [B(0.7f, 0.85f, 0.6f, 0.43f, Metal), B(0.25f, 0.05f, 0.4f, 0.87f, Yellow, -0.17f), B(0.25f, 0.05f, 0.4f, 0.87f, Yellow, 0.17f), B(0.04f, 0.1f, 0.3f, 0.95f, Dark, -0.17f, 0.3f), B(0.04f, 0.1f, 0.3f, 0.95f, Dark, 0.17f, 0.3f)],
        "pinautomaat" or "automaat" => [B(0.8f, 1.6f, 0.6f, 0.8f, Blue), B(0.5f, 0.35f, 0.02f, 1.2f, Black, z: 0.31f), B(0.3f, 0.2f, 0.08f, 0.92f, Metal, z: 0.33f), B(0.82f, 0.18f, 0.62f, 1.68f, Yellow)],
        "zuil" => [B(0.45f, 1.5f, 0.3f, 0.75f, Steel), B(0.35f, 0.4f, 0.02f, 1.2f, 0x20364a, z: 0.16f), O(0.08f, 0.85f, Green, z: 0.17f)],
        "duiventil" => [B(1.4f, 1.1f, 1.0f, 1.55f, Oak), B(1.55f, 0.12f, 1.15f, 2.17f, Red), .. Legs(1.3f, 0.9f, 1.0f, Wood, 0.1f), B(0.18f, 0.2f, 0.02f, 1.55f, Black, -0.35f, 0.51f), B(0.18f, 0.2f, 0.02f, 1.55f, Black, 0.05f, 0.51f), B(0.18f, 0.2f, 0.02f, 1.55f, Black, 0.45f, 0.51f), B(1.4f, 0.04f, 0.2f, 1.4f, Wood, z: 0.6f)],
        "serverdeur" => [B(1.1f, 2.3f, 0.12f, 1.15f, Steel), B(0.3f, 0.3f, 0.02f, 1.6f, Glass, z: 0.07f), B(0.06f, 0.16f, 0.05f, 1.05f, Dark, 0.38f, 0.08f), B(0.14f, 0.2f, 0.02f, 1.3f, Black, 0.75f, 0.07f), O(0.04f, 1.36f, Red, 0.75f, 0.09f)],
        "luchtballon" => [O(7f, 8.5f, Red), O(5.2f, 6.6f, Yellow), B(1.3f, 1.0f, 1.3f, 0.5f, Card), B(0.05f, 3.4f, 0.05f, 2.7f, Dark, -0.6f, -0.6f), B(0.05f, 3.4f, 0.05f, 2.7f, Dark, 0.6f, -0.6f), B(0.05f, 3.4f, 0.05f, 2.7f, Dark, -0.6f, 0.6f), B(0.05f, 3.4f, 0.05f, 2.7f, Dark, 0.6f, 0.6f)],
        "container" => [B(2.4f, 2.6f, 6.0f, 1.3f, 0x8a3a24), .. Enumerable.Range(-3, 7).Select(i => B(2.45f, 2.4f, 0.12f, 1.3f, 0x74301e, z: i * 0.85f))],
        _ => null,
    };

    // what drives; its size is the footprint the staging gives
    private static Part[]? Vehicle(string kind, float length, float width, float height)
    {
        float h = height, w = width, l = length;
        Part[] wheels(float d, params float[] along) => along.SelectMany(z => new[] { Wh(0.25f, d, -w / 2, z * l), Wh(0.25f, d, w / 2, z * l) }).ToArray();
        Part body(float tall, float y, int rgb, float longer = 1, float at = 0) => B(w, h * tall, l * longer, h * y, rgb, z: l * at);
        Part windows(float y, float longer, float at) => B(w * 1.01f, h * 0.18f, l * longer, h * y, Glass, z: l * at);
        Part[] car(int rgb) => [body(0.38f, 0.38f, rgb), B(w * 0.92f, h * 0.4f, l * 0.5f, h * 0.76f, rgb, z: -l * 0.08f), windows(0.77f, 0.42f, -0.08f), B(w * 0.85f, 0.1f, 0.05f, h * 0.4f, Cream, z: l / 2), B(w * 0.85f, 0.1f, 0.05f, h * 0.4f, Red, z: -l / 2), .. wheels(0.65f, -0.32f, 0.32f)];
        return kind switch
        {
            "auto" => car(Red),
            "taxi" => [.. car(Yellow), B(0.5f, 0.14f, 0.2f, h * 1.02f, Cream)],
            "politie" => [.. car(White), B(w * 1.02f, h * 0.12f, l * 0.98f, h * 0.4f, Blue), B(w * 0.6f, 0.14f, 0.25f, h * 1.02f, 0x2050ff)],
            "bakkie" => [body(0.35f, 0.38f, Yellow), B(w, h * 0.45f, l * 0.3f, h * 0.76f, Yellow, z: l * 0.18f), windows(0.8f, 0.24f, 0.18f), B(0.08f, h * 0.18f, l * 0.45f, h * 0.63f, Yellow, -w / 2, -l * 0.25f), B(0.08f, h * 0.18f, l * 0.45f, h * 0.63f, Yellow, w / 2, -l * 0.25f), .. wheels(0.65f, -0.3f, 0.32f)],
            "bestelbus" => [body(0.68f, 0.56f, White), windows(0.72f, 0.18f, 0.36f), .. wheels(0.65f, -0.3f, 0.32f)],
            "kantoorwagen" => [body(0.68f, 0.56f, 0x3a5a78), windows(0.72f, 0.18f, 0.36f), B(w * 1.01f, h * 0.2f, l * 0.45f, h * 0.55f, White, z: -l * 0.15f), .. wheels(0.65f, -0.3f, 0.32f)],
            "snackwagen" => [body(0.7f, 0.57f, Cream), B(w * 1.02f, h * 0.25f, l * 0.4f, h * 0.65f, Black, z: -l * 0.12f), B(w * 1.35f, 0.07f, l * 0.45f, h * 0.83f, Red, z: -l * 0.12f), B(w * 0.7f, 0.3f, l * 0.3f, h * 1.0f, Yellow), windows(0.72f, 0.16f, 0.38f), .. wheels(0.65f, -0.3f, 0.32f)],
            "limo" => [body(0.4f, 0.4f, Black), B(w * 0.92f, h * 0.38f, l * 0.68f, h * 0.78f, Black), windows(0.79f, 0.6f, 0), .. wheels(0.65f, -0.36f, 0.36f)],
            "streekbus" => [body(0.75f, 0.55f, 0x2f8a4c), windows(0.68f, 0.9f, 0), B(w * 1.02f, h * 0.55f, l * 0.08f, h * 0.45f, Dark, z: l * 0.3f), .. wheels(0.95f, -0.32f, 0.32f)],
            "stoptrein" => [body(0.72f, 0.57f, Yellow), windows(0.68f, 0.88f, 0), body(0.08f, 0.96f, Blue, 0.96f), body(0.14f, 0.18f, Dark, 0.9f), .. wheels(0.7f, -0.38f, -0.26f, 0.26f, 0.38f)],
            "tankwagen" => [body(0.12f, 0.32f, Dark), B(w * 0.95f, h * 0.62f, l * 0.6f, h * 0.68f, Metal, z: -l * 0.16f), B(w * 0.97f, h * 0.64f, 0.1f, h * 0.68f, Steel, z: -l * 0.16f), B(w, h * 0.65f, l * 0.22f, h * 0.68f, Green, z: l * 0.36f), windows(0.82f, 0.18f, 0.37f), .. wheels(0.95f, -0.4f, -0.24f, 0.36f)],
            "trekker" => [B(w * 0.5f, h * 0.22f, l * 0.55f, h * 0.45f, Green, z: l * 0.2f), B(w * 0.75f, h * 0.45f, l * 0.35f, h * 0.72f, Green, z: -l * 0.2f), B(w * 0.77f, h * 0.25f, l * 0.3f, h * 0.76f, Glass, z: -l * 0.2f), P(0.12f, h * 0.35f, h * 0.72f, Dark, w * 0.18f, l * 0.25f), Wh(0.45f, h * 0.62f, -w / 2, -l * 0.25f), Wh(0.45f, h * 0.62f, w / 2, -l * 0.25f), Wh(0.3f, h * 0.36f, -w / 2.2f, l * 0.34f), Wh(0.3f, h * 0.36f, w / 2.2f, l * 0.34f)],
            "scooter" => [Wh(0.14f, 0.45f, 0, l * 0.38f), Wh(0.14f, 0.45f, 0, -l * 0.38f), B(0.32f, 0.25f, l * 0.5f, 0.45f, 0x2a7fa8, z: -l * 0.15f), B(0.3f, 0.08f, l * 0.4f, 0.64f, Black, z: -l * 0.15f), B(0.3f, 0.65f, 0.12f, 0.65f, 0x2a7fa8, z: l * 0.28f), B(0.55f, 0.05f, 0.05f, 1.05f, Dark, z: l * 0.28f)],
            "botsauto" => [body(0.45f, 0.35f, 0xc0306a), B(w * 1.12f, 0.16f, l * 1.08f, h * 0.2f, Black), B(w * 0.8f, h * 0.35f, 0.1f, h * 0.72f, 0xc0306a, z: -l * 0.35f), B(0.04f, 1.4f, 0.04f, h + 0.6f, Metal, z: -l * 0.4f), P(0.3f, 0.04f, h * 0.7f, Dark, z: l * 0.15f)],
            "frituuraanhanger" => [body(0.65f, 0.58f, White, 0.8f, -0.1f), B(w * 1.02f, h * 0.25f, l * 0.45f, h * 0.65f, Black, z: -l * 0.1f), B(w * 1.3f, 0.07f, l * 0.5f, h * 0.84f, Red, z: -l * 0.1f), B(0.1f, 0.1f, l * 0.25f, h * 0.28f, Dark, z: l * 0.42f), P(0.2f, h * 0.2f, h, Metal, z: -l * 0.3f), .. wheels(0.6f, -0.1f)],
            _ => null,
        };
    }

    /// <summary>The footprint a vehicle gets when the staging names none (length, width, height).</summary>
    private static (float L, float W, float H) Size(string kind) => kind switch
    {
        "streekbus" or "stoptrein" => (10, 2.6f, 3.1f), "tankwagen" => (8, 2.5f, 3), "trekker" => (4, 2.2f, 2.8f), "scooter" => (1.8f, 0.7f, 1.2f),
        "botsauto" => (1.7f, 1.1f, 0.8f), "limo" => (7, 1.9f, 1.6f), _ => (4.6f, 1.9f, 1.8f),
    };

    /// <summary>Width, height and length of a prop as drawn.</summary>
    public static (float W, float H, float L) Size(string kind, double[]? foot = null)
    {
        if (Of(kind, foot) is not { } parts) return (0.3f, 0.3f, 0.3f);
        return (parts.Max(p => Math.Abs(p.X) + p.W / 2) * 2, parts.Max(p => p.Y + p.H / 2), parts.Max(p => Math.Abs(p.Z) + (p.Solid == Solid.Wheel ? p.H : p.L) / 2) * 2);
    }

    /// <summary>The parts of a prop, null for a kind nobody drew.</summary>
    public static Part[]? Of(string kind, double[]? foot = null)
    {
        if (Own(kind) is { } own) return own;
        var (l, w, h) = foot is null ? Size(kind) : ((float)foot[0], (float)foot[1], (float)foot[2]);
        return Vehicle(kind, l, w, h);
    }

    // ---- cabins the player sits in; x is to the left, z ahead, y up from the ground or the cabin floor

    // a taxi seen from the seat beside the driver: open windows, so the view is the province
    // a small passenger plane from the inside: the right wall has the window Tammo sits at, and a wing beyond it
    private static Part[] PlaneCabin()
    {
        const int Wall = 0xe4e2da, Seat = 0x2f5570, Floor = 0x4a4c55;
        List<Part> parts = [B(2.4f, 0.08f, 7.0f, -0.04f, Floor), B(2.4f, 0.08f, 7.0f, 2.04f, Wall), B(2.4f, 2.0f, 0.08f, 1.0f, Wall, z: -3.5f), B(2.4f, 2.0f, 0.08f, 1.0f, Wall, z: 3.5f)];
        foreach (var x in new[] { -1.18f, 1.18f })
        {
            parts.Add(B(0.08f, 0.95f, 7.0f, 0.47f, Wall, x));
            parts.Add(B(0.08f, 0.55f, 7.0f, 1.75f, Wall, x));
            for (var z = -3.25f; z <= 3.3f; z += 0.9f) parts.Add(B(0.1f, 0.56f, 0.32f, 1.2f, Wall, x, z + 0.12f));
        }
        for (var z = -2.6f; z <= 2.0f; z += 0.9f)
            foreach (var x in new[] { -0.75f, 0.75f })
            {
                // nothing in front of Tammo, he is what the camera is there for
                if (x < 0 && z is > 0 and < 0.5f) continue;
                // the two seats of the row Tammo and his reflection take are left for the actors
                parts.Add(B(0.62f, 0.12f, 0.5f, 0.42f, Seat, x, z));
                parts.Add(B(0.62f, 0.75f, 0.12f, 0.82f, Seat, x, z - 0.3f));
                parts.Add(B(0.3f, 0.2f, 0.02f, 1.1f, Cream, x, z - 0.23f));
            }
        // the wing is behind the window: only its far end comes into the view, tapering, with the tip in the livery
        parts.Add(B(2.6f, 0.08f, 1.3f, 0.34f, 0xd8dade, -2.6f, -4.2f));
        parts.Add(B(2.4f, 0.06f, 0.8f, 0.34f, 0xd8dade, -5.0f, -4.3f));
        parts.Add(B(0.08f, 0.5f, 0.45f, 0.6f, Blue, -6.2f, -4.45f));
        return [.. parts];
    }

    // ---- sets

    /// <summary>The colours of a set and what stands against its walls, as parts seen from the wall (z into the room).</summary>
    public sealed record SetDef(int Wall, int Floor, bool Window, (int Wall, float Along, Part[] Parts)[] Fixtures);

    private static Part[] Cabinet(int rgb) => [B(1.0f, 1.9f, 0.4f, 0.95f, rgb), B(0.02f, 1.8f, 0.02f, 0.95f, Dark, z: 0.21f)];
    private static Part[] Shelf(int rgb) => [B(1.2f, 0.04f, 0.28f, 1.6f, rgb), B(0.3f, 0.3f, 0.2f, 1.77f, Card, -0.35f), P(0.14f, 0.22f, 1.73f, Cream, 0.1f), P(0.14f, 0.18f, 1.71f, Red, 0.35f)];
    private static Part[] Sofa(int rgb) => [B(1.7f, 0.25f, 0.55f, 0.3f, rgb), B(1.7f, 0.45f, 0.14f, 0.65f, rgb, z: -0.2f), B(0.16f, 0.4f, 0.55f, 0.45f, rgb, -0.85f), B(0.16f, 0.4f, 0.55f, 0.45f, rgb, 0.85f)];
    private static Part[] Counter(int rgb) => [B(1.8f, 0.9f, 0.5f, 0.45f, rgb), B(1.85f, 0.05f, 0.55f, 0.92f, Steel), B(0.45f, 0.03f, 0.35f, 0.96f, Black, -0.5f), B(0.4f, 0.06f, 0.3f, 0.95f, Metal, 0.4f), P(0.04f, 0.25f, 1.08f, Metal, 0.4f, -0.15f)];
    private static Part[] Desk() => [.. Table(1.3f, 0.55f, 0.75f, Oak), B(0.55f, 0.35f, 0.04f, 1.08f, Black, z: -0.1f), B(0.5f, 0.3f, 0.005f, 1.08f, 0x35607a, z: -0.075f), B(0.06f, 0.15f, 0.06f, 0.83f, Steel, z: -0.1f), B(0.35f, 0.02f, 0.13f, 0.79f, Dark, z: 0.1f)];
    private static Part[] Plant() => [P(0.3f, 0.3f, 0.15f, 0x8a4a2a), O(0.5f, 0.6f, 0x2f6b35), O(0.3f, 0.95f, 0x3b7f40)];
    private static Part[] Rack() => [B(0.7f, 2.1f, 0.45f, 1.05f, Black), .. Enumerable.Range(1, 9).SelectMany(i => new[] { B(0.6f, 0.02f, 0.01f, i * 0.21f, Steel, z: 0.23f), O(0.03f, i * 0.21f + 0.07f, i % 3 == 0 ? Yellow : 0x30e060, -0.22f, 0.23f) })];
    private static Part[] Frame(int rgb) => [B(0.6f, 0.45f, 0.04f, 1.65f, Wood), B(0.52f, 0.37f, 0.01f, 1.65f, rgb, z: 0.025f)];
    private static Part[] Clock() => [B(0.34f, 0.34f, 0.08f, 2.1f, Wood), B(0.26f, 0.26f, 0.01f, 2.1f, White, z: 0.045f), B(0.02f, 0.1f, 0.01f, 2.14f, Black, z: 0.055f)];

    // walls: 0 back (far z), 1 left, 2 right, 3 front; along is the share of the wall
    public static SetDef Set(string name) => name switch
    {
        "keuken" => new(0xd1bd8c, 0x73482e, true, [(1, 0.35f, Counter(Oak)), (2, 0.6f, Shelf(Wood)), (3, 0.2f, Clock())]),
        "omakeuken" => new(0x9db8a8, 0x8a4a35, true, [(1, 0.3f, Counter(Cream)), (1, 0.75f, [B(0.8f, 0.9f, 0.5f, 0.45f, Black), P(0.3f, 0.12f, 0.96f, Steel), B(0.1f, 1.6f, 0.1f, 1.7f, Black, 0.3f, -0.15f)]), (2, 0.35f, Cabinet(Wood)), (2, 0.75f, Shelf(Oak)), (3, 0.5f, Clock())]),
        "flat" => new(0xb9bcb4, 0x8a6a45, true, [(1, 0.4f, Sofa(0x3f6a70)), (2, 0.3f, Counter(White)), (2, 0.8f, Shelf(Oak)), (3, 0.25f, Frame(0x6a8aa0)), (3, 0.8f, Plant())]),
        "woonkamer" => new(0xc4a58a, 0x5c3a24, true, [(1, 0.45f, Sofa(0x7a2f2a)), (2, 0.4f, Cabinet(Wood)), (2, 0.8f, Plant()), (3, 0.3f, Frame(0x7a9a6a)), (3, 0.65f, Frame(0xc09050))]),
        "kantoor" => new(0xc9ccd0, 0x50565e, true, [(1, 0.3f, Desk()), (1, 0.75f, Desk()), (2, 0.25f, Cabinet(Steel)), (2, 0.5f, Cabinet(Steel)), (2, 0.85f, Plant()), (3, 0.5f, Frame(White))]),
        "loket" => new(0xd8d2c0, 0x6a6660, false, [(0, 0.5f, [B(2.6f, 1.05f, 0.45f, 0.52f, Oak), B(2.6f, 0.9f, 0.02f, 1.55f, Glass, z: 0.12f), B(0.06f, 1.0f, 0.06f, 1.55f, Steel, -0.65f, 0.14f), B(0.06f, 1.0f, 0.06f, 1.55f, Steel, 0.65f, 0.14f), B(0.5f, 0.25f, 0.06f, 2.25f, Black), B(0.3f, 0.12f, 0.01f, 2.25f, 0xff7a30, z: 0.035f)]), (1, 0.5f, [B(1.8f, 0.08f, 0.4f, 0.45f, Blue), .. Legs(1.8f, 0.4f, 0.45f, Steel)]), (2, 0.4f, Frame(Paper)), (2, 0.8f, Plant())]),
        "kroeg" => new(0x8a5a3a, 0x4a2e1c, true, [(1, 0.3f, Counter(Wood)), (1, 0.75f, Shelf(Oak)), (2, 0.4f, Cabinet(Wood)), (3, 0.5f, Frame(0xc09050))]),
        "studio" => new(0x2b2f3a, 0x20232b, false, [(0, 0.5f, [.. Table(1.6f, 0.55f, 0.75f, Dark), B(0.9f, 0.1f, 0.35f, 0.82f, Steel), B(0.03f, 0.35f, 0.03f, 0.95f, Metal, 0.55f), O(0.11f, 1.16f, Black, 0.55f)]), (0, 0.15f, [B(0.35f, 0.18f, 0.05f, 2.2f, Red)]), (1, 0.3f, [B(1.2f, 1.2f, 0.08f, 1.5f, 0x3a3f4c)]), (1, 0.7f, [B(1.2f, 1.2f, 0.08f, 1.5f, 0x3a3f4c)]), (2, 0.5f, Shelf(Dark))]),
        "serverkamer" => new(0x8a9099, 0x3a3f46, false, [(0, 0.2f, Rack()), (0, 0.5f, Rack()), (0, 0.8f, Rack()), (1, 0.3f, Rack()), (1, 0.7f, Rack()), (2, 0.5f, Desk())]),
        _ => new(0xb8bab2, 0x73482e, true, []),
    };
}
