using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Activities;
using Gde.Atlas;
using Gde.Football;
using Gde.Game.Business;
using Gde.Game.Progress;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game;

/// <summary>
/// One menu per thing (DESIGN_SYSTEM): "Verder" with its picture, then its parts and what is yours, for football, the
/// farm and the businesses. Spelen and Bedrijven open the same one.
/// </summary>
public partial class Main
{
    private string _footballPart = "verder", _farmPart = "verder", _businessPart = "verder";
    private string? _footballer;

    private Control PartMenu(string chosen, Action<string> pick, IReadOnlyList<(string Id, string Icon, string Label, bool Dot)> parts, Func<Control> body)
    {
        var page = UiTheme.Column(21);
        page.AddChild(Menu.Kit.Head([.. parts.Select(p => (p.Icon, p.Label, p.Id == chosen, p.Dot, (Action)(() => pick(p.Id))))]));
        var content = body();
        content.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        page.AddChild(content);
        return page;
    }

    // the picture on the left, what there is to know in the column on the right
    private Control Carry(string photo, string icon, string heading, string line, Control[] facts, params Button[] buttons)
    {
        var card = UiKit.PhotoCard(Menu.Kit.Photo(photo), icon, heading, line, null, buttons);
        if (facts.Length == 0) return card;
        var row = UiKit.Columns(card, Menu.Kit.Detail(facts));
        row.GetChild<Control>(1).SizeFlagsHorizontal = Control.SizeFlags.ShrinkEnd;
        return row;
    }

    private static Control[] Level(int done, int of, string word) => [UiKit.Caption("chart-line-up", word), UiKit.Pips(done, of)];

    private Control FootballView(Action redraw)
    {
        var football = _session.Football;
        var career = football.Career(Me);
        string Club(string id) => Word("football.club." + id);
        void Pick(string part) { _footballPart = part; _footballer = null; redraw(); }
        if (career is null) return Begin(redraw);
        var parts = new List<(string, string, string, bool)>
        {
            ("verder", "play", Word("ui.i.carry_on"), false), ("elftal", "users-three", Word("ui.i.football.squad"), false),
            ("training", "person-simple-run", Word("ui.i.football.training"), false), ("stand", "trophy", Word("football.ui.tab.table"), false),
            ("aandelen", "coins", Word("football.ui.shares"), false),
        };
        if (career.Incoming is not null || career.Owned is not null && football.Owners(Me).Any())
            parts.Add(("ruil", "handshake", Word("ui.i.football.trade"), career.Incoming is not null));
        return PartMenu(_footballPart, Pick, parts, () => _footballPart switch
        {
            "elftal" => Squad(career, redraw),
            "training" => Training(career),
            "stand" => Rows(_careerPages, 1),
            "aandelen" => Rows(_careerPages, 4),
            "ruil" => Trade(career, redraw),
            _ => Fixture(career),
        });

        Control Crest(string? id)
        {
            var data = football.Data;
            return id is not null && data.Find(id) is { } club ? new Menu.ClubCrest(club, data.Division(club.Division)) : new Control();
        }

        Control Fixture(FootballCareer c)
        {
            var opponent = football.NextOpponent(Me);
            var buttons = new List<Button>();
            if (opponent is not null) buttons.Add(Menu.Kit.Main("play", Word("football.ui.simulate"), () => Choose(new SimulateFixture(Me))));
            // a village fixture has no start ring: go there with the map and kick off from here
            var venue = football.VenueFor(Me);
            if (venue is not null)
            {
                buttons.Add(Menu.Kit.Main("soccer-ball", Word("football.ui.kickoff"), () => { _hud!.SetMenu(false); Send(new StartActivity(Me, "voetbal", Option: 2)); }));
                buttons.Add(UiKit.Knob("map-pin", Word("football.ui.goal"), () => Choose(new SetWaypoint(Me, venue.Park.X, venue.Park.Y))));
            }
            buttons.Add(UiKit.Knob("eye", Word(_activities!.Watching ? "football.ui.watch_stop" : "football.ui.watch"),
                () => { _hud!.SetMenu(false); _activities!.Watch(); }));
            // offers of other clubs and sponsors stay with the diary of the career
            if (c.Offers.Count > 0 || c.Sponsors.Any(s => !s.Accepted && !s.Paid))
                buttons.Add(UiKit.Knob("envelope-simple", Word("ui.i.football.offers"), () => Open(_careerPages)));
            var facts = new List<Control>(Level(Math.Min(6, FootballCareerSystem.Rank(c)), 6, Word("ui.i.level")))
            {
                // the crests of the two sides
                Crest(c.Owned ?? c.Club), Crest(opponent),
                Menu.Kit.Fact("soccer-ball", Club(c.Owned ?? c.Club)), Menu.Kit.Fact("calendar-blank", Said("ui.i.football.round", c.Season, c.Round + 1)),
            };
            if (venue is not null) facts.Add(Menu.Kit.Fact("map-pin", Said("football.ui.venue", venue.Park.Place)));
            if (c.Owned is not null) facts.Add(Menu.Kit.Fact("coins", Said("ui.i.money", c.ClubCash)));
            if (c.InjuredDays > 0) facts.Add(Menu.Kit.Fact("first-aid-kit", Said("football.ui.injured", c.InjuredDays)));
            return Carry("../voetbal-stadion", "soccer-ball", opponent is null ? Club(c.Club) : Said("ui.i.football.against", Club(opponent)),
                c.Matches == 0 && venue is not null ? Said("football.ui.first", venue.Park.Place) : Word("ui.i.football.field"), [.. facts], [.. buttons]);
        }
    }

    // no career yet: who you are, then a tile per club
    private string _starter = "tessa";

    private Control Begin(Action redraw)
    {
        var page = UiTheme.Column(21);
        page.AddChild(Menu.Kit.Head([.. new[] { ("tessa", "Tessa"), ("tammo", "Tammo") }.Select(who =>
            ("users", who.Item2, _starter == who.Item1, false, (Action)(() => { _starter = who.Item1; redraw(); })))],
            Menu.Kit.Words(Word("ui.i.football.begin"), UiTheme.ButtonSize, true)));
        page.AddChild(Menu.Kit.Grid(4, _session.Football.Data.Division("talent").Select(club =>
        {
            var button = UiKit.Tile("soccer-ball", Word("football.club." + club.Id), () => Choose(new BeginFootballCareer(Me, _starter, club.Id)), textSize: UiTheme.TextSize);
            button.CustomMinimumSize = new Vector2(0, 189);
            return (Control)button;
        })));
        return page;
    }

    private Control Squad(FootballCareer career, Action redraw)
    {
        var football = _session.Football;
        var club = career.Owned ?? career.Club;
        var players = football.Squad(Me, club).ToList();
        var market = career.Owned is null ? [] : football.Market(Me).ToList();
        var chosen = players.Concat(market).FirstOrDefault(p => p.Id == _footballer) ?? players.FirstOrDefault();
        var cards = players.Concat(market).Select(p =>
        {
            var button = UiKit.Tile(market.Contains(p) ? "plus" : "users", p.Name, () => { _footballer = p.Id; redraw(); },
                p == chosen ? TileState.Current : TileState.Normal, Said("ui.i.football.rating", p.Rating), iconSize: 39, textSize: UiTheme.HelpSize);
            button.CustomMinimumSize = new Vector2(0, 165);
            return (Control)button;
        });
        var grid = Menu.Kit.Grid(4, cards);
        if (chosen is null) return grid;
        var parts = new List<Control>
        {
            UiTheme.Label(chosen.Name, UiTheme.ButtonSize, true), Menu.Kit.Fact("users", Word("football.role." + chosen.Role.ToString().ToLowerInvariant())),
            Menu.Kit.Fact("star", Said("ui.i.football.rating", chosen.Rating)), Menu.Kit.Fact("coins", Said("ui.i.money", chosen.Price)),
        };
        if (career.Owned is null)
            parts.Add(Small("crown-simple", Said("football.ui.buy", football.Data.Find(career.Club)!.Budget), new BuyFootballClub(Me)));
        else if (market.Contains(chosen))
        {
            parts.Add(Menu.Kit.Main("plus", Word("football.ui.sign"), () => Choose(new SignFootballer(Me, chosen.Id)), chosen.Price <= career.ClubCash));
            if (!career.Scouted.Contains(chosen.Id)) parts.Add(Small("binoculars", Said("football.ui.scout", FootballCareerSystem.ScoutCost), new ScoutFootballer(Me, chosen.Id)));
            else parts.Add(Menu.Kit.Fact("binoculars", Said("ui.i.football.ceiling", football.Ceiling(Me, chosen))));
        }
        else
        {
            if (career.Contracts.TryGetValue(chosen.Id, out var seasons))
                parts.Add(Small("note-pencil", Said("football.ui.renew", FootballCareerSystem.SalaryOf(chosen)), new RenewFootballer(Me, chosen.Id),
                    seasons < FootballCareerSystem.ContractMax && FootballCareerSystem.SalaryOf(chosen) <= career.ClubCash));
            parts.Add(Menu.Kit.Danger("minus", Word("football.ui.sell"), () => Choose(new SellFootballer(Me, chosen.Id))));
        }
        return UiKit.Columns(grid, Menu.Kit.Detail([.. parts]), Menu.Kit.DetailWidth);
    }

    private Control Training(FootballCareer career)
    {
        var cards = Enumerable.Range(0, 5).Select(i =>
        {
            var button = UiKit.Tile("person-simple-run", Word("football.ui.attribute." + i), () => Choose(new TrainFootball(Me, i)),
                career.TrainedToday || career.InjuredDays > 0 ? TileState.Locked : TileState.Normal, Math.Floor(career.Attributes[i]).ToString("0"),
                textSize: UiTheme.TextSize);
            button.CustomMinimumSize = new Vector2(0, 270);
            return (Control)button;
        });
        return Menu.Kit.Grid(5, cards);
    }

    // a bid that came in, and the players of the own club that can go to another player
    private Control Trade(FootballCareer career, Action redraw)
    {
        var football = _session.Football;
        string Club(string id) => Word("football.club." + id);
        var column = UiTheme.Column(21);
        if (career.Incoming is { } bid)
        {
            var from = _session.Simulation.Find(new PlayerId(bid.From))?.Name ?? "";
            var row = UiTheme.Row(33);
            var words = UiTheme.Column(12);
            words.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            words.AddChild(UiKit.Caption("envelope-simple", Said("ui.i.football.bid_from", from)));
            words.AddChild(UiTheme.Label(bid.Name, UiTheme.HeadingSize, true));
            words.AddChild(Menu.Kit.Fact("coins", Said("ui.i.money", bid.Price)));
            words.AddChild(Menu.Kit.Fact("bank", Said("football.ui.cash", career.ClubCash)));
            row.AddChild(words);
            var answer = UiTheme.Column(18);
            answer.Alignment = BoxContainer.AlignmentMode.Center;
            var can = bid.Price <= career.ClubCash;
            answer.AddChild(Menu.Kit.Main("check", Word("football.ui.accept"), () => Choose(new AnswerClubTrade(Me, true, bid.From, bid.Id, bid.Price)), can));
            answer.AddChild(Menu.Kit.Danger("x", Word("football.ui.trade_decline"), () => Choose(new AnswerClubTrade(Me, false, bid.From, bid.Id, bid.Price))));
            if (!can) answer.AddChild(Menu.Kit.Fact("warning", Word("ui.i.football.short"), UiTheme.HelpSize));
            row.AddChild(answer);
            column.AddChild(Menu.Kit.Card(UiTheme.Selected, row));
        }
        var others = football.Owners(Me).ToList();
        if (career.Owned is not { } owned || others.Count == 0) return column;
        var players = football.Squad(Me, owned).ToList();
        var chosen = players.FirstOrDefault(p => p.Id == _footballer) ?? players.FirstOrDefault();
        column.AddChild(UiKit.Caption("handshake", Word("ui.i.football.offer")));
        var list = Menu.Kit.Grid(4, players.Select(p =>
        {
            var button = UiKit.Tile("users", p.Name, () => { _footballer = p.Id; redraw(); }, p == chosen ? TileState.Current : TileState.Normal,
                Said("ui.i.money", p.Price), iconSize: 39, textSize: UiTheme.HelpSize);
            button.CustomMinimumSize = new Vector2(0, 150);
            return (Control)button;
        }));
        if (chosen is null) return column;
        var offers = others.Select(o => (Control)Small("arrow-right", Club(o.Item2), new OfferClubTrade(Me, o.Item1, chosen.Id, chosen.Price)));
        var side = UiKit.Columns(list, Menu.Kit.Detail([UiTheme.Label(chosen.Name, UiTheme.ButtonSize, true), .. offers]), Menu.Kit.DetailWidth);
        side.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        column.AddChild(side);
        return column;
    }

    private Control FarmView(Action redraw)
    {
        WhereYouStand();
        _farmPages.Me = Me;
        var farm = _session.Economy.Farm;
        var menu = Framed(p => { _farmPart = p; redraw(); }, PartMenu(_farmPart, p => { _farmPart = p; redraw(); },
        [
            ("verder", "play", Word("ui.i.carry_on"), false), ("velden", "plant", Word("businessui.farm.tab.fields"), false),
            ("machines", "tractor", Word("businessui.farm.tab.machines"), false), ("vee", "cow", Word("businessui.farm.tab.herds"), false),
            ("land", "map-trifold", Word("businessui.farm.tab.land"), false), ("beheer", "handshake", Word("businessui.care.tab"), false), ("kas", "chart-line-up", Word("ledger.title"), false),
        ], () => _farmPart switch
        {
            "velden" => WithMap(Rows(_farmPages, 0)),
            "machines" => Rows(_farmPages, 1),
            "vee" => Rows(_farmPages, 2),
            "land" => WithMap(Rows(_farmPages, 3)),
            "beheer" => Rows(_farmPages, 4),
            "kas" => LedgerView(redraw),
            _ => Verder(),
        }));
        // the farm has a face of its own: a straw yellow band with its stamp (ctxidentiteit.js)
        var stamped = UiTheme.Column(8);
        var band = new PanelContainer();
        band.AddThemeStyleboxOverride("panel", new StyleBoxFlat { BgColor = UiTheme.Yellow, ContentMarginLeft = 14, ContentMarginTop = 4, ContentMarginBottom = 4 });
        band.AddChild(UiTheme.Label(Word("businessui.farm.stamp"), UiTheme.ButtonSize, true));
        stamped.AddChild(band);
        menu.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        stamped.AddChild(menu);
        return stamped;

        Control Verder()
        {
            var field = _session.Economy.Catalog.Farm.StartField;
            var phase = farm.Phase(Me, field.Id, _session.Simulation.TickCount).ToString().ToLowerInvariant();
            var facts = new List<Control>();
            if (farm.ShedKg(Me) is > 0 and var kg) facts.Add(Menu.Kit.Fact("package", Said("ui.i.farm.shed", kg)));
            facts.Add(Menu.Kit.Fact("coins", Said("businessui.land.lease_total", _session.Economy.Property.LeasePerDay(Me))));
            return Carry("luchtfoto", "tractor", Word($"businessui.farm.phase.{phase}"), Word("ui.i.farm.line"), [.. facts],
                Menu.Kit.Main("plant", Word("businessui.farm.tab.fields"), () => { _farmPart = "velden"; redraw(); }));
        }
    }

    // the four figures and what to do now above a land or business screen; a chore opens the part where it is done
    private Control Framed(Action<string> pick, Control body)
    {
        var page = UiTheme.Column(12);
        page.AddChild(Business.EstateFrame.Of(_session.Economy, _session.Business, Me, _session.Simulation.TickCount,
            (key, args) => args.Length == 0 ? Word(key) : Said(key, args), part =>
            {
                if (part is "velden" or "vee") { _farmPart = part; pick(part); }
                else { _businessPart = part; pick(part); }
            }));
        body.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        page.AddChild(body);
        return page;
    }

    private Control WithMap(Control rows)
    {
        var fields = Business.FieldMap.Of(_session.Economy, Me, _session.Simulation.TickCount, _session.HoldingSpot, _farmPages.Parcel);
        if (fields.Count == 0) return rows;
        rows.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        var side = UiTheme.Row(16);
        side.AddChild(rows);
        side.AddChild(new Business.FieldMap(fields, Word) { SizeFlagsVertical = Control.SizeFlags.ShrinkBegin });
        return side;
    }

    private Control BusinessView(int[]? only, Action redraw)
    {
        WhereYouStand();
        _businessPages.Me = Me;
        var business = _session.Business;
        var horeca = only?.Contains(2) == true;
        var overview = only is null || only.Contains(3);
        var parts = new List<(string, string, string, bool)> { ("verder", "play", Word("ui.i.carry_on"), false) };
        if (horeca) parts.AddRange([("2", "truck", Word("businessui.tab.wagon"), false), ("1", "hamburger", Word("businessui.tab.bars"), false)]);
        else parts.Add(("0", "buildings", Word("businessui.tab.buildings"), false));
        if (overview) parts.AddRange([("3", "bank", Word("businessui.tab.loan"), false), ("kas", "chart-line-up", Word("ledger.title"), false),
            ("keten", "factory", Word("ui.i.chains"), false)]);
        var chosen = parts.Any(p => p.Item1 == _businessPart) ? _businessPart : "verder";
        var menu = PartMenu(chosen, p => { _businessPart = p; redraw(); }, parts, () => chosen switch
        {
            "kas" => LedgerView(redraw),
            "keten" => SupplyView(redraw),
            "verder" => Verder(),
            _ => Rows(_businessPages, int.Parse(chosen)),
        });
        // the same four figures as above the farm screens; the food trade has its own facts
        return horeca ? menu : Framed(p => { _businessPart = p; redraw(); }, menu);

        Control Verder()
        {
            var facts = new List<Control>();
            Button main;
            string heading, line, photo;
            if (horeca)
            {
                var mine = business.Wagons.Of(Me);
                if (mine?.Own is not null) facts.AddRange(Level(mine.Rank, SnackWagonSystem.MaxRank, Word("ui.i.level")));
                facts.Add(Menu.Kit.Fact("hamburger", Said("ui.i.horeca.bars", business.Chain.Owned(Me).Count)));
                facts.Add(Menu.Kit.Fact("coins", Said("ui.i.per_minute", Math.Round(business.Chain.IncomePerMinute(Me)))));
                (heading, line, photo) = (Word("ui.i.horeca.title"), Word("ui.i.horeca.line"), "kermis");
                main = Menu.Kit.Main("truck", Word("businessui.tab.wagon"), () => { _businessPart = "2"; redraw(); });
            }
            else
            {
                facts.Add(Menu.Kit.Fact("buildings", Said("ui.i.buildings", business.Premises.Owned(Me).Count)));
                if (business.Daily.LastReport(Me) is { } report) facts.Add(Menu.Kit.Fact("coins", Said("ui.i.per_day", report.Net)));
                facts.Add(Menu.Kit.Fact("star", Said("ui.i.reputation", Word(business.Reputation.Tier(Me).Id))));
                (heading, line, photo) = (Word(overview ? "businessui.title" : "businessui.tab.buildings"), Word("ui.i.business.line"), "vismarkt");
                main = Menu.Kit.Main("buildings", Word("businessui.tab.buildings"), () => { _businessPart = "0"; redraw(); });
            }
            return Carry(photo, horeca ? "hamburger" : "buildings", heading, line, [.. facts], main);
        }
    }
}
