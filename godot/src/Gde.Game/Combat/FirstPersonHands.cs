using Godot;

namespace Gde.Game.Combat;

/// <summary>Through your own eyes: both hands and what they hold, low in view (firstpersonhands.js).</summary>
public sealed partial class FirstPersonHands : Node3D
{
    private readonly MeshInstance3D _left, _right, _weapon;

    public FirstPersonHands()
    {
        _left = Box(new Vector3(0.09f, 0.08f, 0.22f), "d9a577");
        _right = Box(new Vector3(0.09f, 0.08f, 0.22f), "d9a577");
        _weapon = Box(new Vector3(0.06f, 0.09f, 0.34f), "2b2f36");
    }

    private MeshInstance3D Box(Vector3 size, string colour)
    {
        var box = new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = size }, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(colour) },
        };
        AddChild(box);
        return box;
    }

    /// <summary><paramref name="kick"/> and <paramref name="swing"/> run from 1 down to 0 after a shot or a blow.</summary>
    public void Pose(bool shown, bool gun, double kick, double swing, double raise = 0)
    {
        Visible = shown;
        if (!shown) return;
        var blow = (float)Math.Sin(Math.Clamp(swing, 0, 1) * Math.PI);
        _weapon.Visible = gun;
        _right.Position = new Vector3(gun ? 0.16f : 0.22f, -0.2f + (float)kick * 0.03f - (float)raise * 0.18f, -0.42f + (float)kick * 0.07f - blow * 0.25f);
        _left.Position = gun ? _right.Position + new Vector3(-0.09f, -0.02f, -0.12f) : new Vector3(-0.22f, -0.22f, -0.42f);
        _weapon.Position = _right.Position + new Vector3(0, 0.07f, -0.14f);
    }
}
