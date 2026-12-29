using Gde.Core;

namespace Gde.Business;

// Commands: what a player wants. They carry ids only; every price comes from the catalogue.

public sealed record BuyBuildingCommand(PlayerId Player, long Building) : ICommand;
public sealed record SellBuildingCommand(PlayerId Player, long Building) : ICommand;
public sealed record RenovateBuildingCommand(PlayerId Player, long Building) : ICommand;
public enum ShopKnob { Price, Stock, Hours }
public sealed record SetShopKnobCommand(PlayerId Player, long Building, ShopKnob Knob, double Value) : ICommand;
public sealed record HireStaffCommand(PlayerId Player, long Building, string Candidate) : ICommand;
public sealed record FireStaffCommand(PlayerId Player, long Building, string Staff) : ICommand;

public sealed record BuySnackBarCommand(PlayerId Player, string Bar) : ICommand;
public sealed record UpgradeSnackBarCommand(PlayerId Player, string Bar) : ICommand;
public sealed record CollectTillCommand(PlayerId Player, string Bar) : ICommand;
public sealed record SellSnackBarCommand(PlayerId Player, string Bar) : ICommand;

/// <summary>Wagon 0 is the own wagon, 1 and up the fleet.</summary>
public sealed record BuyWagonCommand(PlayerId Player) : ICommand;

/// <summary>How well the baking round went, 0 to 100 (game/js/snackbakronde.js).</summary>
public sealed record BakeRoundCommand(PlayerId Player, int Score) : ICommand;
public sealed record BuyPermitCommand(PlayerId Player, string Spot) : ICommand;
/// <summary>Take a pitch over from Us Mem Snacks.</summary>
public sealed record BidForSpotCommand(PlayerId Player, string Spot) : ICommand;
public sealed record PlaceWagonCommand(PlayerId Player, int Wagon, string? Spot) : ICommand;
public sealed record SetWagonHoursCommand(PlayerId Player, int From, int Hours) : ICommand;
public sealed record SetWagonPriceCommand(PlayerId Player, double Level) : ICommand;
public sealed record ToggleMenuItemCommand(PlayerId Player, string Item) : ICommand;
public sealed record RestockWagonCommand(PlayerId Player) : ICommand;
public sealed record BuyWagonUpgradeCommand(PlayerId Player, string Upgrade) : ICommand;
public sealed record EnlargeWagonCommand(PlayerId Player, int Wagon) : ICommand;
public sealed record BuyFleetWagonCommand(PlayerId Player, string Spot, bool OnShare) : ICommand;
public sealed record SellFleetWagonCommand(PlayerId Player, int Wagon) : ICommand;
public sealed record SetFleetPayCommand(PlayerId Player, int Wagon, bool OnShare) : ICommand;

public sealed record BuyHerdCommand(PlayerId Player, string Parcel, string Species) : ICommand;
public sealed record SellHerdCommand(PlayerId Player, string Parcel) : ICommand;
public sealed record CureHerdCommand(PlayerId Player, string Parcel) : ICommand;
/// <summary>Feed or milk a herd yourself; once per game day and herd.</summary>
public sealed record TendHerdCommand(PlayerId Player, string Parcel, bool Milk) : ICommand;

public sealed record BorrowCommand(PlayerId Player, long Amount) : ICommand;
public sealed record RepayCommand(PlayerId Player, long Amount) : ICommand;

// Events other systems publish for the businesses.

/// <summary>The story gives the snack wagon.</summary>
public sealed record WagonGranted(PlayerId Player) : IEvent;
public sealed record RecipeLearned(PlayerId Player, string Recipe) : IEvent;
public sealed record FarmGoodsDelivered(PlayerId Player, string Delivery, string Good, int Kg) : IEvent;
/// <summary>A fair opens or closes (shared world).</summary>
public sealed record FairChanged(bool Open) : IEvent;

// Events the businesses publish.

public sealed record ReputationChanged(PlayerId Player, double Score, TextKey Tier, bool NewTier) : IEvent;
public sealed record SnackBarOpened(PlayerId Player, string Bar) : IEvent;
public sealed record PropertyTraded(PlayerId Player, string What, long Amount, bool Sold) : IEvent;
/// <summary>A line of the daily report.</summary>
public sealed record BusinessNotice(PlayerId Player, TextKey Text) : IEvent;
public sealed record AcceptCateringCommand(PlayerId Player, string Offer) : ICommand;
public sealed record DeliverCateringCommand(PlayerId Player, string Order) : ICommand;
public sealed record DailyTakings(PlayerId Player, DayReport Report) : IEvent;

/// <summary>What a day brought. Passive is after the soft cap; Net is what moved, loan interest excluded (it goes to the debt).</summary>
public sealed record DayReport(int Day, long Premises, long Herds, long Fleet, long Passive, long OwnWagon, long Fees, long Interest, long Net);

/// <summary>Text keys used by code; the Dutch text is in text/business.nl.json.</summary>
public static class Texts
{
    public static readonly TextKey Supply = new("business.reason.supply");
    public static readonly TextKey Premises = new("business.reason.premises"), Daily = new("business.reason.rent"),
        Catering = new("business.catering.paid"),
        ShortOfGoods = new("business.catering.short"),
        Chain = new("business.reason.chain"), Wagon = new("business.reason.wagon"), Herd = new("business.reason.herd"),
        Loan = new("business.reason.loan"), Permit = new("business.reason.permit"), Reputation = new("business.reason.reputation"),
        Takeover = new("business.reason.takeover"), RivalSpot = new("business.no.rival");

    public static readonly TextKey TooFar = new("business.no.tooFar"), Staffed = new("business.no.staffed"),
        NotStaff = new("business.no.notStaff"), NotShop = new("business.no.notShop"), InOrder = new("business.no.inOrder"),
        NoPermit = new("business.no.permit"), NoWagon = new("business.no.wagon"), Locked = new("business.no.locked"),
        MenuSlots = new("business.no.menuSlots"), MenuEmpty = new("business.no.menuEmpty"), StockFull = new("business.no.stockFull"),
        MaxLevel = new("business.no.maxLevel"), NoLand = new("business.no.noLand"), HasHerd = new("business.no.hasHerd"),
        NoHerd = new("business.no.noHerd"), Healthy = new("business.no.healthy"), LoanMin = new("business.no.loanMin"),
        LoanMax = new("business.no.loanMax"), NoLoan = new("business.no.noLoan");

    public static readonly TextKey Rented = new("business.report.rented"), Moved = new("business.report.moved"),
        Vacant = new("business.report.vacant"), Neglected = new("business.report.neglected"), Industry = new("business.report.industry"),
        Closed = new("business.report.closed"), Good = new("business.report.good"), Normal = new("business.report.normal"),
        Waste = new("business.report.waste"), SoldOut = new("business.report.soldOut"), ShortStaffed = new("business.report.shortStaffed"),
        Expensive = new("business.report.expensive"), Cheap = new("business.report.cheap"), Saturated = new("business.report.saturated"),
        ShortHours = new("business.report.shortHours"), EmptyWagon = new("business.report.emptyWagon"),
        Lapsed = new("business.report.lapsed"), Renewed = new("business.report.renewed"), SickHerd = new("business.report.sickHerd");
}
