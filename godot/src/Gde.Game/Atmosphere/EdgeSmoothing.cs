using Gde.Settings;
using Godot;

namespace Gde.Game.Atmosphere;

/// <summary>
/// "Kartelranden": the one place that says how edges are smoothed, for the main view and for every SubViewport with
/// a 3D world. There are no alpha cut-out materials and no image textures on the world (vertex colours and filtered
/// patterns), so MSAA and SMAA cover the edges; text in the world gets mipmaps and anisotropic filtering.
/// </summary>
public static class EdgeSmoothing
{
    public static EdgeMode Mode { get; private set; } = EdgeMode.Extra;

    /// <summary>The player's "Gladste randen", and the graphics level it goes with.</summary>
    public static bool Eight { get; set; } = true;

    public static GraphicsLevel Level { get; set; } = GraphicsLevel.Hoog;

    /// <summary>Without a choice: a card of its own has the room for MSAA, anything else keeps to SMAA.</summary>
    public static EdgeMode Recommended() =>
        // the tiled graphics of a phone smooth 2x nearly for free; see Apply
        Device.Phone ? EdgeMode.Sharp : RenderingServer.GetVideoAdapterType() == RenderingDevice.DeviceType.DiscreteGpu ? EdgeMode.Extra : EdgeMode.Soft;

    /// <summary>Upscaling and temporal smoothing, for the main view only.</summary>
    public static (UpscaleMethod Upscaling, bool Taa) Temporal { get; set; }

    public static void Use(EdgeMode mode, Viewport main)
    {
        Mode = mode;
        Apply(main);
    }

    public static void Apply(Viewport viewport)
    {
        // MSAA 2D is for the polygons of the map and the HUD
        var samples = Mode switch { EdgeMode.Sharp => Viewport.Msaa.Msaa2X, EdgeMode.Extra => Viewport.Msaa.Msaa4X, _ => Viewport.Msaa.Disabled };
        viewport.Msaa3D = samples;
        // the Compatibility renderer (the only one of a web build) has neither MSAA 2D nor screen space smoothing
        if (RenderingServer.GetCurrentRenderingMethod() == "gl_compatibility") return;
        // on a phone the passes over the whole screen cost more than they show on its small pixels
        viewport.Msaa2D = Device.Phone ? Viewport.Msaa.Disabled : samples;
        viewport.ScreenSpaceAA = Mode == EdgeMode.Off || Device.Phone ? Viewport.ScreenSpaceAAEnum.Disabled : Viewport.ScreenSpaceAAEnum.Smaa;
        if (viewport is not Window) return;
        var (upscaling, taa) = Temporal;
        viewport.Scaling3DMode = upscaling switch
        {
            UpscaleMethod.Fsr1 => Viewport.Scaling3DModeEnum.Fsr,
            UpscaleMethod.Fsr2 => Viewport.Scaling3DModeEnum.Fsr2,
            UpscaleMethod.MetalFxSpatial => Viewport.Scaling3DModeEnum.MetalfxSpatial,
            UpscaleMethod.MetalFxTemporal => Viewport.Scaling3DModeEnum.MetalfxTemporal,
            _ => Viewport.Scaling3DModeEnum.Bilinear,
        };
        // temporal upscaling smooths over time itself; with that or TAA the other smoothing only blurs and costs
        var temporal = Upscaling.Temporal(upscaling);
        viewport.UseTaa = taa && !temporal;
        if (temporal) viewport.Msaa3D = Viewport.Msaa.Disabled;
        if (temporal || taa) viewport.ScreenSpaceAA = Viewport.ScreenSpaceAAEnum.Disabled;
        // the main view only (the small views stay at 4x), and not on top of smoothing over time
        if (Eight && !temporal && !taa && EightSamples.Why(Mode, Level) is null) viewport.Msaa3D = Viewport.Msaa.Msaa8X;
    }

    /// <summary>For every node that enters the tree: signs and names seen at a slant stay readable.</summary>
    public static void Prepare(Node node)
    {
        if (node is Label3D label) label.TextureFilter = BaseMaterial3D.TextureFilterEnum.LinearWithMipmapsAnisotropic;
    }
}
