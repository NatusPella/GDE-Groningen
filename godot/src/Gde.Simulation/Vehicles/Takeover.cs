using Gde.Core;

namespace Gde.Vehicles;

/// <summary>
/// Takes a two-wheeler or parked car that so far was only scenery (a baked bicycle, a rack, a rider of the leisure
/// life): it becomes a vehicle and the scenery at this key is left out on every screen.
/// </summary>
/// <param name="Colour">0xRRGGBB; a colour the register does not know gives the model its own.</param>
public sealed record TakeScenery(PlayerId Player, long Key, WorldPos Where, double Heading, string Model, int Colour, bool Fallen = false) : ICommand;

/// <summary>The scenery at this key is gone for now.</summary>
public sealed record SceneryTaken(long Key, WorldPos Where) : IEvent;

public sealed partial class StreetSystem
{
    /// <summary>How far the middle of what is taken may be, and how much higher or lower.</summary>
    public const double SceneryReach = 3.2, SceneryRise = 3;

    // the cars that are only scenery: those of the garage under the Forum
    private static readonly string[] SceneryCars = ["knakker", "mug", "pienter", "statig"];

    /// <summary>Whether the scenery at this key was taken or knocked over already.</summary>
    public Func<long, bool>? Removed { get; set; }

    private void Take(TakeScenery take, SimContext context)
    {
        if (context.Find(take.Player) is not { Connected: true } player || vehicles.VehicleOf(take.Player) is not null
            || Removed?.Invoke(take.Key) == true || !vehicles.Catalog.TryGet(take.Model, out var spec)
            || !(spec.TwoWheeled || SceneryCars.Contains(spec.Id))
            || Square(player.Position.X - take.Where.X, player.Position.Y - take.Where.Y) > SceneryReach * SceneryReach
            || Math.Abs(player.Position.Height - take.Where.Height) > SceneryRise) return;
        var v = Drop(spec.Id, take.Where, take.Heading, Math.Max(0, Array.IndexOf(TrafficLooks.Paints, take.Colour) + 1), take.Fallen);
        v.Locked = !spec.TwoWheeled;
        context.Publish(new SceneryTaken(take.Key, take.Where));
        vehicles.Handle(new EnterVehicle(take.Player, v.Id), context);
    }

    // a vehicle that was not parked by the street, kept like one out of the traffic until everybody has left
    private Vehicle Drop(string model, WorldPos where, double heading, int paint, bool fallen = false)
    {
        var v = vehicles.Spawn(model, where.X, where.Y, heading, foreign: true);
        v.Z = v.Spec.Family == VehicleFamily.Boat ? where.Height : world.GroundHeight(where.X, where.Y, where.Height);
        (v.Paint, v.Fallen) = (paint, fallen);
        _held[--_taken] = new Held(v.Id.Value, v.X, v.Y);
        return v;
    }
}
