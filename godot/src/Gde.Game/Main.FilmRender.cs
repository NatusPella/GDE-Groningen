using Godot;

namespace Gde.Game;

public partial class Main
{
    private CameraAttributesPractical? _filmLens;

    private string? _filmRendered;

    // a recorded cutscene has no shot list: again at every film
    private void FilmRenderCutscene()
    {
        if (!FilmRender.On || _trailer is not null || _director?.Showing is not { } film || film == _filmRendered) return;
        _filmRendered = film;
        FilmRenderQuality();
    }

    /// <summary>The best the renderer has, on top of the graphics level; again at every shot, a level change would undo it.</summary>
    private void FilmRenderQuality()
    {
        var viewport = GetViewport();
        viewport.Msaa3D = Viewport.Msaa.Msaa8X;
        viewport.AnisotropicFilteringLevel = Viewport.AnisotropicFiltering.Anisotropy16X;
        viewport.MeshLodThreshold = 0;
        viewport.PositionalShadowAtlasSize = 8192;
        RenderingServer.DirectionalSoftShadowFilterSetQuality(RenderingServer.ShadowQuality.SoftUltra);
        RenderingServer.PositionalSoftShadowFilterSetQuality(RenderingServer.ShadowQuality.SoftUltra);
        RenderingServer.EnvironmentSetSsaoQuality(RenderingServer.EnvironmentSsaoQuality.Ultra, false, 1, 3, 400, 600);
        RenderingServer.EnvironmentSetSsilQuality(RenderingServer.EnvironmentSsilQuality.Ultra, false, 1, 4, 400, 600);
        RenderingServer.EnvironmentSetVolumetricFogVolumeSize(160, 128);
        RenderingServer.EnvironmentGlowSetUseBicubicUpscale(true);
        RenderingServer.CameraAttributesSetDofBlurQuality(RenderingServer.DofBlurQuality.High, true);
    }

    private void FilmRenderShot(Gde.Trailer.TrailerShot shot)
    {
        if (!FilmRender.On) return;
        FilmRenderQuality();
        _session.Traffic.DifficultyDensity = 1.5;
        _session.Pedestrians.StreetDensity = 1.5;
        // a shallow lens only where a shot asks for it: the distance that stays sharp
        if (shot.Sharp is { } metres)
            _camera.Attributes = _filmLens ??= new CameraAttributesPractical { DofBlurAmount = 0.07f };
        else _camera.Attributes = null;
        if (_filmLens is { } lens && shot.Sharp is { } sharp)
            (lens.DofBlurFarEnabled, lens.DofBlurFarDistance, lens.DofBlurFarTransition) = (true, (float)sharp * 1.5f, (float)sharp * 2);
    }
}
