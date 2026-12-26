using Gde.Core;

namespace Gde.Places;

/// <summary>A player came into another village, district or neighbourhood; Area is null out of all of that level.</summary>
public sealed record AreaEntered(PlayerId Player, AreaLevel Level, string? Area) : IEvent;

/// <summary>
/// Which village, district and neighbourhood each player is in. Every player is followed alone; nothing is saved,
/// because it follows from the position, so someone who joins gets the events for where they stand.
/// </summary>
public sealed class PlacesSystem(PlaceCatalog catalog) : ISystem
{
    private const int Every = 15;
    private static readonly AreaLevel[] Followed = [AreaLevel.Town, AreaLevel.District, AreaLevel.Neighbourhood];

    private readonly Dictionary<PlayerId, Area?[]> _current = [];

    public string Key => "places";

    public Area? Current(PlayerId player, AreaLevel level) =>
        _current.TryGetValue(player, out var areas) && Array.IndexOf(Followed, level) is var i && i >= 0 ? areas[i] : null;

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var p = 0; p < players.Count; p++)
        {
            var player = players[p];
            if (!player.Connected) continue;
            var known = _current.TryGetValue(player.Id, out var areas);
            // spread over the ticks, but at once for someone new
            if (known && (context.Tick + p) % Every != 0) continue;
            if (!known) _current[player.Id] = areas = new Area?[Followed.Length];
            var (x, y) = (player.Position.X, player.Position.Y);
            for (var i = 0; i < Followed.Length; i++)
            {
                if (areas![i] is { } was && was.Contains(x, y)) continue;
                var now = catalog.AreaAt(Followed[i], x, y);
                if (now == areas[i]) continue;
                areas[i] = now;
                context.Publish(new AreaEntered(player.Id, Followed[i], now?.Id));
            }
        }
    }

    public void Reset() => _current.Clear();

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) _current.Remove(left.Player);
    }
}
