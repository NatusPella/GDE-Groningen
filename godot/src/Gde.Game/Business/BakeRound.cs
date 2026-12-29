using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Business;

/// <summary>
/// The baking round at your own wagon (game/js/snackbakronde.js): five beats, press on each of them. The closer, the
/// more the coming day takes in. Local screen; only the score goes to the simulation.
/// </summary>
public sealed partial class BakeRound : CanvasLayer
{
    private const int Beats = 5;
    private const double Beat = 0.7;

    private readonly Label _label = new() { HorizontalAlignment = HorizontalAlignment.Center };
    private readonly double[] _off = new double[Beats];
    private double _time;
    private int _next;

    public Func<int, int, string> Line { get; set; } = (beat, of) => $"{beat}/{of}";
    public event Action<int>? Finished;

    public override void _Ready()
    {
        Layer = 9;
        ProcessMode = ProcessModeEnum.Always;
        UiTheme.SetSize(_label, 44);
        _label.AddThemeFontOverride("font", UiTheme.Condensed);
        var plate = UiTheme.Card(_label);
        var sheet = UiTheme.Sheet(UiTheme.Paper, 6);
        (sheet.ContentMarginLeft, sheet.ContentMarginRight) = (27, 27);
        UiTheme.Panel(plate, sheet);
        plate.Theme = UiTheme.Theme;
        AddChild(plate);
        // above the figure and clear of the messages low in the middle
        (plate.AnchorLeft, plate.AnchorRight, plate.AnchorTop, plate.AnchorBottom) = (0.5f, 0.5f, 0.28f, 0.28f);
        plate.GrowHorizontal = plate.GrowVertical = Control.GrowDirection.Both;
        Visible = false;
        SetProcess(false);
    }

    public void Start()
    {
        (_time, _next) = (0, 0);
        Array.Fill(_off, double.PositiveInfinity);
        Visible = true;
        SetProcess(true);
    }

    /// <summary>Points for one press this far off its beat (in seconds).</summary>
    public static double Points(double off) => Math.Abs(off) switch { <= 0.09 => 1, <= 0.22 => 0.6, <= 0.42 => 0.3, _ => 0 };

    public override void _Process(double delta)
    {
        _time += delta;
        var beat = (int)Math.Round(_time / Beat);
        var near = Math.Abs(_time - beat * Beat) < 0.1 && beat is >= 1 and <= Beats;
        _label.Text = Line(Math.Clamp(beat, 1, Beats), Beats) + (near ? "  ●" : "  ○");
        if (_time < (Beats + 1) * Beat) return;
        Visible = false;
        SetProcess(false);
        Finished?.Invoke((int)Math.Round(_off.Sum(Points) / Beats * 100));
    }

    public override void _Input(InputEvent happened)
    {
        if (!Visible || _next >= Beats || !happened.IsPressed() || happened.IsEcho() || happened is not (InputEventKey or InputEventJoypadButton)) return;
        // each press counts for the beat closest to it that has none yet
        var beat = Math.Clamp((int)Math.Round(_time / Beat) - 1, _next, Beats - 1);
        _off[beat] = _time - (beat + 1) * Beat;
        _next = beat + 1;
        GetViewport().SetInputAsHandled();
    }
}
