using Gde.Core;
using Gde.Game.Characters;
using Gde.Services;
using Godot;

namespace Gde.Game.Services;

/// <summary>Ambulances, fire engines and flashing lights.</summary>
public sealed partial class ServicesView
{
    private sealed class UnitNode
    {
        public required Node3D Root;
        public required MeshInstance3D Left, Right;
        public WorldPos Position, Previous;
        public double Heading, PreviousHeading;
        public bool Siren, Seen, OnScene;
        public WorldPos Target;
        public ServiceKind Kind;
    }

    private const long CrewIds = 3_500_000;

    private readonly Dictionary<int, UnitNode> _units = [];
    private readonly Dictionary<PlayerId, (Node3D Root, MeshInstance3D Left, MeshInstance3D Right)> _playerLights = [];
    private Mesh _lamp = null!;
    private StandardMaterial3D _lampOn = null!, _lampOff = null!;

    private Effects.ParticlePool _hose = null!;
    private double _spray;

    // the engine on scene puts the water on what it was called for
    private void SprayHoses(double delta)
    {
        _spray -= delta;
        var now = _spray <= 0;
        if (now) _spray = 0.012;
        foreach (var node in _units.Values)
        {
            if (!now || !node.OnScene || node.Kind != ServiceKind.Fire || FromFocus(node.Position) > 150) continue;
            var (sin, cos) = Math.SinCos(node.Heading);
            var from = new WorldPos(node.Position.X + cos * 1.5, node.Position.Y + sin * 1.5, node.Position.Height + 2.9);
            var at = node.Target.DistanceTo(node.Position) is > 3 and < 25 ? node.Target : new WorldPos(node.Position.X + cos * 11, node.Position.Y + sin * 11, node.Position.Height);
            const float flight = 0.9f;
            var velocity = new Vector3((float)(at.X - from.X) / flight, (float)(node.Position.Height + 0.6 - from.Height) / flight + 4.9f * flight,
                (float)(at.Y - from.Y) / flight) + new Vector3((float)GD.RandRange(-0.4, 0.4), (float)GD.RandRange(-0.4, 0.4), (float)GD.RandRange(-0.4, 0.4));
            _hose.Emit(from.X, from.Y, from.Height, velocity, flight + 0.05f, 0.16f, 0.34f, new Color(0.84f, 0.92f, 0.98f, 0.8f), 0, 0, 9.8f, 0.1f,
                floor: node.Position.Height);
            if (GD.Randf() < 0.25f)
                _hose.Emit(at.X, at.Y, node.Position.Height + 0.5, new Vector3((float)GD.RandRange(-1.5, 1.5), (float)GD.RandRange(0.5, 2), (float)GD.RandRange(-1.5, 1.5)),
                    1.1f, 0.5f, 2, new Color(0.86f, 0.9f, 0.94f, 0.4f), 1.5f, 0, 2);
        }
        _hose.Advance(delta, _originX, _originY);
    }

    private void ReadyEmergency()
    {
        AddChild(_hose = new Effects.ParticlePool(400, false));
        _lamp = new BoxMesh { Size = new Vector3(0.35f, 0.18f, 0.45f) };
        _lampOff = new StandardMaterial3D { AlbedoColor = new Color(0.04f, 0.08f, 0.3f) };
        _lampOn = new StandardMaterial3D
        {
            AlbedoColor = new Color(0.25f, 0.55f, 1f), EmissionEnabled = true, Emission = new Color(0.15f, 0.4f, 1f), EmissionEnergyMultiplier = 4,
        };
    }

    private (Node3D, MeshInstance3D, MeshInstance3D) Lights(float height)
    {
        var root = new Node3D();
        var left = new MeshInstance3D { Mesh = _lamp, Position = new Vector3(0, height, -0.5f), MaterialOverride = _lampOff };
        var right = new MeshInstance3D { Mesh = _lamp, Position = new Vector3(0, height, 0.5f), MaterialOverride = _lampOff };
        root.AddChild(left);
        root.AddChild(right);
        AddChild(root);
        return (root, left, right);
    }

    private void Flash(MeshInstance3D left, MeshInstance3D right, bool on)
    {
        var first = (int)(_time * 6) % 2 == 0;
        left.MaterialOverride = on && first ? _lampOn : _lampOff;
        right.MaterialOverride = on && !first ? _lampOn : _lampOff;
    }

    /// <summary>Takes over the vehicles of this step.</summary>
    public void TickEmergency()
    {
        foreach (var node in _units.Values) node.Seen = false;
        foreach (var unit in _services.Emergency.Units)
        {
            if (!_units.TryGetValue(unit.Id, out var node))
            {
                var fire = unit.Kind == ServiceKind.Fire;
                var (root, left, right) = Lights(fire ? 2.75f : 2.5f);
                var body = ModelRegister.Vehicle(fire ? "truck-brandweer" : "ambulance");
                // a unit looks along +X
                body.Rotation = new Vector3(0, Mathf.Pi / 2, 0);
                root.AddChild(body);
                _units[unit.Id] = node = new UnitNode { Root = root, Left = left, Right = right, Position = unit.Position, Heading = unit.Heading };
            }
            (node.Previous, node.PreviousHeading) = (node.Position, node.Heading);
            (node.Position, node.Heading, node.Siren, node.Seen) = (unit.Position, unit.Heading, unit.Siren, true);
            (node.Kind, node.OnScene, node.Target) = (unit.Kind, unit.State == UnitState.OnScene, unit.Target);
            // a roaming vehicle that reappears elsewhere must not glide there
            if (node.Position.DistanceTo(node.Previous) > 30) node.Previous = node.Position;
        }
        // two of the crew beside a vehicle that has arrived; everybody's screen places them the same way
        foreach (var (id, node) in _units)
        {
            if (!node.Seen || !node.OnScene) continue;
            var (sin, cos) = Math.SinCos(node.Heading);
            for (var k = 0; k < 2; k++)
            {
                double along = k == 0 ? 0.6 : -1.4, aside = k == 0 ? 1.9 : 2.4;
                var at = new WorldPos(node.Position.X + cos * along - sin * aside, node.Position.Y + sin * along + cos * aside, node.Position.Height);
                var who = CrewIds + id * 2 + k;
                _people.Set(who, at, node.Heading + Math.PI / 2, 0, id * 31 + k, action: k == 0 ? CharacterAction.Crouch : CharacterAction.Talk);
                _people.Clothe(who, node.Kind == ServiceKind.Fire ? RoleOutfits.Fire : RoleOutfits.Ambulance);
            }
        }
        foreach (var (id, node) in _units)
            if (!node.Seen)
            {
                node.Root.QueueFree();
                _units.Remove(id);
            }
    }

    private void UpdateEmergency(float blend)
    {
        foreach (var node in _units.Values)
        {
            var at = new WorldPos(node.Previous.X + (node.Position.X - node.Previous.X) * blend,
                node.Previous.Y + (node.Position.Y - node.Previous.Y) * blend, node.Position.Height);
            var heading = node.PreviousHeading + Math.IEEERemainder(node.Heading - node.PreviousHeading, Math.Tau) * blend;
            node.Root.Position = Scene(at);
            node.Root.Rotation = new Vector3(0, (float)-heading, 0);
            Flash(node.Left, node.Right, node.Siren);
        }

        foreach (var player in _simulation.Players)
        {
            var on = player.Connected && _services.Emergency.SirenIsOn(player.Id);
            if (!_playerLights.TryGetValue(player.Id, out var lights))
            {
                if (!on) continue;
                _playerLights[player.Id] = lights = Lights(1.75f);
            }
            lights.Root.Visible = on;
            if (!on) continue;
            lights.Root.Position = Scene(player.Position);
            lights.Root.Rotation = new Vector3(0, (float)-player.Heading, 0);
            Flash(lights.Left, lights.Right, true);
        }
    }

    /// <summary>Appends the places of all running sirens, for the sound.</summary>
    public int CopySirens(Span<WorldPos> places)
    {
        var n = 0;
        foreach (var unit in _services.Emergency.Units)
            if (unit.Siren && n < places.Length) places[n++] = unit.Position;
        foreach (var player in _simulation.Players)
            if (player.Connected && _services.Emergency.SirenIsOn(player.Id) && n < places.Length) places[n++] = player.Position;
        return n;
    }
}
