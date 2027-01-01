using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;
using Surface = Gde.Vehicles.Surface;

namespace Gde.Game.Effects;

/// <summary>
/// Tyre marks, tyre smoke, dust, spray, exhaust, wreck smoke and crash sparks of every vehicle near the camera. All of
/// it follows from how the drawn vehicle moves and from its lamp and damage bits, so a guest sees the same as the host.
/// </summary>
public partial class VehicleFx : Node3D, IFleetWatcher
{
    private const double Range = 90;

    private sealed class Track
    {
        public double X, Y, Up, VelX, VelY, SkidX, SkidY, SkidUp;
        public bool Skidding, Seen, Wake, InWater;
        public double WakeX, WakeY;
        public float Puff, Exhaust, Wreck, Crash, Drip, Rim;
        public bool Scraping;
        public double RimX, RimY, RimUp;
    }

    private readonly Dictionary<long, Track> _tracks = [];
    private readonly List<long> _gone = [];
    private ParticlePool _smoke = null!, _sparks = null!, _grind = null!;
    private SkidMarks _skids = null!, _foam = null!, _grooves = null!;
    private double _delta, _cameraX, _cameraY;
    private float _wet;
    /// <summary>How full the puddles stand, for the splash of a wheel through one.</summary>
    public float Pool { get; set; }

    /// <summary>What lies under a spot.</summary>
    public Func<double, double, Surface> SurfaceAt { get; set; } = (_, _) => Surface.Road;

    public override void _Ready()
    {
        AddChild(_smoke = new ParticlePool(700, false));
        AddChild(_sparks = new ParticlePool(180, true));
        // sparks of a rim are a pool of their own, so they do not use up those of a crash
        AddChild(_grind = new ParticlePool(260, true));
        AddChild(_grooves = new SkidMarks(new Color(0.07f, 0.07f, 0.08f), 40));
        AddChild(_skids = new SkidMarks());
        AddChild(_foam = new SkidMarks(new Color(0.86f, 0.93f, 0.96f), 2.5f, 0.45f, foam: true));
    }

    /// <summary>Before the fleet shows its vehicles. originX and originY: world position of the scene origin.</summary>
    public void Start(double delta, double originX, double originY, Vector3 camera, float wet, float night)
    {
        _delta = delta;
        (_cameraX, _cameraY) = (camera.X + originX, camera.Z + originY);
        _wet = wet;
        _smoke.Tint = Colors.White.Lerp(new Color(0.22f, 0.25f, 0.34f), night);
        _smoke.Advance(delta, originX, originY);
        _sparks.Advance(delta, originX, originY);
        _skids.Advance(delta, originX, originY);
        _foam.Advance(delta, originX, originY);
        _grind.Advance(delta, originX, originY);
        _grooves.Advance(delta, originX, originY);
        foreach (var track in _tracks.Values) track.Seen = false;
    }

    public void Finish()
    {
        _gone.Clear();
        foreach (var (id, track) in _tracks)
            if (!track.Seen) _gone.Add(id);
        foreach (var id in _gone) _tracks.Remove(id);
    }

    private static Color Dust(float alpha) => new(0.62f, 0.52f, 0.36f, alpha);

    /// <summary>Is there a puddle to see here? Grass holds less than the street.</summary>
    private bool Standing(double x, double y) =>
        Gde.Environment.WeatherSystem.Puddle(x, y, Pool, SurfaceAt(x, y) == Surface.Grass) > 0.5;

    /// <summary>A foot comes down; drops fly when it lands in a puddle.</summary>
    public void Footfall(double x, double y, double up, double speed)
    {
        if (Pool <= 0 || Math.Abs(x - _cameraX) > 40 || Math.Abs(y - _cameraY) > 40 || !Standing(x, y)) return;
        var hard = (float)Math.Clamp(speed / 4, 0.4, 1.3);
        for (var i = 0; i < 8; i++)
            _smoke.Emit(x + Rnd(-0.12f, 0.12f), y + Rnd(-0.12f, 0.12f), up + 0.05, Spread(1.1f * hard, 0.7f * hard, 1.9f * hard),
                Rnd(0.2f, 0.4f), 0.055f, 0.035f, new Color(0.85f, 0.91f, 0.96f, 0.8f), 0.4f, 0, 9.8f, 0.06f, floor: up);
    }

    private void Splash(double x, double y, double up, float strength)
    {
        for (var i = 0; i < 50; i++)
        {
            var round = Rnd(0, Mathf.Tau);
            var out_ = new Vector3(Mathf.Cos(round), 0, Mathf.Sin(round)) * Rnd(1, 4.5f) * (0.5f + strength);
            _smoke.Emit(x + out_.X * 0.3, y + out_.Z * 0.3, up + 0.1, out_ + Vector3.Up * Rnd(2, 6.5f) * (0.5f + strength), Rnd(0.6f, 1.3f), 0.12f, 0.08f,
                new Color(0.86f, 0.93f, 0.97f, 0.85f), 0.2f, 0, 9.8f, 0.12f, floor: up);
        }
        for (var i = 0; i < 14; i++)
            _smoke.Emit(x + Rnd(-1.2f, 1.2f), y + Rnd(-1.2f, 1.2f), up + 0.3, Spread(1.5f, 0.4f, 2), Rnd(0.8f, 1.6f), 0.6f, 2.6f, new Color(0.84f, 0.9f, 0.94f, 0.5f * strength + 0.2f), 1.4f, 0, 2);
    }

    /// <summary>Dust and chaff behind a farm machine that works a field; heading as on the map.</summary>
    public void FieldDust(double x, double y, double up, double heading, bool chaff)
    {
        if (_wet > 0.25f || Math.Abs(x - _cameraX) > Range * 2 || Math.Abs(y - _cameraY) > Range * 2) return;
        double bx = x - Math.Cos(heading) * 4.5, by = y - Math.Sin(heading) * 4.5;
        _smoke.Emit(bx + Rnd(-1f, 1f), by + Rnd(-1f, 1f), up + 0.3, Spread(0.7f, 0.4f, 1.3f), Rnd(2f, 3.6f), 0.7f, 3.8f, Dust(0.24f), 1f, 0.3f);
        for (var i = 0; chaff && i < 5; i++)
            _smoke.Emit(bx + Rnd(-0.5f, 0.5f), by + Rnd(-0.5f, 0.5f), up + 1.6, Spread(1.4f, 0.8f, 2), Rnd(0.7f, 1.4f), 0.09f, 0.09f,
                new Color(0.86f, 0.72f, 0.32f, 0.9f), 0.8f, 0, 4, floor: up + 0.05);
    }

    /// <summary>Small clouds under somebody's feet; grey on paving, brown on grass and soil.</summary>
    public void FootDust(double x, double y, double up, int puffs, bool paved)
    {
        if (_wet > 0.25f) return;
        var colour = paved ? new Color(0.72f, 0.7f, 0.66f, 0.22f) : new Color(0.46f, 0.42f, 0.28f, 0.34f);
        for (var i = 0; i < puffs; i++)
            _smoke.Emit(x + Rnd(-0.2f, 0.2f), y + Rnd(-0.2f, 0.2f), up + 0.08, Spread(1f, 0.1f, 0.5f), Rnd(0.4f, 0.8f), 0.2f, 0.6f, colour, 1.4f, 0.1f);
    }

    private static float Rnd(float from, float to) => from + GD.Randf() * (to - from);

    private static Vector3 Spread(float side, float up0, float up1) => new(Rnd(-side, side), Rnd(up0, up1), Rnd(-side, side));

    // the rim of a flat tyre on the road: sparks and a groove while it moves, nothing when it stands
    private void Rim(Track t, VehicleSpec spec, FlatWheel flat, double x, double y, double up, double fx, double fy, double speed, bool onWater)
    {
        var along = (flat.Front() ? 0.34 : -0.34) * spec.Length;
        var side = spec.TwoWheeled ? 0 : (flat.Right() ? 0.45 : -0.45) * spec.Width;
        double wx = x + fx * along - fy * side, wy = y + fy * along + fx * side;
        var hard = !onWater && SurfaceAt(wx, wy) is Surface.Road or Surface.Runway;
        var scraping = speed > 3 && !onWater;
        if (scraping)
        {
            double dx = wx - t.RimX, dy = wy - t.RimY, d = dx * dx + dy * dy;
            if (t.Scraping && d is > 0.16 and < 16)
                _grooves.Segment(t.RimX, t.RimY, t.RimUp, wx, wy, up, hard ? 0.11f : 0.22f, hard ? 0.55f : 0.35f);
            if (!t.Scraping || d > 0.16) (t.RimX, t.RimY, t.RimUp) = (wx, wy, up);
        }
        t.Scraping = scraping;
        t.Rim -= (float)_delta;
        if (!scraping || t.Rim > 0) return;
        var rate = (float)Math.Clamp((speed - 3) / 17, 0, 1);
        var trail = new Vector3((float)(t.VelX * 0.35), 0, (float)(t.VelY * 0.35));
        // thrown out sideways, so a driver behind the car sees it past the body
        var outward = new Vector3((float)-fy, 0, (float)fx) * Math.Sign(side);
        if (!hard)
        {
            t.Rim = 0.08f;
            _smoke.Emit(wx, wy, up + 0.1, trail + Spread(0.5f, 0.3f, 1.1f), Rnd(0.6f, 1.1f), 0.2f, 1.1f, Dust(0.4f));
            return;
        }
        t.Rim = 0.05f - 0.035f * rate;
        // scraps of the shredded tyre fly off
        _smoke.Emit(wx, wy, up + 0.12, trail * 1.5f + outward * 2 + Spread(2.2f, 1.2f, 3.4f), Rnd(0.5f, 0.9f), 0.13f, 0.1f, new Color(0.03f, 0.03f, 0.03f, 1), 0.3f, 0, 9.8f, 0.3f, floor: up + 0.03);
        // and the smoke of hot rubber
        _smoke.Emit(wx, wy, up + 0.15, trail + outward * 1.2f + Spread(0.4f, 0.4f, 1), Rnd(0.5f, 0.9f), 0.2f, 0.9f, new Color(0.55f, 0.55f, 0.56f, 0.45f), 0.3f, 0, -0.4f, 0.6f);
        for (var i = 0; i < 3 + (int)(6 * rate); i++)
            _grind.Emit(wx + Rnd(-0.08f, 0.08f), wy + Rnd(-0.08f, 0.08f), up + 0.06, trail + outward * Rnd(1, 3.5f) + Spread(1.6f, 0.6f, 2.2f + 2 * rate), Rnd(0.2f, 0.55f), 0.11f, 0.045f,
                new Color(1f, Rnd(0.55f, 0.9f), Rnd(0.15f, 0.45f), 1), 0.6f, 0, 9.8f, 0.45f, floor: up + 0.02);
    }

    public void See(long id, VehicleSpec spec, double x, double y, double up, double heading, VehicleLights lights)
    {
        if (Math.Abs(x - _cameraX) > Range || Math.Abs(y - _cameraY) > Range || _delta <= 0) return;
        if (!_tracks.TryGetValue(id, out var t)) _tracks[id] = t = new Track { X = x, Y = y, Up = up, InWater = true };
        t.Seen = true;
        var delta = (float)_delta;
        double vx = (x - t.X) / _delta, vy = (y - t.Y) / _delta;
        (t.X, t.Y, t.Up) = (x, y, up);
        // a jump (new place, entering the picture) is no speed
        if (vx * vx + vy * vy > 100 * 100) (vx, vy) = (t.VelX, t.VelY);
        var smooth = Math.Min(1, delta * 12);
        var wasSpeed = Math.Sqrt(t.VelX * t.VelX + t.VelY * t.VelY);
        t.VelX += (vx - t.VelX) * smooth;
        t.VelY += (vy - t.VelY) * smooth;
        var speed = Math.Sqrt(t.VelX * t.VelX + t.VelY * t.VelY);
        var braking = (wasSpeed - speed) / _delta;

        double fx = Math.Cos(heading), fy = Math.Sin(heading);
        var forward = t.VelX * fx + t.VelY * fy;
        var sideways = Math.Abs(t.VelX * fy - t.VelY * fx);
        var length = spec.Length;
        double rearX = x - fx * length * 0.36, rearY = y - fy * length * 0.36;
        var motor = spec.Family is not (VehicleFamily.Bicycle or VehicleFamily.Boat) && !spec.Flies;
        var surface = SurfaceAt(rearX, rearY);
        var onWater = surface is Surface.Water or Surface.OpenWater;
        var running = (lights & (VehicleLights.Off | VehicleLights.Wrecked)) == 0;

        // tyre marks of the rear axle while sliding or standing on the brakes
        var slide = motor && !onWater && surface != Surface.Grass && speed > 5 && (sideways > 2.6 || braking > 9);
        if (slide)
        {
            if (t.Skidding)
            {
                double dx = rearX - t.SkidX, dy = rearY - t.SkidY, d = dx * dx + dy * dy;
                if (d is > 0.12 and < 9)
                {
                    var strength = (float)Math.Min(0.62, 0.18 + Math.Max(sideways / 8, braking / 20) * 0.5);
                    double sx = -fy * spec.Width * 0.4, sy = fx * spec.Width * 0.4;
                    for (var side = -1; side <= 1; side += 2)
                        _skids.Segment(t.SkidX + sx * side, t.SkidY + sy * side, t.SkidUp, rearX + sx * side, rearY + sy * side, up, 0.22f, strength);
                    (t.SkidX, t.SkidY, t.SkidUp) = (rearX, rearY, up);
                }
                else if (d >= 9) (t.SkidX, t.SkidY, t.SkidUp) = (rearX, rearY, up);
            }
            else (t.SkidX, t.SkidY, t.SkidUp) = (rearX, rearY, up);
        }
        t.Skidding = slide;

        var flat = Models.Flat(lights);
        if (flat != FlatWheel.None && !spec.Flies) Rim(t, spec, flat, x, y, up, fx, fy, speed, onWater);
        else t.Scraping = false;

        // the foam trail of a boat starts behind the stern, outside the hull, and widens
        if (spec.Family == VehicleFamily.Boat && speed > 1.2)
        {
            double sternX = x - fx * length * 0.56, sternY = y - fy * length * 0.56;
            double dx = sternX - t.WakeX, dy = sternY - t.WakeY, d = dx * dx + dy * dy;
            if (t.Wake && d is > 0.8 and < 60)
            {
                var strength = (float)Math.Min(0.6, 0.12 + speed / 25);
                // the churned water of the screw, narrow and faint, and two arms that run apart into a V
                _foam.Segment(t.WakeX, t.WakeY, up + 0.05, sternX, sternY, up + 0.05, (float)spec.Width * 0.35f, strength * 0.7f);
                for (var side = -1; side <= 1; side += 2)
                {
                    double ox = -fy * spec.Width * 0.45 * side, oy = fx * spec.Width * 0.45 * side;
                    _foam.Segment(t.WakeX + ox, t.WakeY + oy, up + 0.06, sternX + ox, sternY + oy, up + 0.06, 0.45f, strength, side * (float)Math.Min(1.4, speed * 0.18));
                }
            }
            if (!t.Wake || d > 0.8) (t.WakeX, t.WakeY, t.Wake) = (sternX, sternY, true);
        }
        else t.Wake = false;

        // driving into the water: a crown of drops and a cloud of spray
        var swimming = onWater && spec.Family != VehicleFamily.Boat && !spec.Flies;
        if (swimming && !t.InWater && speed > 2) Splash(x, y, up, (float)Math.Min(1, speed / 15));
        t.InWater = swimming;

        // through a puddle: the water sprays up beside the wheel
        if (speed > 4 && !spec.Flies && !onWater && spec.Family != VehicleFamily.Boat
            && Standing(rearX, rearY))
        {
            var side = new Vector3((float)-fy, 0, (float)fx);
            for (var i = 0; i < 3; i++)
                _smoke.Emit(rearX + Rnd(-0.6f, 0.6f), rearY + Rnd(-0.6f, 0.6f), up + 0.1, side * Rnd(-2.2f, 2.2f) + Vector3.Up * Rnd(1, 2.8f),
                    Rnd(0.25f, 0.5f), 0.09f, 0.06f, new Color(0.84f, 0.9f, 0.95f, 0.75f), 0.3f, 0, 9.8f, 0.1f, floor: up);
        }

        // rain water on the roof and the tail blows off once under way, until the car is dry
        t.Drip -= delta;
        if (t.Drip <= 0 && speed > 6 && _wet > 0.15f && motor && !onWater)
        {
            t.Drip = 0.09f / (_wet * Math.Min(2f, (float)speed / 10));
            var side = (double)Rnd(-0.45f, 0.45f) * spec.Width;
            var back = (double)Rnd(0.3f, 0.52f) * length;
            _smoke.Emit(x - fx * back - fy * side, y - fy * back + fx * side, up + Rnd(0.8f, 1.35f),
                new Vector3((float)(t.VelX * 0.45), Rnd(0.1f, 0.9f), (float)(t.VelY * 0.45)), Rnd(0.35f, 0.6f), 0.07f, 0.04f,
                new Color(0.86f, 0.92f, 0.97f, 0.8f), 1.8f, 0, 9.8f, 0.09f, floor: up);
        }

        t.Puff -= delta;
        if (t.Puff <= 0 && speed > 3)
        {
            var back = new Vector3((float)(t.VelX * 0.2), 0, (float)(t.VelY * 0.2));
            if (spec.Family == VehicleFamily.Boat)
            {
                t.Puff = 0.06f;
                _smoke.Emit(rearX, rearY, up + 0.2, back + Spread(1.2f, 0.6f, 1.8f), Rnd(0.4f, 0.8f), 0.3f, 1.2f, new Color(0.82f, 0.9f, 0.95f, 0.55f), 1.5f, 0, 6);
                // the bow wave, thrown out beside the stem
                for (var side = -1; side <= 1; side += 2)
                {
                    double bowX = x + fx * length * 0.42 - fy * spec.Width * 0.55 * side, bowY = y + fy * length * 0.42 + fx * spec.Width * 0.55 * side;
                    _smoke.Emit(bowX, bowY, up + 0.1, back + new Vector3((float)(-fy * side * 1.6), Rnd(0.5f, 1.4f), (float)(fx * side * 1.6)), Rnd(0.3f, 0.6f), 0.2f, 0.8f,
                        new Color(0.88f, 0.94f, 0.97f, 0.6f), 1.2f, 0, 6);
                }
            }
            else if (motor && slide)
            {
                t.Puff = 0.04f;
                _smoke.Emit(rearX + Rnd(-0.7f, 0.7f), rearY + Rnd(-0.7f, 0.7f), up + 0.15, back + Spread(0.4f, 0.2f, 0.7f), Rnd(0.8f, 1.4f), 0.4f, 1.9f, new Color(0.78f, 0.77f, 0.76f, 0.45f));
            }
            else if (spec.Family == VehicleFamily.Tractor && _wet < 0.25f && !onWater)
            {
                // a tractor raises dust behind its big wheels on any dry ground
                t.Puff = 0.06f;
                _smoke.Emit(rearX + Rnd(-1f, 1f), rearY + Rnd(-1f, 1f), up + 0.3, back + Spread(0.6f, 0.4f, 1.1f), Rnd(1.6f, 3f), 0.6f, 3.2f, Dust(0.34f), 1.2f, 0.25f);
            }
            else if (surface == Surface.Grass && speed > 4 && !spec.Flies)
            {
                t.Puff = 0.07f;
                _smoke.Emit(rearX + Rnd(-0.8f, 0.8f), rearY + Rnd(-0.8f, 0.8f), up + 0.1, back + Spread(0.6f, 0.3f, 1f), Rnd(0.7f, 1.3f), 0.3f, 1.6f, new Color(0.55f, 0.46f, 0.3f, 0.4f));
            }
            else if (_wet > 0.25f && speed > 7 && !spec.Flies)
            {
                t.Puff = 0.05f;
                _smoke.Emit(rearX + Rnd(-0.8f, 0.8f), rearY + Rnd(-0.8f, 0.8f), up + 0.15, back + Spread(0.7f, 0.6f, 1.7f), Rnd(0.35f, 0.7f), 0.2f, 1.1f, new Color(0.75f, 0.8f, 0.86f, 0.4f * _wet), 1.2f, 0, 6);
            }
        }

        t.Exhaust -= delta;
        if (motor && running && t.Exhaust <= 0 && speed < 14)
        {
            t.Exhaust = speed < 1 ? 0.35f : 0.12f;
            double ex = x - fx * length * 0.52 - fy * spec.Width * 0.25, ey = y - fy * length * 0.52 + fx * spec.Width * 0.25;
            _smoke.Emit(ex, ey, up + 0.35, new Vector3((float)(-fx * 0.8), 0.15f, (float)(-fy * 0.8)) + Spread(0.15f, 0, 0.1f), Rnd(0.6f, 1.1f), 0.1f, 0.55f,
                new Color(0.45f, 0.45f, 0.47f, braking < -2 ? 0.28f : 0.16f));
        }

        // smoke from a wreck or a car about to burn out
        var wrecked = (lights & VehicleLights.Wrecked) != 0;
        var badly = (lights & (VehicleLights.Dented1 | VehicleLights.Dented2)) == (VehicleLights.Dented1 | VehicleLights.Dented2);
        t.Wreck -= delta;
        if ((wrecked || badly) && t.Wreck <= 0)
        {
            t.Wreck = 0.09f;
            var dark = wrecked ? 0.12f : 0.3f;
            _smoke.Emit(x + fx * length * 0.35, y + fy * length * 0.35, up + 0.9, Spread(0.3f, 0.8f, 1.6f), Rnd(1.6f, 2.8f), 0.4f, 2.4f, new Color(dark, dark, dark, 0.5f), 0.6f, 0.4f);
        }

        // a hard hit: speed gone at once, or a hard landing
        t.Crash -= delta;
        var hit = wasSpeed > 7 && wasSpeed - speed > 2.5 && braking > 30;
        if (t.Crash <= 0 && hit)
        {
            t.Crash = 0.5f;
            double nx = x + fx * length * 0.5, ny = y + fy * length * 0.5;
            for (var i = 0; i < 24; i++)
                _sparks.Emit(nx, ny, up + Rnd(0.3f, 0.9f), Spread(4, 1, 5), Rnd(0.25f, 0.9f), 0.07f, 0.03f, new Color(1f, Rnd(0.5f, 0.85f), 0.2f, 1), 0.5f, 0, 9.8f, 0.6f, floor: up + 0.03);
            for (var i = 0; i < 6; i++)
                _smoke.Emit(nx, ny, up + 0.4, Spread(2, 0.2f, 1.2f), Rnd(0.5f, 1.1f), 0.3f, 1.4f, new Color(0.6f, 0.56f, 0.48f, 0.5f));
        }
    }
}
