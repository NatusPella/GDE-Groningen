using Gde.Activities;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>
/// Under water, drawn far below the map so the land does not cut through: bottom, weed, wrecks, finds, fish,
/// bubbles and the diver with mask and tank.
/// </summary>
internal sealed partial class DiveStage : ActivityStage
{
    private const float Below = -300;
    private static readonly Color Sand = new(0.42f, 0.38f, 0.26f), Weed = new(0.12f, 0.4f, 0.22f), Rust = new(0.35f, 0.22f, 0.14f),
        Suit = new(0.08f, 0.09f, 0.11f), Skin = new(0.85f, 0.65f, 0.5f), Tank = new(0.95f, 0.75f, 0.1f), Glass = new(0.55f, 0.85f, 0.95f),
        Gold = new(1f, 0.82f, 0.25f), Bubble = new(0.85f, 0.95f, 1f, 0.45f),
        Ceiling = new(0.45f, 0.75f, 0.8f, 0.35f);

    private readonly List<Node3D> _finds = [], _fish = [], _bubbles = [], _legs = [];
    private readonly Godot.Environment _water = new()
    {
        BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.03f, 0.17f, 0.22f),
        AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.55f, 0.8f, 0.85f), AmbientLightEnergy = 0.9f,
        FogEnabled = true, FogLightColor = new Color(0.04f, 0.2f, 0.26f), FogDensity = 0.055f,
    };
    private Node3D _diver = null!, _surface = null!;
    private double _clock, _floor;
    private Vector3 _eye, _target;

    public override (Vector3 Eye, Vector3 Target)? View => (_eye, _target);
    public override Godot.Environment? Surroundings => _water;

    protected override Field Place(SceneFrame frame) => Field.South(frame.Actors[0].X, frame.Actors[0].Y);

    public override void Build(SceneFrame frame, Func<string, string> text)
    {
        _floor = 5;
        foreach (var mark in frame.Marks) _floor = Math.Max(_floor, mark.Z + 0.6);
        var bed = Below - (float)_floor - Floor;
        _surface = Model();
        _surface.Position = new Vector3(0, Below - Floor, 0);
        Kit.Box(_surface, Vector3.Zero, new Vector3(140, 0.05f, 140), Ceiling);
        Kit.Box(this, new Vector3(0, bed - 0.5f, 0), new Vector3(140, 1, 140), Sand);
        var random = new Random(3);
        for (var i = 0; i < 260; i++)
        {
            var at = new Vector3((float)(random.NextDouble() * 80 - 40), bed, (float)(random.NextDouble() * 80 - 40));
            var height = 0.5f + (float)random.NextDouble() * 1.8f;
            if (i % 9 == 0) Kit.Ball(this, at, 0.4f + (float)random.NextDouble() * 1.4f, Sand.Darkened(0.35f));
            else Kit.Bar(this, at, at + new Vector3((float)random.NextDouble() * 0.5f - 0.25f, height, 0), 0.1f, Weed);
        }
        foreach (var mark in frame.Marks)
        {
            // a wreck lies by every find
            var at = new Vector3((float)(mark.X - Field.X) + 3, bed + 0.5f, (float)(mark.Y - Field.Y) - 2);
            var hull = Kit.Box(this, at, new Vector3(2.6f, 1.2f, 7), Rust);
            hull.RotationDegrees = new Vector3(8, 34, 14);
            Kit.Bar(this, at, at + new Vector3(1.4f, 3.4f, 0.6f), 0.18f, Rust);
            for (var i = -2; i <= 2; i++)
                Kit.Bar(this, at + new Vector3(-1.6f, -0.5f, i * 1.3f), at + new Vector3(-1.1f, 1.1f, i * 1.3f), 0.1f, Rust.Lightened(0.15f));
        }
        for (var i = 0; i < 18; i++)
        {
            var fish = Model();
            // the models look along +X, a heading of the stage along +Z
            var model = ModelRegister.Node(ModelRegister.Fish(i));
            (model.Rotation, model.Scale) = (new Vector3(0, -Mathf.Pi / 2, 0), Vector3.One * 1.6f);
            fish.AddChild(model);
            _fish.Add(fish);
        }
        for (var i = 0; i < 12; i++)
        {
            var bubble = Model();
            Kit.Ball(bubble, Vector3.Zero, 0.07f + i % 3 * 0.03f, Bubble);
            _bubbles.Add(bubble);
        }
        Diver();
    }

    // lies flat, head towards +Z
    private void Diver()
    {
        _diver = Model();
        Kit.Bar(_diver, new Vector3(0, 0, -0.35f), new Vector3(0, 0, 0.45f), 0.36f, Suit);
        Kit.Ball(_diver, new Vector3(0, 0.04f, 0.66f), 0.3f, Skin);
        Kit.Box(_diver, new Vector3(0, 0.04f, 0.82f), new Vector3(0.24f, 0.11f, 0.05f), Glass, true);
        Kit.Bar(_diver, new Vector3(0, 0.25f, -0.2f), new Vector3(0, 0.25f, 0.35f), 0.19f, Tank);
        foreach (var x in (ReadOnlySpan<float>)[-0.22f, 0.22f]) Kit.Bar(_diver, new Vector3(x, 0, 0.35f), new Vector3(x * 1.6f, -0.1f, 0.75f), 0.1f, Suit);
        foreach (var x in (ReadOnlySpan<float>)[-0.13f, 0.13f])
        {
            var leg = new Node3D { Position = new Vector3(x, 0, -0.35f) };
            _diver.AddChild(leg);
            Kit.Bar(leg, Vector3.Zero, new Vector3(0, 0, -0.75f), 0.14f, Suit);
            Kit.Box(leg, new Vector3(0, 0, -0.95f), new Vector3(0.2f, 0.04f, 0.42f), Tank);
            _legs.Add(leg);
        }
    }

    public override void Update(SceneFrame frame, double delta)
    {
        if (frame.Actors.Count == 0) return;
        _clock += delta;
        var actor = frame.Actors[0];
        var top = Below - Floor;
        var (at, heading, speed) = Smooth(0, new Vector3((float)(actor.X - Field.X), top - actor.Z - 0.2f, (float)(actor.Y - Field.Y)), actor.Heading, delta);
        _diver.Transform = new Transform3D(Turn(heading), at);
        var kick = (float)Math.Sin(_clock * (speed > 0.2 ? 8 : 3)) * (speed > 0.2 ? 0.35f : 0.12f);
        for (var i = 0; i < _legs.Count; i++) _legs[i].Rotation = new Vector3(i == 0 ? kick : -kick, 0, 0);
        for (var i = 0; i < _bubbles.Count; i++)
        {
            var rise = (float)((_clock * 0.9 + i * 0.31) % Math.Max(0.6, actor.Z));
            _bubbles[i].Visible = actor.Z > 0.3f;
            _bubbles[i].Position = at + Forward(heading) * 0.7f + new Vector3((float)Math.Sin(rise * 4 + i) * 0.12f, rise, 0);
        }
        for (var i = 0; i < _fish.Count; i++)
        {
            var angle = _clock * (0.25 + i % 4 * 0.08) + i * 1.9;
            var radius = 4 + i % 5 * 1.7;
            var around = new Vector3((float)(Math.Cos(angle) * radius), top - 1 - (float)(i % 7 * (_floor - 1.5) / 7), (float)(Math.Sin(angle) * radius));
            _fish[i].Transform = new Transform3D(Turn(angle + Math.PI / 2), around);
        }
        for (var i = 0; i < Math.Max(_finds.Count, frame.Marks.Count); i++)
        {
            if (i == _finds.Count)
            {
                var find = Model();
                Kit.Box(find, Vector3.Zero, new Vector3(0.55f, 0.35f, 0.38f), Gold, true);
                Kit.Box(find, new Vector3(0, 0.2f, 0), new Vector3(0.6f, 0.1f, 0.42f), Rust);
                _finds.Add(find);
            }
            _finds[i].Visible = i < frame.Marks.Count;
            if (i >= frame.Marks.Count) continue;
            var mark = frame.Marks[i];
            _finds[i].Position = new Vector3((float)(mark.X - Field.X), top - mark.Z + (float)Math.Sin(_clock * 2 + i) * 0.05f, (float)(mark.Y - Field.Y));
        }
        _eye = at + new Vector3(2.2f, Math.Min(0.8f, actor.Z * 0.4f) + 0.1f, 4.6f);
        _target = at + new Vector3(0, -0.4f, -0.5f);
    }
}
