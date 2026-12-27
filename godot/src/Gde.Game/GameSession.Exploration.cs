using Gde.Core;
using Gde.Game.Activities;
using Gde.Progress;

namespace Gde.Game;

/// <summary>Conquering areas, the city eggs and the kiss.</summary>
public sealed partial class GameSession
{
    public ExplorationSystem Exploration { get; private set; } = null!;

    private void AddExploration()
    {
        var data = Activities.Data;
        var tasks = new List<AreaTask>();
        foreach (var (set, collection) in data.Collections)
        {
            var kind = set == "herkenningspunten" ? AreaTaskKind.Landmark : set == "geheimen" ? AreaTaskKind.Secret : AreaTaskKind.Find;
            foreach (var item in collection.Items)
                if (item is { X: { } x, Y: { } y }) tasks.Add(new AreaTask(set + "/" + item.Id, kind, new TextKey($"activities.item.{set}.{item.Id}"), x, y));
        }
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var spot in ActivitySpots.All(data))
            if (seen.Add(spot.Definition.Id))
                tasks.Add(new AreaTask("game/" + spot.Definition.Id, AreaTaskKind.Game, spot.Definition.Title, spot.X, spot.Y));
        Exploration = new ExplorationSystem(tasks, PlaceCatalog, Economy.Wallet, player => Story.IsDone(player, "F5"), Activities,
            (x, y) => World.Terrain!.CanStand(x, y, World.GroundHeight(x, y)));
        Simulation.Add(Exploration);
    }
}
