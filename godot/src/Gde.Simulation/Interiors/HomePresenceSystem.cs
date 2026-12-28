using Gde.Core;

namespace Gde.Interiors;

/// <summary>
/// Where a player stands inside a home: its room, and the spot in that room's own metres (the homes are drawn apart
/// from the street, so their position out there says nothing). An empty room is out in the street again.
/// </summary>
public sealed record HomeStand(PlayerId Player, string Room, double X, double Z, double Heading, double Speed) : ICommand;

/// <summary>Who is inside which home, so players in the same home see each other. Not saved: a load starts outside.</summary>
public sealed class HomePresenceSystem : ISystem
{
    private const int LongestRoom = 40;
    private const double Farthest = 200, Fastest = 10;

    private readonly Dictionary<PlayerId, HomeStand> _inside = [];

    public string Key => "home.presence";

    public IReadOnlyCollection<HomeStand> All => _inside.Values;

    public bool TryGet(PlayerId player, out HomeStand stand) => _inside.TryGetValue(player, out stand!);

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not HomeStand stand) return;
        if (stand.Room is not { Length: > 0 and <= LongestRoom }) _inside.Remove(stand.Player);
        else if (Within(stand.X, Farthest) && Within(stand.Z, Farthest) && Within(stand.Heading, Math.Tau) && Within(stand.Speed, Fastest))
            _inside[stand.Player] = stand;
    }

    private static bool Within(double value, double limit) => double.IsFinite(value) && Math.Abs(value) <= limit;

    public void Tick(SimContext context)
    {
        if (_inside.Count == 0) return;
        foreach (var player in _inside.Keys.ToArray())
            if (context.Find(player) is not { Connected: true }) _inside.Remove(player);
    }
}
