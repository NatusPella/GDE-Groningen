using Gde.Core;

namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private const double SeatReach = 2.5;

    /// <summary>The café chairs passers-by may take; none where the world has no cafés.</summary>
    public TerraceSeats? Terraces { get; set; }

    private Func<TerraceSeat, bool>? _seatTaken;

    private bool SeatTaken(TerraceSeat seat)
    {
        for (var i = 0; i < _high; i++)
            if (_alive[i] && _pose[i] == Pose.Sit && Sq(_x[i] - seat.X) + Sq(_y[i] - seat.Y) < 0.16) return true;
        return false;
    }

    /// <summary>A walker who passes an empty chair sits down for a while.</summary>
    private bool TakeSeat(int i, SimContext context)
    {
        if (Terraces is null || _role[i] != Role.Walker || !TerraceSeats.Open(Rhythm.Normalise(_environment.Hour), _environment.Wetness)
            || Terraces.Free(_x[i], _y[i], SeatReach, _seatTaken ??= SeatTaken) is not { } seat) return false;
        Stand(i, Pose.Sit, 30 + context.Random.NextDouble() * 60, context);
        (_x[i], _y[i], _heading[i]) = (seat.X, seat.Y, seat.Heading);
        return true;
    }
}
