using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Activities;

/// <summary>Collections (artworks, secrets, finds, viewpoints), the fish book and petting. All per player.</summary>
public sealed partial class ActivitySystem
{
    public const double PetReach = 2;
    public const double PetPause = 20;
    private const int PetHealth = 5;
    private const int DiscoverEvery = 15;
    private static readonly TextKey Find = new("activities.money.find");

    private sealed record Item(string Set, string Id, string Key, double X, double Y, double Radius, double Depth, long Reward, bool Night, bool Dive, string? Anchor);

    /// <summary>The factor of this player on money for finds; the game wires the story to it.</summary>
    public Func<PlayerId, double>? Growth { get; set; }

    private Item[]? _items;
    private readonly Dictionary<int, HashSet<string>> _found = [];
    private readonly Dictionary<int, HashSet<string>> _catches = [];
    private readonly Dictionary<(int, long), long> _petted = [];

    private Item[] Items()
    {
        if (_items is not null) return _items;
        var list = new List<Item>();
        foreach (var (set, collection) in data.Collections)
            foreach (var i in collection.Items)
                list.Add(new Item(set, i.Id, $"{set}/{i.Id}", i.X ?? double.NaN, i.Y ?? double.NaN, i.Radius ?? collection.Radius,
                    i.Depth ?? 0, i.Reward, i.Time == "night", collection.Dive, i.Anchor));
        return _items = list.ToArray();
    }

    /// <summary>Gives the items that hang off a named map anchor their spot (the eggs of the city).</summary>
    public void PlaceAnchor(string anchor, double x, double y)
    {
        var items = Items();
        for (var i = 0; i < items.Length; i++)
            if (items[i].Anchor == anchor) items[i] = items[i] with { X = x, Y = y };
    }

    public bool HasFound(PlayerId player, string set, string id) => _found.TryGetValue(player.Value, out var f) && f.Contains($"{set}/{id}");

    /// <summary>The nearest item of a set this player has not found yet, or null.</summary>
    public WorldPos? NearestUnfound(PlayerId player, string set, WorldPos from)
    {
        _found.TryGetValue(player.Value, out var have);
        var items = Items();
        WorldPos? best = null;
        var near = double.PositiveInfinity;
        for (var i = 0; i < items.Length; i++)
        {
            var item = items[i];
            if (item.Set != set || double.IsNaN(item.X) || have?.Contains(item.Key) == true) continue;
            if (from.DistanceTo(new WorldPos(item.X, item.Y)) is var d && d < near) (best, near) = (new WorldPos(item.X, item.Y), d);
        }
        return best;
    }

    public (int Found, int Total) Progress(PlayerId player, string set)
    {
        var total = data.Collections.TryGetValue(set, out var c) ? c.Items.Length : 0;
        var found = 0;
        // by the keys made once: a new string for every item of a set is what a find must not cost
        if (_found.TryGetValue(player.Value, out var have))
            foreach (var i in Items())
                if (i.Set == set && have.Contains(i.Key)) found++;
        return (found, total);
    }

    public IReadOnlyCollection<string> FishBook(PlayerId player) => Book(player.Value);

    /// <summary>The fish book of the JavaScript game (visboek.js): the species caught.</summary>
    public void ImportCatches(PlayerId player, IEnumerable<string> species)
    {
        foreach (var id in species)
            if (id.Length is > 0 and <= 40) Book(player.Value).Add(id);
    }

    private HashSet<string> Book(int player)
    {
        if (!_catches.TryGetValue(player, out var set)) _catches[player] = set = new(StringComparer.Ordinal);
        return set;
    }

    private void Discover(SimContext context)
    {
        if (context.Tick % DiscoverEvery != 0) return;
        var items = Items();
        var night = _world.Hour < 6 || _world.Hour >= 22;
        for (var p = 0; p < context.Players.Count; p++)
        {
            var player = context.Players[p];
            if (!player.Connected) continue;
            HighPlace(player, context);
            var diver = RunOf(player.Id) as DiveRun;
            var depth = diver?.Depth ?? 0;
            _found.TryGetValue(player.Id.Value, out var found);
            for (var i = 0; i < items.Length; i++)
            {
                var item = items[i];
                // a diver finds where they have swum to
                var dx = player.Position.X + (diver?.U ?? 0) - item.X;
                var dy = player.Position.Y + (diver?.V ?? 0) - item.Y;
                if (!(dx * dx + dy * dy <= item.Radius * item.Radius)) continue; // also false without a spot
                if (item.Night && !night) continue;
                if (item.Dive && depth < Math.Max(1, item.Depth - 0.5)) continue;
                if (found is not null && found.Contains(item.Key)) continue;
                Collect(player.Id, item, context);
                _found.TryGetValue(player.Id.Value, out found);
            }
        }
    }

    public const double HighAbove = 2.5, HighRing = 120, HighApart = 350;
    private readonly Dictionary<int, HashSet<string>> _high = [];
    private readonly Dictionary<int, long> _highCell = [];

    /// <summary>Metres a spot sticks out above the ring around it (game/js/hogeplekken.js).</summary>
    public double AboveSurroundings(double x, double y)
    {
        var sum = 0.0;
        for (var i = 0; i < 8; i++) sum += _world.Land(x + Math.Cos(i * Math.PI / 4) * HighRing, y + Math.Sin(i * Math.PI / 4) * HighRing);
        return _world.Land(x, y) - sum / 8;
    }

    // one message for every high place, per player
    private void HighPlace(Player player, SimContext context)
    {
        if (RunOf(player.Id) is not null) return;
        int cx = (int)Math.Round(player.Position.X / HighApart), cy = (int)Math.Round(player.Position.Y / HighApart);
        var cell = (long)cx << 32 | (uint)cy;
        // told here already: no string is made for the check that runs all the time
        if (_highCell.TryGetValue(player.Id.Value, out var last) && last == cell) return;
        var above = AboveSurroundings(player.Position.X, player.Position.Y);
        if (!(above >= HighAbove)) return;
        _highCell[player.Id.Value] = cell;
        if (!_high.TryGetValue(player.Id.Value, out var seen)) _high[player.Id.Value] = seen = new(StringComparer.Ordinal);
        if (seen.Add(FormattableString.Invariant($"{cx}:{cy}")))
            context.Publish(new HighPlaceReached(player.Id, above >= 12 ? "heuvel" : above >= 6 ? "duin" : above >= 3.5 ? "terp" : "dijk", player.Position.X, player.Position.Y));
    }

    private void Collect(PlayerId player, Item item, SimContext context)
    {
        if (!_found.TryGetValue(player.Value, out var found)) _found[player.Value] = found = new(StringComparer.Ordinal);
        found.Add(item.Key);
        var progress = Progress(player, item.Set);
        // a find pays more the further the story of this player is, in whole fives
        var reward = (long)Math.Round(item.Reward * (Growth?.Invoke(player) ?? 1) / 5) * 5 + (progress.Found == progress.Total ? data.Collections[item.Set].AllBonus : 0);
        if (reward > 0) wallet.Earn(player, reward, Find, context);
        context.Publish(new ItemDiscovered(player, item.Set, item.Id, progress.Found, progress.Total, reward));
    }

    private void Pet(PetAnimal pet, SimContext context)
    {
        if (context.Find(pet.Player) is not { } player || IsBusy(pet.Player) || player.Position.DistanceTo(pet.Where) > PetReach) return;
        var key = (pet.Player.Value, pet.Animal.Value);
        if (_petted.TryGetValue(key, out var last) && (context.Tick - last) * context.Delta < PetPause) return;
        _petted[key] = context.Tick;
        context.Publish(new AnimalPetted(pet.Player, pet.Animal, PetHealth));
        context.Publish(new Gde.Combat.HealPlayer(pet.Player, PetHealth));
    }

    private JsonArray SaveFound() => SaveSets(_found);
    private JsonArray SaveCatches() => SaveSets(_catches);
    private void LoadFound(IEnumerable<JsonNode> data) => LoadSets(_found, data);
    private void LoadCatches(IEnumerable<JsonNode> data) => LoadSets(_catches, data);

    private static JsonArray SaveSets(Dictionary<int, HashSet<string>> sets)
    {
        var all = new JsonArray();
        foreach (var (player, set) in sets)
        {
            var items = new JsonArray();
            foreach (var i in set) items.Add(i);
            all.Add(new JsonObject { ["player"] = player, ["items"] = items });
        }
        return all;
    }

    private static void AdoptSets(Dictionary<int, HashSet<string>> sets, int player, JsonNode? share)
    {
        foreach (var s in share.Items())
        {
            if (!sets.TryGetValue(player, out var set)) sets[player] = set = new(StringComparer.Ordinal);
            foreach (var i in s["items"].Items()) set.Add(i.Text());
        }
    }

    private static void LoadSets(Dictionary<int, HashSet<string>> sets, IEnumerable<JsonNode> saved)
    {
        sets.Clear();
        foreach (var s in saved)
        {
            var set = new HashSet<string>(StringComparer.Ordinal);
            foreach (var i in s["items"].Items()) set.Add(i.Text());
            sets[s["player"].Int()] = set;
        }
    }
}
