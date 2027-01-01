using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The airliner as it flies about (#1988): the model of the films, one node each. How far the nose is up and how far it
/// banks follow from how it moves, so a guest sees the same without anything more over the line.
/// </summary>
internal sealed class AirlinerView(Node parent)
{
    private sealed class Jet
    {
        public required Node3D Root;
        public required Node3D Gear;
        public required Node3D Stairs;
        public float Pitch, Roll;
        public bool Seen;
    }

    private const float MostPitch = 0.3f, MostRoll = 0.45f;

    private readonly Dictionary<long, Jet> _jets = [];

    public void Begin()
    {
        foreach (var jet in _jets.Values) jet.Seen = false;
    }

    /// <param name="turned">Radians of heading and <paramref name="climbed"/> metres of height in the last step.</param>
    public void Show(long id, Vector3 at, double heading, double turned, double climbed, double speed, bool gear, double delta)
    {
        if (!_jets.TryGetValue(id, out var jet))
        {
            var root = Airliner.Plane(true);
            parent.AddChild(root);
            _jets[id] = jet = new Jet { Root = root, Gear = root.GetNode<Node3D>("Onderstel"), Stairs = root.GetNode<Node3D>("Trap") };
        }
        jet.Seen = true;
        var step = Gde.Core.Simulation.TickSeconds;
        var moving = Math.Abs(speed) > 25;
        var pitch = moving ? (float)Math.Atan2(climbed / step, Math.Abs(speed)) : 0;
        var roll = moving ? (float)(turned / step * speed / 40) : 0;
        var ease = (float)Math.Min(1, delta * 2);
        jet.Pitch += (Math.Clamp(pitch, -MostPitch, MostPitch) - jet.Pitch) * ease;
        jet.Roll += (Math.Clamp(roll, -MostRoll, MostRoll) - jet.Roll) * ease;
        // the nose is +Z and the left wing +X; a turn to the right drops the right wing
        var basis = new Basis(Vector3.Up, (float)(Math.PI / 2 - heading)) * new Basis(Vector3.Right, -jet.Pitch) * new Basis(Vector3.Back, jet.Roll);
        jet.Root.Transform = new Transform3D(basis, at);
        jet.Root.Visible = true;
        jet.Gear.Visible = gear;
        // standing still on its wheels the stairs are at the door
        jet.Stairs.Visible = gear && Math.Abs(speed) < 0.5;
    }

    public void End()
    {
        foreach (var jet in _jets.Values)
            if (!jet.Seen) jet.Root.Visible = false;
    }
}
