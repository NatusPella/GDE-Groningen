namespace Gde.Game.Controls;

public readonly record struct RebindResult(bool Done, IReadOnlyList<string> Swapped);

/// <summary>
/// The player's choices on top of the catalog. Only differences are kept, so new actions and changed defaults
/// reach players with an older file. Inside overlapping contexts a code belongs to one action.
/// </summary>
public sealed class Bindings(ActionCatalog catalog)
{
    private readonly Dictionary<string, InputCode[]>[] _chosen = [[], []];
    private readonly Dictionary<string, InputCode[]>[] _effective = [[], []];

    public ActionCatalog Catalog => catalog;

    public IReadOnlyDictionary<string, InputCode[]> Chosen(InputDevice device) => _chosen[(int)device];

    public IReadOnlyList<InputCode> Of(string action, InputDevice device)
    {
        var table = _effective[(int)device];
        if (table.Count == 0) Resolve(device);
        return table.GetValueOrDefault(action) ?? [];
    }

    private bool Clash(ActionDef a, IEnumerable<InputCode> codes, ActionDef b, IEnumerable<InputCode> others) =>
        catalog.Overlap(a.Context, b.Context) && codes.Intersect(others).Any();

    /// <summary>Gives the action one code. Whoever held it in an overlapping context gets the old codes back.</summary>
    public RebindResult Rebind(string id, InputCode code)
    {
        var device = code.Device;
        if (catalog.Find(id) is not { Fixed: false } target || !code.Bindable) return new(false, []);
        var holders = catalog.Actions.Where(o => o != target && catalog.Overlap(o.Context, target.Context) && Of(o.Id, device).Contains(code)).ToList();
        if (holders.Any(h => h.Fixed)) return new(false, []);

        var old = Of(id, device).Where(c => c != code).ToArray();
        var next = catalog.Actions.ToDictionary(a => a.Id, a => Of(a.Id, device).ToArray());
        next[id] = [code];
        foreach (var holder in holders)
        {
            var left = next[holder.Id].Where(c => c != code).ToArray();
            if (left.Length == 0)
                left = old.Where(c => !catalog.Actions.Any(o => o != holder && Clash(holder, [c], o, next[o.Id]))).ToArray();
            next[holder.Id] = left;
        }
        var chosen = _chosen[(int)device];
        chosen.Clear();
        foreach (var action in catalog.Actions)
            if (!action.Fixed && !next[action.Id].SequenceEqual(action.Defaults(device)))
                chosen[action.Id] = next[action.Id];
        _effective[(int)device].Clear();
        return new(true, holders.Select(h => h.Id).ToList());
    }

    public void Reset()
    {
        foreach (var table in _chosen) table.Clear();
        foreach (var table in _effective) table.Clear();
    }

    /// <summary>Takes over stored choices; unknown actions, unbindable codes and double use are dropped.</summary>
    public void Load(InputDevice device, IReadOnlyDictionary<string, string[]> stored)
    {
        var chosen = _chosen[(int)device];
        chosen.Clear();
        foreach (var action in catalog.Actions)
        {
            if (action.Fixed || !stored.TryGetValue(action.Id, out var texts)) continue;
            var codes = texts.Select(InputCode.Parse).OfType<InputCode>().Where(c => c.Device == device && c.Bindable).Distinct().ToArray();
            var taken = catalog.Actions.Any(o => o != action && (chosen.TryGetValue(o.Id, out var other) && Clash(action, codes, o, other)
                || o.Fixed && Clash(action, codes, o, o.Defaults(device))));
            if (!taken) chosen[action.Id] = codes;
        }
        _effective[(int)device].Clear();
    }

    private void Resolve(InputDevice device)
    {
        var chosen = _chosen[(int)device];
        var table = _effective[(int)device];
        foreach (var action in catalog.Actions)
            table[action.Id] = chosen.TryGetValue(action.Id, out var own) ? own
                : action.Defaults(device).Where(c => !chosen.Any(o => Clash(action, [c], catalog.Find(o.Key)!, o.Value))).ToArray();
        // an action added later can find its default taken: it moves to the place the other one left
        foreach (var action in catalog.Actions)
        {
            if (table[action.Id].Length > 0 || chosen.ContainsKey(action.Id) || action.Defaults(device).Length == 0) continue;
            foreach (var (id, codes) in chosen)
            {
                var other = catalog.Find(id)!;
                if (!Clash(action, action.Defaults(device), other, codes)) continue;
                var free = other.Defaults(device).Where(c => !catalog.Actions.Any(o => Clash(action, [c], o, table[o.Id]))).ToArray();
                if (free.Length == 0) continue;
                table[action.Id] = free;
                break;
            }
        }
    }
}
