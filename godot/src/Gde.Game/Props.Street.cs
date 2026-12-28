using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Street detail and clutter (game/js/streetdetailprops3d.js, streetclutter.js, cityprops.js), one mesh per kind with
/// vertex colours. Front or length along +X, standing on the ground. Parts in <see cref="Tinted"/> take the colour
/// variant of the instance. Fences and hedges are stretched along X: hedges are 1 m at scale 1, fences their own length.
/// </summary>
public static partial class Props
{
    /// <summary>White with alpha 0: the shader multiplies these parts by the tint of the instance.</summary>
    private static readonly Color Tinted = new(1, 1, 1, 0);

    private static Color Hex(int rgb) => new(((rgb >> 16) & 255) / 255f, ((rgb >> 8) & 255) / 255f, (rgb & 255) / 255f);
    private static Color[] Hexes(params int[] values) => Array.ConvertAll(values, Hex);

    private static readonly Color[] BikeColours = Hexes(0x1e1e1e, 0x23324a, 0x2f4a3a, 0x5a2a24, 0x3a3b3f, 0x8fb3a3, 0xd8cfb4, 0x6b2a5a, 0x9c2f27);

    /// <summary>The colour variants of a kind in the order of the baker (street_export.mjs), empty for one look.</summary>
    public static Color[] Tints(InstanceKind kind) => kind switch
    {
        InstanceKind.Bike or InstanceKind.BikeCrate or InstanceKind.BikeBags or InstanceKind.BikeBasket or InstanceKind.BikeDown => BikeColours,
        InstanceKind.Scooter => Hexes(0xe6e1d6, 0x8f2f2a, 0x7fa9b8, 0x2a2a2a),
        InstanceKind.Kliko => Hexes(0x6f7378, 0x3f7a3a, 0x2a4f8a),
        InstanceKind.WasteColumn => Hexes(0x6b6e70, 0x2a5a9a, 0x2f7a3a, 0xd0782a),
        InstanceKind.StreetBollard => Hexes(0x2b2d2e, 0x5a2a24, 0x3a3c3d),
        InstanceKind.Cabinet => Hexes(0x7d8a7a, 0xb5ae98, 0x6b6e70),
        InstanceKind.CafeChair => Hexes(0x2f4a3a, 0x6b2a24, 0x23324a),
        InstanceKind.Parasol => Hexes(0xe6e1d6, 0x8f2f2a, 0x2f5a3f, 0xc99a3a),
        InstanceKind.MarketStall => Hexes(0x8f2f2a, 0x2f5a3f, 0x23428a, 0xc99a3a, 0x8f2f2a, 0x8f2f2a),
        InstanceKind.SandwichBoard => Hexes(0x2a2e2c, 0x33302a, 0x262a2e),
        InstanceKind.Can => Hexes(0x2f7a3a, 0xb9bcbf, 0xb3211c, 0xd9b21b, 0x2a4f8a),
        InstanceKind.Flyer => Hexes(0xe8c93a, 0xd0457a, 0x2f5a8f),
        InstanceKind.Sticker => Hexes(0x1e9e56, 0x1b1b1b, 0xb3211c, 0xf2f0e8, 0xe0701e),
        InstanceKind.BikeWheel => Hexes(0x9a9a98, 0x8a4a2a),
        _ => [],
    };

    /// <summary>Kinds that carry a light of their own.</summary>
    public static bool Glows(InstanceKind kind) =>
        kind is InstanceKind.Lamp or InstanceKind.Lantern or InstanceKind.PathLamp or InstanceKind.Mast or InstanceKind.TrafficLight;

    /// <summary>Kinds whose instance scale is a length or length factor along X.</summary>
    public static bool Stretched(InstanceKind kind) =>
        kind is InstanceKind.GardenHedge or InstanceKind.PicketFence or InstanceKind.SiteFence or InstanceKind.IndustrialFence or InstanceKind.BikeRack
            or InstanceKind.MappedFence or InstanceKind.MappedHedge or InstanceKind.GuardRail;

    /// <summary>Small and flat things that throw no shadow worth drawing.</summary>
    public static bool Shadowless(InstanceKind kind) =>
        kind is InstanceKind.GardenPath or InstanceKind.TreeBed or InstanceKind.HouseNumber || kind is >= InstanceKind.Butts and <= InstanceKind.Sticker;

    private static float StreetRange(InstanceKind kind) => kind switch
    {
        InstanceKind.HouseNumber or InstanceKind.Butts or InstanceKind.Can or InstanceKind.Cup or InstanceKind.Flyer or InstanceKind.Saddle
            or InstanceKind.Sticker => 30,
        InstanceKind.BinBag or InstanceKind.BikeWheel or InstanceKind.FacadePlant or InstanceKind.DoorBench or InstanceKind.MailBox or InstanceKind.TreeBed => 60,
        InstanceKind.Kliko or InstanceKind.Bike or InstanceKind.BikeCrate or InstanceKind.BikeBags or InstanceKind.BikeBasket or InstanceKind.BikeDown
            or InstanceKind.Scooter or InstanceKind.GardenPath or InstanceKind.Planter or InstanceKind.PlanterFlowers or InstanceKind.ParkMeter
            or InstanceKind.SandwichBoard or InstanceKind.CafeChair or InstanceKind.CafeTable or InstanceKind.BikeHoop => 80,
        InstanceKind.AdColumn or InstanceKind.Kiosk or InstanceKind.MarketStall or InstanceKind.Parasol or InstanceKind.PlanterTree => 200,
        InstanceKind.MappedFence or InstanceKind.MappedHedge or InstanceKind.GuardRail => 300,
        _ => 120,
    };

    private static Builder Street(Builder b, InstanceKind kind)
    {
        Color iron = Hex(0x2b2f2a), steel = Hex(0x6b6e70), black = Hex(0x1a1a1a), chrome = Hex(0x9a9a98), white = Hex(0xf4f4f0), paper = Hex(0xe9e6dc);
        var flatOnSide = new Basis(Vector3.Back, Mathf.Pi / 2);
        switch (kind)
        {
            // the mapped lines, a metre long and stretched to the piece; a post is 10 cm on a piece of 2.5 m
            case InstanceKind.MappedFence:
                b.Box(0, 0.95f, 0, 1, 0.1f, 0.03f, Hex(0x4a4d50)).Box(-0.48f, 0.5f, 0, 0.04f, 1, 0.1f, Hex(0x4a4d50));
                break;
            case InstanceKind.MappedHedge:
                b.Box(0, 0.55f, 0, 1, 1.1f, 0.6f, Hex(0x3f6a32));
                break;
            case InstanceKind.GuardRail:
                b.Box(0, 0.6f, 0, 1, 0.3f, 0.04f, steel).Box(-0.48f, 0.375f, 0, 0.04f, 0.75f, 0.1f, steel);
                break;
            case InstanceKind.GardenHedge:
                b.Box(0, 0.32f, 0, 1, 0.64f, 0.42f, Hex(0x2f5a28));
                for (var i = 0; i < 2; i++)
                    b.Canopy(-0.25f + i * 0.5f, 0.68f + i * 0.04f, i * 0.06f - 0.03f, 0.3f, 0.5f, Hex(i == 0 ? 0x3d6f33 : 0x4a7f3a));
                b.Box(0, 0.93f, 0, 0.95f, 0.06f, 0.3f, Hex(0x4f8a3e));
                break;
            case InstanceKind.PicketFence:
                for (var i = 0; i < 12; i++) b.Box(-0.95f + i * 0.173f, 0.42f, 0, 0.085f, 0.82f, 0.025f, Hex(i % 2 == 0 ? 0xe8e4d6 : 0xdcd8ca));
                b.Box(0, 0.3f, -0.025f, 2, 0.05f, 0.03f, Hex(0xcfcabb)).Box(0, 0.65f, -0.025f, 2, 0.05f, 0.03f, Hex(0xcfcabb));
                foreach (var x in (ReadOnlySpan<float>)[-0.99f, 0.99f]) b.Box(x, 0.45f, 0, 0.07f, 0.9f, 0.07f, Hex(0xd6d1c2));
                break;
            case InstanceKind.PlankFence:
                b.Box(0, 0.13f, 0, 1.98f, 0.26f, 0.05f, Hex(0x9a9b97));
                for (var i = 0; i < 7; i++) b.Box(0, 0.3f + i * 0.205f, 0.005f, 1.9f, 0.195f, 0.035f, Hex(i % 2 == 0 ? 0x86603a : 0x7b5733));
                b.Box(0, 1.77f, 0, 2, 0.04f, 0.07f, Hex(0x6a4a2c));
                foreach (var x in (ReadOnlySpan<float>)[-0.995f, 0.995f]) b.Box(x, 0.9f, 0, 0.09f, 1.8f, 0.09f, Hex(0x8f908c));
                break;
            case InstanceKind.SiteFence:
                foreach (var x in (ReadOnlySpan<float>)[-0.99f, 0.99f]) b.Box(x, 0.98f, 0, 0.04f, 1.96f, 0.04f, Hex(0x9aa0a5));
                foreach (var y in (ReadOnlySpan<float>)[0.06f, 1.94f]) b.Box(0, y, 0, 1.98f, 0.04f, 0.04f, Hex(0x9aa0a5));
                for (var i = 0; i < 7; i++) b.Box(-0.84f + i * 0.28f, 1, 0, 0.012f, 1.84f, 0.012f, Hex(0x6f777c));
                for (var j = 0; j < 6; j++) b.Box(0, 0.3f + j * 0.28f, 0, 1.9f, 0.012f, 0.012f, Hex(0x6f777c));
                foreach (var x in (ReadOnlySpan<float>)[-0.8f, 0.8f]) b.Box(x, 0.1f, 0, 0.5f, 0.2f, 0.3f, Hex(0x9b9c98));
                b.Box(0, 1.7f, 0.022f, 0.7f, 0.12f, 0.004f, Hex(0xd9772b));
                break;
            case InstanceKind.IndustrialFence:
                // 1 m: posts and two rails
                b.Box(0, 1.06f, 0, 1, 0.08f, 0.06f, Hex(0x2f3336)).Box(0, 0.475f, 0, 1, 0.05f, 0.04f, Hex(0x2f3336)).Box(-0.5f, 0.55f, 0, 0.07f, 1.1f, 0.07f, Hex(0x2f3336));
                for (var i = 1; i < 4; i++) b.Box(-0.5f + i * 0.25f, 0.55f, 0, 0.02f, 1, 0.02f, Hex(0x2f3336));
                break;
            case InstanceKind.GardenPath:
                b.Box(0, 0.01f, 0, 2, 0.02f, 0.9f, Hex(0x6e6c63));
                for (var r = 0; r < 8; r++)
                    for (var c = 0; c < 3; c++)
                        b.Box(-0.875f + r * 0.25f, 0.025f, -0.3f + c * 0.3f, 0.23f, 0.02f, 0.27f, Hex((r + c) % 2 == 0 ? 0xa9a69b : 0xb4b1a6));
                break;
            case InstanceKind.Kliko:
                b.Box(0, 0.5f, 0, 0.6f, 0.9f, 0.56f, Tinted).Box(0.02f, 1.0f, 0, 0.72f, 0.06f, 0.64f, Tinted).Box(0.31f, 0.72f, 0, 0.012f, 0.12f, 0.22f, paper);
                foreach (var z in (ReadOnlySpan<float>)[-0.28f, 0.28f]) b.Drum(-0.24f, 0.1f, z, 0.1f, 0.06f, black, new Basis(Vector3.Right, Mathf.Pi / 2), 7);
                break;
            case InstanceKind.Bike:
                Bicycle(b);
                break;
            case InstanceKind.BikeCrate:
                Bicycle(b);
                b.Box(0.62f, 0.8f, 0, 0.3f, 0.03f, 0.3f, black).Box(0.62f, 0.95f, 0, 0.34f, 0.26f, 0.42f, Hex(0x2a2a2c));
                break;
            case InstanceKind.BikeBags:
                Bicycle(b);
                foreach (var z in (ReadOnlySpan<float>)[-0.14f, 0.14f]) b.Box(-0.55f, 0.55f, z, 0.34f, 0.3f, 0.08f, Hex(0x1f3326));
                break;
            case InstanceKind.BikeBasket:
                Bicycle(b);
                b.Box(0.6f, 0.95f, 0, 0.3f, 0.2f, 0.34f, Hex(0x9a7048));
                break;
            case InstanceKind.BikeDown:
                // fallen over: flat on the pavement
                foreach (var x in (ReadOnlySpan<float>)[-0.52f, 0.52f]) b.Hoop(x, 0.04f, 0, 0.33f, 0.03f, black, true);
                b.Bar(new(-0.52f, 0.05f, 0), new(0, 0.07f, 0.3f), 0.025f, Tinted).Bar(new(0, 0.07f, 0.3f), new(0.45f, 0.07f, 0.55f), 0.025f, Tinted)
                    .Bar(new(0.45f, 0.07f, 0.55f), new(0.52f, 0.05f, 0), 0.02f, Tinted).Bar(new(-0.52f, 0.05f, 0), new(-0.15f, 0.07f, 0.55f), 0.02f, Tinted)
                    .Bar(new(-0.15f, 0.07f, 0.55f), new(0.45f, 0.07f, 0.55f), 0.02f, Tinted).Box(-0.2f, 0.06f, 0.62f, 0.26f, 0.08f, 0.14f, Hex(0x2a1d14));
                break;
            case InstanceKind.Scooter:
                foreach (var x in (ReadOnlySpan<float>)[-0.5f, 0.55f]) b.Drum(x, 0.2f, 0, 0.2f, 0.1f, black, new Basis(Vector3.Right, Mathf.Pi / 2));
                b.Box(-0.35f, 0.5f, 0, 0.75f, 0.42f, 0.42f, Tinted).Box(-0.3f, 0.76f, 0, 0.66f, 0.1f, 0.3f, black).Box(0.08f, 0.3f, 0, 0.6f, 0.07f, 0.34f, Hex(0x3a3b3f))
                    .Turned(0.4f, 0.62f, 0, 0.1f, 0.72f, 0.42f, Tinted, new Basis(Vector3.Back, -0.25f)).Box(0.55f, 0.36f, 0, 0.3f, 0.1f, 0.18f, Tinted)
                    .Bar(new(0.4f, 1.02f, -0.3f), new(0.4f, 1.02f, 0.3f), 0.018f, chrome).Box(0.47f, 1.0f, 0, 0.1f, 0.1f, 0.14f, paper).Box(-0.75f, 0.55f, 0, 0.06f, 0.08f, 0.16f, Hex(0x8a2a24));
                break;
            case InstanceKind.BikeHoop:
                foreach (var x in (ReadOnlySpan<float>)[-0.35f, 0.35f]) b.Bar(new(x, 0, 0), new(x, 0.66f, 0), 0.028f, steel);
                b.Bar(new(-0.35f, 0.66f, 0), new(-0.27f, 0.72f, 0), 0.028f, steel).Bar(new(-0.27f, 0.72f, 0), new(0.27f, 0.72f, 0), 0.028f, steel)
                    .Bar(new(0.27f, 0.72f, 0), new(0.35f, 0.66f, 0), 0.028f, steel);
                break;
            case InstanceKind.Planter:
            case InstanceKind.PlanterFlowers:
                b.Box(0, 0.22f, 0, 0.42f, 0.44f, 1, Hex(0x7d5a3a)).Box(0, 0.45f, 0, 0.5f, 0.03f, 1.06f, Hex(0x9a7650));
                for (var i = 0; i < 3; i++) b.Canopy(0, 0.6f, -0.32f + i * 0.32f, 0.19f, 0.34f, Hex(i == 1 ? 0x4f8a3c : 0x356b2e));
                if (kind == InstanceKind.PlanterFlowers)
                    for (var i = 0; i < 8; i++)
                        b.Canopy(i % 2 == 0 ? 0.12f : -0.12f, 0.76f + i % 3 * 0.02f, -0.4f + i * 0.115f, 0.045f, 0.08f, Hex((i % 4) switch { 0 => 0xd2452f, 1 => 0xe7c630, 2 => 0xf1efe6, _ => 0xc24a8f }));
                break;
            case InstanceKind.PlanterTree:
                b.Drum(0, 0.275f, 0, 0.55f, 0.55f, Hex(0x8f8a80), topRadius: 0.6f).Drum(0, 0.56f, 0, 0.54f, 0.02f, Hex(0x3a2e24)).Post(0, 0, 0.5f, 2.1f, 0.06f, Hex(0x4e3a28))
                    .Blob(0, 2.45f, 0, 0.85f, 1.45f, Hex(0x5f7d45)).Blob(0.3f, 2.9f, 0.2f, 0.55f, 1.0f, Hex(0x6b8a4d));
                break;
            case InstanceKind.Cabinet:
                b.Box(0, 0.06f, 0, 0.36f, 0.12f, 0.8f, Hex(0x8d8e89)).Box(0, 0.7f, 0, 0.3f, 1.16f, 0.74f, Tinted).Box(0, 1.3f, 0, 0.34f, 0.04f, 0.78f, Tinted)
                    .Box(0.153f, 0.72f, 0, 0.012f, 1, 0.012f, Hex(0x3a3b3f)).Box(0.158f, 0.4f, 0.2f, 0.012f, 0.1f, 0.1f, Hex(0xe6c43a));
                break;
            case InstanceKind.LitterPillar:
                b.Box(0, 0.015f, 0, 0.9f, 0.03f, 1.95f, Hex(0x77786f));
                for (var i = 0; i < 3; i++)
                {
                    var z = (i - 1) * 0.62f;
                    var colour = Hex(i switch { 0 => 0x7c8085, 1 => 0x2f5f9e, _ => 0x3f7d4a });
                    b.Drum(0, 0.55f, z, 0.27f, 1, colour).Drum(0, 1.09f, z, 0.29f, 0.08f, colour.Darkened(0.25f)).Box(0.24f, 0.88f, z, 0.07f, 0.2f, 0.3f, black).Box(0.26f, 0.5f, z, 0.03f, 0.22f, 0.22f, paper);
                }
                break;
            case InstanceKind.WasteColumn:
                b.Box(0, 0.015f, 0, 1.5f, 0.03f, 1.5f, Hex(0x5a5c5e)).Box(0, 0.6f, 0, 0.62f, 1.2f, 0.62f, Hex(0x4f5357)).Box(0, 1.23f, 0, 0.7f, 0.06f, 0.7f, Hex(0x3d4043))
                    .Box(0, 1.08f, 0, 0.64f, 0.12f, 0.64f, Tinted).Box(0.32f, 0.82f, 0, 0.04f, 0.3f, 0.44f, Hex(0x2e3134));
                break;
            case InstanceKind.StreetBollard:
                b.Drum(0, 0.45f, 0, 0.09f, 0.9f, Tinted, sides: 6, topRadius: 0.07f).Drum(0, 0.76f, 0, 0.075f, 0.07f, paper, sides: 6).Blob(0, 0.93f, 0, 0.085f, 0.17f, Tinted);
                break;
            case InstanceKind.AdColumn:
                b.Drum(0, 0.15f, 0, 0.67f, 0.3f, Hex(0x2f4a3a), sides: 12).Drum(0, 1.4f, 0, 0.6f, 2.2f, paper, sides: 12).Drum(0, 2.56f, 0, 0.64f, 0.12f, Hex(0x2f4a3a), sides: 12)
                    .Drum(0, 2.82f, 0, 0.72f, 0.4f, Hex(0x2f4a3a), sides: 12, topRadius: 0.02f).Blob(0, 3.08f, 0, 0.1f, 0.2f, Hex(0xb89a4a));
                // posters
                for (var i = 0; i < 4; i++)
                {
                    var a = i * Mathf.Pi / 2 + 0.4f;
                    b.Turned(MathF.Cos(a) * 0.6f, 1.45f, -MathF.Sin(a) * 0.6f, 0.03f, 1.5f, 0.55f, Hex(i switch { 0 => 0xe8c93a, 1 => 0xd0457a, 2 => 0x2f5a8f, _ => 0xe0701e }), new Basis(Vector3.Up, a));
                }
                break;
            case InstanceKind.Zone30Sign:
                b.Post(0, 0, 0, 2.4f, 0.03f, Hex(0x8a8f92)).Drum(0.03f, 2.1f, 0, 0.3f, 0.025f, Hex(0xc4282d), flatOnSide, 16).Drum(0.034f, 2.1f, 0, 0.235f, 0.028f, white, flatOnSide, 16);
                foreach (var z in (ReadOnlySpan<float>)[-0.085f, 0.085f])
                    b.Box(0.05f, 2.225f, z, 0.012f, 0.025f, 0.12f, black).Box(0.05f, 1.975f, z, 0.012f, 0.025f, 0.12f, black).Box(0.05f, 2.1f, z - 0.06f, 0.012f, 0.25f, 0.025f, black);
                b.Box(0.05f, 2.1f, 0.025f, 0.012f, 0.25f, 0.025f, black).Box(0.05f, 2.1f, -0.085f, 0.012f, 0.025f, 0.1f, black).Box(0.05f, 2.1f, 0.145f, 0.012f, 0.25f, 0.025f, black);
                break;
            case InstanceKind.PrioritySign:
                var diamond = new Basis(Vector3.Right, Mathf.Pi / 4);
                b.Post(0, 0, 0, 2.3f, 0.03f, Hex(0x8a8f92)).Turned(-0.005f, 1.95f, 0, 0.012f, 0.66f, 0.66f, Hex(0x9a9da0), diamond).Turned(0.03f, 1.95f, 0, 0.012f, 0.66f, 0.66f, white, diamond)
                    .Turned(0.038f, 1.95f, 0, 0.012f, 0.6f, 0.6f, black, diamond).Turned(0.046f, 1.95f, 0, 0.012f, 0.55f, 0.55f, white, diamond).Turned(0.054f, 1.95f, 0, 0.012f, 0.47f, 0.47f, Hex(0xf2c21b), diamond);
                break;
            case InstanceKind.FietsstraatSign:
                b.Post(0, 0, 0, 2.6f, 0.035f, steel).Box(0.03f, 2.4f, 0, 0.02f, 0.42f, 0.62f, chrome).Box(0.043f, 2.4f, 0, 0.008f, 0.4f, 0.6f, Hex(0xc4472f))
                    .Box(0.05f, 2.36f, -0.11f, 0.008f, 0.14f, 0.14f, white).Box(0.05f, 2.36f, 0.11f, 0.008f, 0.14f, 0.14f, white).Box(0.05f, 2.5f, 0, 0.008f, 0.06f, 0.4f, white);
                break;
            case InstanceKind.ParkingSign:
            case InstanceKind.BusSign:
                var side = kind == InstanceKind.BusSign ? 0.5f : 0.42f;
                b.Post(0, 0, 0, 2.2f + side, 0.035f, steel).Box(0.03f, 2.2f + side / 2, 0, 0.02f, side + 0.02f, side + 0.02f, chrome)
                    .Box(0.043f, 2.2f + side / 2, 0, 0.008f, side, side, Hex(0x1f4e9a));
                if (kind == InstanceKind.BusSign) b.Box(0.05f, 2.45f, 0, 0.008f, 0.22f, 0.34f, white).Box(0.055f, 2.48f, 0, 0.008f, 0.08f, 0.28f, Hex(0x1f4e9a));
                else b.Box(0.05f, 2.41f, -0.06f, 0.008f, 0.28f, 0.05f, white).Box(0.05f, 2.52f, 0.01f, 0.008f, 0.05f, 0.14f, white).Box(0.05f, 2.42f, 0.01f, 0.008f, 0.05f, 0.14f, white).Box(0.05f, 2.47f, 0.07f, 0.008f, 0.1f, 0.05f, white);
                break;
            case InstanceKind.Signpost:
                b.Post(0, 0, 0, 1.5f, 0.055f, Hex(0x6f7378)).Drum(0, 1.62f, 0, 0.45f, 0.12f, paper, sides: 12, topRadius: 0.34f).Drum(0, 1.73f, 0, 0.34f, 0.1f, Hex(0xb8352b), sides: 12, topRadius: 0.2f)
                    .Drum(0, 1.81f, 0, 0.2f, 0.07f, paper, sides: 12, topRadius: 0.1f).Box(0.4f, 1.62f, -0.15f, 0.02f, 0.08f, 0.26f, Hex(0xe5c34a)).Box(0.4f, 1.62f, 0.15f, 0.02f, 0.08f, 0.26f, Hex(0xe5c34a));
                break;
            case InstanceKind.VergePost:
                b.Box(0, 0.5f, 0, 0.1f, 1, 0.16f, Hex(0xeeeee8)).Box(0, 0.08f, 0, 0.105f, 0.16f, 0.165f, black).Box(0.052f, 0.82f, 0, 0.012f, 0.12f, 0.1f, Hex(0xc4282d)).Box(-0.052f, 0.82f, 0, 0.012f, 0.12f, 0.1f, Hex(0xc4282d));
                break;
            case InstanceKind.Hectometer:
                b.Box(0, 0.45f, 0, 0.08f, 0.9f, 0.1f, Hex(0xeeeee8)).Box(0, 1.05f, 0, 0.06f, 0.36f, 0.34f, Hex(0x2c6b3f));
                break;
            case InstanceKind.HayBale:
                b.Drum(0, 0.6f, 0, 0.6f, 1.2f, Hex(0xd1b45a), new Basis(Vector3.Right, Mathf.Pi / 2), 10).Drum(0, 0.6f, 0, 0.35f, 1.22f, Hex(0xb89a44), new Basis(Vector3.Right, Mathf.Pi / 2), 10);
                break;
            case InstanceKind.TreeBed:
                b.Box(0, 0.015f, 0, 1.18f, 0.03f, 1.18f, Hex(0x77786f));
                foreach (var s in (ReadOnlySpan<float>)[-0.62f, 0.62f]) b.Box(0, 0.03f, s, 1.3f, 0.06f, 0.06f, Hex(0x8e8f8a)).Box(s, 0.03f, 0, 0.06f, 0.06f, 1.3f, Hex(0x8e8f8a));
                for (var i = 0; i < 4; i++) b.Box(0, 0.04f, -0.45f + i * 0.3f, 1.1f, 0.02f, 0.06f, Hex(0x3a3d3b));
                b.Drum(0, 0.04f, 0, 0.2f, 0.04f, Hex(0x4a3a2c));
                break;
            case InstanceKind.MailBox:
                b.Box(0, 0.5f, 0, 0.07f, 1, 0.07f, iron).Box(0, 1.1f, 0, 0.3f, 0.3f, 0.42f, Hex(0xa63a2e)).Box(0, 1.27f, 0, 0.32f, 0.05f, 0.44f, Hex(0x862d24)).Box(0.155f, 1.14f, 0, 0.012f, 0.05f, 0.3f, black).Box(0.158f, 1, 0, 0.012f, 0.1f, 0.2f, paper);
                break;
            case InstanceKind.Carport:
                foreach (var x in (ReadOnlySpan<float>)[-2.5f, 2.5f])
                    foreach (var z in (ReadOnlySpan<float>)[-1.3f, 1.3f]) b.Box(x, 1.2f, z, 0.1f, 2.4f, 0.1f, Hex(0x3a3d40));
                b.Box(0, 2.46f, 0, 5.4f, 0.1f, 3, Hex(0x585c61)).Box(0, 2.34f, 1.52f, 5.4f, 0.1f, 0.1f, Hex(0xb9b6ae)).Box(0, 0.02f, 0, 5, 0.04f, 2.7f, Hex(0x8c8a84));
                break;
            case InstanceKind.Pallets:
                for (var l = 0; l < 3; l++) b.Box(0, l * 0.16f + 0.04f, 0, 1.2f, 0.08f, 0.7f, Hex(0x8a6a3e)).Box(0, l * 0.16f + 0.1f, 0, 1.2f, 0.02f, 0.8f, Hex(0xb08a55));
                b.Box(0, 0.88f, 0, 1.1f, 0.68f, 0.72f, Hex(0xc7a46a)).Box(0, 1.23f, 0, 1.1f, 0.02f, 0.72f, paper);
                break;
            case InstanceKind.ParkMeter:
                b.Box(0, 0.05f, 0, 0.4f, 0.1f, 0.36f, Hex(0x5e6164)).Box(0, 0.8f, 0, 0.3f, 1.5f, 0.26f, Hex(0x3c5a7a)).Box(0, 1.58f, 0, 0.34f, 0.08f, 0.3f, Hex(0x2a3f57))
                    .Box(0.152f, 1.25f, 0, 0.012f, 0.2f, 0.18f, black).Box(0.155f, 0.91f, 0, 0.012f, 0.2f, 0.16f, Hex(0xc9ccce)).Box(0.152f, 0.34f, 0, 0.012f, 0.16f, 0.2f, paper);
                break;
            case InstanceKind.FacadePlant:
                b.Drum(0.12f, 0.17f, 0, 0.14f, 0.34f, Hex(0xa65a3a), topRadius: 0.18f).Box(-0.02f, 1.1f, 0, 0.03f, 2, 0.7f, Hex(0x7d5a3a));
                for (var i = 0; i < 6; i++) b.Canopy(0.05f, 0.5f + i * 0.32f, (i * 37 % 5 - 2) * 0.1f, 0.2f, 0.36f, Hex(i % 2 == 0 ? 0x3f7a35 : 0x4f8a3c));
                b.Canopy(0.2f, 1.2f, 0.1f, 0.05f, 0.09f, Hex(0xe9b5c9));
                break;
            case InstanceKind.DoorBench:
                b.Box(0.16f, 0.42f, 0, 0.34f, 0.05f, 1.2f, Wood).Box(0.01f, 0.72f, 0, 0.05f, 0.28f, 1.2f, Wood).Box(0.16f, 0.2f, -0.52f, 0.3f, 0.4f, 0.06f, iron).Box(0.16f, 0.2f, 0.52f, 0.3f, 0.4f, 0.06f, iron);
                break;
            case InstanceKind.Skip:
                b.Box(0, 0.62f, 0, 1.3f, 1, 2, Hex(0x3c6b45)).Box(0, 1.15f, 0, 1.36f, 0.06f, 2.06f, Hex(0x2c5033));
                foreach (var z in (ReadOnlySpan<float>)[-0.75f, 0.75f])
                    foreach (var x in (ReadOnlySpan<float>)[-0.5f, 0.5f]) b.Drum(x, 0.08f, z, 0.08f, 0.06f, black, flatOnSide, 7);
                break;
            case InstanceKind.HouseNumber:
                b.Box(-0.02f, 0.5f, 0, 0.05f, 1, 0.05f, iron).Box(0, 1.1f, 0, 0.02f, 0.17f, 0.26f, paper).Box(0.012f, 1.1f, 0, 0.012f, 0.13f, 0.22f, Hex(0x2a4f8a)).Box(0.02f, 1.1f, -0.045f, 0.01f, 0.08f, 0.035f, paper).Box(0.02f, 1.1f, 0.045f, 0.01f, 0.08f, 0.035f, paper);
                break;
            case InstanceKind.SandwichBoard:
                foreach (var s in (ReadOnlySpan<float>)[1, -1])
                {
                    var lean = new Basis(Vector3.Back, s * 0.24f);
                    b.Turned(s * 0.12f, 0.48f, 0, 0.03f, 0.98f, 0.58f, Wood, lean).Turned(s * 0.14f, 0.48f, 0, 0.008f, 0.86f, 0.52f, Tinted, lean)
                        .Turned(s * 0.148f, 0.62f, 0, 0.006f, 0.05f, 0.36f, white, lean).Turned(s * 0.148f, 0.48f, 0, 0.006f, 0.04f, 0.3f, white, lean);
                }
                break;
            case InstanceKind.Kiosk:
                b.Box(0, 1.2f, 0, 1.9f, 2.4f, 2.4f, Hex(0x2f5a3f)).Box(0, 2.5f, 0, 2.3f, 0.14f, 2.8f, Hex(0x3a3b3f)).Box(0.96f, 1.35f, 0, 0.04f, 0.9f, 1.9f, Hex(0x2a3236)).Box(1.05f, 0.92f, 0, 0.22f, 0.05f, 2, Wood).Box(0.97f, 2.2f, 0, 0.02f, 0.33f, 2.2f, paper);
                for (var i = 0; i < 6; i++) b.Turned(1.2f, 1.95f, -1.15f + i * 0.46f, 0.5f, 0.03f, 0.46f, Hex(i % 2 == 0 ? 0x8f2f2a : 0xe6e1d6), new Basis(Vector3.Back, -0.3f));
                break;
            case InstanceKind.Railing:
                foreach (var x in (ReadOnlySpan<float>)[-1, 1]) b.Box(x, 0.5f, 0, 0.06f, 1, 0.06f, Hex(0x2f4a3a));
                b.Bar(new(-1, 1, 0), new(1, 1, 0), 0.04f, Hex(0x2f4a3a)).Bar(new(-1, 0.55f, 0), new(1, 0.55f, 0), 0.02f, Hex(0x2f4a3a)).Bar(new(-1, 0.1f, 0), new(1, 0.1f, 0), 0.02f, Hex(0x2f4a3a));
                for (var i = 1; i < 8; i++) b.Box(-1 + i * 0.25f, 0.55f, 0, 0.022f, 0.9f, 0.022f, Hex(0x2f4a3a));
                break;
            case InstanceKind.CafeTable:
                b.Drum(0, 0.74f, 0, 0.35f, 0.04f, Hex(0xb9b6ae), sides: 10).Post(0, 0, 0, 0.73f, 0.03f, steel).Drum(0, 0.02f, 0, 0.24f, 0.04f, iron);
                break;
            case InstanceKind.CafeChair:
                b.Box(0, 0.45f, 0, 0.42f, 0.04f, 0.42f, Tinted).Box(-0.2f, 0.72f, 0, 0.04f, 0.46f, 0.42f, Tinted);
                foreach (var x in (ReadOnlySpan<float>)[-0.18f, 0.18f])
                    foreach (var z in (ReadOnlySpan<float>)[-0.18f, 0.18f]) b.Box(x, 0.22f, z, 0.035f, 0.44f, 0.035f, iron);
                break;
            case InstanceKind.Parasol:
                b.Post(0, 0, 0, 2.4f, 0.025f, steel).Drum(0, 2.3f, 0, 1.3f, 0.45f, Tinted, sides: 8, topRadius: 0.04f);
                break;
            case InstanceKind.MarketStall:
                foreach (var x in (ReadOnlySpan<float>)[-0.95f, 0.95f])
                    foreach (var z in (ReadOnlySpan<float>)[-1.4f, 1.4f]) b.Post(x, z, 0, x > 0 ? 2 : 2.25f, 0.035f, steel);
                var slope = new Basis(Vector3.Back, -0.14f);
                for (var i = 0; i < 7; i++) b.Turned(0, 2.15f, -1.4f + (i + 0.5f) * 0.4f, 2.25f, 0.04f, 0.4f, i % 2 == 1 ? Tinted : Hex(0xece8de), slope);
                b.Box(1.12f, 1.83f, 0, 0.02f, 0.3f, 2.82f, Tinted).Box(0.45f, 0.45f, 0, 0.8f, 0.9f, 2.7f, Hex(0x6e4a2f)).Box(0.45f, 0.91f, 0, 0.84f, 0.02f, 2.75f, Hex(0xd6cab0));
                for (var i = 0; i < 6; i++)
                {
                    var (x, z) = (i < 3 ? 0.65f : 0.25f, -1.1f + i % 3 * 0.95f);
                    b.Box(x, 1, z, 0.36f, 0.16f, 0.7f, Hex(0x9a7048));
                    for (var k = 0; k < 3; k++) b.Canopy(x, 1.12f, z - 0.2f + k * 0.2f, 0.1f, 0.19f, Hex((i % 3) switch { 0 => 0xb8352a, 1 => 0x6f9a3a, _ => 0xd98a2b }));
                }
                foreach (var z in (ReadOnlySpan<float>)[-0.9f, 0.9f]) b.Box(-0.6f, 0.25f, z, 0.45f, 0.5f, 0.45f, Hex(0x9a7048));
                break;
            case InstanceKind.Butts:
                for (var i = 0; i < 7; i++)
                {
                    float a = i * 2.3f, r = 0.08f + i * 5 % 7 * 0.035f;
                    b.Turned(MathF.Cos(a) * r, 0.008f, MathF.Sin(a) * r, 0.04f, 0.012f, 0.012f, i % 2 == 0 ? paper : Hex(0xc98a4a), new Basis(Vector3.Up, a));
                }
                break;
            case InstanceKind.Can:
                b.Drum(0, 0.033f, 0, 0.033f, 0.12f, Tinted, flatOnSide, 6);
                break;
            case InstanceKind.Cup:
                b.Drum(0, 0.04f, 0, 0.032f, 0.1f, Hex(0xf2f0e8), new Basis(Vector3.Back, 1.37f), 6, 0.045f).Box(0.03f, 0.004f, 0.05f, 0.12f, 0.004f, 0.09f, Hex(0xb3211c));
                break;
            case InstanceKind.Flyer:
                b.Box(0, 0.004f, 0, 0.21f, 0.004f, 0.29f, Tinted).Box(0, 0.008f, -0.05f, 0.15f, 0.002f, 0.05f, paper);
                break;
            case InstanceKind.BinBag:
                b.Blob(0, 0.26f, 0, 0.3f, 0.5f, Hex(0x1c1d1f)).Drum(0.02f, 0.56f, 0, 0.08f, 0.14f, Hex(0x1c1d1f), sides: 5, topRadius: 0.01f);
                break;
            case InstanceKind.BikeWheel:
                b.Hoop(0, 0.03f, 0, 0.33f, 0.028f, black, true).Hoop(0, 0.03f, 0, 0.3f, 0.012f, Tinted, true);
                for (var k = 0; k < 3; k++) b.Turned(0, 0.03f, 0, 0.6f, 0.006f, 0.008f, Tinted, new Basis(Vector3.Up, k * Mathf.Pi / 3));
                break;
            case InstanceKind.Saddle:
                b.Turned(0, 0.035f, 0, 0.26f, 0.06f, 0.15f, Hex(0x2a1d14), new Basis(Vector3.Up, 0.4f)).Bar(new(0.02f, 0.03f, 0), new(0.3f, 0.02f, 0.05f), 0.013f, chrome);
                break;
            case InstanceKind.Sticker:
                // on a wall: +X is the wall normal
                // a round sticker: a paper rim, the colour and two lines of print
                b.Flat(0.004f, 0, 0.048f, 0.048f, 12, paper).Flat(0.005f, 0, 0.042f, 0.042f, 12, Tinted)
                    .Flat(0.006f, 0.008f, 0.03f, 0.009f, 4, Hex(0xe8c93a)).Flat(0.006f, -0.017f, 0.019f, 0.0045f, 4, paper);
                break;
        }
        return b;
    }

    // 1.05 m between the axles, the frame takes the colour variant
    private static void Bicycle(Builder b)
    {
        Color black = Hex(0x1a1a1a), chrome = Hex(0x9a9a98);
        foreach (var x in (ReadOnlySpan<float>)[-0.52f, 0.52f]) b.Hoop(x, 0.33f, 0, 0.33f, 0.03f, black).Box(x, 0.68f, 0, 0.42f, 0.02f, 0.07f, Tinted);
        Vector3 hub = new(-0.52f, 0.33f, 0), crank = new(0, 0.3f, 0), seat = new(-0.18f, 0.86f, 0), head = new(0.4f, 0.88f, 0), fork = new(0.52f, 0.33f, 0);
        b.Bar(hub, crank, 0.02f, Tinted).Bar(hub, seat, 0.02f, Tinted).Bar(crank, seat, 0.026f, Tinted).Bar(crank, new(0.22f, 0.42f, 0), 0.028f, Tinted)
            .Bar(new(0.22f, 0.42f, 0), head, 0.028f, Tinted).Bar(head, fork, 0.022f, Tinted).Bar(head, new(0.34f, 1.05f, 0), 0.02f, chrome)
            .Bar(new(0.3f, 1.05f, -0.27f), new(0.3f, 1.05f, 0.27f), 0.016f, chrome).Box(-0.2f, 0.92f, 0, 0.26f, 0.06f, 0.14f, Hex(0x2a1d14))
            .Box(-0.55f, 0.72f, 0, 0.42f, 0.03f, 0.18f, black).Box(-0.18f, 0.34f, 0.06f, 0.46f, 0.1f, 0.02f, Tinted);
    }
}
