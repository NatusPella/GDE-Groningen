using System.Globalization;
using Gde.Activities;
using Gde.Business;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Football;
using Gde.Atlas;
using Gde.Interiors;
using Gde.Police;
using Gde.Progress;
using Gde.Services;
using Gde.Vehicles;
using Gde.Wardrobe;

namespace Gde.Game.Feedback;

/// <summary>
/// What the local player is told about events that had nothing on screen. Engine free: what only the screen knows comes
/// in as functions. Null is silence: the event is somebody else's or too far away.
/// Multiplayer: host and guest both pass their events through here, each with their own player, so everybody hears
/// what is theirs; what belongs to the world (new day, quake, city events) everybody hears.
/// </summary>
public sealed class FeedbackLines(Func<TextKey, string> texts)
{
    private const double CallEarshot = 250, SceneEarshot = 80;

    public PlayerId Me { get; set; }

    /// <summary>Whether the player sits in this vehicle.</summary>
    public Func<EntityId, bool> MyVehicle { get; init; } = _ => false;
    public Func<WorldPos, double> Distance { get; init; } = _ => double.MaxValue;
    /// <summary>The building the player is inside, or 0.</summary>
    public Func<long> Inside { get; init; } = () => 0;
    public Func<PlayerId, string?> Name { get; init; } = _ => null;
    /// <summary>Whether a session runs: leaving one empties the own world of the others, which is no news.</summary>
    public Func<bool> InSession { get; init; } = () => false;
    public Func<int, TradeOffer?> Offer { get; init; } = _ => null;
    public Func<string, TextKey?> Good { get; init; } = _ => null;
    public Func<string, TextKey?> CityEvent { get; init; } = _ => null;
    public Func<string, TextKey> Reward { get; init; } = id => new($"activities.reward.{id}");
    public Func<string, string?> Footballer { get; init; } = _ => null;
    public Func<string, TextKey?> Recipe { get; init; } = _ => null;
    public Func<string, TextKey?> Piece { get; init; } = _ => null;
    public Func<string, TextKey?> Outfit { get; init; } = _ => null;
    /// <summary>Where a street scene is and what it is called, while it runs.</summary>
    public Func<int, (WorldPos Where, TextKey Name)?> Scene { get; init; } = _ => null;
    public Func<string, TextKey> SceneName { get; init; } = kind => new($"services.scene.{kind}.name");

    private readonly HashSet<int> _scenes = [];

    private static readonly CultureInfo Dutch = Gde.Core.DutchCulture.Culture;

    private string T(TextKey key) => texts(key);
    private string T(string key) => texts(new TextKey(key));
    private string F(string key, params object[] args) => string.Format(Dutch, T(key), args);

    private string Who(PlayerId id) => Name(id) is { Length: > 0 } name ? name : T("feedback.somebody");

    public string? For(IEvent happened) => happened switch
    {
        PlayerJoined e when e.Player != Me && InSession() => F("feedback.player.joined", Who(e.Player)),
        PlayerLeft e when e.Player != Me && InSession() => F("feedback.player.left", Who(e.Player)),
        WaypointReached e when e.Player == Me => T("feedback.waypoint"),
        Gde.Story.BravePaid e when e.Player == Me => F("feedback.brave", e.Amount),
        RewardEarned e when e.Player == Me => F("feedback.reward", T(Reward(e.Id))),
        VehicleStruck e when e.Attacker == Me => T("feedback.vehicle.struck"),
        TradeOffered e when e.Player == Me => Offered(e),
        TradeDone e when e.From == Me => F("feedback.trade.sold", Who(e.To), e.Price),
        TradeDone e when e.To == Me => F("feedback.trade.bought", Who(e.From), e.Price),
        TimeSkipRefused e when e.Player == Me => T(e.Reason),
        TruckNotice e when e.Player == Me => F(e.Text.Id, e.Value),
        DayChanged e => F("feedback.day", Gde.Environment.Calendar.DateOf(e.Day).ToString("dddd d MMMM", Dutch)),
        FootballRefused e when e.Player == Me => T(e.Reason),
        FootballScouted e when e.Player == Me => F("feedback.football.scouted", Footballer(e.Id) ?? T("feedback.somebody"), e.Rating, e.Ceiling),
        FootballSponsorPaid e when e.Player == Me => F("feedback.football.sponsor", e.Amount),
        FootballCupTie e when e.Player == Me => F(
            e.Won ? "feedback.football.cup.won" : e.Through ? "feedback.football.cup.through" : "feedback.football.cup.out",
            T(e.Europe ? "feedback.football.europe" : "feedback.football.cup"), e.For, e.Against),
        ResidentChanged e when e.Building != 0 && e.Building == Inside() && e.State != ResidentState.Away =>
            T($"feedback.resident.{e.State.ToString().ToLowerInvariant()}"),
        PlayerFined e when e.Player == Me => F("feedback.fined", e.Amount, T(e.Reason)),
        CityEventEnded e when CityEvent(e.Id) is { } name => F("feedback.event.ended", T(name)),
        EmergencyCallEnded e when e.Service != Gde.Services.ServiceKind.Ambulance && Distance(e.Where) < CallEarshot =>
            T($"feedback.emergency.{e.Service.ToString().ToLowerInvariant()}.{(e.Arrived ? "arrived" : "stuck")}"),
        QuakeAlarms => T("feedback.quake"),
        StreetSceneStarted e => Started(e),
        StreetSceneEnded e when _scenes.Remove(e.Scene) && !e.Gone => F("feedback.scene.ended", T(SceneName(e.Kind))),
        Gde.Services.StreetEcho e when e.Player == Me => string.Format(T(e.Text), Who(Me)),
        StreetSceneWitnessed e when e.Player == Me => F("feedback.scene.seen", T(SceneName(e.Kind))),
        VehicleDisabled e when MyVehicle(e.Vehicle) => T("feedback.vehicle.disabled"),
        FuelEmpty e when MyVehicle(e.Vehicle) => T("feedback.fuel.empty"),
        FuelLow e when MyVehicle(e.Vehicle) => T("feedback.fuel.low"),
        AppearanceChanged e when e.Player == Me => T("feedback.look"),
        PurchaseSettled e when e.Player == Me => e.Pieces.Count > 0 ? F("feedback.clothes", e.Pieces.Count) : T("feedback.hair"),
        SupplyDayClosed e when e.Player == Me => F(e.Net >= 0 ? "feedback.supply.earned" : "feedback.supply.cost", Math.Abs(e.Net)),
        RentPaid e when e.Player == Me => F("feedback.rent.paid", e.Amount),
        HomeEnded e when e.Player == Me && e.Unpaid => T("feedback.rent.ended"),
        HomeRented e when e.Player == Me => F("feedback.rent.started", e.PerDay),
        RentShort e when e.Player == Me => F("feedback.rent.short", e.PerDay),
        HomeListedBought e when e.Player == Me => F("feedback.home.bought", e.Price),
        ActPerkBought e when e.Player == Me => F("feedback.perk", T($"perk.{e.Perk}.name"), T($"perk.{e.Perk}.effect")),
        ClubDividend e when e.Player == Me => F("feedback.football.dividend", e.Amount),
        RecipeLearned e when e.Player == Me && Recipe(e.Recipe) is { } dish => F("feedback.recipe", T(dish)),
        PieceGranted e when e.Player == Me && Piece(e.Piece) is { } piece => F("feedback.piece", T(piece)),
        // a conquered area has its own message (AreaCompleted); of the unique finds only a whole outfit is news
        UniqueFound { Set: "kledingSets" } e when e.Player == Me && Outfit(e.Value) is { } outfit => F("feedback.outfit", T(outfit)),
        PlaylistBeat e when e.Player == Me => F(e.Money > 0 ? "playlist.beat.paid" : "playlist.beat",
            T($"playlist.{e.List}.name"), T($"playlist.{e.List}.{e.Moment.ToString().ToLowerInvariant()}"), e.Money),
        _ => null,
    };

    // the offer may reach a guest a moment before the list of offers does
    private string Offered(TradeOffered e) => Offer(e.Offer) is { } o && Good(o.Good) is { } good
        ? F("feedback.trade.offer", Who(o.From), o.Amount, T(good), o.Price)
        : T("feedback.trade.offer.unknown");

    private string? Started(StreetSceneStarted e)
    {
        if (Scene(e.Scene) is not { } scene || Distance(scene.Where) > SceneEarshot) return null;
        _scenes.Add(e.Scene);
        return F("feedback.scene.started", T(scene.Name));
    }
}
