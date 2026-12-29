using System.Text.Json;
using Gde.Core;

namespace Gde.Combat;

public enum WeaponKind { Melee, Gun, Water, Throw, Rocket }

/// <summary>One weapon from data-src/combat/weapons.json. Ammunition is bought through the economy; Cap limits pickups.</summary>
public sealed record WeaponDef(string Id, WeaponKind Kind, int Slot, double Damage, double Range, double Cooldown,
    double Windup = 0, double Knock = 0, double Push = 0, double Cone = 0, double Speed = 0, int Pellets = 1, double Spread = 0,
    bool Scope = false, int Pair = 0, double Reload = 0, int Cap = 0)
{
    public int Index { get; internal set; }
    public TextKey Name { get; internal set; }
}

public sealed record PvpRules(double ToggleCooldown, double ProtectSeconds, double MaxDamage, double AttemptNoticeSeconds);
public sealed record BlockRules(double MaxSeconds, double RecoverSeconds, double Factor);
public sealed record ComboRules(double Window, double[] Factors, double ThirdKnock);
public sealed record HungerRules(double HungryAfter, double StarvingAt, double Slowest, double Bonus, double MaxHours, double MaxBonusHours);
public sealed record DropRules(double LifeSeconds, double Reach, Dictionary<string, int> Rounds);
public sealed record CombatRulesData(double MaxHealth, double MaxArmor, double DownedSeconds, double ShotJitter, double NpcHealth,
    double NpcForgetSeconds, double ExplosionSelfBlast, double ExhaustionPerSecond, double LowHealth, double LowHealthSlowest,
    PvpRules Pvp, BlockRules Block, ComboRules Combo, HungerRules Hunger, Dictionary<string, double> FoodBonusHours,
    Dictionary<string, double> DifficultyDamage, DropRules Drops);

/// <summary>The combat data register: weapons and rules, validated as a whole. Read-only while playing.</summary>
public sealed class CombatCatalog
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
        UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow,
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() },
    };

    private readonly Dictionary<string, WeaponDef> _byId;

    private CombatCatalog(WeaponDef[] weapons, CombatRulesData rules)
    {
        Weapons = weapons;
        Rules = rules;
        _byId = new Dictionary<string, WeaponDef>(StringComparer.Ordinal);
        for (var i = 0; i < weapons.Length; i++)
        {
            var w = weapons[i];
            w.Index = i;
            w.Name = new TextKey("combat.weapon." + w.Id);
            if (w.Slot is < 1 or > 4 || w.Range <= 0 || w.Cooldown <= 0 || w.Damage < 0 || w.Pellets < 1
                || (w.Kind != WeaponKind.Melee && (w.Speed <= 0 || w.Cap <= 0)) || !_byId.TryAdd(w.Id, w))
                throw new InvalidDataException("weapons.json: invalid weapon " + w.Id);
        }
        if (weapons.Length == 0 || weapons[0].Id != "fists") throw new InvalidDataException("weapons.json: fists must be first");
        if (rules.Combo.Factors.Length == 0) throw new InvalidDataException("rules.json: empty combo");
        foreach (var id in rules.Drops.Rounds.Keys)
            if (!_byId.ContainsKey(id)) throw new InvalidDataException("rules.json: unknown drop " + id);
    }

    public IReadOnlyList<WeaponDef> Weapons { get; }
    public CombatRulesData Rules { get; }
    public WeaponDef Fists => Weapons[0];
    public WeaponDef? Find(string id) => _byId.GetValueOrDefault(id);

    public static CombatCatalog Load(string directory) => Parse(file => File.ReadAllText(Path.Combine(directory, file)));

    public static CombatCatalog Parse(Func<string, string> read)
    {
        T Get<T>(string file)
        {
            try { return JsonSerializer.Deserialize<T>(read(file), Options) ?? throw new InvalidDataException($"{file}: empty"); }
            catch (JsonException e) { throw new InvalidDataException($"{file}: {e.Message}"); }
        }
        return new CombatCatalog(Get<WeaponDef[]>("weapons.json"), Get<CombatRulesData>("rules.json"));
    }
}
