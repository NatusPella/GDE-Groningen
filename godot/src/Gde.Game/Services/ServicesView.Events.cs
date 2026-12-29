using Gde.Core;
using Gde.Game.Characters;
using Gde.Services;
using Gde.World;
using Godot;

namespace Gde.Game.Services;

/// <summary>Stalls, stages, barriers and the public of the running events.</summary>
public sealed partial class ServicesView
{
    private const double EventBuildRange = 450, EventDropRange = 520;
    private const long CrowdIds = 1_000_000;

    private static readonly Color[] Accents = [new("c0392b"), new("1f4e9c"), new("2e7d4f"), new("c9a227"), new("7a3e8a"), new("d9722e")];

    private sealed class EventScene
    {
        public required Node3D Root;
        public readonly List<Node3D> Carousels = [];
        public bool Lit;
        /// <summary>Seconds since the event ended, below zero while it runs.</summary>
        public double Over = -1;
        public readonly List<(WorldPos Where, double Heading, int Seed, CharacterAction Action)> Crowd = [];
    }

    private readonly Dictionary<int, EventScene> _events = [];

    /// <summary>Called for every thing of an event: name, node, world position and height.</summary>
    public Action<string, MeshInstance3D, double, double, float>? EventPropBuilt;

    private void UpdateEvents(double delta)
    {
        var all = _services.Catalog.Events;
        for (var i = 0; i < all.Count; i++)
        {
            var e = all[i];
            var distance = FromFocus(e.Where);
            var built = _events.TryGetValue(i, out var scene);
            var running = _services.Agenda.IsRunning(i);
            if (!built)
            {
                if (!running || distance > EventBuildRange) continue;
                AddChild((_events[i] = scene = Build(e, i)).Root);
            }
            var standing = scene!.Crowd.Count;
            if (running && scene.Over >= 0)
            {
                // it started again while the last visitors were still there
                scene.Root.QueueFree();
                _events.Remove(i);
                continue;
            }
            if (!running)
            {
                // the stalls go at once, the public stays a while
                if (scene.Over < 0)
                {
                    foreach (var child in scene.Root.GetChildren()) child.QueueFree();
                    scene.Carousels.Clear();
                    scene.Over = 0;
                }
                else scene.Over += delta;
                standing = EventLinger.Remaining(standing, scene.Over);
            }
            if (distance > EventDropRange || standing == 0 && !running)
            {
                scene.Root.QueueFree();
                _events.Remove(i);
                continue;
            }
            scene.Root.Position = Scene(e.Where);
            foreach (var carousel in scene.Carousels) carousel.RotateY((float)delta * 0.6f);
            for (var k = 0; k < standing; k++)
            {
                var (where, heading, seed, action) = scene.Crowd[k];
                // afterwards nobody dances or waves at an empty stage
                if (!running) action = k % 3 == 0 ? CharacterAction.Talk : CharacterAction.Move;
                _people.Set(CrowdIds + i * EventLayout.MaxCrowd + k, where, heading, 0, seed, action: action);
            }
        }
    }

    private EventScene Build(CityEvent e, int index)
    {
        var scene = new EventScene { Root = new Node3D() };
        var accent = Accents[index % Accents.Length];
        var centre = e.Where;
        bool Open(double x, double y) => _services.World.Clear(centre.X, centre.Y, x, y) && !_services.Geography.InWater(x, y);

        foreach (var spot in EventLayout.Props(e))
        {
            if (!Open(centre.X + spot.Dx, centre.Y + spot.Dy)) continue;
            var node = Prop(spot.Prop, accent, new Vector3((float)spot.Dx, 0, (float)spot.Dy), (float)spot.Angle);
            scene.Root.AddChild(node);
            EventPropBuilt?.Invoke(spot.Prop, node, centre.X + spot.Dx, centre.Y + spot.Dy, (float)centre.Height);
            if (spot.Prop == "draaimolen") scene.Carousels.Add(node);
            if (spot.Prop == "podium" && e.Kind.Id == "concert" && !scene.Lit)
            {
                scene.Lit = true;
                node.AddChild(new ConcertLight());
            }
        }
        var crowd = EventLayout.Crowd(e);
        for (var k = 0; k < Math.Min(crowd.Length, EventLayout.CrowdCount(e)); k++)
        {
            var spot = crowd[k];
            var (x, y) = (centre.X + spot.Dx, centre.Y + spot.Dy);
            if (!Open(x, y)) continue;
            var seed = (int)(spot.Hue * 100000) + k;
            var action = (k % 5) switch
            {
                0 => CharacterAction.Talk,
                1 => e.Kind.Id is "concert" or "kermis" ? CharacterAction.Dance : CharacterAction.Move,
                2 => e.Kind.Id is "optocht" or "wielerronde" or "tewaterlating" ? CharacterAction.Wave : CharacterAction.Move,
                _ => CharacterAction.Move,
            };
            // the public looks to the middle, give or take
            var heading = Math.Atan2(-spot.Dy, -spot.Dx) + (spot.Angle - Math.PI) * 0.2;
            scene.Crowd.Add((new WorldPos(x, y), heading, seed, action));
        }
        if (e.Kind.Traffic <= 0) Barriers(scene.Root, e);
        scene.Root.AddChild(new Label3D
        {
            Text = T(e.Name), Position = new Vector3(0, 9, 0), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled,
            FontSize = 64, PixelSize = 0.015f, OutlineSize = 16,
        });
        return scene;
    }

    private static MeshInstance3D Prop(string id, Color accent, Vector3 at, float yaw) =>
        new() { Mesh = ServiceMeshes.Get(id, accent), Position = at, Rotation = new Vector3(0, yaw, 0) };

    /// <summary>A barrier across every car road where it enters the closed area.</summary>
    private void Barriers(Node3D root, CityEvent e)
    {
        foreach (var (at, yaw) in _services.Geography.Barriers(e))
            root.AddChild(Prop("dranghek", default, new Vector3((float)(at.X - e.Where.X), 0, (float)(at.Y - e.Where.Y)), (float)yaw));
    }
}
