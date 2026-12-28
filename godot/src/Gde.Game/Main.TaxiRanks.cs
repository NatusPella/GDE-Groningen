using Gde.Game.Living;

namespace Gde.Game;

public partial class Main
{
    private void SetupTaxiRanks()
    {
        double Ground(double x, double y) => _session.World.Terrain!.TerrainHeight(x, y);
        AddChild(new TaxiRanks(_session.PlaceCatalog.Sites, () => (_originX, _originY), Ground, () => (Focus.X, Focus.Y)));
        AddChild(new OpenAirPool(() => (_originX, _originY), Ground, () => (Focus.X, Focus.Y)));
        SetupScenery(Ground);
    }
}
