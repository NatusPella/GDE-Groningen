using Gde.Core;
using Gde.Game.Characters;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Decor;

/// <summary>
/// People swimming in open water near by on warm, dry days (game/js/swimmers3d.js): only their head and shoulders show.
/// Pure picture, per player; nothing of it is simulated or sent.
/// </summary>
public sealed partial class SwimmersView(
    Func<double, double, double?> water, Func<(double X, double Y)> origin, Func<(double X, double Y)> focus,
    Func<bool> swimWeather, Func<double> hour, Camera3D camera) : Node3D
{
    private const int Most = 8;
    private const double Scan = 90, Drop = 180, Depth = 1.35, Swim = 0.35, Around = 3;
    private readonly CharacterRenderer _people = CharacterRenderer.Create();
    private readonly List<(double X, double Y, double Level, double Phase, int Seed)> _swimmers = [];
    private readonly Random _random = new(1814);
    private double _wait, _time;

    public override void _Ready() => AddChild(_people);

    public override void _Process(double delta)
    {
        _time += delta;
        if ((_wait -= delta) <= 0)
        {
            _wait = 1.5;
            Look();
        }
        var (ox, oy) = origin();
        _people.Begin();
        for (var i = 0; i < _swimmers.Count; i++)
        {
            var s = _swimmers[i];
            // a small circle of slow strokes
            var a = s.Phase + _time * Swim / Around;
            var at = new WorldPos(s.X + Math.Cos(a) * Around, s.Y + Math.Sin(a) * Around, s.Level - Depth + Math.Sin(_time * 2.4 + s.Phase) * 0.04);
            _people.Set(i, at, a + Math.PI / 2, Swim, s.Seed, AgeGroup.Adult, CharacterAction.Move);
        }
        _people.Hour = hour();
        _people.Draw(1, ox, oy, camera, delta);
    }

    private void Look()
    {
        var (fx, fy) = focus();
        if (!swimWeather()) { _swimmers.Clear(); return; }
        _swimmers.RemoveAll(s => Math.Abs(s.X - fx) > Drop || Math.Abs(s.Y - fy) > Drop);
        for (var attempt = 0; attempt < 12 && _swimmers.Count < Most; attempt++)
        {
            var angle = _random.NextDouble() * Math.Tau;
            var far = 25 + _random.NextDouble() * (Scan - 25); // never popping up right next to the viewer
            double x = fx + Math.Cos(angle) * far, y = fy + Math.Sin(angle) * far;
            if (water(x, y) is not { } level || !Open(x, y) || _swimmers.Any(s => Math.Abs(s.X - x) < 8 && Math.Abs(s.Y - y) < 8)) continue;
            _swimmers.Add((x, y, level, _random.NextDouble() * Math.Tau, _random.Next(1 << 20)));
        }
    }

    // room for the whole circle
    private bool Open(double x, double y)
    {
        for (var i = 0; i < 8; i++)
            if (water(x + Math.Cos(i * Math.PI / 4) * (Around + 1), y + Math.Sin(i * Math.PI / 4) * (Around + 1)) is null) return false;
        return true;
    }
}
