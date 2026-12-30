using Godot;

namespace Gde.Game.Activities;

/// <summary>
/// The ferris wheel on the Grote Markt (game/js/reuzenrad.js): it turns when seen, and whoever rides it looks out of
/// a gondola for the two rounds. Every player sees the ride from their own seat; the ride itself is the activity.
/// </summary>
internal sealed partial class FerrisWheel : Node3D
{
    public const double CentreX = 146.5, CentreY = 58.6;
    private const float Radius = 8.5f, Axle = 10, SeatDrop = 1.05f;
    private const double Omega = 0.12, Shown = 400;
    private const int Gondolas = 12;

    private readonly Node3D _turning = new() { Position = new Vector3(0, Axle, 0) };
    private readonly Node3D[] _cabins = new Node3D[Gondolas];
    private readonly Camera3D _camera = new() { Fov = 68, Near = 0.15f, Far = 4000 };
    private Camera3D? _previous;
    private double _turn, _ride;

    /// <summary>Which round of two and how high the seat is, while riding.</summary>
    public (int Lap, int Metres)? Riding { get; private set; }

    public override void _Ready()
    {
        var steel = new StandardMaterial3D { AlbedoColor = new Color("d9dde0"), Metallic = 0.5f, Roughness = 0.4f };
        var cabin = new[] { "c8261e", "2a6fb0", "e8a82e", "2e7d4f" }.Select(c => new StandardMaterial3D { AlbedoColor = new Color(c) }).ToArray();
        MeshInstance3D Part(Node parent, Vector3 size, Vector3 at, Material material)
        {
            var part = new MeshInstance3D { Mesh = new BoxMesh { Size = size, Material = material }, Position = at };
            parent.AddChild(part);
            return part;
        }
        AddChild(_turning);
        _turning.AddChild(new MeshInstance3D { Mesh = new TorusMesh { InnerRadius = Radius - 0.14f, OuterRadius = Radius + 0.14f, Material = steel }, RotationDegrees = new Vector3(90, 0, 0) });
        for (var i = 0; i < Gondolas / 2; i++)
            Part(_turning, new Vector3(Radius * 2, 0.12f, 0.12f), Vector3.Zero, steel).Rotation = new Vector3(0, 0, i * MathF.Tau / Gondolas);
        // two A frames carry the axle
        foreach (var side in (ReadOnlySpan<float>)[-1.3f, 1.3f])
            foreach (var lean in (ReadOnlySpan<float>)[-0.32f, 0.32f])
                Part(this, new Vector3(0.3f, Axle / MathF.Cos(lean), 0.3f), new Vector3(MathF.Tan(lean) * Axle / 2, Axle / 2, side), steel).Rotation = new Vector3(0, 0, lean);
        Part(this, new Vector3(0.4f, 0.4f, 2.9f), new Vector3(0, Axle, 0), steel);
        for (var i = 0; i < Gondolas; i++)
        {
            var box = _cabins[i] = new Node3D();
            AddChild(box);
            Part(box, new Vector3(1.4f, 0.55f, 1.2f), new Vector3(0, -SeatDrop - 0.2f, 0), cabin[i % cabin.Length]);
            Part(box, new Vector3(1.5f, 0.1f, 1.3f), new Vector3(0, -0.15f, 0), cabin[i % cabin.Length]);
            foreach (var x in (ReadOnlySpan<float>)[-0.66f, 0.66f]) Part(box, new Vector3(0.06f, 1, 0.06f), new Vector3(x, -0.65f, 0.55f), steel);
        }
        AddChild(_camera);
        Visible = false;
    }

    public void Show(bool riding, double originX, double originY, double focusX, double focusY, double delta, Func<double, double, double>? ground)
    {
        Visible = riding || Math.Abs(focusX - CentreX) < Shown && Math.Abs(focusY - CentreY) < Shown;
        if (Visible)
        {
            Position = new Vector3((float)(CentreX - originX), (float)(ground?.Invoke(CentreX, CentreY) ?? 0), (float)(CentreY - originY));
            // the rider boards at the bottom
            _ride = riding ? _ride + delta : 0;
            _turn = riding ? -Math.PI / 2 + _ride * Omega : _turn + delta * Omega;
            _turning.Rotation = new Vector3(0, 0, (float)_turn);
            for (var i = 0; i < Gondolas; i++)
            {
                var angle = (float)(i * Math.Tau / Gondolas + _turn);
                _cabins[i].Position = new Vector3(MathF.Cos(angle) * Radius, Axle + MathF.Sin(angle) * Radius, 0);
            }
        }
        if (riding)
        {
            var seat = _cabins[0].Position + new Vector3(0, -SeatDrop + 0.65f, 0.9f);
            if (_previous is null)
            {
                _previous = GetViewport().GetCamera3D();
                _camera.MakeCurrent();
            }
            _camera.Position = seat;
            _camera.Rotation = new Vector3(-0.22f, MathF.PI + MathF.Sin((float)_ride * 0.11f) * 1.1f, 0);
            Riding = (Math.Min(2, 1 + (int)(_ride * Omega / Math.Tau)), (int)Math.Round(seat.Y));
        }
        else if (_previous is not null)
        {
            if (IsInstanceValid(_previous)) _previous.MakeCurrent();
            _previous = null;
            Riding = null;
        }
    }
}
