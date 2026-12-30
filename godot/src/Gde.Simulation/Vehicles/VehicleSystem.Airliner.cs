using Gde.Core;

namespace Gde.Vehicles;

/// <summary>Said to everybody aboard when the airliner was towed home; Water when it ended up wet.</summary>
public sealed record AirlinerReturned(PlayerId Player, bool Water) : IEvent;

/// <summary>Where the airliner stands on the apron.</summary>
public readonly record struct Stand(double X, double Y, double Heading);

/// <summary>
/// The airliner is world state and never lost (#1988): a crash or a wet landing costs nothing and hurts nobody, the
/// ground crew puts it back on its stand with whoever is aboard. An empty one that was left far from everybody goes back
/// too, so there is always one to board at Eelde.
/// </summary>
public sealed partial class VehicleSystem
{
    private const double StandReach = 60, LeftAlone = 600;

    /// <summary>Unset (tests, other worlds): it stays where it came down.</summary>
    public Stand? AirlinerStand { get; set; }

    // without a stand there is nowhere to take it, and on it there is nothing to do
    private bool OnStand(Vehicle v) => AirlinerStand is not { } stand || v.X == stand.X && v.Y == stand.Y;

    private void TowHome(Vehicle v, bool water, SimContext context)
    {
        Park(v);
        for (var seat = 0; seat < v.Occupants.Length; seat++)
            if (v.Occupants[seat] is { } aboard) context.Publish(new AirlinerReturned(aboard, water));
    }

    private void Park(Vehicle v)
    {
        (v.Speed, v.DriftX, v.DriftY, v.Spin, v.Steer, v.VerticalSpeed, v.Pitch, v.Roll, v.Lever) = (0, 0, 0, 0, 0, 0, 0, 0, 0);
        v.OnGround = true;
        v.ClimbOut = false;
        if (AirlinerStand is { } stand) (v.X, v.Y, v.Heading) = (stand.X, stand.Y, stand.Heading);
        v.Z = world.GroundHeight(v.X, v.Y);
    }

    // once every few seconds: an airliner nobody is in or near goes back to the apron
    private void FetchAirliner(Vehicle v, SimContext context)
    {
        if (AirlinerStand is not { } stand || !v.OnGround || v.Speed != 0 || context.Tick % 90 != 0) return;
        double dx = v.X - stand.X, dy = v.Y - stand.Y;
        if (dx * dx + dy * dy < StandReach * StandReach) return;
        for (var i = 0; i < v.Occupants.Length; i++)
            if (!Free(v, i, context)) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            double px = players[i].Position.X - v.X, py = players[i].Position.Y - v.Y;
            if (players[i].Connected && px * px + py * py < LeftAlone * LeftAlone) return;
        }
        Array.Clear(v.Occupants);
        Park(v);
    }
}
