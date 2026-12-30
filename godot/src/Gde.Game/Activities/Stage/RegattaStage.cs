using Gde.Activities;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>The regatta on the water itself: boats with hull, mast and sail that swing and heel, and the buoys.</summary>
internal sealed partial class RegattaStage : ActivityStage
{
    private static readonly Color Hull = new(0.93f, 0.92f, 0.88f), Trim = new(0.45f, 0.28f, 0.14f), Wood = new(0.6f, 0.45f, 0.25f),
        Buoy = new(1f, 0.5f, 0.05f), Next = new(1f, 0.85f, 0.1f), Rope = new(0.3f, 0.3f, 0.3f);
    private static readonly Color[] Sails =
    [
        new(0.75f, 0.2f, 0.15f), new(0.95f, 0.95f, 0.9f), new(0.15f, 0.35f, 0.7f), new(0.9f, 0.7f, 0.2f),
        new(0.2f, 0.55f, 0.35f), new(0.55f, 0.25f, 0.6f), new(0.9f, 0.45f, 0.2f),
    ];

    private readonly List<(Node3D Boat, Node3D Sail)> _boats = [];
    private readonly List<(Node3D Node, MeshInstance3D Body)> _buoys = [];
    private Vector3 _eye, _target, _behind;
    private bool _placed;

    public override (Vector3 Eye, Vector3 Target)? View => _placed ? (_eye, _target) : null;

    protected override Field Place(SceneFrame frame) => Field.South(frame.Actors[0].X, frame.Actors[0].Y);

    // boats and buoys appear as the frames bring them
    public override void Build(SceneFrame frame, Func<string, string> text)
    {
    }

    private (Node3D, Node3D) Boat(int number)
    {
        var boat = Model();
        const float half = 1.0f;
        Vector3 bow = new(0, 0.55f, 3.2f), leftMid = new(-half, 0.55f, 0.4f), rightMid = new(half, 0.55f, 0.4f),
            leftAft = new(-0.75f, 0.55f, -2.6f), rightAft = new(0.75f, 0.55f, -2.6f), keel = new(0, -0.15f, 0.4f);
        Kit.Quads(boat,
        [
            bow, leftMid, keel, bow, bow, keel, rightMid, bow, leftMid, leftAft, keel, leftMid,
            rightMid, keel, rightAft, rightMid, leftAft, rightAft, keel, leftAft,
        ], number == 0 ? Trim : Hull);
        Kit.Quads(boat, [bow, rightMid, leftMid, bow, leftMid, rightMid, rightAft, leftAft], Wood);
        Kit.Bar(boat, new Vector3(0, 0.55f, 0.6f), new Vector3(0, 6.4f, 0.6f), 0.11f, Wood);
        var sail = new Node3D { Position = new Vector3(0, 0, 0.6f) };
        boat.AddChild(sail);
        Kit.Bar(sail, new Vector3(0, 1.2f, 0), new Vector3(0, 1.2f, -3f), 0.08f, Wood);
        var colour = Sails[number % Sails.Length];
        Kit.Quads(sail, [new Vector3(0, 1.25f, -0.05f), new Vector3(0, 6.3f, -0.05f), new Vector3(0, 6.2f, -0.2f), new Vector3(0, 1.3f, -2.9f)], colour);
        Kit.Quads(boat, [new Vector3(0, 6.2f, 0.65f), new Vector3(0, 1.1f, 3f), new Vector3(0, 1.1f, 2.9f), new Vector3(0, 0.9f, 0.75f)], colour.Lightened(0.25f));
        Kit.Bar(boat, new Vector3(0, 6.4f, 0.6f), bow, 0.02f, Rope);
        return (boat, sail);
    }

    public override void Update(SceneFrame frame, double delta)
    {
        for (var i = 0; i < frame.Marks.Count; i++)
        {
            var mark = frame.Marks[i];
            if (i == _buoys.Count)
            {
                var node = Model();
                var body = Kit.Post(node, new Vector3(0, 0.9f, 0), 1.5f, 1.8f, Buoy);
                Kit.Bar(node, new Vector3(0, 1.8f, 0), new Vector3(0, 3.6f, 0), 0.1f, Rope);
                Kit.Text(node, new Vector3(0, 4.3f, 0), (i + 1).ToString(), 1.4f, Next);
                _buoys.Add((node, body));
            }
            _buoys[i].Node.Position = new Vector3((float)(mark.X - Field.X), 0, (float)(mark.Y - Field.Y));
            _buoys[i].Body.MaterialOverride = Kit.Material(mark.Kind == MarkKinds.NextBuoy ? Next : Buoy, mark.Kind == MarkKinds.NextBuoy);
        }
        for (var i = 0; i < frame.Actors.Count; i++)
        {
            var actor = frame.Actors[i];
            if (i == _boats.Count) _boats.Add(Boat(i));
            var (boat, sail) = _boats[i];
            var (at, heading, _) = Smooth(i, new Vector3((float)(actor.X - Field.X), 0, (float)(actor.Y - Field.Y)), actor.Heading, delta);
            // the deck rides clear of the waves
            at.Y = 0.25f;
            // the sail hangs away from the wind, further out when the sheet is eased
            var wind = Math.IEEERemainder(frame.Value - heading, Math.Tau);
            var swing = (float)(Math.Sign(wind) * Math.Clamp(1.35 - actor.Z * 1.2, 0.12, 1.35));
            sail.Basis = new Basis(Vector3.Up, swing);
            var capsized = (actor.Flags & SceneFlags.Down) != 0;
            var heel = capsized ? 1.4f : actor.Tilt * 0.6f;
            boat.Transform = new Transform3D(Turn(heading) * new Basis(Vector3.Back, heel), at);
            var mine = (actor.Flags & SceneFlags.Mine) != 0;
            var seat = People?.SeatContact(SeedOf(i, mine)) ?? 0;
            Person(i, at - Forward(heading) * 1.4f + Vector3.Up * (0.75f - seat), heading, 0, CharacterAction.Sit, mine);
            if (mine) People?.Undress(i);
            else Dress(i, Sails[i % Sails.Length], Rope);
            if ((actor.Flags & SceneFlags.Mine) == 0) continue;
            _behind = _placed ? _behind.Lerp(Forward(heading), (float)(1 - Math.Exp(-delta * 2))) : Forward(heading);
            _placed = true;
            _eye = at - _behind.Normalized() * 17 + Vector3.Up * 9;
            _target = at + _behind.Normalized() * 6 + Vector3.Up * 1.5f;
        }
    }
}
