using Gde.Anim;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Living;
using Gde.Places;

namespace Gde.Game;

/// <summary>The housing board, life at home, the extra counters, the looks workshop and sitting down.</summary>
public partial class Main
{
    private const double CounterReach = 4, BenchReach = 1.7;

    private readonly BenchIndex _benches = new();
    private HousingPages _housingPages = null!;
    private HomeExtraPages _homeExtraPages = null!;
    private CounterPages _counterPages = null!;
    private LookPages _lookPages = null!;
    private bool _sitting;

    private void SetupLiving()
    {
        _streamer.Benches = _benches;
        _housingPages = new HousingPages(_session, Translate) { Me = Me };
        _homeExtraPages = new HomeExtraPages(_session, Translate)
        {
            Me = Me, Up = () =>
            {
                _sheet?.Close();
                _room!.Show(Me);
            },
        };
        _counterPages = new CounterPages(_session)
        {
            Me = Me, Pets = () =>
            {
                _counter.Close();
                Open(_petPages);
            },
        };
        _lookPages = new LookPages(_session, Translate) { Me = Me };
        // the barber and the clothes shop draw their own screen and send from there
        // (they are made after this, later in the same setup)
        Godot.Callable.From(() => { _barberPages.Send = _clothesPages.Send = Send; }).CallDeferred();
        _homePages!.Extras = () => Open(_homeExtraPages);
        _homePages.Board = () => Open(_housingPages);
        _room!.Layout = (player, own) =>
        {
            var id = own ?? _session.HomeLife.FlatPlanId(player, _session.Profile.HomeOf(player));
            var palette = _session.HomeData.Start(_session.Profile.HomeOf(player)).Palette;
            return (id, _session.HomeData.Plans[id], _session.HomeData.Palettes[palette]);
        };
    }

    /// <summary>The door of a home the player rents or bought from the board.</summary>
    private Street.Home? OwnMarketHome(WorldPos at)
    {
        foreach (var (key, c) in _session.Housing.Of(Me))
            if (!key.StartsWith(HomeOffers.StartPrefix, StringComparison.Ordinal) && (c.X - at.X) * (c.X - at.X) + (c.Y - at.Y) * (c.Y - at.Y) < 15 * 15)
                return new Street.Home(null, new TextKey("living.board.home"), null, c.X, c.Y);
        return null;
    }

    private (string Prompt, Action Do)? LivingAction(WorldPos at)
    {
        if (_sitting) return (T("living.sit.up"), () => Send(new StandCommand(Me)));
        var places = _session.PlaceCatalog;
        if (places.ShopAt(at.X, at.Y, CounterReach) is { } shop)
        {
            // the workshops also do the looks
            if (shop.Sub is "tuning" or "fietsenmaker") return (T("living.look.open"), () => Open(_lookPages));
            if (CounterPages.Serves(shop.Sub))
                return (T("living.counter.open"), () => OpenGoods(shop.Sub));
        }
        if (places.Sites.Nearest(SiteSet.Of(SiteKind.Eatery), at.X, at.Y, CounterReach) >= 0)
            return (T("living.eatery.order"), () => Send(new OrderDrinkCommand(Me)));
        if (_benches.Nearest(at.X, at.Y, BenchReach) is { } bench)
            return (T("living.sit.down"), () => Send(new SitCommand(Me, bench.X, bench.Y)));
        return null;
    }

    // what a shop sells besides goods, on the same shelf as the goods
    private void OpenGoods(string shop)
    {
        _counterPages.Shop = shop;
        _counter.Open(_counterPages.Build, _counterPages.Icon, _counterPages.Hear);
        _audio?.PlaySfx("shop_door_chime");
        Godot.Input.MouseMode = Godot.Input.MouseModeEnum.Visible;
    }

    /// <summary>Walking away is standing up.</summary>
    private void KeepSitting()
    {
        if (_sitting && _walkSpeed > 0.3) Send(new StandCommand(Me));
    }

    private void HandleLiving(IEvent happened)
    {
        switch (happened)
        {
            case SatDown s when s.Player == Me:
                _sitting = true;
                (_walkX, _walkY, _walkSpeed) = (s.X, s.Y, 0);
                break;
            case StoodUp s when s.Player == Me: _sitting = false; break;
            case HomeBonusGiven b when b.Player == Me: _hud?.SayText(string.Format(T("living.home.bonus"), b.Armor)); break;
            case EierbalEaten e when e.Player == Me: _hud?.SayText(string.Format(T("living.home.ate"), e.Health)); break;
            case DrinkServed d when d.Player == Me: _hud?.SayText(string.Format(T("living.eatery.served"), d.Cost, d.Heal)); break;
            case TractorHireEnded t when t.Player == Me: _hud?.Say("living.tractor.ended"); break;
            case Refused r when r.Player == Me && r.Why.Id.StartsWith("living.", StringComparison.Ordinal): _hud?.Say(r.Why.Id); break;
        }
    }
}
