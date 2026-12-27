using Gde.Core;
using Gde.Vehicles;

namespace Gde.Progress;

/// <summary>One of the five parts for the home made car (game/js/onderdelen.js).</summary>
public sealed record CarPart(string Id, double X, double Y)
{
    public TextKey Name => new("progress.parts." + Id);
}

public sealed record PickUpPart(PlayerId Player) : ICommand;

public sealed record BuildPartsCar(PlayerId Player) : ICommand;

public sealed record CarPartFound(PlayerId Player, string Part, int Found) : IEvent;

public sealed record PartsCarBuilt(PlayerId Player, EntityId Vehicle) : IEvent;

/// <summary>
/// Five parts lie around the province; whoever has all of them builds one car of their own at a garage. Per player:
/// every player finds their own and builds their own car, also a guest; a part stays lying for the others. The
/// finds are kept in the progress set "autodelen", which also earns the achievement.
/// </summary>
public sealed class PartsCarSystem(Func<PlayerId, string, IReadOnlyCollection<string>> found, VehicleSystem vehicles) : ISystem
{
    public const string Set = "autodelen", BuiltSet = "eigenwagen", Model = "mug";
    public const double Reach = 10, Beside = 3.5;
    private const int Colour = 0xb8621f;

    public static readonly IReadOnlyList<CarPart> Parts =
    [
        new("molenwiek", 5767, -5625.8), new("sierhek", -11149.1, 5736.3), new("ankerketting", -18041.3, -13035),
        new("windvaan", 23844, -12839.8), new("vestingskanon", 42441.9, 22704.1),
    ];

    /// <summary>All parts found, as a mask; bit 5 is set once the car was built.</summary>
    public const int AllFound = 31, BuiltBit = 32;

    private (PlayerId Player, int Mask)? _mirror;

    public string Key => "progress.partscar";

    /// <summary>A guest is told its mask by the host.</summary>
    public void Mirror(PlayerId player, int mask) => _mirror = (player, mask);

    public int Mask(PlayerId player)
    {
        if (_mirror is { } m && m.Player == player) return m.Mask;
        var mask = found(player, BuiltSet).Count > 0 ? BuiltBit : 0;
        var have = found(player, Set);
        if (have.Count == 0) return mask;
        for (var i = 0; i < Parts.Count; i++)
            foreach (var id in have)
                if (id == Parts[i].Id) mask |= 1 << i;
        return mask;
    }

    /// <summary>The part within reach that this mask does not have yet.</summary>
    public static CarPart? Within(int mask, double x, double y)
    {
        for (var i = 0; i < Parts.Count; i++)
        {
            var p = Parts[i];
            if ((mask & (1 << i)) == 0 && (p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y) <= Reach * Reach) return p;
        }
        return null;
    }

    public static bool CanBuild(int mask) => mask == AllFound;

    /// <summary>The paint of the palette nearest to the rust orange of the home made car.</summary>
    public static int Paint()
    {
        var best = 1;
        var near = long.MaxValue;
        for (var i = 1; i <= TrafficLooks.Paints.Length; i++)
        {
            var c = TrafficLooks.Colour(i);
            long r = ((c >> 16) & 255) - (Colour >> 16), g = ((c >> 8) & 255) - ((Colour >> 8) & 255), b = (c & 255) - (Colour & 255);
            if (r * r + g * g + b * b < near) (best, near) = (i, r * r + g * g + b * b);
        }
        return best;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case PickUpPart c when context.Find(c.Player) is { } who && vehicles.VehicleOf(c.Player) is null:
                var mask = Mask(c.Player);
                if (Within(mask, who.Position.X, who.Position.Y) is not { } part) return;
                var count = 1 + int.PopCount(mask & AllFound);
                context.Publish(new UniqueFound(c.Player, Set, part.Id));
                context.Publish(new CarPartFound(c.Player, part.Id, count));
                break;
            case BuildPartsCar c when context.Find(c.Player) is { } builder && vehicles.VehicleOf(c.Player) is null:
                if (!CanBuild(Mask(c.Player)) || Gde.Parking.ParkingSystem.GarageNear(builder.Position.X, builder.Position.Y) is null) return;
                var car = vehicles.Spawn(Model, builder.Position.X + Beside, builder.Position.Y);
                car.Paint = Paint();
                context.Publish(new UniqueFound(c.Player, BuiltSet, Model));
                context.Publish(new PartsCarBuilt(c.Player, car.Id));
                break;
        }
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context) { }
}
