using Gde.Core;
using Gde.Environment;
using Gde.Pedestrians;
using Gde.Wildlife;

namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>The animals of the water and the street; null without a map.</summary>
    public WildlifeSystem? Wildlife { get; private set; }

    /// <summary>The clock of the animals in seconds: the same on every screen of a session.</summary>
    public double WildlifeTime => Clock.Day * DayClock.DaySeconds + Clock.DaySeconds;

    private void AddWildlife()
    {
        if (World.Terrain is not { } terrain) return;
        var region = (IPedestrianEnvironment)this;
        var fauna = new Fauna(terrain, (x, y) => region.Region(new WorldPos(x, y)));
        // the squares the city eggs already name, as the pigeons are drawn there
        var squares = Activities.Data.Collections.TryGetValue("eierballen", out var eggs)
            ? eggs.Items.Where(e => e is { Anchor: "l:Grote Markt" or "l:Vismarkt" or "l:Hoofdstation Groningen" or "l:Martinikerk", X: not null, Y: not null })
                .Select(e => (e.X!.Value, e.Y!.Value)).ToArray()
            : [];
        Simulation.Add(Wildlife = new WildlifeSystem(fauna, terrain, () => WildlifeTime, Pedestrians, Vehicles.Vehicles, squares));
    }
}
