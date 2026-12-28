using Gde.World;

namespace Gde.Terrain;

public sealed partial class TerrainWorld
{
    private ShapeLayer? _patches;
    private WaterBody[] _patchBodies = [];

    /// <summary>
    /// Adds the water the built world misses (game/vaarnet_fixes.json, <see cref="WaterFixes"/>). It lies under whatever the
    /// tiles map there. Before the first query.
    /// </summary>
    public void AddWaterFixes(IReadOnlyList<WaterPatch> patches)
    {
        _patchBodies = [.. patches.Select(p => new WaterBody(false, p.Class >= 4, p.Sea, WaterFixes.Level,
            WaterTypes.Of(p.Sea ? "zee" : p.Class >= 4 ? "kanaal" : p.Class == 3 ? "diep" : "vaart", p.Name, p.Ring)))];
        _patches = new ShapeLayer([.. patches.Select(p => p.Ring)]);
    }

    private WaterBody? PatchAt(double x, double y) => _patches?.Find(x, y) is { } n and >= 0 ? _patchBodies[n] : null;
}
