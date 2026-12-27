using Gde.Activities;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>The bumper car ride: floor, padded rim, a roof with lamps and six cars with drivers.</summary>
internal sealed partial class BumperStage : ActivityStage
{
    private static readonly Color Floor_ = new(0.14f, 0.15f, 0.2f), Rim = new(0.85f, 0.15f, 0.15f), White = new(0.95f, 0.95f, 0.92f),
        Rubber = new(0.07f, 0.07f, 0.08f), Steel = new(0.65f, 0.66f, 0.7f), Lamp = new(1f, 0.85f, 0.35f);
    private static readonly Color[] Paints =
    [
        new(0.9f, 0.15f, 0.1f), new(0.1f, 0.4f, 0.9f), new(0.1f, 0.65f, 0.3f), new(0.95f, 0.7f, 0.1f), new(0.6f, 0.2f, 0.7f), new(0.95f, 0.45f, 0.7f),
    ];

    private readonly Node3D[] _cars = new Node3D[BumperArena.CarCount];
    private Vector3 _eye, _target, _behind;
    private bool _placed;

    public override (Vector3 Eye, Vector3 Target)? View => (_eye, _target);

    // the tent of game/js/roadaccess.js; the spot to start at is its ticket office
    protected override Field Place(SceneFrame frame) => Field.Turned(173.32, 108.21, -0.0164);

    public override void Build(SceneFrame frame, Func<string, string> text)
    {
        const double u = BumperArena.HalfU, v = BumperArena.HalfV;
        Kit.Quads(this, [Field.Offset(-u, -v, 0.12), Field.Offset(u, -v, 0.12), Field.Offset(u, v, 0.12), Field.Offset(-u, v, 0.12)], Floor_);
        for (var i = 0; i < 10; i++)
        {
            var colour = i % 2 == 0 ? Rim : White;
            var x = -u + (i + 0.5) * u / 5;
            Kit.Box(this, Field.Offset(x, -v - 0.2, 0.25), new Vector3((float)u / 5, 0.5f, 0.4f), colour);
            Kit.Box(this, Field.Offset(x, v + 0.2, 0.25), new Vector3((float)u / 5, 0.5f, 0.4f), colour);
            if (i >= 6) continue;
            var y = -v + (i + 0.5) * v / 3;
            Kit.Box(this, Field.Offset(-u - 0.2, y, 0.25), new Vector3(0.4f, 0.5f, (float)v / 3), colour);
            Kit.Box(this, Field.Offset(u + 0.2, y, 0.25), new Vector3(0.4f, 0.5f, (float)v / 3), colour);
        }
        foreach (var x in (ReadOnlySpan<double>)[-u - 0.6, u + 0.6])
            foreach (var y in (ReadOnlySpan<double>)[-v - 0.6, v + 0.6])
            {
                Kit.Bar(this, Field.Offset(x, y), Field.Offset(x, y, 4.6), 0.18f, Steel);
                for (var i = 1; i < 8; i++) Kit.Ball(this, Field.Offset(x * (1 - i / 4.0), y, 4.6), 0.22f, Lamp, true);
            }
        foreach (var y in (ReadOnlySpan<double>)[-v - 0.6, v + 0.6]) Kit.Bar(this, Field.Offset(-u - 0.6, y, 4.6), Field.Offset(u + 0.6, y, 4.6), 0.14f, Rim);
        foreach (var x in (ReadOnlySpan<double>)[-u - 0.6, u + 0.6]) Kit.Bar(this, Field.Offset(x, -v - 0.6, 4.6), Field.Offset(x, v + 0.6, 4.6), 0.14f, Rim);
        Kit.Text(this, Field.Offset(0, -v - 0.6, 5.3), text("activitiesui.stage.bumper"), 0.9f, Lamp);
        for (var i = 0; i < _cars.Length; i++)
        {
            var car = _cars[i] = Model();
            Kit.Post(car, new Vector3(0, 0.3f, 0), 1.75f, 0.22f, Rubber);
            Kit.Box(car, new Vector3(0, 0.52f, -0.1f), new Vector3(1.15f, 0.34f, 1.3f), Paints[i]);
            Kit.Box(car, new Vector3(0, 0.55f, 0.5f), new Vector3(0.9f, 0.26f, 0.4f), Paints[i]);
            Kit.Box(car, new Vector3(0, 0.9f, -0.68f), new Vector3(1.0f, 0.5f, 0.14f), Paints[i]);
            Kit.Bar(car, new Vector3(0, 0.7f, -0.72f), new Vector3(0, 3.4f, -0.72f), 0.05f, Steel);
            Kit.Ball(car, new Vector3(0, 3.45f, -0.72f), 0.14f, Lamp, true);
        }
    }

    public override void Update(SceneFrame frame, double delta)
    {
        var seat = People?.SeatContact(5) ?? 0;
        for (var i = 0; i < frame.Actors.Count && i < _cars.Length; i++)
        {
            var actor = frame.Actors[i];
            var (at, heading, _) = Smooth(i, Field.Offset(actor.X, actor.Y), Field.Heading(actor.Heading), delta);
            _cars[i].Transform = new Transform3D(Turn(heading), at);
            Person(i, at - Forward(heading) * 0.3f + Vector3.Up * (0.62f - seat), heading, 0, CharacterAction.Sit);
            Dress(i, Paints[i].Lightened(0.35f), Rubber);
            if ((actor.Flags & SceneFlags.Mine) == 0) continue;
            _behind = _placed ? _behind.Lerp(Forward(heading), (float)(1 - Math.Exp(-delta * 3))) : Forward(heading);
            _placed = true;
            _eye = at - _behind.Normalized() * 5.5f + Vector3.Up * 4.2f;
            _target = at + _behind.Normalized() * 1.5f + Vector3.Up * 0.6f;
        }
    }
}
