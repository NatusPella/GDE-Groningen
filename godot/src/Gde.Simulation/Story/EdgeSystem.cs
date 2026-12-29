using Gde.Core;
using Gde.Places;
using Gde.Vehicles;

namespace Gde.Story;

/// <summary>Put a vehicle back inside the world after the scene at the edge.</summary>
public sealed record TurnBackCommand(PlayerId Player) : ICommand;

/// <summary>
/// Turns a vehicle round at the edge of the world. Whoever runs the simulation judges the spot itself, so the command
/// cannot carry anybody anywhere else. On foot the own machine moves its walker.
/// </summary>
public sealed class EdgeSystem(WorldEdge edge, VehicleSystem vehicles) : ISystem
{
    public string Key => "story.edge";

    public void Tick(SimContext context) { }

    public WorldEdge Edge => edge;

    public static EdgeTravel TravelOf(Vehicle? v) =>
        v is null ? EdgeTravel.Land : v.Spec.Flies ? EdgeTravel.Air : v.Spec.Family == VehicleFamily.Boat ? EdgeTravel.Water : EdgeTravel.Land;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not TurnBackCommand turn || vehicles.VehicleOf(turn.Player) is not { } v || v.Driver != turn.Player) return;
        var travel = TravelOf(v);
        if (edge.At(v.X, v.Y, travel) is not { Back: true } rule) return;
        var spot = edge.BackSpot(v.X, v.Y, rule, travel);
        (v.X, v.Y, v.Heading, v.Speed, v.DriftX, v.DriftY) = (spot.X, spot.Y, rule.Face, 0, 0, 0);
        foreach (var rider in v.Occupants)
            if (rider is { } id && context.Find(id) is { } player)
            {
                player.Position = spot;
                context.Publish(new StoryCarried(id, spot));
            }
    }
}
