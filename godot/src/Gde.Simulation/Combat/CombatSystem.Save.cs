using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Combat;

public sealed partial class CombatSystem
{
    /// <summary>Per player what outlasts a session; bullets and drops are of the moment.</summary>
    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, f) in _fighters.OrderBy(p => p.Key.Value))
        {
            var found = new JsonObject();
            foreach (var (weapon, rounds) in f.Found.OrderBy(x => x.Key, StringComparer.Ordinal)) found[weapon] = rounds;
            players[id.Value.ToString(CultureInfo.InvariantCulture)] = new JsonObject
            {
                ["health"] = f.Health, ["armor"] = f.Armor, ["weapon"] = catalog.Weapons[f.Weapon].Id, ["downed"] = f.Downed,
                ["stars"] = f.Stars, ["hungry"] = f.Hungry, ["bonus"] = f.Bonus, ["difficulty"] = (int)f.Difficulty,
                ["damageScale"] = f.DamageScale, ["gore"] = f.ShowGore, ["found"] = found,
                // a guest reads the choice from this; a session that opens starts passive again
                ["passive"] = f.Passive,
            };
        }
        return new JsonObject { ["players"] = players };
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        _fighters.Remove(player);
        var own = JsonNode.Parse(share.ToJsonString())!.AsObject();
        // PvP is chosen anew in another game (constitution 6a)
        own.Remove("passive");
        Read(player, own);
    }

    /// <summary>Everybody starts a session passive: nobody is open to attack by a choice made earlier.</summary>
    public void MakeAllPassive()
    {
        foreach (var f in _fighters.Values) f.Passive = true;
    }

    private void Read(PlayerId player, JsonObject o)
    {
        var f = Get(player);
        f.Health = Number(o["health"], _rules.MaxHealth, 0, _rules.MaxHealth);
        f.Armor = Number(o["armor"], 0, 0, _rules.MaxArmor);
        f.Downed = Number(o["downed"], 0, 0, _rules.DownedSeconds);
        if (f.Health <= 0 && f.Downed <= 0) f.Health = _rules.MaxHealth;
        f.Stars = (int)Number(o["stars"], 0, 0, 5);
        f.Hungry = Number(o["hungry"], 0, 0, _rules.Hunger.MaxHours);
        f.Bonus = Number(o["bonus"], 0, 0, _rules.Hunger.MaxBonusHours);
        f.Difficulty = (Difficulty)(int)Number(o["difficulty"], (int)Difficulty.Standaard, 0, 2);
        f.DamageScale = Number(o["damageScale"], 1, 0, 2);
        f.ShowGore = o["gore"] is not JsonValue g || !g.TryGetValue(out bool gore) || gore;
        f.Passive = o["passive"] is not JsonValue p || !p.TryGetValue(out bool passive) || passive;
        f.Weapon = o["weapon"] is JsonValue w && w.TryGetValue(out string? name) && catalog.Find(name) is { } def ? def.Index : 0;
        foreach (var (weapon, rounds) in o["found"] as JsonObject ?? [])
            if (catalog.Find(weapon) is { } found) f.Found[weapon] = (int)Number(rounds, 0, 0, found.Cap);
    }

    public void Load(JsonNode data)
    {
        _fighters.Clear();
        _bulletCount = _thrownCount = _dropCount = 0;
        Array.Clear(_npcs);
        _now = 0;
        // re-parsed, so numbers read the same whether or not the save went through text
        if (JsonNode.Parse(data.ToJsonString())?["players"] is not JsonObject players) return;
        foreach (var (key, node) in players)
        {
            if (!int.TryParse(key, CultureInfo.InvariantCulture, out var id) || node is not JsonObject o) continue;
            Read(new PlayerId(id), o);
        }
    }

    /// <summary>Health, armour and the weapon in hand of an old game, for a player who has not fought here yet.</summary>
    public void Import(PlayerId player, double health, double armor, string weapon)
    {
        var f = Get(player);
        if (f.Health >= _rules.MaxHealth && health > 0) f.Health = Math.Min(health, _rules.MaxHealth);
        f.Armor = Math.Max(f.Armor, Math.Clamp(armor, 0, _rules.MaxArmor));
        if (f.Weapon == 0 && catalog.Find(weapon) is { } def && Owns(f, def)) f.Weapon = def.Index;
    }

    /// <summary>How hungry the player was (hunger.js), when this game has no hunger of its own yet.</summary>
    public void ImportHunger(PlayerId player, double hungry, double bonus)
    {
        var f = Get(player);
        if (f.Hungry > 0 || f.Bonus > 0 || !double.IsFinite(hungry) || !double.IsFinite(bonus)) return;
        f.Hungry = Math.Clamp(hungry, 0, _rules.Hunger.MaxHours);
        f.Bonus = Math.Clamp(bonus, 0, _rules.Hunger.MaxBonusHours);
    }

    private static double Number(JsonNode? node, double fallback, double min, double max) =>
        node is JsonValue v && v.TryGetValue(out double x) && double.IsFinite(x) ? Math.Clamp(x, min, max) : fallback;
}
