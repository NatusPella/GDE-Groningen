using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The parts of a vehicle's own look on top of its model (game/js/vehiclelook3d.js): stripes, stickers, spoiler, body
/// kit, roof load, exhaust, lamps, underglow, rims and tyres, things at the mirror and the snack van's extras. The look
/// comes as one string "field=value;...", which also names the shared mesh.
/// </summary>
internal static class LookKit
{
    public static string Key(IReadOnlyDictionary<string, string> look) =>
        string.Join(';', look.Where(f => f.Key is not ("plate" or "finish" or "snackName")).OrderBy(f => f.Key, StringComparer.Ordinal).Select(f => $"{f.Key}={f.Value}"));

    /// <summary>How the finish shows in the body colour.</summary>
    public static Color Finished(Color paint, IReadOnlyDictionary<string, string> look) => look.GetValueOrDefault("finish") switch
    {
        "metallic" => paint.Lerp(new Color("c8ccd2"), 0.14f),
        "pearl" => paint.Lerp(Colors.White, 0.2f),
        "matte" => paint.Darkened(0.18f),
        _ => paint,
    };

    public static MeshData Geometry(VehicleSpec spec, string key)
    {
        var look = key.Split(';', StringSplitOptions.RemoveEmptyEntries).Select(p => p.Split('=', 2)).ToDictionary(p => p[0], p => p[1]);
        var b = new MeshBuilder(false);
        float length = (float)spec.Length, width = (float)spec.Width, hl = length / 2, hw = width / 2;
        var two = spec.TwoWheeled;
        var tall = spec.Family is VehicleFamily.Truck or VehicleFamily.Bus;
        // parts lie on the bodywork of this model; the fixed numbers are for what has none there (a two wheeler)
        var model = Models.Geometry(spec, VehicleLod.Near);
        var body = new BodyShape(model);
        var (roof, roofZ) = (two ? null : body.Roof(length)) ?? (tall ? 2.75f : 1.52f, -0.1f);
        float SideAt(float y, float z) => body.Side(y, z) is { } x && x > hw * 0.5f ? x : hw;
        float RearAt(float x, float y) => body.Rear(x, y) ?? -hl;
        float FrontAt(float x, float y) => body.Front(x, y) ?? hl;
        Color black = MeshBuilder.Hex(0x161718), chrome = MeshBuilder.Hex(0xc4c8cc), white = MeshBuilder.Hex(0xf2f0e8);
        Color Of(string field, Color standard) => look.TryGetValue(field, out var hex) && Color.HtmlIsValid(hex) ? new Color(hex) : standard;
        string Is(string field) => look.GetValueOrDefault(field, "");
        void Box(float sx, float sy, float sz, float x, float y, float z, Color colour) => b.Box(new Vector3(sx, sy, sz), new Vector3(x, y, z), colour);
        void Sides(float sx, float sy, float sz, float x, float y, float z, Color colour)
        {
            Box(sx, sy, sz, x, y, z, colour);
            Box(sx, sy, sz, -x, y, z, colour);
        }

        var second = Of("color2", white);
        // a strip along the top from nose to tail, over bonnet, roof and boot but not over the windows
        void Along(float x, float wide, float from, float to, Color colour)
        {
            const float step = 0.08f;
            for (var z = from; z < to - 0.001f; z += step)
            {
                var end = Math.Min(z + step, to);
                if (body.Hit(1, x, z) is not { Glass: false } h0 || body.Hit(1, x, end) is not { Glass: false } h1 || Math.Abs(h0.At - h1.At) > 0.12f) continue;
                Vector3 l0 = new(x - wide / 2, h0.At + 0.014f, z), r0 = new(x + wide / 2, h0.At + 0.014f, z), l1 = new(x - wide / 2, h1.At + 0.014f, end), r1 = new(x + wide / 2, h1.At + 0.014f, end);
                b.Quad(l0, r0, r1, l1, Vector3.Up, colour);
            }
        }
        // a strip along both flanks
        void Flank(float y, float high, float half, Color colour)
        {
            const float step = 0.1f;
            for (var z = -half; z < half - 0.001f; z += step)
            {
                var end = Math.Min(z + step, half);
                if (body.Side(y, z) is not { } x0 || body.Side(y, end) is not { } x1 || x0 < hw * 0.6f || x1 < hw * 0.6f || Math.Abs(x0 - x1) > 0.09f) continue;
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                {
                    Vector3 a0 = new(s * (x0 + 0.012f), y - high / 2, z), a1 = new(s * (x1 + 0.012f), y - high / 2, end), up = new(0, high, 0);
                    b.Quad(a0, a1, a1 + up, a0 + up, new Vector3(s, 0, 0), colour);
                }
            }
        }
        switch (Is("stripe"))
        {
            case "racing":
                foreach (var x in (ReadOnlySpan<float>)[-0.2f, 0.2f]) Along(x, 0.14f, -length * 0.47f, length * 0.47f, second);
                break;
            case "flank": Flank(0.72f, 0.1f, length * 0.4f, second); break;
            case "hood": Along(0, 0.34f, hl - length * 0.25f, hl - length * 0.03f, second); break;
            case "duo":
                Flank(0.76f, 0.07f, length * 0.4f, second);
                Flank(0.62f, 0.07f, length * 0.4f, second);
                break;
            case "checker":
                for (var i = 0; i < 12; i++)
                    Along(-0.4f + (i % 4) * 0.27f, 0.16f, roofZ - 0.24f + (i / 4) * 0.16f, roofZ - 0.08f + (i / 4) * 0.16f, (i + i / 4) % 2 == 0 ? black : white);
                break;
        }
        var sticker = Is("decal") switch
        {
            "frituur" => 0xf9c80eu, "kwark" => 0xf3ead3u, "wiebel" => 0x1d1b17u, "grunn" => 0x0e6b3cu,
            "rally" => 0xd8641cu, "vlam" => 0xff9a62u, "ster" => 0xfff1a8u, _ => 0u,
        };
        if (sticker != 0) Sides(0.015f, 0.26f, 0.7f, SideAt(0.68f, 0.05f) + 0.016f, 0.68f, 0.05f, MeshBuilder.Hex(sticker));
        if (Is("spoiler") is "lip" or "wing" or "gt" or "duck")
        {
            // at the very tail, on whatever deck or roof edge is there
            var z = RearAt(0, 0.8f) + 0.14f;
            var deck = two ? 1.02f : new[] { -0.08f, 0, 0.08f }.Select(d => body.Top(0, z + d)).Max() ?? 1.02f;
            void Wing(float wide, float deep, float thick, float high)
            {
                Box(wide, thick, deep, 0, deck + high, z, black);
                if (high > 0.1f) Sides(0.06f, high, 0.08f, hw * 0.5f, deck + high / 2, z, black);
            }
            switch (Is("spoiler"))
            {
                case "lip": Wing(width * 0.84f, 0.14f, 0.05f, 0.025f); break;
                case "wing": Wing(width * 0.9f, 0.26f, 0.05f, 0.18f); break;
                case "gt": Wing(width * 1.02f, 0.36f, 0.06f, 0.36f); break;
                case "duck": Wing(width * 0.8f, 0.2f, 0.12f, 0.05f); break;
            }
        }
        switch (Is("kit"))
        {
            case "sport": Sides(0.06f, 0.12f, length * 0.42f, SideAt(0.4f, 0) - 0.01f, 0.32f, 0, black); Box(width * 0.9f, 0.08f, 0.14f, 0, 0.3f, FrontAt(0, 0.45f) - 0.04f, black); break;
            case "wide":
                foreach (var z in (ReadOnlySpan<float>)[-hl + 0.75f, hl - 0.8f]) Sides(0.08f, 0.1f, 0.8f, SideAt(0.72f, z) + 0.01f, 0.7f, z, black);
                break;
            case "rally":
                Sides(0.28f, 0.3f, 0.04f, hw * 0.75f, 0.28f, RearAt(hw * 0.6f, 0.45f) + 0.04f, MeshBuilder.Hex(0xc4221c));
                Box(width * 0.6f, 0.09f, 0.1f, 0, roof + 0.05f, roofZ + 0.25f, black);
                for (var i = -2; i <= 2; i += 1) b.Cylinder(new Vector3(i * 0.18f, roof + 0.12f, roofZ + 0.3f), 2, 0.07f, 0.08f, 8, MeshBuilder.Hex(0xfff3c0));
                break;
        }
        if (Is("diffuser") == "on")
        {
            var z = RearAt(0, 0.45f) + 0.14f;
            foreach (var x in (ReadOnlySpan<float>)[-0.3f, -0.1f, 0.1f, 0.3f]) Box(0.04f, 0.16f, 0.3f, x, 0.29f, z, black);
        }
        switch (Is("roof"))
        {
            case "rack": Sides(0.04f, 0.1f, 1.2f, hw * 0.55f, roof + 0.03f, roofZ, black); Box(width * 0.6f, 0.04f, 0.06f, 0, roof + 0.08f, roofZ + 0.4f, black); Box(width * 0.6f, 0.04f, 0.06f, 0, roof + 0.08f, roofZ - 0.4f, black); break;
            case "box": Box(width * 0.55f, 0.3f, 1.25f, 0, roof + 0.17f, roofZ, black); break;
            case "bike":
                foreach (var z in (ReadOnlySpan<float>)[-0.5f, 0.5f]) b.Cylinder(new Vector3(0, roof + 0.28f, roofZ + z), 0, 0.28f, 0.03f, 12, black);
                Box(0.05f, 0.05f, 0.95f, 0, roof + 0.37f, roofZ, MeshBuilder.Hex(0xc4221c));
                Box(0.1f, 0.06f, 0.1f, 0, roof + 0.02f, roofZ, black);
                break;
            case "surf": Box(0.55f, 0.08f, 2.1f, 0, roof + 0.05f, roofZ, MeshBuilder.Hex(0x3fb6c4)); break;
        }
        var lamp = Of("lampColor", MeshBuilder.Hex(0xe8f4ff));
        switch (Is("lamps"))
        {
            case "halo": foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Cylinder(new Vector3(s * hw * 0.65f, 0.72f, FrontAt(hw * 0.65f, 0.72f) + 0.01f), 2, 0.12f, 0.02f, 12, lamp); break;
            case "slit": Sides(0.34f, 0.04f, 0.02f, hw * 0.62f, 0.76f, FrontAt(hw * 0.62f, 0.76f) + 0.015f, lamp); break;
            case "wide": Box(width * 0.86f, 0.06f, 0.02f, 0, 0.74f, FrontAt(0, 0.74f) + 0.015f, lamp); break;
            case "angry":
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                    b.Oriented(new Vector3(s * hw * 0.62f, 0.76f, FrontAt(hw * 0.62f, 0.76f) + 0.015f), new Vector3(0.34f, 0.07f, 0.02f), new Basis(Vector3.Back, s * 0.25f), lamp, Surface.Matte);
                break;
        }
        var tail = RearAt(hw * 0.55f, 0.45f);
        switch (Is("exhaust"))
        {
            case "twin": foreach (var x in (ReadOnlySpan<float>)[-0.12f, 0.12f]) b.Cylinder(new Vector3(hw * 0.55f + x, 0.34f, tail - 0.05f), 2, 0.07f, 0.26f, 8, chrome, Surface.Chrome); break;
            case "big": b.Cylinder(new Vector3(hw * 0.55f, 0.36f, tail - 0.08f), 2, 0.14f, 0.34f, 10, chrome, Surface.Chrome); break;
            case "side": Sides(0.1f, 0.1f, length * 0.4f, SideAt(0.4f, -0.2f) + 0.02f, 0.32f, -0.2f, chrome); break;
            case "stack": foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Cylinder(new Vector3(s * hw * 0.8f, roof - 0.1f, -0.7f), 1, 0.08f, 1.2f, 8, chrome, Surface.Chrome); break;
        }
        if (look.ContainsKey("glow")) Box(width * 1.1f, 0.01f, length * 0.9f, 0, 0.06f, 0, Of("glow", white));
        // rims and tyres as discs on the outer faces of the wheels
        var rim = Is("rimSize") switch { "s" => 0.14f, "l" => 0.23f, _ => 0.18f };
        var rimmed = look.ContainsKey("rimStyle") || look.ContainsKey("rimColor") || look.ContainsKey("rimSize");
        if (!two && (rimmed || Is("tire") is "whitewall" or "offroad" or "lowprofile"))
            foreach (var z in (ReadOnlySpan<float>)[-hl + 0.75f, hl - 0.8f])
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                {
                    var at = new Vector3(s * (hw + 0.012f), 0.34f, z);
                    if (Is("tire") == "whitewall") b.Cylinder(at, 0, rim + 0.07f, 0.012f, 14, white);
                    else if (Is("tire") == "offroad") b.Cylinder(at, 0, 0.36f, 0.02f, 8, black);
                    var colour = Of("rimColor", chrome);
                    var sides = Is("rimStyle") switch { "star" => 5, "spoke" => 7, "mesh" => 12, "twist" => 6, _ => 16 };
                    b.Cylinder(at + new Vector3(s * 0.012f, 0, 0), 0, rim, 0.014f, sides, colour, Surface.Chrome);
                    if (Is("rimStyle") is not ("disc" or "dish")) b.Cylinder(at + new Vector3(s * 0.022f, 0, 0), 0, rim * 0.45f, 0.014f, sides, black);
                }
        var mirror = new Vector3(hw * 0.2f, 1.22f, length * 0.12f);
        switch (Is("hanger"))
        {
            case "dice": b.Box(new Vector3(0.07f, 0.07f, 0.07f), mirror, white); b.Box(new Vector3(0.07f, 0.07f, 0.07f), mirror + new Vector3(0.08f, -0.03f, 0), white); break;
            case "tree": b.Box(new Vector3(0.09f, 0.14f, 0.01f), mirror, MeshBuilder.Hex(0x2f7d46)); break;
            case "flag": b.Box(new Vector3(0.16f, 0.1f, 0.01f), mirror, MeshBuilder.Hex(0x1f3a8a)); break;
            case "duck": b.Box(new Vector3(0.1f, 0.08f, 0.1f), mirror, MeshBuilder.Hex(0xf9c80e)); break;
            case "fries": b.Box(new Vector3(0.07f, 0.1f, 0.04f), mirror, MeshBuilder.Hex(0xc4221c)); b.Box(new Vector3(0.06f, 0.06f, 0.03f), mirror + new Vector3(0, 0.08f, 0), MeshBuilder.Hex(0xf2c14e)); break;
        }
        if (Is("tow") is "kar" or "caravan")
        {
            var caravan = Is("tow") == "caravan";
            Box(0.08f, 0.06f, 0.6f, 0, 0.4f, -hl - 0.3f, black);
            Box(width * 0.85f, caravan ? 1.6f : 0.45f, caravan ? 2.6f : 1.4f, 0, caravan ? 1.2f : 0.62f, -hl - (caravan ? 1.9f : 1.3f), caravan ? white : MeshBuilder.Hex(0x6b6f74));
            foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Cylinder(new Vector3(s * hw * 0.85f, 0.3f, -hl - (caravan ? 1.9f : 1.3f)), 0, 0.3f, 0.18f, 10, black);
        }
        var awning = Is("awning") switch { "zon" => 0xf9c80eu, "bos" => 0x2f7d46u, "roze" => 0xe07aa0u, _ => 0u };
        if (awning != 0)
        {
            // from the roof edge or above head height, on two poles to the street
            var high = Math.Max(roof + 0.06f, 1.95f);
            Box(1.1f, 0.06f, length * 0.6f, hw + 0.5f, high, -0.3f, MeshBuilder.Hex(awning));
            foreach (var z in (ReadOnlySpan<float>)[-0.3f - length * 0.28f, -0.3f + length * 0.28f]) Box(0.04f, high, 0.04f, hw + 1.0f, high / 2, z, chrome);
        }
        switch (Is("display"))
        {
            case "bord": Box(0.06f, 0.9f, 0.6f, hw + 1.1f, 0.45f, 0.6f, black); break;
            case "tafel": Box(0.7f, 0.06f, 0.7f, hw + 1.1f, 0.95f, -0.6f, white); Box(0.06f, 0.95f, 0.06f, hw + 1.1f, 0.47f, -0.6f, chrome); break;
            case "vlaggen":
                Box(width, 0.02f, 0.02f, 0, roof + 1.1f, -0.3f, black);
                Sides(0.02f, 1.1f, 0.02f, hw - 0.02f, roof + 0.55f, -0.3f, black);
                for (var i = 0; i < 6; i++) Box(0.16f, 0.18f, 0.01f, -hw + 0.2f + i * (width - 0.4f) / 5, roof + 1.0f, -0.3f, i % 2 == 0 ? MeshBuilder.Hex(0xc4221c) : white);
                break;
        }
        switch (Is("beacon"))
        {
            case "bak": Box(0.5f, 0.16f, 0.24f, 0, roof + 0.08f, roofZ, MeshBuilder.Hex(0xf0a21a)); break;
            case "ring": b.Cylinder(new Vector3(0, roof + 0.06f, roofZ), 1, 0.22f, 0.1f, 12, MeshBuilder.Hex(0xf0a21a)); break;
        }
        switch (Is("air"))
        {
            case "damp": for (var i = 0; i < 3; i++) Box(0.2f + i * 0.08f, 0.16f, 0.2f + i * 0.08f, 0.3f, 2.85f + i * 0.3f, -0.8f - i * 0.1f, white); break;
            case "geur": for (var i = 0; i < 3; i++) Box(0.06f, 0.4f, 0.06f, 0.3f + (i - 1) * 0.16f, 2.9f, -0.8f, MeshBuilder.Hex(0xf2c14e)); break;
            case "bijtjes": for (var i = 0; i < 5; i++) Box(0.07f, 0.06f, 0.1f, MathF.Cos(i * 1.3f) * 0.5f, 2.9f + MathF.Sin(i * 2.1f) * 0.25f, -0.8f + MathF.Sin(i * 1.3f) * 0.5f, MeshBuilder.Hex(0xf9c80e)); break;
        }
        // window film: a dark pane just over every window of the model, moving with its doors
        var film = Is("tint") switch { "1" => 0.25f, "2" => 0.45f, "3" => 0.65f, _ => 0 };
        if (film > 0)
        {
            for (var i = 0; i < model.Vertices.Count; i++)
            {
                if (model.Colors[i].A >= 0.99f) continue;
                b.Data.Vertices.Add(model.Vertices[i] + model.Normals[i] * 0.006f);
                b.Data.Normals.Add(model.Normals[i]);
                b.Data.Colors.Add(new Color(0.02f, 0.03f, 0.04f, film));
                b.Data.Uv.Add(model.Uv[i]);
                b.Data.Uv2.Add(model.Uv2[i]);
            }
        }
        return b.Data;
    }
}
