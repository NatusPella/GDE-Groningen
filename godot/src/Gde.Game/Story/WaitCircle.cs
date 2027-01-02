using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The ring you stand in while a step waits, filling up as you wait (game/js/wachtkring.js). Multiplayer: every player
/// sees the ring of their own step and their own progress.
/// </summary>
public sealed partial class WaitCircle : Node3D
{
    private const int Segments = 32;
    private readonly MeshInstance3D[] _pieces = new MeshInstance3D[Segments];
    private readonly StandardMaterial3D _waiting = Paint(new Color(1, 1, 1, 0.35f)), _done = Paint(new Color(1f, 0.78f, 0.1f, 0.9f));
    private double _radius;

    private static StandardMaterial3D Paint(Color colour) => new()
    {
        AlbedoColor = colour, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
    };

    public override void _Ready()
    {
        var box = new BoxMesh { Size = new Vector3(0.6f, 0.04f, 0.18f) };
        for (var i = 0; i < Segments; i++) AddChild(_pieces[i] = new MeshInstance3D { Mesh = box, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        Visible = false;
    }

    private static readonly (string Kind, string[] Words)[] Kinds =
    [
        ("plant", ["loket", "wachtrij", "balie", "nummer"]),
        ("ton", ["wal", "vesting", "kanon", "kruit", "beleg", "gracht"]),
        ("baal", ["erf", "schuur", "boer", "koe", "akker", "graan", "wei"]),
        ("kist", ["boot", "kade", "haven", "veer", "brug", "sluis"]),
        ("bank", ["perron", "station", "halte", "bushok"]),
    ];

    // made on the first dressing: a node made ahead and never added is not freed with the ring
    private Node3D? _things;
    private string _dressed = "";

    /// <summary>Which things fit a wait, going by what the step says (game/js/wachtprops.js); a crate when nothing fits.</summary>
    public static string Dressing(string text)
    {
        foreach (var (kind, words) in Kinds)
            foreach (var word in words)
                if (text.Contains(word, StringComparison.OrdinalIgnoreCase)) return kind;
        return "kist";
    }

    /// <summary>A few things around the ring, rebuilt only when the step changes.</summary>
    public void Dress(string text)
    {
        if (text == _dressed) return;
        _dressed = text;
        if (_things is null) AddChild(_things = new Node3D());
        foreach (var child in _things.GetChildren()) child.QueueFree();
        var mesh = Services.ServiceMeshes.Get(Dressing(text), new Color("2f4a6a"));
        for (var i = 0; i < 3; i++)
        {
            var a = Mathf.Pi * 0.35f + i / 3f * Mathf.Pi * 1.45f;
            var reach = (float)_radius + 1.2f;
            _things.AddChild(new MeshInstance3D { Mesh = mesh, Position = new Vector3(Mathf.Cos(a) * reach, 0, Mathf.Sin(a) * reach), Rotation = new Vector3(0, -a, 0) });
        }
    }

    /// <summary>Lays the ring at a spot in the scene; share is how much of the wait is over.</summary>
    public void Show(Vector3 at, double radius, double share)
    {
        Visible = true;
        Position = at;
        if (Math.Abs(radius - _radius) > 0.01)
        {
            _radius = radius;
            var length = (float)(Math.Tau * radius / Segments * 0.7 / 0.6);
            for (var i = 0; i < Segments; i++)
            {
                var a = i * Mathf.Tau / Segments;
                _pieces[i].Position = new Vector3(Mathf.Cos(a) * (float)radius, 0, Mathf.Sin(a) * (float)radius);
                _pieces[i].Rotation = new Vector3(0, -a - Mathf.Pi / 2, 0);
                _pieces[i].Scale = new Vector3(length, 1, 1);
            }
        }
        for (var i = 0; i < Segments; i++) _pieces[i].MaterialOverride = i < share * Segments ? _done : _waiting;
    }
}
