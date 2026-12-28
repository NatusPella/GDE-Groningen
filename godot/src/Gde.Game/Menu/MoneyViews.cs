using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Gde.Game.Story;
using Gde.Game.Ui;
using Gde.Places;
using Gde.Progress;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>Kasboek, productieketens, Te doen and the failed mission, drawn as screens of the design.</summary>
public partial class Main
{
    private int _ledgerTab;
    private SupplyDef _chain = SupplyChain.All[0];

    private string Said(string key, params object[] args) => string.Format(System.Globalization.CultureInfo.GetCultureInfo("nl-NL"), Word(key), args);

    private Control LedgerView(Action redraw)
    {
        var page = UiTheme.Column(21);
        page.AddChild(Menu.Kit.Head([
            ("coins", Word("ledger.tab.recent"), _ledgerTab == 0, false, () => { _ledgerTab = 0; redraw(); }),
            ("chart-bar", Word("ledger.tab.categories"), _ledgerTab == 1, false, () => { _ledgerTab = 1; redraw(); }),
        ]));
        var ledger = _session.Ledger;
        if (_ledgerTab == 1)
        {
            var lines = ledger.Totals(Me);
            if (lines.Count == 0) page.AddChild(Empty("coins", Word("ledger.none")));
            else page.AddChild(Menu.Kit.Grid(4, lines.Select(l => (Control)Menu.Kit.Card(UiTheme.Paper,
                Menu.Kit.Words(Word($"ledger.cat.{l.Category}"), UiTheme.TileSize, true),
                Menu.Kit.Fact("arrow-down", Said("ui.i.money", l.In)), Menu.Kit.Fact("arrow-up", Said("ui.i.money", l.Out))))));
            return page;
        }
        var money = _session.Economy.Wallet.Balance(Me);
        var day = ledger.Recent(Me, _session.Clock.Nights, 1);
        var week = ledger.Recent(Me, _session.Clock.Nights, LedgerSystem.Week);
        Control Sum(string icon, string heading, long value, long? minus = null)
        {
            var parts = new List<Control> { UiKit.Caption(icon, heading), UiTheme.Label(Said("ui.i.money", value), UiTheme.HeadingSize, true) };
            if (minus is { } spent) parts.Add(Menu.Kit.Fact("arrow-up", Said("ui.i.money", spent)));
            var card = Menu.Kit.Card(UiTheme.Paper, [.. parts]);
            return card;
        }
        var sums = UiTheme.Row(18);
        sums.AddChild(Sum("coins", Word("ui.i.ledger.balance"), money));
        sums.AddChild(Sum("calendar-blank", Word("ui.i.ledger.today"), day.In, day.Out));
        sums.AddChild(Sum("chart-line-up", Word("ui.i.ledger.week"), week.In, week.Out));
        page.AddChild(sums);
        if (GoalCard(money) is { } card) page.AddChild(card);
        return page;
    }

    private Control? GoalCard(long money)
    {
        if (_session.SavingsGoalOf(Me) is not { } goal) return null;
        var row = UiTheme.Row(33);
        row.AddChild(Menu.Kit.Ringed(goal.Share(money), 96, "coins"));
        var words = UiTheme.Column(6);
        words.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        words.AddChild(UiKit.Caption("flag", Word("savings.title")));
        words.AddChild(UiTheme.Label(Said("savings.line", Word(goal.Name.Id), goal.Price, goal.Missing(money)), UiTheme.TextSize));
        row.AddChild(words);
        return Menu.Kit.Card(UiTheme.Paper, row);
    }

    // the unlock of each act as a card: bought, for sale or still to come, under what to save for
    private Control PerkView()
    {
        var page = UiTheme.Column(18);
        var perks = _session.Perks;
        var money = _session.Economy.Wallet.Balance(Me);
        if (GoalCard(money) is { } goal) page.AddChild(goal);
        var cards = ActPerkSystem.All.Select(perk =>
        {
            var owned = perks.Has(Me, perk.Id);
            var open = perks.Act(Me) >= perk.Act;
            var head = Said("perk.act", perk.Act) + " \u00b7 " + (owned ? Word("perk.owned") : Said("perk.price", perk.Price));
            var parts = new List<Control>
            {
                UiKit.Caption(owned ? "check" : open ? "coins" : "clock", head),
                Menu.Kit.Words(Word(perk.Name.Id), UiTheme.TileSize, true),
                Menu.Kit.Words(Word(perk.Effect.Id), UiTheme.HelpSize),
            };
            // no button that cannot be pressed: the card says what is still missing
            if (!owned && open)
                parts.Add(money >= perk.Price
                    ? Small("coins", Said("perk.buy", perk.Price), new BuyActPerkCommand(Me, perk.Id))
                    : Menu.Kit.Fact("coins", Said("perk.short", perk.Price - money), UiTheme.HelpSize));
            var card = Menu.Kit.Card(owned ? UiTheme.Selected : UiTheme.Paper, [.. parts]);
            return (Control)card;
        });
        page.AddChild(Menu.Kit.Grid(3, cards));
        return page;
    }

    private Control SupplyView(Action redraw)
    {
        var page = UiTheme.Column(18);
        var supply = _session.Supply;
        page.AddChild(Menu.Kit.Head([.. SupplyChain.All.Select(def =>
            ("factory", Word(def.Name.Id), def == _chain, false, (Action)(() => { _chain = def; redraw(); })))]));
        var chain = supply.Of(Me, _chain);
        var distance = supply.Distances(Me, chain);
        // the links as stops along a line, what is in stock as a ring
        var line = UiTheme.Row(12);
        line.Alignment = BoxContainer.AlignmentMode.Center;
        for (var i = 0; i < _chain.Links.Length; i++)
        {
            var link = _chain.Links[i];
            if (i > 0) line.AddChild(UiKit.Picture("arrow-right", 39, UiTheme.Ink));
            var stop = UiTheme.Column(9);
            stop.CustomMinimumSize = new Vector2(210, 0);
            var ring = Menu.Kit.Ringed(chain.Stock[i] / link.Cap, 120, chain.Buildings[i] != 0 ? "buildings" : link.Ownable ? "plus" : "package");
            ring.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
            stop.AddChild(ring);
            foreach (var (text, size) in new[] { (Word(link.Name.Id), UiTheme.TileSize), (Said("ui.i.supply.stock", Math.Floor(chain.Stock[i]), link.Cap), UiTheme.HelpSize) })
            {
                var label = Menu.Kit.Words(text, size, size == UiTheme.TileSize);
                label.HorizontalAlignment = HorizontalAlignment.Center;
                stop.AddChild(label);
            }
            line.AddChild(stop);
        }
        page.AddChild(line);
        if (chain.Last is { } last && SupplyChain.Weakest(_chain, chain.Stock, last) is var (at, why))
            page.AddChild(Menu.Kit.Fact("warning", Said($"supply.weak.{why}", Word(_chain.Links[at].Name.Id))));

        var cards = new List<Control>();
        for (var i = 0; i < _chain.Links.Length; i++)
        {
            var link = _chain.Links[i];
            var parts = new List<Control>();
            if (link.Ownable)
            {
                if (_session.Business.Premises.Find(Me, chain.Buildings[i]) is { } own)
                {
                    parts.Add(Menu.Kit.Fact("buildings", own.Town));
                    parts.Add(Small("x-circle", Word("supply.unbind"), new BindSupplyLinkCommand(Me, _chain.Id, link.Id, 0)));
                }
                else
                    foreach (var p in _session.Business.Premises.Owned(Me).Where(p => link.Fits.Contains(p.Type)).Take(2))
                        parts.Add(Small("plus", p.Town, new BindSupplyLinkCommand(Me, _chain.Id, link.Id, p.Id)));
            }
            if (i < _chain.Links.Length - 1 && (distance[i] > 0 || chain.Trucks[i] > 0))
            {
                parts.Add(Menu.Kit.Fact("truck", Said("ui.i.supply.trucks", chain.Trucks[i])));
                var pair = UiTheme.Row(12);
                pair.AddChild(Small("plus", Word("supply.hire"), new SupplyTruckCommand(Me, _chain.Id, link.Id, true), chain.Trucks[i] < SupplyChain.MaxTrucks));
                pair.AddChild(Small("minus", Word("supply.fire"), new SupplyTruckCommand(Me, _chain.Id, link.Id, false), chain.Trucks[i] > 0));
                parts.Add(pair);
            }
            if (parts.Count > 0) cards.Add(Menu.Kit.Card(UiTheme.Paper, [UiKit.Caption("factory", Word(link.Name.Id)), .. parts]));
        }
        page.AddChild(Menu.Kit.Grid(3, cards));
        return page;
    }

    private Button Small(string icon, string text, ICommand command, bool enabled = true)
    {
        var button = UiKit.Knob(icon, text, () => Choose(command));
        button.Disabled = !enabled;
        return button;
    }

    private static Control Empty(string icon, string text)
    {
        var column = UiTheme.Column(18);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        column.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        column.AddChild(UiKit.Picture(icon, 135, UiTheme.SoftInk));
        var label = Menu.Kit.Words(text);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(label);
        return column;
    }

    // the story first, then what is close by and not done yet
    private Control TodoView()
    {
        var page = UiTheme.Column(18);
        var step = _session.Story.CurrentStep(Me);
        page.AddChild(UiKit.Caption("book-open", Word("progressui.todo.story")));
        page.AddChild(UiKit.RowButton("flag", step is null ? Word("story.ui.end") : Word(step.Title), "",
            () => _hud!.OpenMenu("spelen", "verhaal"), TileState.Current));
        page.AddChild(UiKit.Caption("map-pin", Word("progressui.todo.near")));
        var rows = JobTiles(_ => true).OrderBy(t => t.Far).Take(4).Select(t => (Control)UiKit.RowButton(
            t.Tile.Known ? t.Tile.Icon : "question", t.Tile.Known ? t.Tile.Name : Word("ui.tile.unknown"), Far(t.Far),
            () => Mark(t.Job.Spot[0], t.Job.Spot[1]), t.Tile.Known ? TileState.Normal : TileState.Unknown));
        page.AddChild(Menu.Kit.Grid(2, rows));
        var at = _session.Simulation.Find(Me)?.Position ?? default;
        if (_session.PlaceCatalog.AreaAt(AreaLevel.Neighbourhood, at.X, at.Y) is { } area && _session.Exploration.TasksOf(area.Id) is { Count: > 0 } tasks)
        {
            var row = UiTheme.Row(21);
            row.AddChild(Menu.Kit.Ringed((double)_session.Exploration.DoneIn(Me, area.Id) / tasks.Count, 72, "compass"));
            row.AddChild(Menu.Kit.Words(Said("progressui.areas.line", Word(area.Name.Id), _session.Exploration.DoneIn(Me, area.Id), tasks.Count)));
            page.AddChild(row);
        }
        return page;
    }

    // a mission that failed: a picture, why, and one yellow "Opnieuw"
    private Control FailView(FailPages fail)
    {
        var content = _session.StoryContent;
        var title = content.IndexOf(fail.Step) is var i && i >= 0 ? Word(content.Steps[i].Title) : Word("story.ui.failed");
        var buttons = new List<Button>
        {
            Menu.Kit.Main("arrow-clockwise", Word("ui.i.fail.retry"), () => RetryStep(fail.Step, false)),
            UiKit.Knob("lightbulb", Word("ui.i.fail.help"), () => RetryStep(fail.Step, true)),
        };
        if (_session.Story.CanSkip(Me))
            buttons.Add(UiKit.Knob("fast-forward", Word("ui.tile.skip"), () => { Choose(new SkipStoryStep(Me)); _sheet?.Close(); }));
        buttons.Add(UiKit.Knob("clock", Word("story.ui.later"), () => _sheet?.Close()));
        var card = UiKit.PhotoCard(Menu.Kit.Photo("achtervolging"), "x-circle", title,
            fail.Reason is { } reason ? Word(reason.Id) : "", null, [.. buttons]);
        card.CustomMinimumSize = new Vector2(0, 660);
        return card;
    }
}
