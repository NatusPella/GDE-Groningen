using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Game.Business;
using Gde.Places;

namespace Gde.Game.Street;

/// <summary>A home of the player: the flat from the story, or a safehouse to buy.</summary>
public sealed record Home(string? Area, TextKey Name, TextKey? Address, double X, double Y, string? Own = null);

/// <summary>
/// The door of a home (game/js/safehuizen.js, home.js): buy it, sleep until an hour, or open the closet. Sleeping
/// is put to the group like every time skip.
/// </summary>
public sealed class HomePages(PropertySystem property, IWallet wallet, PlaceCatalog places, Action closet, Func<TextKey, string> texts) : Pages(texts)
{
    private const double Reach = 5, EntranceReach = 2.6;

    /// <summary>The flat of Tammo and Tessa in Paddepoel (game/js/home.js), everybody's from the start.</summary>
    public static readonly Home Flat = new(null, new("street.home.flat"), new("street.home.flat.address"), HomeStart.DoorX, HomeStart.DoorY);

    private static readonly (string Key, double Hour)[] Waking = [("morning", 7.5), ("noon", 13), ("evening", 21.5), ("night", 1)];

    public Home? Current { get; set; }

    /// <summary>The id of the flat this player rents (startwoning.js).</summary>
    public Func<PlayerId, string>? Rented { get; set; }

    /// <summary>Walks into the own flat (null) or into the farm or museum (its id).</summary>
    public Action<string?>? Inside { get; init; }

    /// <summary>The own vehicles that can be brought to this door, with what that costs.</summary>
    public Func<PlayerId, IReadOnlyList<(string Id, string Name, long Fee, bool Lost)>>? Cars { get; set; }

    /// <summary>The farm and the museum: which the story opened for this player and where their doors are.</summary>
    public HomeSystem? Homes { get; init; }
    public Func<string, WorldPos?>? DoorOf { get; init; }
    public Func<string, (double X, double Y)?>? Near { get; init; }

    public override string Icon => "house-simple";
    /// <summary>The garage; and the board with homes.</summary>
    public Action? Extras { get; set; }
    public Action? Board { get; set; }

    public override string Title => IsFlat && Rented is { } rented ? T($"ui.home.{rented(Me)}") : T(Current?.Name ?? Flat.Name);
    private bool IsFlat => Current is null or { Area: null, Address: not null };
    public override IReadOnlyList<string> Tabs => [T("street.home.tab")];

    /// <summary>The home whose door the spot is at, or null.</summary>
    public Home? At(double x, double y)
    {
        if ((x - Flat.X) * (x - Flat.X) + (y - Flat.Y) * (y - Flat.Y) <= Reach * Reach) return Flat;
        if (Homes is { } homes && DoorOf is not null && Near is not null)
            foreach (var id in (ReadOnlySpan<string>)[HomeSystem.Farm, HomeSystem.Museum])
            {
                // the door is only worked out close by, where the buildings around it are loaded
                if (!homes.IsOpen(Me, id) || Near(id) is not var (cx, cy) || (x - cx) * (x - cx) + (y - cy) * (y - cy) > 250 * 250) continue;
                if (DoorOf(id) is { } door && (x - door.X) * (x - door.X) + (y - door.Y) * (y - door.Y) <= EntranceReach * EntranceReach)
                    return new Home(null, new($"eco.home.name.{id}"), null, door.X, door.Y, id);
            }
        if (places.Sites.Nearest(SiteSet.Of(SiteKind.Safehouse), x, y, Reach) < 0) return null;
        foreach (var s in places.Safehouses)
            if ((x - s.X) * (x - s.X) + (y - s.Y) * (y - s.Y) <= Reach * Reach) return new Home(s.Area, s.Name, s.Address, s.X, s.Y);
        return null;
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (Current is not { } home) return sheet;
        if (home.Address is { } address) sheet.Line(T(address));
        if (IsFlat && Rented is { } rented) sheet.Line(T($"ui.home.{rented(Me)}.info"));
        if (home.Area is { } area && !property.OwnsHouse(Me, area))
        {
            var price = property.HousePrice(Me, area);
            sheet.Line(F("street.home.forsale", price), new Choice(T("street.home.buy"), new BuyHouseCommand(Me, area), wallet.Balance(Me) >= price));
            return sheet;
        }
        // a safehouse that is yours has a room of its own too
        var room = home.Area is { } own ? Gde.Game.Multiplayer.HomeRoomSystem.SafeRoom + own : home.Own;
        // the flat is walked into through its own front door
        if (room is not null && Inside is { } enter) sheet.Line(T("street.home.inside"), new Choice(T("street.home.enter"), Local: () => enter(room)));
        if (IsFlat && Extras is { } extras) sheet.Line(T("living.home.open"), new Choice(T("street.home.open"), Local: extras));
        if (Board is { } board) sheet.Line(T("living.board.open"), new Choice(T("street.home.open"), Local: board));
        if (Cars?.Invoke(Me) is { Count: > 0 } cars)
        {
            sheet.Heading(T("street.home.cars"));
            foreach (var (id, name, fee, lost) in cars)
                sheet.Line(T(name), new Choice(F("street.home.bring", fee), new DeliverVehicleCommand(Me, id), !lost && wallet.Balance(Me) >= fee));
        }
        sheet.Heading(T("street.home.bed"));
        sheet.Line(T("street.home.hide"));
        sheet.Line(T("street.home.sleep"),
            [.. Waking.Select(w => new Choice(T("street.home.wake." + w.Key), new ProposeTimeSkipCommand(Me, SkipKind.Sleep, w.Hour)))]);
        sheet.Line(T("street.home.closet"), new Choice(T("street.home.open"), Local: closet));
        return sheet;
    }
}
