using Gde.Core;
using Gde.Vehicles;

namespace Gde.Economy;

// Commands: what a player wants. They carry ids only; every price and amount comes from the catalogue.

public sealed record BuyCommand(PlayerId Player, string Shop, string Item, bool TakeAway = false) : ICommand;
public sealed record SellWeaponCommand(PlayerId Player, string Weapon) : ICommand;
public sealed record EatCommand(PlayerId Player, string Food) : ICommand;
/// <summary>Pull a warm snack from a machine in the wall (snackautomaat.js).</summary>
public sealed record VendingCommand(PlayerId Player) : ICommand;
public sealed record UpgradeVehicleCommand(PlayerId Player, string Vehicle, string Upgrade) : ICommand;
public sealed record SellVehicleCommand(PlayerId Player, string Vehicle) : ICommand;
public sealed record DeliverVehicleCommand(PlayerId Player, string Vehicle) : ICommand;
public sealed record RepairVehicleCommand(PlayerId Player, string Vehicle) : ICommand;
/// <summary><see cref="Paint"/>: a colour of the paint shop, or empty for any other colour.</summary>
public sealed record ResprayCommand(PlayerId Player, string Paint = "") : ICommand;
/// <summary>Hands a stolen vehicle that stands nearby to the pawn shop.</summary>
public sealed record SellStolenVehicleCommand(PlayerId Player, long Vehicle) : ICommand;

public sealed record BuyHouseCommand(PlayerId Player, string Area) : ICommand;
public sealed record HouseBought(PlayerId Player, string Area) : IEvent;
public sealed record BuyParcelCommand(PlayerId Player, string Parcel) : ICommand;
public sealed record SellParcelCommand(PlayerId Player, string Parcel) : ICommand;
public sealed record LeaseParcelCommand(PlayerId Player, string Parcel, bool Leased) : ICommand;
public sealed record RentParcelCommand(PlayerId Player, string Parcel, bool Rent) : ICommand;

// Cultivate and Spray are optional and only done with an own machine; new tasks go at the end, saves hold the number
public enum FarmTask { Plough, Sow, Fertilise, Harvest, Cultivate, Spray }

public sealed record StartFarmTaskCommand(PlayerId Player, string Field, FarmTask Task, string? Crop = null) : ICommand;
public sealed record AcceptContractCommand(PlayerId Player, string Contract) : ICommand;
public sealed record BuyMachineCommand(PlayerId Player, string Machine) : ICommand;
public sealed record SellAtFarmShopCommand(PlayerId Player, int Kg) : ICommand;
/// <summary>Bring harvest from the shed to the own snack wagon (farmdelivery.js).</summary>
public sealed record SupplyWagonCommand(PlayerId Player) : ICommand;

public sealed record StartJobCommand(PlayerId Player, string Job) : ICommand;
public sealed record AnswerJobCommand(PlayerId Player, int Shift, bool Join) : ICommand;
public sealed record StopJobCommand(PlayerId Player) : ICommand;

// Events other systems publish for the economy.

/// <summary>A reward shared by everyone who took part (mission, race): each one gets the full amount.</summary>
/// <summary>A job that was running when the game was saved is gone after loading it.</summary>
public sealed record JobAborted(PlayerId Player) : IEvent;

public sealed record SharedReward(IReadOnlyList<PlayerId> Participants, long Amount, TextKey Reason, string? Trade = null, int Xp = 0) : IEvent;
public sealed record StatRecorded(PlayerId Player, string Stat, int Count = 1) : IEvent;
public sealed record DistanceTravelled(PlayerId Player, string Trade, double Metres) : IEvent;
public sealed record UnlockEarned(PlayerId Player, string Unlock) : IEvent;
public sealed record VehicleParked(PlayerId Player, string Vehicle, WorldPos Where) : IEvent;
public sealed record VehicleDamaged(PlayerId Player, string Vehicle, int Health, int Dents, FlatWheel Flat, bool Lost) : IEvent;
public sealed record StolenVehiclePawned(PlayerId Player, string VehicleClass) : IEvent;
public sealed record AreaProgressed(PlayerId Player, string Area, double Fraction) : IEvent;
public sealed record AreaConquered(PlayerId Player, string Area) : IEvent;
public sealed record FarmWorkDone(PlayerId Player, string Field, double Quality) : IEvent;
public sealed record CropDelivered(PlayerId Player, double Quality) : IEvent;
/// <summary><see cref="Owned"/>: how many parcels the player has with this one.</summary>
public sealed record ParcelBought(PlayerId Player, string Parcel, int Owned) : IEvent;
/// <summary>A round of a shift succeeded. Aboard lists who was in the vehicle, for jobs that only pay those.</summary>
/// <summary>Factor works on the base inside the cap (night work); TempoShare is a part of the pay paid on top as tip.</summary>
public sealed record JobRoundCompleted(int Shift, int Base, int Tip, bool Flawless, int Xp = 0, IReadOnlyList<PlayerId>? Aboard = null,
    double Factor = 1, double TempoShare = 0, bool KeepsStreak = true, bool HelpersOnly = false) : IEvent;
/// <summary>A traffic accident on the job: the boss smooths it over with the police, at a price.</summary>
public sealed record JobAccident(int Shift, PlayerId Player, long Fine) : IEvent;
public sealed record JobFailed(int Shift) : IEvent;

// Events the economy publishes.

public sealed record Refused(PlayerId Player, TextKey Why) : IEvent;
public sealed record ItemBought(PlayerId Player, string Item, long Price) : IEvent;
public sealed record FoodEaten(PlayerId Player, string Food, int Health) : IEvent;
public sealed record ArmorBought(PlayerId Player, int Points) : IEvent;
public sealed record VehicleAcquired(PlayerId Player, string Vehicle) : IEvent;
public sealed record VehicleRemoved(PlayerId Player, string Vehicle) : IEvent;
public sealed record VehicleDeliveryPaid(PlayerId Player, string Vehicle) : IEvent;
public sealed record VehicleRepaired(PlayerId Player, string Vehicle) : IEvent;
public sealed record UndoWorkCommand(PlayerId Player) : ICommand;

public sealed record WorkUndone(PlayerId Player, bool Paint, long Amount) : IEvent;

public sealed record VehicleResprayed(PlayerId Player, string Paint = "") : IEvent;
public sealed record CareerLevelUp(PlayerId Player, string Trade, int Level, TextKey Title) : IEvent;
/// <summary>Work counted in a trade that did not bring a new level; the player may remark on it.</summary>
public sealed record CareerWork(PlayerId Player, string Trade, int Level) : IEvent;
public sealed record JobInvited(PlayerId Player, int Shift, PlayerId Starter, string Job) : IEvent;
public sealed record JobStarted(int Shift, PlayerId Starter, string Job) : IEvent;
public sealed record JobJoined(PlayerId Player, int Shift) : IEvent;
public sealed record JobPaid(PlayerId Player, int Shift, long Amount) : IEvent;
public sealed record JobEnded(int Shift, IReadOnlyList<PlayerId> Members, TextKey Reason) : IEvent;

/// <summary>Text keys used by code; the Dutch text is in text/economy.nl.json.</summary>
public static class Texts
{
    public static readonly TextKey ShopClosed = new("economy.no.shop");
    public static readonly TextKey Undo = new("economy.reason.undo"), Purchase = new("economy.reason.purchase"), Sale = new("economy.reason.sale"),
        Fine = new("economy.reason.fine"), Hospital = new("economy.reason.hospital"), Job = new("economy.reason.job"),
        Career = new("economy.reason.career"), Premium = new("economy.reason.premium"), Lease = new("economy.reason.lease"),
        Farm = new("economy.reason.farm"), Freight = new("economy.reason.freight"), Contract = new("economy.reason.contract"), Repair = new("economy.reason.repair"), Paint = new("economy.reason.paint"),
        Delivery = new("economy.reason.delivery"), House = new("economy.reason.house"), Land = new("economy.reason.land"),
        Pawn = new("economy.reason.pawn");

    public static readonly TextKey NoMoney = new("economy.no.money"), Unknown = new("economy.no.unknown"),
        Owned = new("economy.no.owned"), NotOwned = new("economy.no.notOwned"), Locked = new("economy.no.locked"),
        Full = new("economy.no.full"), Claimed = new("economy.no.claimed"), Wanted = new("economy.no.wanted"),
        Busy = new("economy.no.busy"), NoJob = new("economy.no.job"), NoInvite = new("economy.no.invite"),
        NoTask = new("economy.no.task"), Growing = new("economy.no.growing"), ShedFull = new("economy.no.shed"), NoMachine = new("economy.no.machine"),
        PawnLimit = new("economy.no.pawnLimit"), PaintWatched = new("economy.no.paintWatched"),
        PaintCooling = new("economy.no.paintCooling"), PaintLocked = new("economy.no.paintLocked");

    public static readonly TextKey ShiftStopped = new("economy.job.end.stopped"), ShiftFailed = new("economy.job.end.failed"),
        ShiftAbandoned = new("economy.job.end.left");
}
