using Godot;

namespace Gde.Game.City;

/// <summary>
/// The little room under the Martini tower (game/js/geheimen.js, roomclock.js): shown for a few seconds to the player
/// who finds it, and closed by any key or by its own clock. Local only: the find itself is in the simulation.
/// </summary>
public sealed partial class SecretRoom : Node3D
{
    private const double MaxSeconds = 9, MinSeconds = 1;
    private const float Height = 400; // high above the town, out of the picture of the world

    private readonly Camera3D _camera = new() { Fov = 55 };
    private readonly Label3D _plaque = new() { PixelSize = 0.003f, FontSize = 48, OutlineSize = 0, Modulate = new Color("3a2a12") };
    private Camera3D? _previous;
    private double _time;

    /// <summary>The room took the screen (true) or gave it back.</summary>
    public event Action<bool>? Showing;

    public bool Open => _previous is not null;

    public override void _Ready()
    {
        Position = new Vector3(0, Height, 0);
        Visible = false;
        Box(new Vector3(4, 0.1f, 3), new Vector3(0, -0.05f, 0), "6b4a2f");
        Box(new Vector3(4, 2.6f, 0.1f), new Vector3(0, 1.3f, -1.5f), "8a5a44");
        Box(new Vector3(0.1f, 2.6f, 3), new Vector3(-2, 1.3f, 0), "7a4f3c");
        Box(new Vector3(0.1f, 2.6f, 3), new Vector3(2, 1.3f, 0), "7a4f3c");
        Box(new Vector3(1.4f, 0.06f, 0.7f), new Vector3(0, 0.75f, -1), "4a3020");
        foreach (var x in (ReadOnlySpan<float>)[-0.62f, 0.62f]) Box(new Vector3(0.07f, 0.72f, 0.6f), new Vector3(x, 0.36f, -1), "4a3020");
        Box(new Vector3(0.45f, 0.36f, 0.35f), new Vector3(-0.25f, 0.96f, -1.1f), "d8d0bc");
        Box(new Vector3(0.36f, 0.25f, 0.01f), new Vector3(-0.25f, 0.97f, -0.92f), "1d4d2c");
        Box(new Vector3(0.3f, 0.01f, 0.2f), new Vector3(0.35f, 0.79f, -0.95f), "f2ead8");
        Box(new Vector3(1.1f, 0.4f, 0.03f), new Vector3(0, 1.7f, -1.43f), "c9a227");
        _plaque.Position = new Vector3(0, 1.7f, -1.4f);
        AddChild(_plaque);
        AddChild(new OmniLight3D { Position = new Vector3(0, 2.2f, 0), OmniRange = 5, LightColor = new Color("ffd9a0"), LightEnergy = 1.4f });
        _camera.Position = new Vector3(0, 1.65f, 1.4f);
        AddChild(_camera);
        _camera.LookAt(GlobalPosition + new Vector3(0, 1.1f, -1), Vector3.Up);
    }

    private void Box(Vector3 size, Vector3 at, string colour) => AddChild(new MeshInstance3D
    {
        Mesh = new BoxMesh { Size = size, Material = new StandardMaterial3D { AlbedoColor = new Color(colour) } }, Position = at,
    });

    public void Show(string plaque)
    {
        if (Open) return;
        _plaque.Text = plaque;
        _previous = GetViewport().GetCamera3D();
        _time = 0;
        Visible = true;
        _camera.MakeCurrent();
        Showing?.Invoke(true);
    }

    private void Close()
    {
        Visible = false;
        _previous?.MakeCurrent();
        _previous = null;
        Showing?.Invoke(false);
    }

    public override void _Process(double delta)
    {
        if (!Open) return;
        _time += delta;
        if (_time > MaxSeconds) Close();
    }

    public override void _Input(InputEvent happened)
    {
        if (!Open || _time <= MinSeconds || !happened.IsPressed() || happened is InputEventMouseMotion) return;
        Close();
        GetViewport().SetInputAsHandled();
    }
}
