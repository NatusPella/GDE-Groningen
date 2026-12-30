using Gde.WorldBuilder;

// The world builder in C# (docs/GODOT-WERELDBOUW-CSHARP.md): the province build and the checks that prove the ported parts.
return args switch
{
    ["build-province", .. var options] => Gde.WorldBuilder.Province.ProvinceCommand.Run(options),
    ["verify-world", var reference, var built] => Gde.WorldBuilder.Province.VerifyWorld.Run(reference, built),
    ["verify-tiles", var world] => Verify.Tiles(world),
    ["verify-math", var reference] => Verify.Math_(reference),
    ["verify-features", var province, var pack, var reference] => Verify.Features(province, pack, reference, false),
    ["verify-features", var province, var pack, var reference, "--plain"] => Verify.Features(province, pack, reference, true),
    ["verify-features", var province, var pack, var reference, "--real", var world, var brp] => Verify.Features(province, pack, reference, false, (world, brp)),
    ["verify-derive", var reference] => Gde.WorldBuilder.Derive.VerifyDerive.Run(reference),
    ["verify-terrain", var ahn, var pack, var reference] => Verify.Terrain(ahn, pack, reference),
    ["verify-water", var province, var pack, var reference] => VerifyWater.Run(province, pack, reference),
    ["verify-canopy", var chm, var reference] => VerifyTrees.Canopy(chm, reference),
    ["verify-trees", var game, var chm, var pack, var reference] => VerifyTrees.Hook(game, chm, pack, reference),
    ["verify-profile", var reference] => Gde.WorldBuilder.Profile.VerifyProfile.Run(reference),
    ["verify-nets", var reference, .. var caches] when caches.Length > 0 => Gde.WorldBuilder.Nets.VerifyNets.Run(reference, caches),
    _ => Usage(),
};

static int Usage()
{
    Console.WriteLine("build-province --out <world> --city <index.json> [--terrain] [--flat] [--no-fill] | verify-world <reference world> <C# world> | verify-tiles <built world> | verify-math <reference> | verify-features <province.json.gz> <pack.json.gz> <reference> [--plain | --real <data/world> <brp.json.gz>] | verify-derive <reference dir> | verify-terrain <data/world/ahn> <pack.json.gz> <reference> | verify-water <province.json.gz> <pack.json.gz> <reference> | verify-canopy <ahn_chm> <reference> | verify-trees <game> <ahn_chm> <pack.json.gz> <reference> | verify-profile <reference> | verify-nets <reference> <province cache>...");
    return 2;
}
