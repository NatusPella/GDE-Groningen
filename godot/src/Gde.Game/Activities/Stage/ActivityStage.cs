using Gde.Activities;
using Gde.Core;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>
/// One game standing in the world: a set built once and the players, ball or boats that move on it, drawn from a
/// <see cref="SceneFrame"/>. Positions are offsets from the middle of the field.
/// </summary>
internal abstract partial class ActivityStage : Node3D
{
    protected readonly StageKit Kit = new();
    private readonly Dictionary<int, (Vector3 At, double Heading)> _shown = [];

    public Field Field { get; private set; }
    /// <summary>Height of the floor above the map's zero.</summary>
    public float Floor { get; private set; }
    public CharacterRenderer? People { get; set; }

    /// <summary>Where the camera wants to be and what it looks at, as offsets; null leaves the game's camera.</summary>
    public virtual (Vector3 Eye, Vector3 Target)? View => null;
    /// <summary>The walking figure of the player disappears while this stands in for them.</summary>
    public virtual bool HidesPlayer => true;
    public virtual Godot.Environment? Surroundings => null;

    /// <summary>Puts the field on the map and the floor on the land there, then builds the set.</summary>
    public void Setup(SceneFrame frame, Func<string, string> text, Func<double, double, double>? ground)
    {
        Field = Place(frame);
        Floor = (float)(ground?.Invoke(Field.X, Field.Y) ?? 0);
        Build(frame, text);
    }

    protected abstract Field Place(SceneFrame frame);
    public abstract void Build(SceneFrame frame, Func<string, string> text);
    public abstract void Update(SceneFrame frame, double delta);

    /// <summary>Simulation steps are coarser than frames: glide towards them.</summary>
    protected (Vector3 At, double Heading, double Speed) Smooth(int id, Vector3 target, double heading, double delta)
    {
        if (!_shown.TryGetValue(id, out var shown) || shown.At.DistanceSquaredTo(target) > 100) shown = (target, heading);
        var share = 1 - Math.Exp(-delta * 18);
        var at = shown.At.Lerp(target, (float)share);
        var turned = shown.Heading + Math.IEEERemainder(heading - shown.Heading, Math.Tau) * share;
        var speed = delta > 0 ? (at - shown.At).Length() / delta : 0;
        _shown[id] = (at, turned);
        return (at, turned, speed);
    }

    /// <summary>Puts a person of this scene on the field. Heading on the map.</summary>
    protected void Person(int id, Vector3 offset, double heading, double speed, CharacterAction action = CharacterAction.Move, bool mine = false) =>
        People?.Set(id, new WorldPos(Field.X + offset.X, Field.Y + offset.Z, Floor + offset.Y), heading, Math.Min(speed, 7), SeedOf(id, mine),
            action: action);

    /// <summary>The player's own place in the game is played by their own figure, not by a stranger.</summary>
    protected static int SeedOf(int id, bool mine) => mine && CharacterRenderer.OwnSeed is { } own ? own : id * 31 + 5;

    protected void Dress(int id, Color shirt, Color trousers) => People?.Dress(id, shirt, trousers, sport: true);

    /// <summary>The turn of a model whose front is +Z, for a heading on the map.</summary>
    protected static Basis Turn(double heading) => new(Vector3.Up, (float)(Math.PI / 2 - heading));

    protected static Vector3 Forward(double heading) => new((float)Math.Cos(heading), 0, (float)Math.Sin(heading));

    protected Node3D Model()
    {
        var node = new Node3D();
        AddChild(node);
        return node;
    }
}
