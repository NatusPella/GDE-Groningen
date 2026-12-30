using Gde.Activities;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>
/// The props of a training drill on the pitch of the stadium (game/js/voetbaltraining3d.js): cones, hoops, a small goal
/// with its target, the ball and an attacker.
/// </summary>
internal sealed partial class DrillStage : ActivityStage
{
    private static readonly Color Cone = new("f08a2e"), Good = new("46b36a"), Bad = new("e8523a"), Hoop = new("f2b82a"),
        Post = new("f4f1e4"), Leather = new("ffffff"), Rival = new("3b6fd1");
    private const double GoalZ = 11, GoalWidth = 7.32, GoalHeight = 2.44;

    private readonly List<Node3D[]> _marks = [];
    private Node3D _ball = null!;
    private Vector3 _eye, _target;

    public override (Vector3 Eye, Vector3 Target)? View => (_eye, _target);

    protected override Field Place(SceneFrame frame) => Field.Turned(1797.3, 1549.5, 0);

    // x to the right and z ahead, as the player sees the field
    private static Vector3 At(double x, double z, double up = 0) => new((float)-x, (float)up, (float)z);

    public override void Build(SceneFrame frame, Func<string, string> text)
    {
        var drill = (Gde.Football.Attribute)(int)frame.Value;
        foreach (var mark in frame.Marks)
        {
            // one of each colour; which shows says how it went
            var shapes = new Node3D[3];
            for (var i = 0; i < 3; i++)
            {
                var node = shapes[i] = Model();
                var colour = i == 1 ? Good : i == 2 ? Bad : drill == Gde.Football.Attribute.Pass ? Hoop : drill == Gde.Football.Attribute.Shot ? Bad : Cone;
                if (drill == Gde.Football.Attribute.Pass)
                    for (var j = 0; j < 12; j++)
                        Kit.Bar(node, Ring(j), Ring(j + 1), 0.14f, colour);
                else if (drill == Gde.Football.Attribute.Stamina)
                    foreach (var side in (ReadOnlySpan<float>)[-3.2f, 3.2f]) Shape(node, new Vector3(side, 0, 0), colour);
                else Shape(node, Vector3.Zero, colour);
                node.Visible = false;
            }
            _marks.Add(shapes);
        }
        if (drill == Gde.Football.Attribute.Shot)
        {
            foreach (var side in (ReadOnlySpan<double>)[-1, 1]) Kit.Bar(this, At(side * GoalWidth / 2, GoalZ), At(side * GoalWidth / 2, GoalZ, GoalHeight), 0.12f, Post);
            Kit.Bar(this, At(-GoalWidth / 2, GoalZ, GoalHeight), At(GoalWidth / 2, GoalZ, GoalHeight), 0.12f, Post);
        }
        _ball = Model();
        Kit.Ball(_ball, new Vector3(0, 0.22f, 0), 0.22f, Leather);

        static Vector3 Ring(int j) => new((float)Math.Cos(j * Math.Tau / 12) * 1.6f, 0.24f, (float)Math.Sin(j * Math.Tau / 12) * 1.6f);
        void Shape(Node3D on, Vector3 at, Color colour)
        {
            Kit.Post(on, at + Vector3.Up * 0.04f, 0.3f, 0.08f, colour);
            Kit.Post(on, at + Vector3.Up * 0.25f, 0.16f, 0.35f, colour);
            Kit.Post(on, at + Vector3.Up * 0.55f, 0.07f, 0.25f, colour);
        }
    }

    public override void Update(SceneFrame frame, double delta)
    {
        var drill = (Gde.Football.Attribute)(int)frame.Value;
        for (var i = 0; i < frame.Marks.Count && i < _marks.Count; i++)
        {
            var mark = frame.Marks[i];
            var shot = drill == Gde.Football.Attribute.Shot;
            var at = shot ? At(mark.X * GoalWidth / 2, GoalZ, Math.Max(0.35, mark.Y * GoalHeight) - 0.35) : At(mark.X, mark.Z);
            for (var k = 0; k < 3; k++)
            {
                _marks[i][k].Position = at;
                // only the target of this shot stands in the goal
                _marks[i][k].Visible = k == mark.Kind % 4 && (!shot || mark.Kind >= 4);
            }
        }
        if (frame.Actors.Count == 0) return;
        var mine = frame.Actors[0];
        var (where, heading, speed) = Smooth(0, At(mine.X, mine.Y), Math.PI / 2, delta);
        _ball.Position = At(frame.BallX, frame.BallY);
        // passing steers the ball; the kicker stays at the start
        Person(0, drill == Gde.Football.Attribute.Pass ? At(0, -1) : where, heading, drill == Gde.Football.Attribute.Pass ? 0 : speed, mine: true);
        Dress(0, Good, Post);
        if (frame.Actors.Count > 1)
        {
            var other = frame.Actors[1];
            var (rival, _, pace) = Smooth(1, At(other.X, other.Y), -Math.PI / 2, delta);
            Person(1, rival, -Math.PI / 2, pace);
            Dress(1, Rival, Post);
        }
        var behind = drill == Gde.Football.Attribute.Pass ? At(frame.BallX * 0.5, frame.BallY) : where;
        _eye = behind + At(0, -9, 6);
        _target = behind + At(0, 5, 0.5);
    }
}
