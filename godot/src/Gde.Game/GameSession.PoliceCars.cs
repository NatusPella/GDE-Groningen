using Gde.Core;

namespace Gde.Game;

public sealed partial class GameSession
{
    private const double CarGap = 5.2, CarWidth = 1.9;

    // police cars and the cars of the world keep out of each other: the police brake behind them, the traffic behind the police
    private void WirePoliceCars()
    {
        Traffic.PoliceCars = Police.Standing;
        Police.CarRoom = (at, heading) =>
        {
            double cos = Math.Cos(heading), sin = Math.Sin(heading), room = double.MaxValue;
            void Keep(double x, double y)
            {
                double dx = x - at.X, dy = y - at.Y, along = dx * cos + dy * sin;
                if (along > 0.5 && Math.Abs(dy * cos - dx * sin) < CarWidth) room = Math.Min(room, Math.Max(0, along - CarGap));
            }
            foreach (var v in Traffic.Vehicles) Keep(v.Position.X, v.Position.Y);
            // not the one somebody sits in: that is the one they are after
            var parked = Vehicles.Vehicles;
            for (var i = 0; i < parked.Count; i++)
                if (Array.TrueForAll(parked[i].Occupants, o => o is null)) Keep(parked[i].X, parked[i].Y);
            return room;
        };
    }
}
