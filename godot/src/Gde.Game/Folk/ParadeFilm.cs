using Gde.Game.Audio;
using Gde.Core;
using Gde.Folk;
using Godot;

namespace Gde.Game.Folk;

/// <summary>
/// The flight over a conquered area for the player who conquered it: over the stops and back behind him, with a line at
/// each. It holds nothing up in the world and can be skipped at any moment.
/// </summary>
public sealed partial class ParadeFilm(Func<TextKey, string> texts, Func<double, double, double> height) : CanvasLayer
{
    private const double PerStop = 5;

    private ParadeStarted? _film;
    private double _time;
    private int _said = -1;
    private Label _title = null!, _line = null!;

    public bool Playing => _film is not null;

    public override void _Ready()
    {
        Layer = 6;
        _title = Label(0.08f);
        _line = Label(0.82f);
        Visible = false;
    }

    private Label Label(float anchor)
    {
        var label = new Label
        {
            AnchorLeft = 0.1f, AnchorRight = 0.9f, AnchorTop = anchor, AnchorBottom = anchor, OffsetBottom = 80,
            HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart, ThemeTypeVariation = "WorldLabel",
        };
        AddChild(label);
        return label;
    }

    public void Start(ParadeStarted film)
    {
        (_film, _time, _said, Visible) = (film, 0, -1, true);
        _title.Text = $"{texts(film.Title)} · {texts(film.Name)}";
    }

    public void Stop() => (_film, Visible) = (null, false);

    public void Update(Camera3D camera, double originX, double originY, double delta)
    {
        if (_film is not { } film) return;
        _time += delta;
        var i = (int)(_time / PerStop);
        if (i >= film.Stops.Length)
        {
            Stop();
            return;
        }
        var stop = film.Stops[i];
        var k = _time / PerStop - i;
        var ground = height(stop.X, stop.Y);
        // a quarter turn round the stop, high enough to clear the roofs
        var a = i * 1.9 + k * 0.9;
        var reach = 40 + stop.Height;
        var eye = new Vector3((float)(stop.X + Math.Cos(a) * reach - originX), (float)(ground + Math.Max(22, stop.Height + 12)), (float)(stop.Y + Math.Sin(a) * reach - originY));
        camera.Position = eye;
        camera.LookAt(new Vector3((float)(stop.X - originX), (float)(ground + Math.Max(3, stop.Height * 0.5)), (float)(stop.Y - originY)));
        _line.Text = i < film.Lines.Length ? $"{texts(film.Speakers[i])}: {texts(film.Lines[i])}\n{texts(new TextKey("folk.parade.skip"))}" : texts(new TextKey("folk.parade.skip"));
        if (i < film.Lines.Length && i != _said) ShownText.Say(texts(film.Lines[_said = i]), SpeechClass.Story);
    }
}
