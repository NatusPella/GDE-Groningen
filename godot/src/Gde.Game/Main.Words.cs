using Gde.Game.Business;
using Gde.Game.Ui;
using Gde.Game.Ui.Shops;
using Gde.Ui;
using Godot;

namespace Gde.Game;

/// <summary>
/// Measuring a screen against the UI rules, also without a window: --open=words:name@seconds prints the words, the
/// yellow buttons and the percent signs of the screen on top; press:text@seconds presses the button with that word.
/// </summary>
public partial class Main
{
    // the screen on top goes first
    private static readonly Type[] Screens =
    [
        typeof(LoadingScreen), typeof(Wardrobe.CreatorScreen), typeof(NewGameScreen), typeof(SheetScreen), typeof(ShopScreen), typeof(PauseSheet),
        typeof(PauseMenu), typeof(SaveScreen), typeof(TitleScreen),
    ];

    private static bool Shown(Node node) => node switch
    {
        CanvasItem item => item.IsVisibleInTree(),
        CanvasLayer layer => layer.Visible,
        _ => true,
    };

    private static IEnumerable<Node> Tree(Node from)
    {
        if (from.IsQueuedForDeletion() || !Shown(from)) yield break;
        yield return from;
        foreach (var child in from.GetChildren())
        foreach (var node in Tree(child))
            yield return node;
    }

    private static string TextOf(Node node) => node switch
    {
        Label label => label.Text,
        Button button => button.Text,
        LineEdit { Text: "" } edit => edit.PlaceholderText,
        _ => "",
    };

    private void CountWords(string name)
    {
        var all = Tree(GetTree().Root).ToList();
        var screen = Screens.Select(type => all.FirstOrDefault(type.IsInstanceOfType)).FirstOrDefault(n => n is not null);
        if (screen is null)
        {
            GD.Print($"words {name}: no screen");
            return;
        }
        var nodes = Tree(screen).ToList();
        var texts = nodes.Where(n => !n.IsInGroup(UiTheme.KeyGroup)).Select(TextOf).Where(t => t.Length > 0).ToList();
        var yellow = nodes.Count(n => n is Button { Disabled: false } b && b.GetThemeStylebox("normal") is StyleBoxFlat box && box.BgColor == UiTheme.Yellow);
        GD.Print($"words {name} ({screen.GetType().Name}): {texts.Sum(UiRules.Words)} words, {yellow} yellow, " +
            $"{texts.Sum(t => t.Count(c => c == '%'))} percent | {string.Join(" / ", texts)}");
    }

    private void Press(string word)
    {
        var button = Tree(GetTree().Root).OfType<BaseButton>().FirstOrDefault(b => Tree(b).Any(n => TextOf(n).Contains(word, StringComparison.OrdinalIgnoreCase)));
        if (button is null) GD.PushWarning($"press: no button with {word}");
        else button.EmitSignal(BaseButton.SignalName.Pressed);
    }
}
