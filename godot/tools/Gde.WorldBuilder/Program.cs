using Gde.WorldBuilder;

// The world builder in C# (docs/GODOT-WERELDBOUW-CSHARP.md). For now it only has the harness that proves the ported parts.
return args switch
{
    ["verify-tiles", var world] => Verify.Tiles(world),
    ["verify-math", var reference] => Verify.Math_(reference),
    ["verify-features", var province, var pack, var reference] => Verify.Features(province, pack, reference, false),
    ["verify-features", var province, var pack, var reference, "--plain"] => Verify.Features(province, pack, reference, true),
    ["verify-features", var province, var pack, var reference, "--real", var world, var brp] => Verify.Features(province, pack, reference, false, (world, brp)),
    ["verify-derive", var reference] => Gde.WorldBuilder.Derive.VerifyDerive.Run(reference),
    ["verify-terrain", var ahn, var pack, var reference] => Verify.Terrain(ahn, pack, reference),
    _ => Usage(),
};

static int Usage()
{
    Console.WriteLine("verify-tiles <built world> | verify-math <reference> | verify-features <province.json.gz> <pack.json.gz> <reference> [--plain | --real <data/world> <brp.json.gz>] | verify-derive <reference dir> | verify-terrain <data/world/ahn> <pack.json.gz> <reference>");
    return 2;
}
