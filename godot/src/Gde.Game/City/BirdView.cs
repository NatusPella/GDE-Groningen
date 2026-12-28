using Gde.Activities;
using Gde.Core;
using Godot;

namespace Gde.Game.City;

/// <summary>
/// Pigeons on the squares of the city and gulls above water. Only scenery, so every screen has its own.
/// Two multimeshes; the wings beat in the shader, nothing is made after the start.
/// </summary>
public partial class BirdView : Node3D
{
    private const int PerFlock = 24, Gulls = 14;
    private const double Reach = 180, Startle = 6, Aloft = 9, Roam = 45;
    // streek "Duivenstorm": so many extra flocks that keep to the player
    private const int Storm = 8;

    private struct Bird
    {
        public float X, Y, Z, VX, VY, VZ, Heading, Phase;
    }

    private sealed class Flock(double x, double y)
    {
        public double X = x, Y = y;
        public readonly Bird[] Birds = new Bird[PerFlock];
        public double Aloft;
        public float Ground;
        public bool Settled;
    }

    private readonly GameSession _session = null!;
    private readonly List<Flock> _flocks = [];
    private int _squares;

    /// <summary>Streek "Reuzenduif": how large a pigeon is.</summary>
    public float PigeonScale { get; set; } = 1;

    /// <summary>Streek "Duivenstorm".</summary>
    public bool Stormy { get; set; }
    private readonly Bird[] _gulls = new Bird[Gulls];
    private MultiMesh _pigeons = null!, _gullMesh = null!;
    private double _time, _look, _seaX, _seaY;
    private bool _sea;
    // the gulls behind the plough (meeuwzwerm.js): they gather while it works and fly off a few seconds after
    private const int Followers = 7;
    private const double Gather = 0.35, LingerFor = 3, LeaveIn = 6, SeenFrom = 90;
    private MultiMesh _followMesh = null!;
    private double _ploughX, _ploughY, _idle = double.MaxValue, _flock;

    public BirdView() => throw new NotSupportedException();

    public BirdView(GameSession session) => _session = session;

    public override void _Ready()
    {
        // the squares the city eggs already name
        if (_session.Activities.Data.Collections.TryGetValue("eierballen", out var eggs))
            foreach (var egg in eggs.Items)
                if (egg is { Anchor: "l:Grote Markt" or "l:Vismarkt" or "l:Hoofdstation Groningen" or "l:Martinikerk", X: { } x, Y: { } y })
                    _flocks.Add(new Flock(x, y));
        _squares = _flocks.Count;
        for (var i = 0; i < Storm; i++) _flocks.Add(new Flock(0, 0));
        _pigeons = Swarm(_flocks.Count * PerFlock, Body(0.33f, new(0.55f, 0.57f, 0.63f), new(0.36f, 0.38f, 0.45f)));
        _gullMesh = Swarm(Gulls, Body(0.7f, new(0.95f, 0.95f, 0.93f), new(0.62f, 0.65f, 0.7f)));
        _followMesh = Swarm(Followers, Body(0.6f, new(0.95f, 0.95f, 0.93f), new(0.62f, 0.65f, 0.7f)));
        var random = new Random(7);
        for (var i = 0; i < Gulls; i++) _gulls[i] = new Bird { X = 6 + random.NextSingle() * 22, Y = random.NextSingle() * MathF.Tau, Z = 6 + random.NextSingle() * 12, Phase = random.NextSingle() * 6 };
    }

    private MultiMesh Swarm(int count, Mesh mesh)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, Mesh = mesh, InstanceCount = count, VisibleInstanceCount = 0 };
        AddChild(new MultiMeshInstance3D
        {
            Multimesh = multi, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-20000, -10, -20000), new Vector3(40000, 200, 40000)),
        });
        return multi;
    }

    private static ArrayMesh Body(float size, Color body, Color wing)
    {
        var positions = new List<Vector3>();
        var colors = new List<Color>();
        void Triangle(Vector3 a, Vector3 b, Vector3 c, Color color)
        {
            positions.AddRange([a * size, b * size, c * size]);
            colors.AddRange([color, color, color]);
        }
        Vector3 nose = new(0, 0.3f, 0.5f), tail = new(0, 0.34f, -0.6f), top = new(0, 0.55f, 0), left = new(-0.18f, 0.25f, 0), right = new(0.18f, 0.25f, 0);
        Triangle(nose, top, left, body);
        Triangle(nose, right, top, body);
        Triangle(top, tail, left, body);
        Triangle(top, right, tail, body);
        Triangle(new(-0.14f, 0.38f, 0.2f), new(-0.95f, 0.38f, -0.05f), new(-0.14f, 0.38f, -0.25f), wing);
        Triangle(new(0.14f, 0.38f, 0.2f), new(0.14f, 0.38f, -0.25f), new(0.95f, 0.38f, -0.05f), wing);
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = positions.ToArray();
        arrays[(int)Mesh.ArrayType.Color] = colors.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        var shader = new Shader
        {
            Code = """
                shader_type spatial;
                render_mode cull_disabled;
                uniform float tip = 0.1;
                void vertex() {
                    float out_wing = smoothstep(0.2 * tip, tip, abs(VERTEX.x));
                    VERTEX.y += out_wing * tip * INSTANCE_CUSTOM.x * sin(TIME * INSTANCE_CUSTOM.y + INSTANCE_CUSTOM.z);
                    // folded along the body on the ground
                    VERTEX.x *= 1.0 - out_wing * (1.0 - step(0.01, INSTANCE_CUSTOM.x)) * 0.75;
                    NORMAL = vec3(0.0, 1.0, 0.0);
                }
                void fragment() {
                    ALBEDO = pow(COLOR.rgb, vec3(2.2));
                    ROUGHNESS = 0.9;
                }
                """,
        };
        var material = new ShaderMaterial { Shader = shader };
        material.SetShaderParameter("tip", 0.95f * size);
        mesh.SurfaceSetMaterial(0, material);
        return mesh;
    }

    public void UpdateFrame(double delta, double originX, double originY, WorldPos focus)
    {
        _time += delta;
        var shown = 0;
        for (var f = 0; f < _flocks.Count; f++)
        {
            var flock = _flocks[f];
            if (f >= _squares)
            {
                if (!Stormy)
                {
                    flock.Settled = false;
                    continue;
                }
                // left behind: land round the player again
                if (!flock.Settled || Math.Abs(focus.X - flock.X) > Roam || Math.Abs(focus.Y - flock.Y) > Roam)
                {
                    var angle = (f - _squares) * Math.Tau / Storm;
                    (flock.X, flock.Y, flock.Settled) = (focus.X + Math.Cos(angle) * 18, focus.Y + Math.Sin(angle) * 18, false);
                }
            }
            if (Math.Abs(focus.X - flock.X) > Reach || Math.Abs(focus.Y - flock.Y) > Reach)
            {
                flock.Settled = false;
                continue;
            }
            if (!flock.Settled) Settle(flock, f);
            Fly(flock, (float)delta);
            var up = flock.Aloft > 0;
            for (var i = 0; i < PerFlock; i++)
            {
                ref var bird = ref flock.Birds[i];
                var peck = up ? 0 : MathF.Max(0, MathF.Sin((float)_time * 2.2f + bird.Phase * 3)) * 0.5f;
                var basis = new Basis(Vector3.Up, bird.Heading) * new Basis(Vector3.Right, peck).Scaled(Vector3.One * PigeonScale);
                _pigeons.SetInstanceTransform(shown, new Transform3D(basis, new Vector3((float)(flock.X + bird.X - originX), flock.Ground + bird.Z, (float)(flock.Y + bird.Y - originY))));
                _pigeons.SetInstanceCustomData(shown, new Color(up ? 0.6f : 0, 22, bird.Phase, 0));
                shown++;
            }
        }
        _pigeons.VisibleInstanceCount = shown;
        DrawGulls(delta, originX, originY, focus);
        DrawFollowers(delta, originX, originY, focus);
    }

    /// <summary>A plough at work here; of several the nearest to the viewer keeps the gulls.</summary>
    public void Plough(double x, double y) => (_ploughX, _ploughY, _idle) = (x, y, 0);

    private void DrawFollowers(double delta, double originX, double originY, WorldPos focus)
    {
        _idle += delta;
        _flock = _idle < LingerFor ? Math.Min(Followers, _flock + Gather * delta) : Math.Max(0, _flock - Followers / LeaveIn * delta);
        var count = (int)_flock;
        if (count == 0 || Math.Abs(focus.X - _ploughX) > SeenFrom || Math.Abs(focus.Y - _ploughY) > SeenFrom)
        {
            _followMesh.VisibleInstanceCount = 0;
            return;
        }
        var ground = (float)_session.World.Terrain!.TerrainHeight(_ploughX, _ploughY);
        for (var i = 0; i < count; i++)
        {
            // each on its own ring, every other one the other way, now and then low over the furrow
            var turn = i % 2 == 0 ? 1 : -1;
            float radius = 5 + i * 9 % 10, angle = i * 2.4f + turn * (float)_time * (0.35f + i % 3 * 0.12f);
            var dive = MathF.Max(0, MathF.Sin((float)_time * 0.45f + i * 1.7f) - 0.8f) * 5;
            var position = new Vector3((float)(_ploughX - originX) + MathF.Cos(angle) * radius, ground + 0.6f + (5 + i % 4 * 2) * (1 - dive),
                (float)(_ploughY - originY) + MathF.Sin(angle) * radius);
            var heading = MathF.Atan2(-MathF.Sin(angle) * turn, MathF.Cos(angle) * turn);
            _followMesh.SetInstanceTransform(i, new Transform3D(new Basis(Vector3.Up, heading), position));
            _followMesh.SetInstanceCustomData(i, new Color(0.35f, 9, i, 0));
        }
        _followMesh.VisibleInstanceCount = count;
    }

    private void Settle(Flock flock, int index)
    {
        var random = new Random(31 + index);
        flock.Settled = true;
        flock.Aloft = 0;
        flock.Ground = (float)_session.World.Terrain!.TerrainHeight(flock.X, flock.Y);
        for (var i = 0; i < PerFlock; i++)
        {
            var angle = random.NextSingle() * MathF.Tau;
            var far = MathF.Sqrt(random.NextSingle()) * 7;
            flock.Birds[i] = new Bird { X = MathF.Cos(angle) * far, Y = MathF.Sin(angle) * far, Heading = random.NextSingle() * MathF.Tau, Phase = random.NextSingle() * 6 };
        }
    }

    // they burst up when somebody comes among them, wheel round the square and come down again
    private void Fly(Flock flock, float delta)
    {
        var players = _session.Simulation.Players;
        for (var p = 0; p < players.Count && flock.Aloft <= 0; p++)
        {
            if (!players[p].Connected) continue;
            float px = (float)(players[p].Position.X - flock.X), py = (float)(players[p].Position.Y - flock.Y);
            if (px * px + py * py >= 196) continue;
            for (var i = 0; i < PerFlock; i++)
                if ((flock.Birds[i].X - px) * (flock.Birds[i].X - px) + (flock.Birds[i].Y - py) * (flock.Birds[i].Y - py) < Startle * Startle)
                {
                    flock.Aloft = Aloft;
                    break;
                }
        }
        if (flock.Aloft <= 0) return;
        flock.Aloft -= delta;
        var landing = flock.Aloft < 3;
        for (var i = 0; i < PerFlock; i++)
        {
            ref var bird = ref flock.Birds[i];
            var far = MathF.Max(0.1f, MathF.Sqrt(bird.X * bird.X + bird.Y * bird.Y));
            var pull = (6 + i % 7 - far) * 0.5f;
            float tx = -bird.Y / far * 7.5f + bird.X / far * pull, ty = bird.X / far * 7.5f + bird.Y / far * pull;
            if (landing) (tx, ty) = (tx * 0.3f, ty * 0.3f);
            var k = MathF.Min(1, delta * 1.6f);
            bird.VX += (tx - bird.VX) * k;
            bird.VY += (ty - bird.VY) * k;
            bird.VZ += (((landing ? 0 : 4 + i % 5) - bird.Z) * 0.9f - bird.VZ) * k;
            bird.X += bird.VX * delta;
            bird.Y += bird.VY * delta;
            bird.Z = MathF.Max(0, bird.Z + bird.VZ * delta);
            // the model looks along +Z, world Y is +Z
            bird.Heading = MathF.Atan2(bird.VX, bird.VY);
            if (flock.Aloft <= 0) (bird.Z, bird.VX, bird.VY, bird.VZ) = (0, 0, 0, 0);
        }
    }

    private void DrawGulls(double delta, double originX, double originY, WorldPos focus)
    {
        if ((_look -= delta) <= 0)
        {
            _look = 3;
            FindWater(focus);
        }
        if (!_sea)
        {
            _gullMesh.VisibleInstanceCount = 0;
            return;
        }
        for (var i = 0; i < Gulls; i++)
        {
            // X is the radius of the circle, Y the angle it started at, Z the height
            var bird = _gulls[i];
            var turn = i % 2 == 0 ? 1 : -1;
            var angle = bird.Y + turn * (float)_time * 6 / bird.X;
            var position = new Vector3((float)(_seaX - originX) + MathF.Cos(angle) * bird.X, bird.Z + MathF.Sin((float)_time * 0.7f + bird.Phase), (float)(_seaY - originY) + MathF.Sin(angle) * bird.X);
            var heading = MathF.Atan2(-MathF.Sin(angle) * turn, MathF.Cos(angle) * turn);
            _gullMesh.SetInstanceTransform(i, new Transform3D(new Basis(Vector3.Up, heading), position));
            // gliding most of the time, now and then a few strokes
            var beat = MathF.Sin((float)_time * 0.5f + bird.Phase) > 0.4f ? 0.45f : 0.08f;
            _gullMesh.SetInstanceCustomData(i, new Color(beat, 9, bird.Phase, 0));
        }
        _gullMesh.VisibleInstanceCount = Gulls;
    }

    private void FindWater(WorldPos focus)
    {
        var terrain = _session.World.Terrain!;
        // gulls are decoration: they wait for the ground to be read
        if (!terrain.Ready(focus.X, focus.Y)) return;
        if (_sea && Math.Abs(_seaX - focus.X) < 150 && Math.Abs(_seaY - focus.Y) < 150 && terrain.IsWater(_seaX, _seaY)) return;
        _sea = false;
        for (var radius = 30; radius <= 120; radius += 30)
        for (var k = 0; k < 12; k++)
        {
            double x = focus.X + Math.Cos(k * Math.PI / 6) * radius, y = focus.Y + Math.Sin(k * Math.PI / 6) * radius;
            if (!terrain.IsWater(x, y)) continue;
            (_sea, _seaX, _seaY) = (true, x, y);
            return;
        }
    }
}
