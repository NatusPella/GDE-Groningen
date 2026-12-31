using Gde.Game.Ui;
using Gde.Core;
using Gde.Game.Characters;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Decor;

/// <summary>
/// People swimming in open water near by on warm, dry days, and one or two on the bank with their feet in it
/// (game/js/swimmers3d.js). They call out to who passes, and duck away from a boat. Pure picture, per player; nothing of
/// it is simulated or sent.
/// </summary>
public sealed partial class SwimmersView(
    Func<double, double, double?> water, Func<double, double, double> ground, Func<(double X, double Y)> origin,
    Func<(double X, double Y)> focus, IReadOnlyList<Gde.Vehicles.Vehicle> vehicles, Func<bool> swimWeather, Func<double> hour,
    Func<string, string> words, Camera3D camera) : Node3D
{
    private const int Most = 8, MostSitters = 2;
    private const double Scan = 90, Drop = 180, Depth = 1.35, Swim = 0.35, Around = 3, Greet = 11, Careful = 9, Fast = 4;
    private sealed class Person
    {
        public double X, Y, Level, Phase, Facing, Quiet, Until, Under;
        public int Seed;
        public bool Sits;
    }

    private readonly CharacterRenderer _people = CharacterRenderer.CreateStreet(Characters.StreetChannel.Swimmers);
    private readonly List<Person> _swimmers = [];
    private readonly Label3D[] _calls = new Label3D[Most + MostSitters];
    private readonly Random _random = new(1814);
    private double _wait, _time;

    public override void _Ready()
    {
        AddChild(_people);
        for (var i = 0; i < _calls.Length; i++)
            AddChild(_calls[i] = new Ui.WorldMarker(0.006f) { Font = Ui.UiTheme.Condensed, FontSize = 48, PixelSize = 0.006f, OutlineSize = 16, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, Visible = false });
    }

    public override void _Process(double delta)
    {
        _time += delta;
        if ((_wait -= delta) <= 0)
        {
            _wait = 1.5;
            Look();
        }
        var (ox, oy) = origin();
        var (fx, fy) = focus();
        _people.Begin();
        for (var i = 0; i < _calls.Length; i++) _calls[i].Visible = false;
        for (var i = 0; i < _swimmers.Count && i < _calls.Length; i++)
        {
            var s = _swimmers[i];
            var a = s.Phase + _time * Swim / Around;
            var at = s.Sits ? new WorldPos(s.X, s.Y, s.Level - 0.45)
                : new WorldPos(s.X + Math.Cos(a) * Around, s.Y + Math.Sin(a) * Around, s.Level - Depth + Math.Sin(_time * 2.4 + s.Phase) * 0.04);
            var near = Math.Sqrt((at.X - fx) * (at.X - fx) + (at.Y - fy) * (at.Y - fy));
            var boat = BoatAt(at.X, at.Y, near);
            // a boat right over them: under they go
            if (!s.Sits && boat is { Away: < 3 }) s.Under = 1.8;
            var dip = s.Under > 0 ? Math.Sin(Math.Min(1, (s.Under -= delta) / 1.8) * Math.PI) * 1.6 : 0;
            if ((s.Quiet -= delta) <= 0 && near < Greet)
            {
                var fast = boat is { Speed: > Fast } b && b.Away < Careful;
                s.Quiet = 15 + _random.NextDouble() * 10;
                if (_random.NextDouble() < (fast ? 0.8 : 0.4))
                {
                    s.Until = _time + 2.2;
                    _calls[i].Text = words(fast ? $"swimmers.careful.{_random.Next(3)}" : $"swimmers.hello.{_random.Next(5)}");
                }
            }
            var heading = s.Sits ? s.Facing : s.Until > _time ? Math.Atan2(fy - at.Y, fx - at.X) : a + Math.PI / 2;
            _people.Set(i, at with { Height = at.Height - dip }, heading, s.Sits || s.Until > _time ? 0 : Swim, s.Seed, AgeGroup.Adult,
                s.Sits ? CharacterAction.Sit : CharacterAction.Move);
            if (s.Until <= _time) continue;
            _calls[i].Visible = true;
            _calls[i].Position = new Vector3((float)(at.X - ox), (float)(s.Level + (s.Sits ? 1.2 : 0.9)), (float)(at.Y - oy));
        }
        _people.Hour = hour();
        _people.Draw(1, ox, oy, camera, delta);
    }

    // the boat nearest to them, with how fast it goes
    private (double Away, double Speed)? BoatAt(double x, double y, double viewer)
    {
        if (viewer > 40) return null;
        (double Away, double Speed)? best = null;
        foreach (var v in vehicles)
        {
            if (v.Spec.Family != Gde.Vehicles.VehicleFamily.Boat) continue;
            var away = Math.Sqrt((v.X - x) * (v.X - x) + (v.Y - y) * (v.Y - y));
            if (away < Careful && (best is null || away < best.Value.Away)) best = (away, Math.Abs(v.Speed));
        }
        return best;
    }

    private void Look()
    {
        var (fx, fy) = focus();
        if (!swimWeather()) { _swimmers.Clear(); return; }
        _swimmers.RemoveAll(s => Math.Abs(s.X - fx) > Drop || Math.Abs(s.Y - fy) > Drop);
        var sitters = _swimmers.Count(s => s.Sits);
        for (var attempt = 0; attempt < 24 && _swimmers.Count < Most + sitters; attempt++)
        {
            var angle = _random.NextDouble() * Math.Tau;
            var far = 25 + _random.NextDouble() * (Scan - 25); // never popping up right next to the viewer
            double x = fx + Math.Cos(angle) * far, y = fy + Math.Sin(angle) * far;
            if (_swimmers.Any(s => Math.Abs(s.X - x) < 8 && Math.Abs(s.Y - y) < 8)) continue;
            if (water(x, y) is { } level)
            {
                if (Open(x, y)) Add(x, y, level, false, 0);
            }
            else if (sitters < MostSitters && Edge(x, y) is { } edge)
            {
                sitters++;
                Add(x, y, ground(x, y), true, edge);
            }
        }
    }

    private void Add(double x, double y, double level, bool sits, double facing) =>
        _swimmers.Add(new Person { X = x, Y = y, Level = level, Sits = sits, Facing = facing, Phase = _random.NextDouble() * Math.Tau, Seed = _random.Next(1 << 20) });

    // the way to the water from a low bank right beside it
    private double? Edge(double x, double y)
    {
        for (var i = 0; i < 8; i++)
        {
            var angle = i * Math.PI / 4;
            if (water(x + Math.Cos(angle) * 0.8, y + Math.Sin(angle) * 0.8) is { } level && ground(x, y) - level is > -0.1 and < 0.9) return angle;
        }
        return null;
    }

    // room for the whole circle
    private bool Open(double x, double y)
    {
        for (var i = 0; i < 8; i++)
            if (water(x + Math.Cos(i * Math.PI / 4) * (Around + 1), y + Math.Sin(i * Math.PI / 4) * (Around + 1)) is null) return false;
        return true;
    }
}
