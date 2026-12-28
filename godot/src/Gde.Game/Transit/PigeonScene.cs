using Gde.Core;
using Gde.Game.Craft;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The pigeon in the world: the flocks at the spots and the loft, yellow columns over what the story asks, droppings on
/// the ground and the lines under the screen that say which keys matter now. Reads the simulation, holds no game state.
/// </summary>
public sealed partial class PigeonScene(GameSession session, Texts texts) : Node3D
{
    private const int KeepSplats = 40;
    private const double FlockReach = 90;

    private readonly List<(Node3D Node, double X, double Y)> _flocks = [];
    private readonly List<(MeshInstance3D Node, double X, double Y)> _splats = [];
    private readonly Dictionary<PlayerId, int> _drops = [];
    private readonly List<(MeshInstance3D Node, Label3D Name)> _columns = [];
    private readonly StandardMaterial3D _yellow = new() { AlbedoColor = new Color(1, 0.82f, 0.15f, 0.45f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
    private readonly StandardMaterial3D _white = new() { AlbedoColor = new Color(0.95f, 0.94f, 0.9f) };
    private readonly StandardMaterial3D _grey = new() { AlbedoColor = new Color(0.55f, 0.57f, 0.62f) };
    private readonly StandardMaterial3D _wood = new() { AlbedoColor = new Color(0.45f, 0.32f, 0.2f) };

    private string T(string key, params object[] args) => string.Format(texts[new TextKey(key)], args);

    /// <summary>The text under the score: the keys for what the bird does now, and the way to the nearest target.</summary>
    public string Lines(Pigeon bird)
    {
        var key = bird.Grounded ? Near(bird, PigeonSystem.Feeder, 8) ? "transit.pigeon.keys.food" : "transit.pigeon.keys.ground" : "transit.pigeon.keys.fly";
        var lines = T(key);
        if (session.PigeonTargets(bird.Player) is not { Targets: { Count: > 0 } targets }) return lines;
        var i = PigeonGuide.Nearest(targets, bird.X, bird.Y);
        var t = targets[i];
        var far = Math.Sqrt(Math.Pow(t.X - bird.X, 2) + Math.Pow(t.Y - bird.Y, 2));
        var height = bird.Altitude < t.Low ? "transit.pigeon.higher" : bird.Altitude > t.High ? "transit.pigeon.lower" : null;
        return lines + "\n" + T("transit.pigeon.target", targets.Count, PigeonGuide.Distance(far),
            T("transit.pigeon.dir." + PigeonGuide.Direction(bird.Heading, bird.X, bird.Y, t.X, t.Y))) + (height is null ? "" : " · " + T(height));
    }

    private static bool Near(Pigeon bird, (double X, double Y) spot, double reach) => Math.Abs(bird.X - spot.X) <= reach && Math.Abs(bird.Y - spot.Y) <= reach;

    public void Update(PlayerId me, WorldPos focus, double originX, double originY)
    {
        if (_flocks.Count == 0) Build();
        double Ground(double x, double y) => session.World.Terrain!.TerrainHeight(x, y);
        Vector3 At(double x, double y, double z) => new((float)(x - originX), (float)z, (float)(y - originY));
        foreach (var (node, x, y) in _flocks)
        {
            node.Visible = Math.Abs(x - focus.X) < FlockReach && Math.Abs(y - focus.Y) < FlockReach;
            if (node.Visible) node.Position = At(x, y, Ground(x, y));
        }
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (session.Craft.Pigeons.Of(players[i].Id) is not { } bird) { _drops.Remove(players[i].Id); continue; }
            var seen = _drops.GetValueOrDefault(bird.Player);
            if (bird.Drops == seen) continue;
            _drops[bird.Player] = bird.Drops;
            if (Math.Abs(bird.DropX - focus.X) > FlockReach * 4 || Math.Abs(bird.DropY - focus.Y) > FlockReach * 4) continue;
            var splat = new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.22f, BottomRadius = 0.28f, Height = 0.02f, RadialSegments = 9 }, MaterialOverride = _white };
            AddChild(splat);
            _splats.Add((splat, bird.DropX, bird.DropY));
            if (_splats.Count <= KeepSplats) continue;
            _splats[0].Node.QueueFree();
            _splats.RemoveAt(0);
        }
        foreach (var (node, x, y) in _splats) node.Position = At(x, y, Ground(x, y) + 0.03);

        var targets = session.Craft.Pigeons.Of(me) is not null || session.PigeonTargets(me) is not null ? session.PigeonTargets(me)?.Targets : null;
        var count = targets?.Count ?? 0;
        while (_columns.Count < count)
        {
            var column = new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 1.2f, BottomRadius = 1.2f, Height = 1, RadialSegments = 10, CapTop = false, CapBottom = false }, MaterialOverride = _yellow };
            var name = new Label3D { Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, FontSize = 48, PixelSize = 0.012f, OutlineSize = 10, NoDepthTest = true };
            AddChild(column);
            AddChild(name);
            _columns.Add((column, name));
        }
        for (var i = 0; i < _columns.Count; i++)
        {
            var (column, name) = _columns[i];
            column.Visible = name.Visible = i < count;
            if (i >= count) continue;
            var t = targets![i];
            var ground = Ground(t.X, t.Y);
            var top = t.High < 120 ? t.High : 40;
            column.Position = At(t.X, t.Y, ground + (t.Low + top) / 2);
            column.Scale = new Vector3(1, (float)(top - t.Low), 1);
            name.Position = At(t.X, t.Y, ground + top + 1.5);
            name.Text = T("transit.pigeon.mark", i + 1);
        }
    }

    // a handful of pecking pigeons at every spot, and the wooden loft at the allotments
    private void Build()
    {
        foreach (var spot in PigeonSystem.Spots)
        {
            var flock = new Node3D { Visible = false };
            for (var i = 0; i < 5; i++)
            {
                var a = i * 2.4f;
                var bird = new Node3D { Position = new Vector3(Mathf.Cos(a) * (0.6f + i * 0.25f), 0, Mathf.Sin(a) * (0.6f + i * 0.25f)), Rotation = new Vector3(0, a * 1.7f, 0) };
                bird.AddChild(Box(new Vector3(0.14f, 0.14f, 0.3f), new Vector3(0, 0.14f, 0), _grey));
                bird.AddChild(Box(new Vector3(0.09f, 0.09f, 0.09f), new Vector3(0, 0.25f, -0.16f), _grey));
                flock.AddChild(bird);
            }
            if (spot == PigeonSystem.Loft)
            {
                flock.AddChild(Box(new Vector3(0.18f, 1.6f, 0.18f), new Vector3(-0.8f, 0.8f, -2), _wood));
                flock.AddChild(Box(new Vector3(0.18f, 1.6f, 0.18f), new Vector3(0.8f, 0.8f, -2), _wood));
                flock.AddChild(Box(new Vector3(2.2f, 1.2f, 1.4f), new Vector3(0, 2.2f, -2), _wood));
                flock.AddChild(Box(new Vector3(2.5f, 0.15f, 1.7f), new Vector3(0, 2.9f, -2), _white));
            }
            AddChild(flock);
            _flocks.Add((flock, spot.X, spot.Y));
        }
    }

    private static MeshInstance3D Box(Vector3 size, Vector3 at, Material material) => new() { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = material };
}
