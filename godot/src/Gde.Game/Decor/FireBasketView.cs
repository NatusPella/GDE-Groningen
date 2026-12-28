using Gde.Core;
using Gde.Cutscenes;
using Gde.Environment;
using Gde.Game.VehicleModels;
using Gde.Moves;
using Solid = Gde.Moves.Solid;
using Gde.Gathering;
using Gde.Game.Atmosphere;
using Gde.Game.Audio;
using Gde.Game.Characters;
using Gde.Game.Effects;
using Gde.Pedestrians;
using Godot;
using Expression = Gde.Cutscenes.Expression;

namespace Gde.Game.Decor;

/// <summary>
/// The fire baskets of summer evenings, with grown-ups round them: on crates and on their feet, warming their hands,
/// talking, laughing, a drink in hand. They step aside for a vehicle and back again. Built from the baked world, the
/// shared clock and the vehicles, so every player sees the same; nothing goes over the network.
/// </summary>
public sealed partial class FireBasketView(GameSession session, CharacterRenderer people, VehicleFleet fleet, AudioDirector? audio,
    Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const long People = 9_600_000_000;
    private const double Reach = 140, Company = 90, Refresh = 0.6, SeatHeight = 0.44, Fright = 4;

    private sealed class Stage
    {
        public required FireSpot Spot;
        public required Node3D Root;
        public required FireFx Fire;
        public required OmniLight3D Light;
        public required FireGuest[] Guests;
        public AudioStreamPlayer3D? Crackle, Talk;
        public float Level;
        public double Scared, Push, Laughed, Nearest = 1e9, Watched;
        public int Day, Index;
        public readonly double[] Distance = new double[6];
    }

    private readonly Dictionary<long, Stage> _stages = [];
    private readonly List<FireSpot> _near = [];
    private readonly List<long> _gone = [];
    private double _wait, _time;
    private ArrayMesh? _basket, _crate;

    private static bool Low => RenderEffects.Level == QualityName.Laag || OS.HasFeature("mobile");

    /// <summary>The film of this player leaves people out who stand in its picture.</summary>
    public Func<WorldPos, bool> Hidden = _ => false;

    public override void _Process(double delta)
    {
        _time += delta;
        var (fx, fy) = focus();
        if ((_wait -= delta) <= 0)
        {
            _wait = Refresh;
            Plan(fx, fy);
        }
        var (ox, oy) = origin();
        var hour = session.Clock.Hour;
        var lights = Low ? 1 : 3;
        var order = _stages.Values.OrderBy(s => Square(s.Spot.X - fx, s.Spot.Y - fy)).ToArray();
        for (var i = 0; i < order.Length; i++)
        {
            var s = order[i];
            var (x, y) = (s.Spot.X, s.Spot.Y);
            var lit = FirePlan.Lit(hour, session.Weather.At(x, y).Rain);
            s.Index = i;
            s.Level = Mathf.MoveToward(s.Level, lit ? 1 : 0, (float)delta * 0.6f);
            s.Root.Position = new Vector3((float)(x - ox), (float)s.Spot.Z, (float)(y - oy));
            var weather = session.Weather.At(x, y);
            var wind = new Vector3((float)Math.Cos(weather.WindAngle), 0, (float)Math.Sin(weather.WindAngle)) * (float)weather.WindStrength * 0.6f;
            var close = Square(x - fx, y - fy) < Company * Company;
            s.Fire.Burn(close ? s.Level : 0, 1, wind, delta);
            // the flicker of the flames on faces and walls
            var flicker = 0.82f + 0.1f * (float)Math.Sin(_time * 11 + x) + 0.08f * (float)Math.Sin(_time * 23 + y);
            s.Light.Visible = close && i < lights && s.Level > 0.02f;
            s.Light.LightEnergy = 2.4f * s.Level * flicker;
            Sound(s.Crackle, s.Level * 0.9f, x - fx, y - fy);
            Sound(s.Talk, s.Level * 0.55f, x - fx, y - fy);
        }
    }

    private static void Sound(AudioStreamPlayer3D? player, float level, double dx, double dy)
    {
        if (player is null) return;
        var heard = level > 0.02f && dx * dx + dy * dy < 30 * 30;
        if (heard) player.VolumeDb = Mathf.LinearToDb(level);
        if (heard && !player.Playing) player.Play();
        else if (!heard && player.Playing) player.Stop();
    }

    private void Plan(double fx, double fy)
    {
        if (session.World.Terrain is null) return;
        // a guest runs no simulation: it reads the tiles of the terraces itself
        session.Breakables.Field.Want(fx, fy);
        session.Breakables.Field.Collect();
        session.Fires.Around(fx, fy);
        session.Fires.Near(fx, fy, Reach, _near);
        var day = session.Clock.Day;
        _gone.Clear();
        foreach (var (key, s) in _stages)
            if (s.Day != day || !_near.Contains(s.Spot)) _gone.Add(key);
        foreach (var key in _gone)
        {
            _stages[key].Root.QueueFree();
            _stages.Remove(key);
        }
        foreach (var spot in _near)
            if (!_stages.ContainsKey(spot.Key)) _stages[spot.Key] = Build(spot, day);
    }

    private Stage Build(FireSpot spot, int day)
    {
        var (ox, oy) = origin();
        var root = new Node3D { Position = new Vector3((float)(spot.X - ox), (float)spot.Z, (float)(spot.Y - oy)) };
        AddChild(root);
        root.AddChild(new MeshInstance3D { Mesh = _basket ??= Basket() });
        var fire = new FireFx { Position = new Vector3(0, 0.55f, 0) };
        root.AddChild(fire);
        var light = new OmniLight3D
        {
            Position = new Vector3(0, 1.05f, 0), LightColor = new Color("ff9a45"), OmniRange = 8, OmniAttenuation = 1.4f, ShadowEnabled = false, Visible = false,
        };
        root.AddChild(light);
        var guests = FirePlan.Guests(spot.Key, day);
        if (Low && guests.Length > 3) guests = guests[..3];
        foreach (var guest in guests)
        {
            if (!guest.Sits) continue;
            var at = new Vector3((float)(Math.Cos(guest.Angle) * guest.Distance), 0, (float)(Math.Sin(guest.Angle) * guest.Distance));
            root.AddChild(new MeshInstance3D { Mesh = _crate ??= Crate(), Position = at, Rotation = new Vector3(0, -(float)guest.Angle, 0) });
        }
        var s = new Stage { Spot = spot, Root = root, Fire = fire, Light = light, Guests = guests, Day = day };
        for (var i = 0; i < guests.Length; i++) s.Distance[i] = guests[i].Distance;
        if (audio is not null)
        {
            var (crackle, talk) = audio.Fireside();
            root.AddChild(s.Crackle = Player(crackle, 0.6f));
            if (talk is not null) root.AddChild(s.Talk = Player(talk, 1.1f));
        }
        return s;
    }

    private static AudioStreamPlayer3D Player(AudioStream stream, float height) => new()
    {
        Stream = stream, Bus = AudioDirector.Surroundings, Position = new Vector3(0, height, 0), UnitSize = 4, MaxDistance = 30,
    };

    // is something with wheels coming at them? Judged from the vehicles as drawn, which a host and a guest both have
    private void Watch(Stage s)
    {
        Span<Solid> near = stackalloc Solid[16];
        var count = fleet.CopySolids(near, s.Spot.X, s.Spot.Y, 12);
        var nearest = 1e9;
        for (var i = 0; i < count; i++)
            nearest = Math.Min(nearest, Math.Sqrt(Square(near[i].X - s.Spot.X, near[i].Y - s.Spot.Y)) - near[i].HalfLength);
        var passed = _time - s.Watched;
        // coming closer fast: startled
        if (passed > 0 && passed < 1 && (s.Nearest - nearest) / passed > 3 && nearest < 9) s.Scared = _time + Fright;
        (s.Nearest, s.Watched) = (nearest, _time);
        s.Push = s.Scared > _time ? 1.6 : nearest < 2.6 ? 1.4 : 0;
    }

    private double _acted;

    /// <summary>Puts the people round the fires into this tick; call between Begin and Draw of the renderer of people.</summary>
    public void Actors()
    {
        var step = Math.Clamp(_time - _acted, 0.001, 0.1);
        _acted = _time;
        // the clock of the day is shared by everyone, so all see the same gesture at the same moment
        var moment = DayClock.ToDaySeconds(session.Clock.Hour);
        var shown = Low ? 2 : 4;
        foreach (var s in _stages.Values)
        {
            if (s.Index >= shown || s.Level <= 0.02f) continue;
            var (fx, fy) = focus();
            if (Square(s.Spot.X - fx, s.Spot.Y - fy) > Company * Company) continue;
            Watch(s);
            var scared = s.Scared > _time;
            for (var i = 0; i < s.Guests.Length; i++)
            {
                var guest = s.Guests[i];
                var was = s.Distance[i];
                var want = guest.Distance + s.Push;
                // out of the way quickly, back at ease
                s.Distance[i] += Math.Clamp(want - was, -0.7 * step, 3.2 * step);
                var away = s.Distance[i] - guest.Distance;
                double x = s.Spot.X + Math.Cos(guest.Angle) * s.Distance[i], y = s.Spot.Y + Math.Sin(guest.Angle) * s.Distance[i];
                if (Hidden(new WorldPos(x, y, s.Spot.Z))) continue;
                var id = People + (s.Spot.Key % 1_000_000) * 8 + i;
                var deed = FirePlan.Doing(guest, s.Spot.Key, i, moment);
                var sits = guest.Sits && away < 0.05;
                var moving = Math.Abs(s.Distance[i] - was) / step;
                var action = scared ? CharacterAction.HandsUp : moving > 0.2 || (guest.Sits && !sits) ? CharacterAction.Move : deed switch
                {
                    Deed.Warm => CharacterAction.Interact, Deed.Talk => CharacterAction.Talk, Deed.Drink => CharacterAction.Drink,
                    Deed.Laugh => CharacterAction.Clap, Deed.Crouch => CharacterAction.Crouch, Deed.Sit => CharacterAction.Sit,
                    Deed.SitTalk => CharacterAction.SitTalk, _ => CharacterAction.Move,
                };
                var height = sits ? s.Spot.Z + SeatHeight - people.SeatContact(guest.Seed) : s.Spot.Z;
                // facing the fire; a sitter's hips are over the crate
                var heading = Math.Atan2(s.Spot.Y - y, s.Spot.X - x);
                people.Set(id, new WorldPos(x, y, height), heading, moving, guest.Seed, AgeGroup.Adult, action);
                if (scared) people.Feel(id, Expression.Surprised);
                else if (deed is Deed.Laugh or Deed.Talk or Deed.SitTalk) people.Feel(id, Expression.Happy);
                if (deed == Deed.Laugh && !scared && s.Level > 0.5f && _time > s.Laughed && Square(s.Spot.X - fx, s.Spot.Y - fy) < 25 * 25)
                {
                    s.Laughed = _time + 9;
                    audio?.PlaySfx($"npc_laugh_{(uint)guest.Seed % 3}", new WorldPos(x, y, s.Spot.Z + 1.5), 0.45);
                }
            }
        }
    }

    private static double Square(double dx, double dy) => dx * dx + dy * dy;

    // one surface per colour
    private static ArrayMesh Join(params (Color Colour, float Glow, (Mesh Mesh, Transform3D At)[] Parts)[] layers)
    {
        var made = new ArrayMesh();
        foreach (var (colour, glow, parts) in layers)
        {
            var tool = new SurfaceTool();
            foreach (var (mesh, at) in parts) tool.AppendFrom(mesh, 0, at);
            tool.SetMaterial(new StandardMaterial3D
            {
                AlbedoColor = colour, Roughness = 0.85f, EmissionEnabled = glow > 0, Emission = colour, EmissionEnergyMultiplier = glow,
            });
            tool.Commit(made);
        }
        return made;
    }

    private static (Mesh, Transform3D) Box(float w, float h, float d, Vector3 at, float yaw = 0, float tilt = 0) =>
        (new BoxMesh { Size = new Vector3(w, h, d) }, new Transform3D(new Basis(Vector3.Up, yaw) * new Basis(Vector3.Right, tilt), at));

    // an iron basket on three legs with logs in it
    private static ArrayMesh Basket()
    {
        List<(Mesh, Transform3D)> iron = [], wood = [], ember = [], stone = [];
        for (var i = 0; i < 10; i++)
        {
            var a = i * MathF.Tau / 10;
            var out_ = new Vector3(MathF.Cos(a), 0, MathF.Sin(a));
            iron.Add(Box(0.025f, 0.42f, 0.025f, out_ * 0.28f + Vector3.Up * 0.57f, -a, 0));
            foreach (var (radius, up) in (ReadOnlySpan<(float, float)>)[(0.27f, 0.37f), (0.29f, 0.56f), (0.3f, 0.78f)])
            {
                var b = a + MathF.Tau / 20;
                iron.Add(Box(radius * 0.63f, 0.03f, 0.03f, new Vector3(MathF.Cos(b), 0, MathF.Sin(b)) * radius + Vector3.Up * up, -b + MathF.PI / 2));
            }
        }
        iron.Add((new CylinderMesh { TopRadius = 0.27f, BottomRadius = 0.25f, Height = 0.04f, RadialSegments = 10 }, new Transform3D(Basis.Identity, Vector3.Up * 0.36f)));
        for (var i = 0; i < 3; i++)
        {
            var a = i * MathF.Tau / 3;
            iron.Add(Box(0.045f, 0.4f, 0.045f, new Vector3(MathF.Cos(a) * 0.24f, 0.18f, MathF.Sin(a) * 0.24f), -a));
        }
        for (var i = 0; i < 4; i++)
        {
            var yaw = i * MathF.PI / 4 + 0.3f;
            wood.Add((new CylinderMesh { TopRadius = 0.045f, BottomRadius = 0.055f, Height = 0.44f, RadialSegments = 6 },
                new Transform3D(new Basis(Vector3.Up, yaw) * new Basis(Vector3.Right, MathF.PI / 2 - 0.25f), new Vector3(0, 0.47f + i * 0.035f, 0))));
        }
        ember.Add((new CylinderMesh { TopRadius = 0.2f, BottomRadius = 0.23f, Height = 0.06f, RadialSegments = 8 }, new Transform3D(Basis.Identity, Vector3.Up * 0.41f)));
        // a few stones under it, so the grass does not burn
        for (var i = 0; i < 7; i++)
        {
            var a = i * MathF.Tau / 7;
            stone.Add(Box(0.24f, 0.05f, 0.2f, new Vector3(MathF.Cos(a) * 0.33f, 0.02f, MathF.Sin(a) * 0.33f), -a + i * 0.4f));
        }
        return Join((new Color("2a2725"), 0, [.. iron]), (new Color("4a301c"), 0, [.. wood]), (new Color("c4461a"), 0.5f, [.. ember]), (new Color("6e6a62"), 0, [.. stone]));
    }

    // a wooden crate to sit on
    private static ArrayMesh Crate()
    {
        List<(Mesh, Transform3D)> dark = [], light = [];
        dark.Add(Box(0.34f, 0.36f, 0.4f, new Vector3(0, 0.2f, 0)));
        foreach (var x in (ReadOnlySpan<float>)[-0.14f, 0, 0.14f]) light.Add(Box(0.12f, 0.035f, 0.46f, new Vector3(x, 0.42f, 0)));
        foreach (var up in (ReadOnlySpan<float>)[0.1f, 0.28f]) light.Add(Box(0.37f, 0.08f, 0.43f, new Vector3(0, up, 0)));
        return Join((new Color("5b4128"), 0, [.. dark]), (new Color("a07c4c"), 0, [.. light]));
    }
}
