using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Business;

/// <summary>
/// The fixed head of the land and business screens (game/js/bezitframe.js): money, value, a day's takings and what asks
/// for attention, with under it what to do now.
/// </summary>
public static class EstateFrame
{
    public static Control Of(EconomyModule economy, BusinessModule business, PlayerId me, long tick, Func<string, object[], string> said, Action<string> go)
    {
        var chores = EstateChores.Of(economy, business, me, tick);
        var values = EstateChores.Values(economy, business, me, chores.Count);
        var frame = UiTheme.Column(8);
        var head = UiTheme.Row(28);
        head.AddChild(Menu.Kit.Fact("coins", said("businessui.frame.money", [values.Money])));
        if (!values.Empty)
        {
            head.AddChild(Menu.Kit.Fact("buildings", said("businessui.frame.value", [values.Value])));
            head.AddChild(Menu.Kit.Fact("clock", said("businessui.frame.day", [values.PerDay])));
            head.AddChild(Menu.Kit.Fact("bell", said("businessui.frame.attention", [values.Attention])));
        }
        // a fact wraps its text, so without a share of the row it is one letter wide
        foreach (var fact in head.GetChildren().OfType<Control>()) fact.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        frame.AddChild(head);
        if (chores.Count == 0) return frame;
        var strip = UiTheme.Row(10);
        strip.AddChild(UiTheme.Label(said("businessui.chore.title", []), UiTheme.HelpSize, true));
        foreach (var chore in chores.Take(EstateChores.Shown))
        {
            var button = new Button
            {
                Text = said("businessui.chore.urgency." + (int)chore.Urgency, []) + ": " + said(chore.Key, [chore.Count]),
                Icon = Icons.Get(chore.Urgency == ChoreUrgency.Now ? "bell" : "clock", 24),
            };
            button.Pressed += () => go(chore.Part);
            strip.AddChild(button);
        }
        if (chores.Count > EstateChores.Shown)
            strip.AddChild(UiTheme.Label(said("businessui.chore.more", [chores.Count - EstateChores.Shown]), UiTheme.HelpSize));
        frame.AddChild(strip);
        return frame;
    }
}
