using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game.City;

/// <summary>
/// After an arrest (bigmoment.js "opgepakt"): the way to the station with what it costs, over everything else, so
/// no veil, achievement or milestone lies across it.
/// </summary>
public partial class ArrestScreen : CanvasLayer
{
    private const double Seconds = 3.5;

    private readonly Texts _texts = Texts.Load();
    private LoadingScreen? _screen;

    public bool Showing => IsInstanceValid(_screen);

    public override void _Ready() => Layer = 10;

    /// <summary>Of the report only the fine is shown: the first line of the receipt.</summary>
    public void Show(string small, string title, string line, IEnumerable<string> receipt)
    {
        _screen?.QueueFree();
        long.TryParse(string.Concat(receipt.FirstOrDefault("").Where(char.IsAsciiDigit)), out var fine);
        AddChild(_screen = new LoadingScreen(_texts, () => GetTree().Quit())
        {
            Trip = new(LoadKind.Police, Cost: fine), Runs = Seconds, Ends = true,
        });
        // its own layer counts, not the one of loading
        _screen.Layer = Layer;
        _screen.TreeExited += () => _screen = null;
    }
}
