using Gde.WorldBuilder;

// The world builder in C# (docs/GODOT-WERELDBOUW-CSHARP.md): the province build and the checks that prove the ported parts.
return args switch
{
    ["build-world", .. var options] => Gde.WorldBuilder.Province.ProvinceCommand.Run(options, true),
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
    ["wayfinding", var world, var output] => Gde.WorldBuilder.City.Wayfinding.Write(world, output),
    ["verify-wayfinding", var world, var reference] => Gde.WorldBuilder.City.Wayfinding.Verify(world, reference),
    ["verify-province-map", var city, var reference, var output] => Gde.WorldBuilder.City.ProvinceMap.Verify(city, reference, output),
    ["verify-city-routes", var reference, var root] => Gde.WorldBuilder.City.CityRoutes.Verify(reference, root),
    ["verify-corridor", var reference, var root] => Gde.WorldBuilder.City.Corridor.Verify(reference, root),
    ["verify-city", var reference, var root] => Gde.WorldBuilder.City.VerifyCity.Run(reference, root),
    ["verify-city-pack", var reference, var root, var data] => Gde.WorldBuilder.City.VerifyCityPack.Run(reference, root, data),
    ["verify-profile", var reference] => Gde.WorldBuilder.Profile.VerifyProfile.Run(reference),
    ["verify-nets", var reference, .. var caches] when caches.Length > 0 => Gde.WorldBuilder.Nets.VerifyNets.Run(reference, caches),
    _ => Usage(),
};

static int Usage()
{
    Console.WriteLine("build-world --out <world> [--terrain] | build-province --out <world> --city <index.json> [--terrain] [--flat] [--no-fill] | verify-world <reference world> <C# world> | verify-tiles <built world> | verify-math <reference> | verify-features <province.json.gz> <pack.json.gz> <reference> [--plain | --real <data/world> <brp.json.gz>] | verify-derive <reference dir> | verify-terrain <data/world/ahn> <pack.json.gz> <reference> | verify-water <province.json.gz> <pack.json.gz> <reference> | verify-canopy <ahn_chm> <reference> | verify-trees <game> <ahn_chm> <pack.json.gz> <reference> | verify-profile <reference> | verify-nets <reference> <province cache>... | verify-city <city.txt> <repo> | verify-corridor <tiles.txt> <repo> | verify-city-routes <routes.txt> <repo> | verify-province-map <city.txt> <reference> <out> | verify-city-pack <reference dir> <repo> <data/world> | wayfinding <world> <out> | verify-wayfinding <world> <wegwijzers.json.gz>");
    return 2;
}
