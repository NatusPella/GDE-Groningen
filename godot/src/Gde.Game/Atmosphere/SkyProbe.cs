using Godot;

namespace Gde.Game.Atmosphere;

/// <summary>
/// What shines in windows and car paint: one reflection probe round the camera that renders the street once and again
/// only after a good way or when the light has changed. Without it the materials mirror the sky alone.
/// </summary>
public partial class SkyProbe : Node3D
{
    private const float Step = 30;

    private ReflectionProbe? _probe;
    private Vector2 _at;
    private double _hour = double.NaN, _wait;
    private bool _nudge;

    /// <param name="ground">Height of the ground below the camera, in render space.</param>
    public void Update(Camera3D camera, float ground, double originX, double originY, double hour, double delta)
    {
        var on = RenderEffects.Reflections;
        if (_probe is not null) _probe.Visible = on;
        if (!on)
        {
            _hour = double.NaN;
            return;
        }
        _wait -= delta;
        var eye = camera.GlobalPosition;
        var world = new Vector2((float)(originX + eye.X), (float)(originY + eye.Z));
        // the world origin may move under it
        var place = new Vector3((float)(_at.X - originX), ground + 4, (float)(_at.Y - originY));
        if (_probe is null)
        {
            AddChild(_probe = new ReflectionProbe
            {
                Size = new Vector3(180, 80, 180), MaxDistance = 130, UpdateMode = ReflectionProbe.UpdateModeEnum.Once,
                EnableShadows = false, BoxProjection = false, Interior = false, MeshLodThreshold = 8,
                AmbientMode = ReflectionProbe.AmbientModeEnum.Disabled, BlendDistance = 25,
            });
        }
        var stale = double.IsNaN(_hour) || Math.Abs(hour - _hour) > 0.4;
        if (stale || _wait <= 0 && world.DistanceTo(_at) > Step)
        {
            (_at, _hour, _wait) = (world, hour, 2);
            // moving it renders it again; the nudge does so too when only the light changed
            _nudge = !_nudge;
            _probe.Position = new Vector3((float)(_at.X - originX), ground + (_nudge ? 4.1f : 4), (float)(_at.Y - originY));
        }
        else if (new Vector2(_probe.Position.X - place.X, _probe.Position.Z - place.Z).LengthSquared() > 0.01f)
            _probe.Position = new Vector3(place.X, _probe.Position.Y, place.Z);
    }
}
