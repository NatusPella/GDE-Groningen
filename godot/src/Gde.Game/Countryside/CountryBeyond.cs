using Gde.Countryside;
using Gde.Places;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>
/// The land that goes on past the border of the province (game/js/countryfield.js): made up parcels and tree rows where
/// no tile is, so that flying or looking over the edge shows country and no empty plate. A pure function of the spot, so
/// every player sees the same without a message.
/// </summary>
public sealed partial class CountryBeyond(WorldEdge edge, Func<(double X, double Y)> focus, Func<(double X, double Y)> origin,
    Func<double, double, bool> baked) : Node3D
{
    private const double Cell = 240;
    private const int Reach = 8, Side = 2 * Reach + 1;
    /// <summary>The baked tiles go a little past the border.</summary>
    private const double Clear = 420;
    private static readonly Color[] Crops = [new(0.34f, 0.5f, 0.22f), new(0.42f, 0.56f, 0.24f), new(0.72f, 0.62f, 0.3f), new(0.45f, 0.34f, 0.22f), new(0.3f, 0.45f, 0.2f), new(0.85f, 0.76f, 0.22f)];

    private MultiMesh _fields = null!, _trees = null!;
    private Node3D _land = null!;
    private (int I, int J) _built = (int.MinValue, 0);

    public override void _Ready()
    {
        AddChild(_land = new Node3D());
        var paint = new StandardMaterial3D { VertexColorUseAsAlbedo = true, Roughness = 1 };
        _fields = Instances(new PlaneMesh { Size = new Vector2((float)Cell - 5, (float)Cell - 5), Material = paint }, Side * Side);
        // crowns, not blocks: a row of them must read as trees from a plane
        _trees = Instances(new SphereMesh { Radius = 3, Height = 7, RadialSegments = 7, Rings = 3, Material = paint }, Side * Side * 6);
    }

    private MultiMesh Instances(Mesh mesh, int most)
    {
        var many = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = mesh, InstanceCount = most, VisibleInstanceCount = 0 };
        _land.AddChild(new MultiMeshInstance3D
        {
            Multimesh = many, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-2500, -20, -2500), new Vector3(5000, 100, 5000)),
        });
        return many;
    }

    public override void _Process(double delta)
    {
        if (edge.Empty) return;
        var (x, y) = focus();
        var (ox, oy) = origin();
        var at = ((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell));
        if (at != _built)
        {
            _built = at;
            Build(at.Item1, at.Item2);
        }
        _land.Position = new Vector3((float)(at.Item1 * Cell - ox), 0, (float)(at.Item2 * Cell - oy));
    }

    private void Build(int ci, int cj)
    {
        int fields = 0, trees = 0;
        for (var i = -Reach; i <= Reach; i++)
        for (var j = -Reach; j <= Reach; j++)
        {
            var (a, b) = (ci + i, cj + j);
            if (edge.PastLandBorder((a + 0.5) * Cell, (b + 0.5) * Cell) < Clear) continue;
            // real tiles go far past the border in places (the airport of Eelde): never a made up parcel over one
            if (baked(a * Cell, b * Cell) || baked((a + 1) * Cell, b * Cell) || baked(a * Cell, (b + 1) * Cell) || baked((a + 1) * Cell, (b + 1) * Cell)) continue;
            var hash = Parcel.Hash((ulong)(uint)a, (ulong)(uint)b);
            var middle = new Vector3((float)((i + 0.5) * Cell), 0.15f, (float)((j + 0.5) * Cell));
            _fields.SetInstanceTransform(fields, new Transform3D(Basis.Identity, middle));
            _fields.SetInstanceColor(fields++, Crops[hash % (ulong)Crops.Length]);
            // one field in four has a row of trees along a side
            if ((hash >> 8) % 4 != 0) continue;
            for (var k = 0; k < 6; k++)
            {
                _trees.SetInstanceTransform(trees, new Transform3D(Basis.Identity, middle + new Vector3((float)(-Cell / 2 + 20 + k * 40), 3.4f, (float)(-Cell / 2 + 3))));
                _trees.SetInstanceColor(trees++, new Color(0.16f, 0.32f, 0.16f));
            }
        }
        _fields.VisibleInstanceCount = fields;
        _trees.VisibleInstanceCount = trees;
    }
}
