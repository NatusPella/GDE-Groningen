using Godot;

namespace Gde.Game.Atmosphere;

/// <summary>
/// Morning mist as volumetric fog, so that the low sun and the shadows of trees are seen in it. One volume that follows
/// the camera; the engine's volumetric fog is only on while there is mist.
/// </summary>
public partial class MistView : Node3D
{
    private const float Half = 200;
    private const float Peak = 0.055f;

    private ShaderMaterial _material = null!;
    private FogVolume _volume = null!;
    private Vector2 _drift;
    private float _strength;
    private int _grid;

    public override void _Ready()
    {
        // volumetric fog and fog shaders exist in Forward+ only; a player without Vulkan or D3D12 gets no mist
        if (RenderingServer.GetCurrentRenderingMethod() != "forward_plus") return;
        _material = new ShaderMaterial { Shader = GD.Load<Shader>("res://Atmosphere/mist.gdshader") };
        AddChild(_volume = new FogVolume { Size = new Vector3(Half * 2, 24, Half * 2), Material = _material, Visible = false });
    }

    /// <param name="ground">Height of the ground below the camera, in render space.</param>
    public void Update(Godot.Environment environment, double strength, Camera3D camera, float ground, Vector2 wind, double delta)
    {
        if (_volume is null) return;
        var grid = RenderEffects.MistGrid;
        _strength = Mathf.MoveToward(_strength, grid > 0 ? (float)strength : 0, (float)delta * 0.5f);
        // the first picture has the mist of its hour at once
        if (_grid == 0 && grid > 0) _strength = (float)strength;
        var on = grid > 0 && _strength > 0.01f;
        if (grid != _grid && grid > 0) RenderingServer.EnvironmentSetVolumetricFogVolumeSize(grid, grid);
        _grid = grid;
        if (environment.VolumetricFogEnabled != on) environment.VolumetricFogEnabled = on;
        _volume.Visible = on;
        if (!on) return;
        var eye = camera.GlobalPosition;
        _volume.GlobalPosition = new Vector3(eye.X, ground + 10, eye.Z);
        _drift += wind * (float)delta * 0.03f;
        _material.SetShaderParameter("density", Peak * _strength);
        _material.SetShaderParameter("ground", ground);
        _material.SetShaderParameter("drift", _drift);
        _material.SetShaderParameter("middle", new Vector2(eye.X, eye.Z));
        _material.SetShaderParameter("half_width", Half);
    }
}
