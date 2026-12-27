using Gde.Activities;
using Gde.Core;
using Gde.Progress;
using Godot;

namespace Gde.Game.City;

/// <summary>
/// What there is to find, standing in the street: the city eggs, the works of art, the viewpoints and the little
/// secrets (game/js/geheimen.js). Only the ones near by have a node; meshes are shared per kind.
/// </summary>
public partial class CollectiblesView : Node3D
{
    private const double Near = 160;

    private sealed record Spot(string Set, CollectionItem Item)
    {
        public double X, Y, Height;
        public bool Placed;
        public Node3D? Node;
    }

    private readonly GameSession _session = null!;
    private readonly PlayerId _me;
    private readonly List<Spot> _spots = [];
    private readonly Dictionary<string, ArrayMesh> _meshes = [];
    private readonly StandardMaterial3D _paint = new() { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.6f };
    private readonly StandardMaterial3D _gold = new() { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Metallic = 0.7f, Roughness = 0.3f, EmissionEnabled = true, Emission = new(0.25f, 0.18f, 0.02f) };
    private double _look, _time;

    private readonly Ui.Texts _texts = Ui.Texts.Load();

    public CollectiblesView() => throw new NotSupportedException();

    public CollectiblesView(GameSession session, PlayerId me) => (_session, _me) = (session, me);

    public override void _Ready()
    {
        foreach (var (set, collection) in _session.Activities.Data.Collections)
            // the recognisable places are the buildings themselves, wreck finds lie under water
            if (set is "eierballen" or "kunstwerken" or "uitkijkpunten" or "geheimen")
                foreach (var item in collection.Items)
                    if (item is { X: { } x, Y: { } y }) _spots.Add(new Spot(set, item) { X = x, Y = y });
    }

    /// <summary>Metres to the nearest egg standing in the street and not yet found, else infinity.</summary>
    public double NearestEgg(WorldPos focus, out WorldPos where)
    {
        var best = double.PositiveInfinity;
        where = default;
        foreach (var spot in _spots)
        {
            if (spot.Node is null || spot.Set != "eierballen") continue;
            var at = new WorldPos(spot.X, spot.Y, spot.Height);
            var d = Math.Sqrt((spot.X - focus.X) * (spot.X - focus.X) + (spot.Y - focus.Y) * (spot.Y - focus.Y));
            if (d < best) (best, where) = (d, at);
        }
        return best;
    }

    public void UpdateFrame(double delta, double originX, double originY, WorldPos focus)
    {
        _time += delta;
        if ((_look -= delta) <= 0)
        {
            _look = 0.5;
            Refresh(focus);
        }
        for (var i = 0; i < _spots.Count; i++)
        {
            var spot = _spots[i];
            if (spot.Node is not { } node) continue;
            node.Position = new Vector3((float)(spot.X - originX), (float)spot.Height, (float)(spot.Y - originY));
            if (spot.Set == "eierballen") node.Position += new Vector3(0, 0.12f * MathF.Sin((float)_time * 2.4f + i), 0);
            if (spot.Set == "eierballen") node.Rotation = new Vector3(0, (float)_time, 0);
        }
    }

    private void Refresh(WorldPos focus)
    {
        var night = _session.Clock.Hour < 6 || _session.Clock.Hour >= 22;
        foreach (var spot in _spots)
        {
            var reach = spot.Item.Id is "ufo" or "peerd" ? 3 * Near : Near;
            var show = Math.Abs(spot.X - focus.X) < reach && Math.Abs(spot.Y - focus.Y) < reach
                && (spot.Item.Time != "night" || night)
                // an egg is gone once it is yours; the rest stays where it is
                && (spot.Set != "eierballen" || !_session.Activities.HasFound(_me, spot.Set, spot.Item.Id));
            if (!show)
            {
                spot.Node?.QueueFree();
                spot.Node = null;
                continue;
            }
            if (spot.Node is null) spot.Node = Build(spot);
        }
    }

    private Node3D Build(Spot spot)
    {
        var terrain = _session.World.Terrain!;
        if (spot.Set == "eierballen" && !spot.Placed)
        {
            (spot.X, spot.Y) = ExplorationSystem.Open(spot.Item.X!.Value, spot.Item.Y!.Value, (x, y) => terrain.CanStand(x, y, _session.World.GroundHeight(x, y)));
            spot.Placed = true;
        }
        var id = spot.Item.Id;
        // the door, the tower statue, the ducks and the bike do not stand on the ground where the item is found
        var (dx, dy, height, turn) = id switch
        {
            "kamer" => (0.37, 3.55, 0.0, MathF.PI / 2),
            "peerd" => (0.0, 0.0, 95.3, 0.6f),
            "ufo" => (0.0, 0.0, 55.0, 0f),
            "fiets" => (0.0, 0.0, 4.6, 0.8f),
            "eendjes" => (-29.8, 16.0, -2.3, 0f),
            "automaat" => (1.3, 0.0, 0.0, -MathF.PI / 2),
            "bankje" => (0.0, -1.2, 0.0, 0f),
            "jelle" => (1.9, -0.4, 0.0, 0f),
            _ => (0.0, 0.0, 0.0, 0f),
        };
        var node = new Node3D { Rotation = new Vector3(0, turn, 0) };
        var kind = spot.Set == "geheimen" ? id : spot.Set;
        if (spot.Set == "geheimen")
        {
            (spot.X, spot.Y) = (spot.Item.X!.Value + dx, spot.Item.Y!.Value + dy);
            spot.Height = terrain.TerrainHeight(spot.X, spot.Y) + height;
        }
        else spot.Height = terrain.TerrainHeight(spot.X, spot.Y);
        if (!_meshes.TryGetValue(kind, out var mesh)) _meshes[kind] = mesh = Shape(kind);
        node.AddChild(new MeshInstance3D { Mesh = mesh, MaterialOverride = kind is "eierballen" or "peerd" or "jelle" ? _gold : _paint });
        if (id == "automaat") node.AddChild(Board(_texts[new("city.board.automat")], new Vector3(0, 1.75f, 0.2f), 0.004f));
        if (id == "bankje") node.AddChild(Board(_texts[new("city.board.bench")], new Vector3(0, 0.7f, -0.2f), 0.0016f));
        if (id == "eendjes") node.AddChild(Board(_texts[new("city.board.ducks")], new Vector3(29.8f, 3.5f, -16), 0.004f));
        AddChild(node);
        return node;
    }

    private static Label3D Board(string text, Vector3 at, float pixel) => new()
    {
        Text = text, Position = at, PixelSize = pixel, FontSize = 48, OutlineSize = 12, Modulate = new(1, 0.97f, 0.85f), OutlineModulate = new(0.5f, 0.1f, 0.08f),
    };

    private sealed class Builder
    {
        private readonly List<Vector3> _positions = [], _normals = [];
        private readonly List<Color> _colors = [];

        public Builder Part(PrimitiveMesh part, Vector3 at, Color color, Basis? turn = null)
        {
            var arrays = part.GetMeshArrays();
            var positions = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            var normals = arrays[(int)Mesh.ArrayType.Normal].AsVector3Array();
            var basis = turn ?? Basis.Identity;
            var normalBasis = basis.Inverse().Transposed();
            foreach (var i in arrays[(int)Mesh.ArrayType.Index].AsInt32Array())
            {
                _positions.Add(basis * positions[i] + at);
                _normals.Add((normalBasis * normals[i]).Normalized());
                _colors.Add(color);
            }
            return this;
        }

        public Builder Box(float x, float y, float z, float width, float height, float depth, Color color, Basis? turn = null) =>
            Part(new BoxMesh { Size = new Vector3(width, height, depth) }, new Vector3(x, y, z), color, turn);

        public Builder Ball(float x, float y, float z, float radius, float height, Color color) =>
            Part(new SphereMesh { Radius = radius, Height = height, RadialSegments = 10, Rings = 5 }, new Vector3(x, y, z), color);

        public Builder Tube(float x, float y, float z, float top, float bottom, float height, Color color) =>
            Part(new CylinderMesh { TopRadius = top, BottomRadius = bottom, Height = height, RadialSegments = 14, Rings = 0 }, new Vector3(x, y, z), color);

        public ArrayMesh Build()
        {
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = _positions.ToArray();
            arrays[(int)Mesh.ArrayType.Normal] = _normals.ToArray();
            arrays[(int)Mesh.ArrayType.Color] = _colors.ToArray();
            var mesh = new ArrayMesh();
            mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
            return mesh;
        }
    }

    private static ArrayMesh Shape(string kind)
    {
        var b = new Builder();
        Color wood = new(0.23f, 0.15f, 0.09f), brass = new(0.78f, 0.64f, 0.29f), stone = new(0.72f, 0.7f, 0.65f), metal = new(0.17f, 0.18f, 0.19f),
            hedge = new(0.18f, 0.35f, 0.16f), white = new(0.95f, 0.95f, 0.95f), red = new(0.78f, 0.15f, 0.12f), blue = new(0.18f, 0.44f, 0.82f);
        switch (kind)
        {
            case "eierballen":
                b.Ball(0, 0.75f, 0, 0.28f, 0.5f, new(0.95f, 0.72f, 0.2f)).Tube(0, 0.03f, 0, 0.45f, 0.45f, 0.02f, brass);
                break;
            case "kunstwerken":
                b.Box(0, 0.45f, 0, 0.9f, 0.9f, 0.9f, stone).Part(new TorusMesh { InnerRadius = 0.35f, OuterRadius = 0.55f, Rings = 16, RingSegments = 8 },
                    new Vector3(0, 1.5f, 0), new(0.75f, 0.35f, 0.2f), new Basis(Vector3.Right, MathF.PI / 2)).Ball(0, 1.5f, 0, 0.18f, 0.36f, blue);
                break;
            case "uitkijkpunten":
                b.Tube(0, 0.6f, 0, 0.06f, 0.1f, 1.2f, metal).Box(0, 1.3f, 0.05f, 0.22f, 0.24f, 0.6f, blue).Box(0, 1.32f, 0.37f, 0.14f, 0.14f, 0.06f, metal);
                break;
            case "kamer":
                b.Box(0.03f, 0.48f, 0, 0.1f, 0.95f, 0.62f, wood).Box(0.09f, 0.8f, 0, 0.06f, 0.1f, 0.2f, brass).Ball(0.1f, 0.48f, 0.2f, 0.04f, 0.08f, brass);
                break;
            case "ufo":
                b.Tube(0, 0, 0, 2.5f, 7, 1.2f, new(0.55f, 0.6f, 0.66f)).Tube(0, -0.9f, 0, 7, 3, 0.6f, metal).Ball(0, 0.8f, 0, 2.4f, 2.8f, new(0.55f, 0.95f, 0.8f));
                for (var i = 0; i < 8; i++) b.Ball(MathF.Cos(i * MathF.Tau / 8) * 6, -0.4f, MathF.Sin(i * MathF.Tau / 8) * 6, 0.45f, 0.9f, i % 2 == 0 ? new(1, 0.9f, 0.3f) : new(0.4f, 1, 0.5f));
                break;
            case "peerd":
                Color bronze = new(0.45f, 0.32f, 0.18f);
                b.Box(0, 1.9f, 0, 2.6f, 1.2f, 0.8f, bronze).Box(1.3f, 2.9f, 0, 0.6f, 1.6f, 0.45f, bronze, new Basis(Vector3.Back, -0.4f))
                    .Box(1.95f, 3.55f, 0, 1, 0.55f, 0.45f, bronze).Box(-1.5f, 2.1f, 0, 0.3f, 1.3f, 0.25f, bronze, new Basis(Vector3.Back, -0.5f));
                foreach (var x in (ReadOnlySpan<float>)[-1, 1])
                foreach (var z in (ReadOnlySpan<float>)[-0.28f, 0.28f]) b.Box(x, 0.7f, z, 0.28f, 1.4f, 0.24f, bronze);
                break;
            case "jelle":
                foreach (var z in (ReadOnlySpan<float>)[-1.15f, 1.15f]) b.Box(0, 0.22f, z, 2.6f, 0.45f, 0.3f, hedge);
                b.Box(1.15f, 0.22f, 0, 0.3f, 0.45f, 2, hedge).Box(0, 0.25f, 0, 0.4f, 0.5f, 0.4f, stone).Box(0, 0.75f, 0, 0.18f, 0.35f, 0.12f, brass).Ball(0, 1.02f, 0, 0.09f, 0.18f, brass)
                    .Tube(0.7f, 0.8f, 0.7f, 0.02f, 0.02f, 1.6f, white).Box(0.95f, 1.42f, 0.7f, 0.5f, 0.33f, 0.02f, white).Box(0.95f, 1.42f, 0.71f, 0.5f, 0.08f, 0.02f, blue);
                break;
            case "automaat":
                b.Box(0, 1.05f, 0, 1.3f, 1.7f, 0.32f, new(0.91f, 0.82f, 0.48f));
                for (var r = 0; r < 3; r++)
                    for (var k = 0; k < 3; k++) b.Box(-0.38f + k * 0.38f, 0.62f + r * 0.38f, 0.17f, 0.32f, 0.3f, 0.02f, new(0.35f, 0.24f, 0.08f));
                break;
            case "bankje":
                foreach (var z in (ReadOnlySpan<float>)[-0.12f, 0.05f]) b.Box(0, 0.45f, z, 1.7f, 0.04f, 0.14f, wood);
                foreach (var y in (ReadOnlySpan<float>)[0.62f, 0.78f]) b.Box(0, y, -0.24f, 1.7f, 0.12f, 0.03f, wood);
                foreach (var x in (ReadOnlySpan<float>)[-0.75f, 0.75f]) b.Box(x, 0.22f, -0.05f, 0.05f, 0.45f, 0.4f, metal).Box(x, 0.6f, -0.26f, 0.05f, 0.55f, 0.05f, metal);
                break;
            case "eendjes":
                ReadOnlySpan<Color> ducks = [new(0.95f, 0.82f, 0.18f), red, blue, new(0.18f, 0.63f, 0.29f), new(0.94f, 0.48f, 0.69f), new(0.94f, 0.54f, 0.12f)];
                for (var i = 0; i < ducks.Length; i++)
                {
                    var z = -5 + i * 2f;
                    b.Ball(0, 0.12f, z, 0.34f, 0.5f, ducks[i]).Ball(0.26f, 0.45f, z, 0.19f, 0.38f, ducks[i]).Box(0.46f, 0.43f, z, 0.14f, 0.07f, 0.1f, new(0.94f, 0.54f, 0.12f));
                }
                foreach (var z in (ReadOnlySpan<float>)[-7, 7]) b.Tube(-1, 0.15f, z, 0.25f, 0.3f, 0.5f, red).Tube(92, 0.15f, z, 0.25f, 0.3f, 0.5f, white);
                b.Tube(29.8f, 2.9f, -16, 0.05f, 0.05f, 1.1f, wood);
                break;
            default: // the bike in the tree
                foreach (var x in (ReadOnlySpan<float>)[-0.55f, 0.55f])
                    b.Part(new TorusMesh { InnerRadius = 0.3f, OuterRadius = 0.37f, Rings = 18, RingSegments = 6 }, new Vector3(x, 0, 0), metal, new Basis(Vector3.Right, MathF.PI / 2));
                b.Box(-0.3f, 0, 0, 0.5f, 0.045f, 0.045f, blue).Box(0.12f, 0.42f, 0, 0.62f, 0.045f, 0.045f, blue).Box(-0.11f, 0.23f, 0, 0.045f, 0.48f, 0.045f, blue, new Basis(Vector3.Back, 0.27f))
                    .Box(0.19f, 0.21f, 0, 0.045f, 0.63f, 0.045f, blue, new Basis(Vector3.Back, -0.84f)).Box(-0.2f, 0.52f, 0, 0.22f, 0.05f, 0.1f, metal).Box(0.38f, 0.64f, 0, 0.04f, 0.04f, 0.5f, metal);
                break;
        }
        return b.Build();
    }
}
