using Gde.World;

namespace Gde.Atlas;

/// <summary>
/// The route planner of the map: the city's roads at once, and outside them the whole province, which is read and
/// searched on a worker (ADR 0104: the game never waits). Until that answer is there the last one stays.
/// </summary>
public sealed class MapRoutes(IRoutePlanner city, Func<IRoutePlanner?> province) : IRoutePlanner
{
    private IRoutePlanner? _province;
    private Task<NavRoute?>? _planning;
    private (Point To, TravelMode Mode) _asked, _answered;
    private NavRoute? _answer;
    private bool _hasAnswer;

    /// <summary>True while the province is still being searched and there is nothing to show yet.</summary>
    public bool Searching => _planning is not null && !(_hasAnswer && _answered == _asked);

    /// <summary>The answer on its way, for a test or a loading screen.</summary>
    public Task? Pending => _planning;

    /// <summary>The boat the player sails (its spec id); the route then follows the water instead of the roads.</summary>
    public string? Boat { get; set; }

    public Task<VaarNet>? Water { get; set; }

    public NavRoute? Find(Point from, Point to, TravelMode mode)
    {
        if (Boat is { } boat && Water is { IsCompletedSuccessfully: true } water)
            return water.Result.Route(from, to, BoatShape.Of(boat)) is { } way ? new NavRoute(way.Points, way.LengthM, way.Seconds) : null;
        if (city.Find(from, to, mode) is { } near)
        {
            (_hasAnswer, _planning) = (false, null);
            return near;
        }
        if (_planning is { IsCompleted: true } done)
        {
            (_answer, _answered, _hasAnswer, _planning) = (done.IsCompletedSuccessfully ? done.Result : null, _asked, true, null);
            if (_answered == (to, mode)) return _answer;
        }
        if (_planning is null)
        {
            _asked = (to, mode);
            _planning = Task.Run(() => (_province ??= province())?.Find(from, to, mode));
        }
        return _hasAnswer && _answered == (to, mode) ? _answer : null;
    }
}
