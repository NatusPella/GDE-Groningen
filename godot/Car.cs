using Godot;

// Simple arcade car: throttle, brake, steering and collision with facades.
public partial class Car : CharacterBody3D
{
    public float Speed { get; private set; }

    public override void _Ready()
    {
        AddToGroup("player"); // the HUD follows this node and the save stores it
        Box(new Vector3(1.9f, 0.7f, 4.2f), new Vector3(0, 0, 0), new Color("e0a92b"));
        Box(new Vector3(1.7f, 0.6f, 2.0f), new Vector3(0, 0.65f, 0.3f), new Color("2b3a4a"));
        foreach (var x in new[] { -0.95f, 0.95f })
            foreach (var z in new[] { -1.4f, 1.4f })
                AddChild(new MeshInstance3D
                {
                    Mesh = new CylinderMesh { TopRadius = 0.4f, BottomRadius = 0.4f, Height = 0.3f },
                    Position = new Vector3(x, -0.35f, z),
                    RotationDegrees = new Vector3(0, 0, 90),
                    MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color("1b1b1d") },
                });
        AddChild(new CollisionShape3D { Shape = new BoxShape3D { Size = new Vector3(1.9f, 1.0f, 4.2f) }, Position = new Vector3(0, 0.15f, 0) });
    }

    private void Box(Vector3 size, Vector3 at, Color color) => AddChild(new MeshInstance3D
    {
        Mesh = new BoxMesh { Size = size },
        Position = at,
        MaterialOverride = new StandardMaterial3D { AlbedoColor = color, Roughness = 0.4f },
    });

    private static bool Held(Key a, Key b) => Input.IsPhysicalKeyPressed(a) || Input.IsPhysicalKeyPressed(b);

    public override void _PhysicsProcess(double delta)
    {
        var dt = (float)delta;
        var gas = (Held(Key.W, Key.Up) ? 1f : 0f) - (Held(Key.S, Key.Down) ? 1f : 0f);
        var steer = (Held(Key.A, Key.Left) ? 1f : 0f) - (Held(Key.D, Key.Right) ? 1f : 0f);
        Speed = gas != 0 ? Speed + gas * (Mathf.Sign(gas) == Mathf.Sign(Speed) || Speed == 0 ? 9f : 20f) * dt : Mathf.MoveToward(Speed, 0, 5f * dt);
        Speed = Mathf.Clamp(Speed, -7f, 28f);
        RotateY(steer * 1.9f * Mathf.Clamp(Speed / 8f, -1f, 1f) * dt);
        var forward = -GlobalTransform.Basis.Z;
        Velocity = new Vector3(forward.X * Speed, IsOnFloor() ? 0 : Velocity.Y - 20f * dt, forward.Z * Speed);
        MoveAndSlide();
        if (IsOnWall()) Speed = Mathf.MoveToward(Speed, 0, 40f * dt);
    }
}
