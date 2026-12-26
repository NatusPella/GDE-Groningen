using Gde.Core;

namespace Gde.Services;

/// <summary>Fixed places (game/js/flavour.js, pedestrians.js) and small helpers.</summary>
public static class Places
{
    public static readonly WorldPos GroteMarkt = new(100.63, 76.18);
    public static readonly WorldPos CityCentre = new(191.86, 138.11);
    public const double CityRadius = 380 + 1200;

    public static bool InCity(WorldPos where) => where.DistanceTo(CityCentre) < CityRadius;

    /// <summary>Distance to the nearest connected player, or infinity.</summary>
    public static double NearestPlayer(SimContext context, WorldPos where, out Player? nearest)
    {
        var best = double.PositiveInfinity;
        nearest = null;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            var d = players[i].Position.DistanceTo(where);
            if (d < best) (best, nearest) = (d, players[i]);
        }
        return best;
    }
}
