using Gde.Core;
using Gde.Vehicles;

namespace Gde.Police;

/// <summary>
/// A tuned moped over the legal 45 km/h (game/js/player.js): the police take an interest, once in a while, for as long
/// as the rider keeps it up. Only upgrades bring a moped over the limit. Nothing here is saved.
/// </summary>
public sealed class TunedMopedSystem(VehicleSystem vehicles) : ISystem
{
    public const double Legal = 12.5, First = 4, Every = 5;

    private readonly Dictionary<PlayerId, double> _wait = [];
    private readonly HashSet<PlayerId> _told = [];

    public string Key => "police.moped";

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected || vehicles.VehicleOf(player.Id) is not { Spec.Id: "snorscooter" or "pruttelaar" } v
                || v.Driver != player.Id || Math.Abs(v.Speed) <= Legal * 1.04) continue;
            var wait = _wait.GetValueOrDefault(player.Id, First) - context.Delta;
            if (wait <= 0)
            {
                wait = Every;
                if (_told.Add(player.Id)) context.Publish(new PoliceNotice(player.Id, PoliceText.TunedMoped));
                context.Publish(new PoliceOffence(player.Id, Offence.TunedMoped, v.Position));
            }
            _wait[player.Id] = wait;
        }
    }
}
