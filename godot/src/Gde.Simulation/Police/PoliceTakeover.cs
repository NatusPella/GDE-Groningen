using Gde.Core;
using Rules = Gde.Police.PoliceRules;

namespace Gde.Police;

/// <summary>Takes over the vehicle of a police unit that stands (nearly) still beside the player.</summary>
public sealed record TakePoliceVehicle(PlayerId Player, int Unit) : ICommand;

/// <summary>The unit lost its vehicle: the street puts one there and the player in it.</summary>
public sealed record PoliceVehicleTaken(PlayerId Player, string Model, WorldPos Where, double Heading) : IEvent;

public sealed partial class PoliceSystem
{
    public const double TakeSpeed = 2.5, TakeReach = 3.2, TakeBoatReach = 4.5;
    private const int TakenStars = 2;

    /// <summary>The vehicle a unit drives, or null: a horse, a helicopter and an officer on foot give nothing.</summary>
    public static string? TakeModel(PoliceUnitKind kind, int id) => kind switch
    {
        PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor or PoliceUnitKind.Roadblock => Rules.CarModel(id),
        PoliceUnitKind.Motor => "stormvogel",
        PoliceUnitKind.Boat => "politieboot",
        _ => null,
    };

    /// <summary>The nearest unit within reach whose vehicle (or horse) stands still enough, or null.</summary>
    public PoliceUnitView? Takeable(WorldPos at)
    {
        PoliceUnitView? best = null;
        var nearest = double.MaxValue;
        for (var i = 0; i < _units.Length; i++)
        {
            var u = _units[i];
            if (!u.Active || u.Down || u.Speed > TakeSpeed || u.Kind is PoliceUnitKind.Foot or PoliceUnitKind.Helicopter) continue;
            var reach = u.Kind == PoliceUnitKind.Boat ? TakeBoatReach : TakeReach;
            var d = u.Position.DistanceTo(at);
            if (d <= reach && d < nearest) (best, nearest) = (new PoliceUnitView(u.Id, u.Kind, u.Target, u.Position, u.Heading, u.Speed, u.Sees), d);
        }
        return best;
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not TakePoliceVehicle take || context.Find(take.Player) is not { Connected: true } player
            || _surroundings.InVehicle(take.Player)) return;
        foreach (var u in _units)
        {
            if (!u.Active || u.Id != take.Unit || u.Down || u.Speed > TakeSpeed || TakeModel(u.Kind, u.Id) is not { } model
                || u.Position.DistanceTo(player.Position) > (u.Kind == PoliceUnitKind.Boat ? TakeBoatReach : TakeReach)) continue;
            u.Active = false;
            var crew = false;
            foreach (var officer in _units)
                if (officer.Active && officer.Home == u.Id) (officer.Home, crew) = (0, true);
            // whoever was still in it is left standing beside it, and comes after you
            if (!crew && !u.Deployed && u.Kind != PoliceUnitKind.Boat)
            {
                var beside = new WorldPos(u.Position.X - Math.Sin(u.Heading) * 1.6, u.Position.Y + Math.Cos(u.Heading) * 1.6, u.Position.Height);
                if (Add(PoliceUnitKind.Foot, take.Player, beside, player.Position) is { } left) left.BusyUntil = Now(context) + StepOutSeconds;
            }
            var file = File(take.Player);
            context.Publish(new PoliceNotice(take.Player, PoliceText.WhyStoleCar));
            SetStars(file, Math.Max(TakenStars, file.Stars + 1), context);
            MarkSeen(file, player);
            context.Publish(new PoliceVehicleTaken(take.Player, model, u.Position, u.Heading));
            return;
        }
    }
}
