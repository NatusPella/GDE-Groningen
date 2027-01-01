using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The level crossings near the viewer: posts with the St Andrew's cross, two flashing red lamps with hoods, bell box,
/// half or full barriers that follow the simulation, the rubber deck over the rails and the approach beacons
/// (game/js/railway3d.js). Follows <see cref="TrainSystem.Crossing"/>, so host and guest see the same.
/// </summary>
public sealed class CrossingMeshes(Node3D parent, TrainSystem trains, Func<double, double, double> ground,
    Func<double, double, double> surface, IReadOnlyList<(double X, double Y)[]> tracks)
{
    private const double Near = 500, Far = 600;
    private const float BoomUp = 1.45f, Range = 450;

    private sealed record Post(MeshInstance3D[] Lamps, Node3D? Boom, bool Light);
    private sealed record Site(Node3D Root, Post[] Posts);

    private static readonly Color White = new(0.91f, 0.91f, 0.89f), Dark = new(0.1f, 0.105f, 0.115f), Red = new(0.83f, 0.125f, 0.165f),
        Deck = new(0.19f, 0.19f, 0.2f), Rail = new(0.62f, 0.63f, 0.66f);

    private readonly Dictionary<int, Site> _built = [];
    private readonly Dictionary<int, Mesh> _booms = [];
    private readonly StandardMaterial3D _paint = new() { VertexColorUseAsAlbedo = true, Roughness = 0.9f, CullMode = BaseMaterial3D.CullModeEnum.Disabled };
    private readonly StandardMaterial3D _off = new() { AlbedoColor = new Color(0.23f, 0.05f, 0.04f), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
    private readonly StandardMaterial3D _on = new() { AlbedoColor = new Color(1f, 0.04f, 0.02f), EmissionEnabled = true, Emission = new Color(1f, 0.03f, 0.01f), EmissionEnergyMultiplier = 0.8f };
    private readonly Mesh _lamp = new CylinderMesh { TopRadius = 0.13f, BottomRadius = 0.13f, Height = 0.02f, RadialSegments = 12, Rings = 0 };

    public void Draw(double x, double y, double originX, double originY, double seconds)
    {
        for (var i = 0; i < trains.CrossingCount; i++)
        {
            var view = trains.Crossing(i);
            var distance = Math.Max(Math.Abs(view.Site.X - x), Math.Abs(view.Site.Y - y));
            if (!_built.TryGetValue(i, out var site))
            {
                if (distance > Near) continue;
                _built[i] = site = Build(view.Site);
            }
            else if (distance > Far)
            {
                site.Root.QueueFree();
                _built.Remove(i);
                continue;
            }
            site.Root.Position = new Vector3((float)(view.Site.X - originX), 0, (float)(view.Site.Y - originY));
            var boom = (float)view.Boom;
            var down = boom * boom * (3 - 2 * boom);
            var phase = view.Warning ? (int)(seconds * 1.9) % 2 : -1;
            for (var p = 0; p < site.Posts.Length; p++)
            {
                var post = site.Posts[p];
                if (post.Boom is { } arm)
                {
                    arm.Rotation = new Vector3(0, arm.Rotation.Y, BoomUp * (1 - down));
                    // driven off
                    arm.Visible = !trains.IsSnapped(i, p);
                }
                for (var l = 0; l < 2; l++) post.Lamps[l].MaterialOverride = post.Light && phase == l ? _on : _off;
            }
        }
    }

    // the rails through the deck: every track that cuts this road here, on top of the road
    private void Rails(SurfaceTool mesh, CrossingSite site, CrossingRoad road)
    {
        double ux = Math.Cos(road.Angle), uy = Math.Sin(road.Angle);
        foreach (var track in tracks)
            for (var i = 1; i < track.Length; i++)
            {
                var (ax, ay) = track[i - 1];
                double dx = track[i].X - ax, dy = track[i].Y - ay, length = Math.Sqrt(dx * dx + dy * dy);
                var cross = ux * dy - uy * dx;
                if (length < 0.05 || Math.Abs(cross) < 0.25 * length) continue;
                double qx = ax - road.X, qy = ay - road.Y;
                double along = (qx * dy - qy * dx) / cross, t = (qx * uy - qy * ux) / cross;
                if (t < 0 || t > 1 || along < road.From - 1.6 || along > road.To + 1.6) continue;
                double x = road.X + ux * along, y = road.Y + uy * along;
                // across the road and the pavements beside it
                var half = (road.Width / 2 + 2) / (Math.Abs(cross) / length);
                var turn = new Basis(Vector3.Up, (float)-Math.Atan2(dy, dx));
                var top = new Vector3((float)(x - site.X), (float)surface(x, y) + 0.16f, (float)(y - site.Y));
                foreach (var z in (ReadOnlySpan<float>)[-0.75f, 0.75f])
                    Box(mesh, new Transform3D(turn, top), new Vector3(0, 0, z), new Vector3((float)(2 * half), 0.02f, 0.1f), Rail);
            }
    }

    private Site Build(CrossingSite site)
    {
        var root = new Node3D { Name = "Crossing" };
        var mesh = new SurfaceTool();
        mesh.Begin(Mesh.PrimitiveType.Triangles);
        foreach (var road in site.Roads)
        {
            // the rubber deck between and beside the rails
            var mid = (road.From + road.To) / 2;
            double cx = road.X + Math.Cos(road.Angle) * mid - site.X, cy = road.Y + Math.Sin(road.Angle) * mid - site.Y;
            // on the road itself: it can lie above the ground, and would cover the deck and the track (#1973)
            var at = new Vector3((float)cx, (float)surface(site.X + cx, site.Y + cy) + 0.1f, (float)cy);
            Box(mesh, new Transform3D(new Basis(Vector3.Up, (float)-road.Angle), at), Vector3.Zero, new Vector3((float)(road.To - road.From + 3.2), 0.09f, (float)road.Width), Deck);
            Rails(mesh, site, road);
            foreach (var beacon in road.Beacons ?? [])
            {
                var post = new Transform3D(new Basis(Vector3.Up, (float)-beacon.Angle),
                    new Vector3((float)(beacon.X - site.X), (float)ground(beacon.X, beacon.Y), (float)(beacon.Y - site.Y)));
                Box(mesh, post, new Vector3(0, 0.95f, 0), new Vector3(0.04f, 1.3f, 0.36f), White);
                for (var k = 0; k < beacon.Stripes; k++)
                {
                    var stripe = post * new Transform3D(new Basis(Vector3.Right, 0.45f), new Vector3(0, 1.38f - k * 0.34f, 0));
                    Box(mesh, stripe, Vector3.Zero, new Vector3(0.05f, 0.13f, 0.38f), Red);
                }
            }
        }

        var posts = new List<Post>();
        foreach (var p in CrossingLayout.Posts(site))
        {
            var foot = new Vector3((float)(p.X - site.X), (float)ground(p.X, p.Y), (float)(p.Y - site.Y));
            var face = new Transform3D(new Basis(Vector3.Up, (float)-p.FaceAngle), foot);
            Box(mesh, face, new Vector3(0, 1.65f, 0), new Vector3(0.13f, 3.3f, 0.13f), White);
            Box(mesh, face, new Vector3(0, 1.2f, 0), new Vector3(0.15f, 0.32f, 0.15f), Red);
            Box(mesh, face, new Vector3(0.05f, 2.3f, 0), new Vector3(0.06f, 0.4f, 0.95f), Dark);
            foreach (var z in (ReadOnlySpan<float>)[-0.26f, 0.26f]) Box(mesh, face, new Vector3(0.15f, 2.47f, z), new Vector3(0.16f, 0.02f, 0.3f), Dark);
            Box(mesh, face, new Vector3(0.11f, 1.8f, 0), new Vector3(0.2f, 0.26f, 0.2f), Dark);
            Box(mesh, face, new Vector3(0.25f, 1.8f, 0), new Vector3(0.16f, 0.16f, 0.16f), White);
            foreach (var turn in (ReadOnlySpan<float>)[Mathf.Pi / 4, -Mathf.Pi / 4])
            {
                var board = face * new Transform3D(new Basis(Vector3.Right, turn), new Vector3(0.06f, 2.95f, 0));
                Box(mesh, board, Vector3.Zero, new Vector3(0.03f, 0.2f, 1.25f), Red);
                Box(mesh, board, new Vector3(0.012f, 0, 0), new Vector3(0.02f, 0.1f, 1.17f), White);
            }

            var lamps = new MeshInstance3D[2];
            for (var l = 0; l < 2; l++)
            {
                lamps[l] = new MeshInstance3D
                {
                    Mesh = _lamp,
                    Transform = face * new Transform3D(new Basis(Vector3.Back, Mathf.Pi / 2), new Vector3(0.09f, 2.3f, l == 0 ? -0.26f : 0.26f)),
                    MaterialOverride = _off,
                    VisibilityRangeEnd = Range,
                };
                root.AddChild(lamps[l]);
            }

            Node3D? arm = null;
            if (p.Motor)
            {
                var turned = new Transform3D(new Basis(Vector3.Up, (float)-p.BoomAngle), foot);
                Box(mesh, turned, new Vector3(0, 0.45f, 0.3f), new Vector3(0.45f, 0.9f, 0.4f), White);
                if (p.Boom)
                {
                    arm = new Node3D { Position = turned * new Vector3(0, 0.95f, 0.3f), Rotation = new Vector3(0, (float)-p.BoomAngle, BoomUp) };
                    arm.AddChild(new MeshInstance3D { Mesh = Boom(p.BoomLength), VisibilityRangeEnd = Range });
                    root.AddChild(arm);
                }
            }
            posts.Add(new Post(lamps, arm, p.Light));
        }

        root.AddChild(new MeshInstance3D { Mesh = mesh.Commit(), MaterialOverride = _paint, VisibilityRangeEnd = Range });
        parent.AddChild(root);
        return new Site(root, [.. posts]);
    }

    // red and white bands, one mesh per length in decimetres
    private Mesh Boom(double length)
    {
        var key = (int)Math.Round(length * 10);
        if (_booms.TryGetValue(key, out var found)) return found;
        var mesh = new SurfaceTool();
        mesh.Begin(Mesh.PrimitiveType.Triangles);
        var total = key / 10f;
        for (var (from, band) = (0f, 0); from < total; (from, band) = (from + 0.3f, band + 1))
        {
            var piece = Math.Min(0.3f, total - from);
            Box(mesh, Transform3D.Identity, new Vector3(0.1f + from + piece / 2, 0, 0), new Vector3(piece, 0.09f, 0.07f), band % 2 == 0 ? Red : White);
        }
        var built = mesh.Commit();
        built.SurfaceSetMaterial(0, _paint);
        return _booms[key] = built;
    }

    private static readonly (Vector3 Normal, Vector3 U, Vector3 V)[] Faces =
    [
        (Vector3.Right, Vector3.Back, Vector3.Up), (Vector3.Left, Vector3.Forward, Vector3.Up), (Vector3.Up, Vector3.Right, Vector3.Back),
        (Vector3.Down, Vector3.Right, Vector3.Forward), (Vector3.Back, Vector3.Left, Vector3.Up), (Vector3.Forward, Vector3.Right, Vector3.Up),
    ];

    private static void Box(SurfaceTool mesh, Transform3D at, Vector3 centre, Vector3 size, Color color)
    {
        foreach (var (normal, u, v) in Faces)
        {
            Vector3 P(float a, float b) => at * (centre + (normal + u * a + v * b) * size / 2);
            var n = (at.Basis * normal).Normalized();
            foreach (var corner in (ReadOnlySpan<Vector3>)[P(-1, -1), P(1, 1), P(1, -1), P(-1, -1), P(-1, 1), P(1, 1)])
            {
                mesh.SetNormal(n);
                mesh.SetColor(color);
                mesh.AddVertex(corner);
            }
        }
    }
}
