using Gde.Core;

namespace Gde.Business;

/// <summary>The neighbours saw a break-in; <paramref name="Times"/> counts the houses in this corner.</summary>
public sealed record NeighboursNoticed(PlayerId Player, int Times) : IEvent;

/// <summary>
/// The neighbours recognise you (inbraakburen.js): being heard breaking in more often in one neighbourhood costs a
/// deeper dent in your name. Per player and not saved; a house counts once.
/// </summary>
public sealed class NeighbourMemory
{
    public const double Cell = 120, Remembers = 2400, Deepest = -4;

    private sealed class Spot
    {
        public double At;
        public readonly HashSet<(int, int)> Houses = [];
    }

    private readonly Dictionary<(PlayerId, int, int), Spot> _spots = [];

    public (double Delta, int Times)? Note(PlayerId player, WorldPos door, double now)
    {
        var key = (player, (int)Math.Floor(door.X / Cell), (int)Math.Floor(door.Y / Cell));
        if (!_spots.TryGetValue(key, out var spot) || now - spot.At > Remembers) _spots[key] = spot = new Spot { At = now };
        if (!spot.Houses.Add(((int)Math.Round(door.X), (int)Math.Round(door.Y)))) return null;
        spot.At = now;
        var times = spot.Houses.Count;
        return (Math.Max(Deepest, -times), times);
    }
}
