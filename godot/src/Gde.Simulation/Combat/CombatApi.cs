using Gde.Core;
using Gde.Economy;

namespace Gde.Combat;

public readonly record struct NpcTarget(EntityId Id, double X, double Y, double Radius, bool IsCop);

/// <summary>What combat needs to know about the rest of the game. Neutral defaults; called in the tick, so no allocations.</summary>
public interface ICombatSurroundings
{
    /// <summary>Writes the walkers within the radius into the buffer and returns how many.</summary>
    int NpcsNear(WorldPos where, double radius, Span<NpcTarget> into) => 0;
    /// <summary>Is a wall between the two points; Where is the point of impact.</summary>
    bool WallOnPath(WorldPos from, WorldPos to, out WorldPos where) { where = to; return false; }
    /// <summary>First vehicle a bullet crosses; Where is the entry point.</summary>
    bool VehicleOnPath(WorldPos from, WorldPos to, PlayerId shooter, out EntityId vehicle, out WorldPos where) { vehicle = default; where = to; return false; }
    /// <summary>The first standing street lamp whose post the bullet crosses.</summary>
    bool LampOnPath(WorldPos from, WorldPos to, out long key, out WorldPos where) { key = 0; where = to; return false; }
    /// <summary>During a mission going down costs nothing.</summary>
    bool MissionActive(PlayerId player) => false;
    /// <summary>Nearest place to come round after going down.</summary>
    WorldPos Hospital(WorldPos from) => from;
    /// <summary>Are two players in different rooms (another floor, another home): then nothing of one reaches the other.</summary>
    bool SameRoom(PlayerId a, PlayerId b) => true;
}

public sealed class OpenCombatSurroundings : ICombatSurroundings;

/// <summary>Bought weapons and their rounds (melee has none).</summary>
public interface IArsenal
{
    bool Has(PlayerId player, string weapon);
    int Rounds(PlayerId player, string weapon);
    void SetRounds(PlayerId player, string weapon, int rounds);
}

/// <summary>The weapons bought in the shops of the economy.</summary>
public sealed class ShopArsenal(ShopSystem shop) : IArsenal
{
    public bool Has(PlayerId player, string weapon) => shop.HasWeapon(player, weapon);
    public int Rounds(PlayerId player, string weapon) => shop.Ammo(player, weapon);
    public void SetRounds(PlayerId player, string weapon, int rounds) => shop.SetAmmo(player, weapon, rounds);
}
