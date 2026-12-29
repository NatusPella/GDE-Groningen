using Gde.Core;
using Gde.Progress;
using Gde.Story;
using Gde.World;

namespace Gde.Town;

/// <summary>One surprise where a road runs out. West: placed at the ends towards Friesland first.</summary>
public sealed record WorldEnd(string Id, string Speaker, string Prop, bool Sign = false, bool West = false);

/// <summary>
/// "Einde van de wereld" (game/js/worldends.js): at twelve road ends on the rim of the province something waits where
/// the asphalt stops. Multiplayer: the spots are the same for everyone, finding one counts per player.
/// </summary>
public sealed class WorldEndsSystem(Func<PlayerId, IReadOnlyCollection<string>> found, Func<PlayerId, double> speed) : ISystem
{
    public const string Set = "wereldeinden";
    public const double FindRadius = 16, FindRadiusDriving = 20, TalkRadius = 13, TalkGap = 45, MaxSpeed = 14;

    public static readonly WorldEnd[] All =
    [
        new("bord", "speaker.tammo", "bezitpaal", true), new("fries", "worldend.who.fries", "persoon", West: true),
        new("boer", "worldend.who.boer", "persoon"), new("koe", "worldend.who.koe", "koe"), new("werk", "worldend.who.werk", "dranghek", true),
        new("radio", "worldend.who.radio", "wagen"), new("friesland", "speaker.tammo", "bezitpaal", true, true),
        new("bankje", "worldend.who.bankje", "bank", true), new("toerist", "worldend.who.toerist", "persoon"),
        new("frituur", "speaker.tammo", "kraam", true), new("fietsen", "speaker.tammo", "dranghek", true), new("brievenbus", "speaker.tammo", "brievenbus", true),
    ];

    private readonly Dictionary<(PlayerId, int), long> _talked = [];
    private (double X, double Y)[] _spots = [];

    public string Key => "worldends";

    /// <summary>Where each of <see cref="All"/> stands; empty until the roads of the province are read.</summary>
    public IReadOnlyList<(double X, double Y)> Spots => _spots;

    public void Place((double X, double Y)[] spots) => _spots = spots;

    public void Tick(SimContext context)
    {
        if (_spots.Length == 0) return;
        // by index: a foreach over the list boxes its enumerator every tick
        var players = context.Players;
        for (var p = 0; p < players.Count; p++)
        {
            var player = players[p];
            if (!player.Connected) continue;
            var fast = speed(player.Id);
            for (var i = 0; i < _spots.Length; i++)
            {
                var (dx, dy) = (player.Position.X - _spots[i].X, player.Position.Y - _spots[i].Y);
                var reach = fast > 0.1 ? FindRadiusDriving : FindRadius;
                if (dx * dx + dy * dy >= reach * reach || fast >= MaxSpeed) continue;
                Visit(player.Id, i, Math.Sqrt(dx * dx + dy * dy), context);
            }
        }
    }

    private void Visit(PlayerId player, int index, double distance, SimContext context)
    {
        var end = All[index];
        var known = found(player);
        var fresh = !known.Contains(end.Id);
        var again = distance < TalkRadius && (!_talked.TryGetValue((player, index), out var last) || (context.Tick - last) * Simulation.TickSeconds > TalkGap);
        // the find itself arrives a tick later: without this it would be said twice
        if (_talked.TryGetValue((player, index), out var said) && (context.Tick - said) * Simulation.TickSeconds < 2) return;
        if (!fresh && !again) return;
        _talked[(player, index)] = context.Tick;
        Say(player, end.Speaker, $"worldend.{end.Id}.text", context);
        if (!fresh) return;
        context.Publish(new UniqueFound(player, Set, end.Id));
        if (known.Count + 1 < All.Length) return;
        Say(player, "speaker.tammo", "worldend.final", context);
        context.Publish(new StoryMessage(player, new TextKey("echo.paper"), new TextKey("worldend.final.news")));
    }

    private static void Say(PlayerId player, string speaker, string text, SimContext context) =>
        context.Publish(new SpokenLine(player, new TextKey(speaker), new TextKey(text), null, 5, SpokenKind.Context));

    /// <summary>
    /// Picks the spots: dead ends of car roads on the rim of the map, spread round it, the western ones for Friesland.
    /// The same roads give the same spots on every machine.
    /// </summary>
    public static (double X, double Y)[] Pick(NavGraph roads)
    {
        var ends = new List<(double X, double Y)>();
        double cx = 0, cy = 0;
        for (var n = 0; n < roads.Nodes.Count; n++)
        {
            var outgoing = roads.Outgoing(n);
            if (outgoing.Count != 1 || (roads.Edges[outgoing[0]].Access & Access.Car) == 0) continue;
            ends.Add((roads.Nodes[n].X, roads.Nodes[n].Y));
            (cx, cy) = (cx + roads.Nodes[n].X, cy + roads.Nodes[n].Y);
        }
        if (ends.Count < All.Length) return [];
        (cx, cy) = (cx / ends.Count, cy / ends.Count);
        // the farthest end of every five degrees: the rim of the map
        var rim = new SortedDictionary<int, (double X, double Y, double Far)>();
        foreach (var (x, y) in ends)
        {
            var sector = (int)Math.Floor((Math.Atan2(y - cy, x - cx) + Math.PI) / (Math.PI / 36));
            var far = (x - cx) * (x - cx) + (y - cy) * (y - cy);
            if (!rim.TryGetValue(sector, out var best) || far > best.Far) rim[sector] = (x, y, far);
        }
        var candidates = rim.Values.Select(r => (r.X, r.Y)).ToList();
        if (candidates.Count < All.Length) candidates = ends;
        var picked = new List<(double X, double Y)> { candidates[0] };
        while (picked.Count < All.Length)
            picked.Add(candidates.MaxBy(c => picked.Min(p => (p.X - c.X) * (p.X - c.X) + (p.Y - c.Y) * (p.Y - c.Y))));
        var west = picked.OrderBy(p => p.X).ToList();
        var spots = new (double X, double Y)[All.Length];
        var next = 0;
        var used = new HashSet<(double, double)>();
        for (var i = 0; i < All.Length; i++)
            if (All[i].West) used.Add(spots[i] = west[next++]);
        var rest = picked.Where(p => !used.Contains(p)).OrderBy(p => Math.Atan2(p.Y - cy, p.X - cx)).ToList();
        next = 0;
        for (var i = 0; i < All.Length; i++)
            if (!All[i].West) spots[i] = rest[next++];
        return spots;
    }
}
