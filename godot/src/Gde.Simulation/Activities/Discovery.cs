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

    public (int Found, int Total) Progress(PlayerId player, string set)
    {
        var total = data.Collections.TryGetValue(set, out var c) ? c.Items.Length : 0;
        var found = 0;
        if (c is not null)
            foreach (var i in c.Items)
                if (HasFound(player, set, i.Id)) found++;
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
                if (found is null) _found[player.Id.Value] = found = new(StringComparer.Ordinal);
                found.Add(item.Key);
                var progress = Progress(player.Id, item.Set);
                var reward = item.Reward + (progress.Found == progress.Total ? data.Collections[item.Set].AllBonus : 0);
                if (reward > 0) wallet.Earn(player.Id, reward, Find, context);
                context.Publish(new ItemDiscovered(player.Id, item.Set, item.Id, progress.Found, progress.Total, reward));
            }
        }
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
