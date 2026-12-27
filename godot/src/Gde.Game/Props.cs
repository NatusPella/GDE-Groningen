using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Low-poly street furniture and trees, one single-surface mesh per kind with vertex colours, drawn as multimeshes.
/// Trees are 10 m tall at scale 1; things with a front face +Z.
/// </summary>
public static class Props
{
    private static readonly Color Metal = new(0.23f, 0.25f, 0.27f), Dark = new(0.13f, 0.14f, 0.16f), Wood = new(0.45f, 0.31f, 0.2f),
        Trunk = new(0.3f, 0.23f, 0.16f), Light = new(0.95f, 0.88f, 0.62f), Glass = new(0.55f, 0.68f, 0.72f);

    private sealed class Builder
    {
        private readonly List<Vector3> _positions = [];
        private readonly List<Vector3> _normals = [];
        private readonly List<Color> _colors = [];

        private Builder Append(PrimitiveMesh part, Transform3D at, Color color)
        {
            var arrays = part.GetMeshArrays();
            var positions = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            var normals = arrays[(int)Mesh.ArrayType.Normal].AsVector3Array();
            var normalBasis = at.Basis.Inverse().Transposed();
            foreach (var i in arrays[(int)Mesh.ArrayType.Index].AsInt32Array())
            {
                _positions.Add(at * positions[i]);
                _normals.Add((normalBasis * normals[i]).Normalized());
                _colors.Add(color);
            }
            return this;
        }

        /// <summary>A blade of grass: one triangle, seen from both sides, lit as the ground is.</summary>
        public Builder Blade(float x, float z, float yaw, float height, Color color)
        {
            var side = new Vector3(MathF.Cos(yaw), 0, MathF.Sin(yaw)) * 0.05f;
            var foot = new Vector3(x, 0, z);
            var tip = new Vector3(x + side.Z, height, z - side.X);
            foreach (var corner in (ReadOnlySpan<Vector3>)[foot - side, tip, foot + side, foot + side, tip, foot - side])
            {
                _positions.Add(corner);
                _normals.Add(Vector3.Up);
                _colors.Add(color);
            }
            return this;
        }

        public Builder Box(float x, float y, float z, float width, float height, float depth, Color color) =>
            Append(new BoxMesh { Size = new Vector3(width, height, depth) }, new Transform3D(Basis.Identity, new Vector3(x, y, z)), color);

        public Builder Post(float x, float z, float from, float to, float radius, Color color, float topRadius = -1) =>
            Append(new CylinderMesh { TopRadius = topRadius < 0 ? radius : topRadius, BottomRadius = radius, Height = to - from, RadialSegments = 5, Rings = 0 },
                new Transform3D(Basis.Identity, new Vector3(x, (from + to) / 2, z)), color);

        public Builder Blob(float x, float y, float z, float radius, float height, Color color) =>
            Append(new SphereMesh { Radius = radius, Height = height, RadialSegments = 7, Rings = 3 }, new Transform3D(Basis.Identity, new Vector3(x, y, z)), color);

        public Builder Canopy(float x, float y, float z, float radius, float height, Color color) =>
            Append(new SphereMesh { Radius = radius, Height = height, RadialSegments = 4, Rings = 1 }, new Transform3D(Basis.Identity, new Vector3(x, y, z)), color);

        public Mesh Build()
        {
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = _positions.ToArray();
            arrays[(int)Mesh.ArrayType.Normal] = _normals.ToArray();
            arrays[(int)Mesh.ArrayType.Color] = _colors.ToArray();
            var mesh = new ArrayMesh();
            mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(0, Atmosphere.AtmosphereDirector.PropMaterial);
            return mesh;
        }
    }

    public static Mesh Create(InstanceKind kind)
    {
        var b = new Builder();
        switch (kind)
        {
            case InstanceKind.Tree:
                b.Post(0, 0, 0, 4, 0.3f, Trunk).Blob(0, 6.6f, 0, 3, 6.6f, new(0.3f, 0.47f, 0.22f)).Blob(1.2f, 5.4f, 0.6f, 1.8f, 3.4f, new(0.34f, 0.52f, 0.25f));
                break;
            case InstanceKind.Conifer:
                b.Post(0, 0, 0, 3, 0.25f, Trunk).Post(0, 0, 2.2f, 10, 2.2f, new(0.17f, 0.31f, 0.17f), 0);
                break;
            case InstanceKind.Poplar:
                b.Post(0, 0, 0, 2, 0.22f, Trunk).Blob(0, 5.8f, 0, 1.3f, 8.6f, new(0.4f, 0.55f, 0.3f));
                break;
            case InstanceKind.Willow:
                b.Post(0, 0, 0, 3.5f, 0.4f, Trunk).Blob(0, 6, 0, 4.4f, 7.6f, new(0.5f, 0.62f, 0.34f));
                break;
            case InstanceKind.Birch:
                b.Post(0, 0, 0, 4.5f, 0.17f, new(0.82f, 0.8f, 0.74f)).Blob(0, 6.8f, 0, 2, 6.4f, new(0.47f, 0.62f, 0.3f));
                break;
            case InstanceKind.SmallTree:
                b.Post(0, 0, 0, 4, 0.45f, Trunk).Blob(0, 6.6f, 0, 3.6f, 6.6f, new(0.36f, 0.54f, 0.25f));
                break;
            case InstanceKind.FarTree:
                // no trunk and very few faces: thousands of these are on screen at once
                b.Canopy(0, 5, 0, 5.5f, 9, new(0.29f, 0.46f, 0.22f));
                break;
            case InstanceKind.Lamp:
                b.Post(0, 0, 0, 7, 0.09f, Metal).Box(0, 7, 0.8f, 0.08f, 0.08f, 1.6f, Metal).Box(0, 6.92f, 1.55f, 0.28f, 0.14f, 0.5f, Light);
                break;
            case InstanceKind.Lantern:
                b.Post(0, 0, 0, 4.3f, 0.07f, Dark).Box(0, 4.5f, 0, 0.36f, 0.4f, 0.36f, Light).Box(0, 4.75f, 0, 0.5f, 0.1f, 0.5f, Dark);
                break;
            case InstanceKind.PathLamp:
                b.Post(0, 0, 0, 4.2f, 0.06f, Metal).Box(0, 4.3f, 0, 0.3f, 0.2f, 0.3f, Light);
                break;
            case InstanceKind.Mast:
                b.Post(0, 0, 0, 12, 0.16f, Metal, 0.09f).Box(0, 12, 0, 1.6f, 0.1f, 0.1f, Metal).Box(-0.7f, 11.9f, 0, 0.4f, 0.15f, 0.3f, Light).Box(0.7f, 11.9f, 0, 0.4f, 0.15f, 0.3f, Light);
                break;
            case InstanceKind.Bench:
                b.Box(0, 0.45f, 0, 1.8f, 0.07f, 0.45f, Wood).Box(0, 0.8f, -0.24f, 1.8f, 0.3f, 0.06f, Wood).Box(-0.75f, 0.22f, 0, 0.08f, 0.45f, 0.4f, Dark).Box(0.75f, 0.22f, 0, 0.08f, 0.45f, 0.4f, Dark);
                break;
            case InstanceKind.Bin:
                b.Post(0, 0, 0, 1, 0.25f, new(0.2f, 0.33f, 0.24f));
                break;
            case InstanceKind.Container:
                b.Box(0, 0.05f, 0, 1.5f, 0.1f, 1.5f, Metal).Post(0, 0, 0.1f, 1.25f, 0.45f, new(0.5f, 0.52f, 0.54f)).Box(0, 1, 0.45f, 0.3f, 0.2f, 0.05f, Dark);
                break;
            case InstanceKind.Playground:
                b.Box(0, 1.2f, 0, 1.2f, 0.12f, 1.2f, Wood).Box(-0.55f, 0.6f, -0.55f, 0.1f, 1.2f, 0.1f, new(0.75f, 0.2f, 0.15f)).Box(0.55f, 0.6f, 0.55f, 0.1f, 1.2f, 0.1f, new(0.75f, 0.2f, 0.15f))
                    .Box(0, 2, 0, 1.4f, 0.1f, 1.4f, new(0.15f, 0.35f, 0.65f)).Box(0, 0.6f, 1.2f, 0.6f, 0.08f, 1.4f, new(0.9f, 0.7f, 0.1f)).Post(0.55f, -0.55f, 0, 2, 0.05f, Metal).Post(-0.55f, 0.55f, 0, 2, 0.05f, Metal);
                break;
            case InstanceKind.Bollard:
                b.Post(0, 0, 0, 0.9f, 0.08f, Dark).Box(0, 0.78f, 0, 0.18f, 0.08f, 0.18f, Light);
                break;
            case InstanceKind.BikeRack:
                for (var x = -1f; x <= 1; x += 0.5f) b.Box(x, 0.35f, 0, 0.04f, 0.04f, 0.8f, Metal).Box(x, 0.18f, 0.38f, 0.04f, 0.36f, 0.04f, Metal).Box(x, 0.18f, -0.38f, 0.04f, 0.36f, 0.04f, Metal);
                break;
            case InstanceKind.Shelter:
                b.Box(0, 2.45f, 0, 3.4f, 0.12f, 1.6f, Dark).Box(0, 1.2f, -0.7f, 3.2f, 2, 0.05f, Glass).Box(-1.6f, 1.2f, 0, 0.05f, 2, 1.3f, Glass)
                    .Post(-1.6f, -0.7f, 0, 2.4f, 0.05f, Metal).Post(1.6f, -0.7f, 0, 2.4f, 0.05f, Metal).Box(0, 0.5f, -0.45f, 2.2f, 0.06f, 0.35f, Wood);
                break;
            case InstanceKind.PostBox:
                b.Box(0, 0.8f, 0, 0.5f, 0.8f, 0.4f, new(0.85f, 0.4f, 0.05f)).Box(0, 0.2f, 0, 0.3f, 0.4f, 0.25f, Dark);
                break;
            case InstanceKind.ChargePost:
                b.Box(0, 0.65f, 0, 0.3f, 1.3f, 0.2f, new(0.8f, 0.82f, 0.84f)).Box(0, 1.1f, 0.11f, 0.18f, 0.2f, 0.02f, new(0.1f, 0.6f, 0.5f));
                break;
            case InstanceKind.GiveWaySign:
                b.Post(0, 0, 0, 2.2f, 0.04f, Metal).Box(0, 2.5f, 0.02f, 0.8f, 0.14f, 0.03f, new(0.8f, 0.08f, 0.06f)).Box(0, 2.34f, 0.02f, 0.52f, 0.18f, 0.03f, Colors.White).Box(0, 2.17f, 0.02f, 0.22f, 0.16f, 0.03f, new(0.8f, 0.08f, 0.06f));
                break;
            case InstanceKind.StopSign:
                b.Post(0, 0, 0, 2.2f, 0.04f, Metal).Box(0, 2.45f, 0.02f, 0.65f, 0.65f, 0.03f, new(0.75f, 0.05f, 0.04f));
                break;
            case InstanceKind.TrafficLight:
                b.Post(0, 0, 0, 3.4f, 0.07f, Metal).Box(0, 3.35f, 0, 0.3f, 0.85f, 0.25f, Dark).Box(0, 3.62f, 0.13f, 0.16f, 0.16f, 0.02f, new(0.3f, 0.05f, 0.04f))
                    .Box(0, 3.36f, 0.13f, 0.16f, 0.16f, 0.02f, new(0.35f, 0.25f, 0.05f)).Box(0, 3.1f, 0.13f, 0.16f, 0.16f, 0.02f, new(0.05f, 0.3f, 0.12f));
                break;
            case InstanceKind.Gate:
                b.Post(-1.8f, 0, 0, 1.1f, 0.09f, Dark).Post(1.8f, 0, 0, 1.1f, 0.09f, Dark).Box(0, 0.9f, 0, 3.6f, 0.08f, 0.08f, Metal).Box(0, 0.55f, 0, 3.6f, 0.08f, 0.08f, Metal);
                break;
            case InstanceKind.SpeedCamera:
                b.Post(0, 0, 0, 2.6f, 0.1f, Metal).Box(0, 2.9f, 0, 0.5f, 0.7f, 0.4f, new(0.3f, 0.32f, 0.34f)).Box(0, 3, 0.21f, 0.25f, 0.25f, 0.02f, Dark);
                break;
            case InstanceKind.CatenaryPole:
                b.Post(0, 0, 0, 6.8f, 0.14f, new(0.42f, 0.44f, 0.45f)).Box(0, 6.4f, 1.4f, 0.07f, 0.07f, 2.8f, Metal).Box(0, 5.6f, 1.4f, 0.05f, 0.05f, 2.8f, Metal);
                break;
            case InstanceKind.GrassTuft:
                for (var i = 0; i < 7; i++)
                    b.Blade(MathF.Cos(i * 2.4f) * (0.05f + i * 0.03f), MathF.Sin(i * 2.4f) * (0.05f + i * 0.03f), i * 1.3f, 0.16f + 0.03f * (i % 3), new(0.45f, 0.62f, 0.24f));
                break;
            case InstanceKind.Flowers:
                for (var i = 0; i < 4; i++)
                    b.Blade(MathF.Cos(i * 1.6f) * 0.16f, MathF.Sin(i * 1.6f) * 0.16f, i * 1.3f, 0.2f, new(0.45f, 0.62f, 0.24f));
                for (var i = 0; i < 5; i++)
                {
                    float x = MathF.Cos(i * 2.4f) * (0.06f + i * 0.05f), z = MathF.Sin(i * 2.4f) * (0.06f + i * 0.05f);
                    b.Blade(x, z, i, 0.24f, new(0.42f, 0.58f, 0.22f)).Box(x, 0.25f, z, 0.07f, 0.04f, 0.07f, i % 2 == 0 ? new(0.95f, 0.85f, 0.2f) : new(0.96f, 0.96f, 0.92f));
                }
                break;
            case InstanceKind.Column:
                b.Post(0, 0, 0, 4, 0.14f, Metal);
                break;
            default:
                b.Box(0, 0.5f, 0, 0.5f, 1, 0.5f, Metal);
                break;
        }
        return b.Build();
    }

    /// <summary>How far a kind stays visible, in metres.</summary>
    public static float Range(InstanceKind kind) => kind switch
    {
        InstanceKind.Tree or InstanceKind.Conifer or InstanceKind.Poplar or InstanceKind.Willow or InstanceKind.Birch or InstanceKind.SmallTree => 900,
        InstanceKind.FarTree => 3000,
        InstanceKind.Lamp or InstanceKind.Mast or InstanceKind.CatenaryPole or InstanceKind.Column or InstanceKind.Shelter => 450,
        InstanceKind.Lantern or InstanceKind.PathLamp or InstanceKind.TrafficLight or InstanceKind.Container or InstanceKind.Playground => 300,
        // the streamer adds 150: these are gone within a few hundred metres
        InstanceKind.GrassTuft or InstanceKind.Flowers => 90,
        _ => 180,
    };
}
