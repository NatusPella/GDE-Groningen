using System.Globalization;

namespace Gde.Wardrobe;

public sealed record NpcContext(
    bool Rain = false, bool Hot = false, string? Area = null, bool Hair = false, bool Body = false, bool Old = false,
    string? Level = null, string? Color = null, string? Pattern = null, bool Keeper = false, string? Variant = null, string? Mode = null,
    int Number = 0, string? ClubId = null, bool Long = false);

/// <summary>NPC clothes: derived from seed, role and context, so every client agrees without network traffic.</summary>
public sealed class NpcOutfits(WardrobeCatalog catalog, FootballKit kit)
{
    private static readonly string[] AdviceSlots = ["top", "outer", "bottom", "shoes", "hat"];

    /// <summary>The pool behind a game word for a role ("agent" is the police pool).</summary>
    public string PoolFor(string role)
    {
        var id = catalog.Npc.RoleAlias.GetValueOrDefault(role, role);
        return catalog.Npc.RolePools.ContainsKey(id) ? id : "voetganger";
    }

    public Dictionary<string, string> Outfit(string seed, string role = "voetganger", NpcContext? context = null)
    {
        var ctx = context ?? new NpcContext();
        if (role == "voetballer")
        {
            var random = new JsRandom(seed + "|voetballer");
            var football = new Dictionary<string, string>(kit.Npc(seed, ctx, ref random).Worn, StringComparer.Ordinal);
            if (ctx.Hair)
            {
                var h = new JsRandom($"{seed}|haar|{role}");
                var s = h.Weighted(catalog.NpcHair);
                football["hair"] = $"{s}.{h.Weighted(catalog.NpcHairColors)}";
            }
            if (ctx.Body) football["body"] = Body(seed, "sporter");
            return football;
        }

        var pool = catalog.Npc.RolePools.GetValueOrDefault(role) ?? catalog.Npc.RolePools["voetganger"];
        var r = new JsRandom($"{seed}|{role}|{ctx.Area}");
        var moodRandom = new JsRandom($"{seed}|stemming|{role}");
        var moods = catalog.RoleMoods.GetValueOrDefault(role) ?? catalog.RoleMoods["standaard"];
        var mood = catalog.Npc.Moods[moodRandom.Weighted(moods)];
        var worn = new Dictionary<string, string>(StringComparer.Ordinal);
        if (pool.Sets is { } sets)
        {
            foreach (var piece in r.Weighted<RoleSet>(sets, s => s.Weight).Pieces)
                if (catalog.SlotOf(piece) is { } slot) worn[slot] = piece;
        }
        else
        {
            foreach (var slot in catalog.Data.Slots)
            {
                if (!pool.Slots!.TryGetValue(slot, out var list)) continue;
                var id = r.Weighted<RoleEntry>(list, e => e.Weight).Id;
                if (slot == "outer" && ctx.Rain && id is null && r.Next() < 0.5) id = "regenjas";
                if (slot == "outer" && ctx.Hot && id is not (null or "veiligheidsjas" or "koksjas") && !catalog.Npc.UniformRoles.Contains(role)) id = null;
                if (slot == "bottom" && ctx.Hot && id is "jeans" or "pantalon" && r.Next() < 0.5) id = "korte_broek";
                if (slot == "bottom" && ctx.Rain && id == "korte_broek") id = "jeans";
                if (id is null || catalog.Item(id) is not { } item) continue;
                var only = Array.Find(list, e => e.Id == id)?.Colors?.Where(item.Colors.Contains).ToArray();
                var color = only is { Length: > 0 } ? only[r.Below(only.Length)] : PickColor(item, mood, ref r);
                worn[slot] = $"{id}.{color}";
            }
        }
        var dress = catalog.TryPiece(worn.GetValueOrDefault("top"), out var top) && top.Item.Kind == "dress";
        if (dress) worn.Remove("bottom");
        if (!worn.ContainsKey("bottom") && !dress) worn["bottom"] = "jeans." + catalog.Item("jeans")!.Colors[r.Below(4)];
        worn.TryAdd("shoes", "gympen.ecru");
        if (!worn.ContainsKey("top") && !worn.ContainsKey("outer")) worn["top"] = "tshirt.wit";
        if (ctx.Hair)
        {
            var h = new JsRandom($"{seed}|haar|{role}");
            var style = h.Weighted(catalog.NpcHair);
            string[] greys = ["grijs", "platina"];
            var color = ctx.Old ? greys[h.Below(2)] : h.Weighted(catalog.NpcHairColors);
            worn["hair"] = $"{style}.{color}";
        }
        if (ctx.Body) worn["body"] = Body(seed, role);
        return worn;
    }

    private string PickColor(ClothingItem item, string[] mood, ref JsRandom r)
    {
        var colors = item.Colors;
        if (mood.Length == 0 || colors.Length < 3 || r.Next() < catalog.Npc.MoodAccent) return colors[r.Below(colors.Length)];
        double Weight(string c) => mood.Contains(c) ? catalog.Npc.MoodWeight : 1;
        return r.Weighted<string>(colors, Weight);
    }

    private string Body(string seed, string role)
    {
        var adjust = catalog.Npc.RoleBody.GetValueOrDefault(role);
        var list = catalog.NpcBody.Select(b => (b.Id, b.Weight * (adjust?.GetValueOrDefault(b.Id, 1) ?? 1))).ToArray();
        return new JsRandom($"{seed}|lijf|{role}").Weighted(list);
    }

    /// <summary>The role of a passer-by: weighted by neighbourhood profile and hour. Matchday is the share of supporters, 0 to 1.</summary>
    public string PedestrianRole(string seed, string? area, double hour, bool rain = false, double matchday = 0)
    {
        var basis = area is not null && catalog.AreaRoles.TryGetValue(area, out var found) ? found : catalog.AreaRoles["standaard"];
        var day = hour >= 8 && hour < 18;
        var evening = hour >= 20 || hour < 3;
        var r = new JsRandom("rol|" + seed);
        var list = new List<(string Id, double Weight)>(basis.Length + 1);
        foreach (var (role, weight) in basis)
        {
            var w = weight;
            if (role is "zakenman" or "winkelier" or "ambtenaar") w *= day ? 1.4 : 0.15;
            if (role == "bouwvakker") w *= hour >= 6 && hour < 17 ? 1.4 : 0.1;
            if (role is "feestganger" or "festivalganger") w *= evening ? 4 : 0.3;
            if (role == "gemeentewerker") w *= hour >= 5 && hour < 13 ? 2.2 : 0.1;
            if (role is "horecamedewerker" or "marktkoopman") w *= day ? 1.5 : 0.3;
            if (role == "boer") w *= hour >= 6 && hour < 19 ? 1.3 : 0.2;
            if (role == "historisch") w *= hour >= 10 && hour < 18 ? 1.5 : 0.1;
            if (role == "wandelaar") w *= (day ? 1.2 : 0.3) * (rain ? 0.5 : 1);
            if (role is "toerist" or "sporter") w *= hour >= 22 || hour < 6 ? 0.2 : 1;
            if (role == "student" && rain) w *= 0.9;
            list.Add((role, w));
        }
        if (matchday > 0) list.Add(("supporter", list.Sum(e => e.Weight) * Math.Min(1, matchday)));
        return r.Weighted(list.ToArray());
    }

    /// <summary>The age advice is a chance, never a filter: a poorly advised piece is often swapped for another from the role's pool.</summary>
    public Dictionary<string, string> OutfitForAge(long seed, string role, string age, NpcContext? context = null)
    {
        var ctx = context ?? new NpcContext();
        var worn = Outfit(seed.ToString(CultureInfo.InvariantCulture), role, ctx with { Old = ctx.Old || age == "bejaard" });
        var pool = catalog.Npc.RolePools.GetValueOrDefault(role) ?? catalog.Npc.RolePools["voetganger"];
        if (pool.Sets is not null) return worn;
        for (var k = 0; k < AdviceSlots.Length; k++)
        {
            var slot = AdviceSlots[k];
            if (!catalog.TryPiece(worn.GetValueOrDefault(slot), out var x)) continue;
            var weight = AdviceWeight(x.Item, age);
            if (weight >= 1 || Noise(seed, 600 + k) < weight) continue;
            var list = (pool.Slots!.GetValueOrDefault(slot) ?? []).Where(e => e.Id is not null && catalog.Item(e.Id) is not null).ToList();
            if (list.Count == 0) continue;
            var weights = list.Select(e => e.Weight * AdviceWeight(catalog.Item(e.Id!)!, age)).ToList();
            var left = Noise(seed, 620 + k) * weights.Sum();
            var choice = list[^1].Id!;
            for (var i = 0; i < list.Count; i++)
            {
                left -= weights[i];
                if (left < 0) { choice = list[i].Id!; break; }
            }
            var item = catalog.Item(choice)!;
            var color = item.Colors.Contains(x.Color) ? x.Color : item.Colors[(int)Math.Floor(Noise(seed, 640 + k) * item.Colors.Length)];
            worn[slot] = $"{choice}.{color}";
        }
        return worn;
    }

    public double AdviceWeight(ClothingItem item, string age)
    {
        var fallback = age == "bejaard" && (item.Kind is "kitshirt" or "kitlong" or "kitshorts" or "cleat1" or "cleat2" or "cleat3" or "cleat4"
            || new[] { "wielerbroek", "wielershirt", "opwarm", "hardloop", "bandshirt", "festival" }.Any(item.Id.Contains)) ? 0.2 : 1;
        return Math.Max(0.02, item.Advice?.GetValueOrDefault(age, fallback) ?? fallback);
    }

    private static double Noise(long seed, int k)
    {
        var x = Math.Sin(seed * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.Floor(x);
    }

    public IEnumerable<Dictionary<string, string>> Supporters(long seed, int count, NpcContext? context = null)
    {
        for (var i = 0; i < count; i++)
        {
            var own = unchecked((uint)((seed * 7919) ^ (i * 104729L)));
            yield return Outfit(own.ToString(CultureInfo.InvariantCulture), PoolFor("supporter"), context);
        }
    }
}
