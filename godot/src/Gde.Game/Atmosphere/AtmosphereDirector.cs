using Gde.Cutscenes;
using Gde.Environment;
using Gde.Settings;
using Gde.World;
using Godot;

namespace Gde.Game.Atmosphere;

/// <summary>The player's own picture settings on top of the graphics level.</summary>
public readonly record struct PictureChoice(
    float Brightness = 1, bool Shadows = true, bool Bloom = true, float Resolution = 1,
    bool Particles = true, bool Mist = true, bool Reflections = true, Upscaler Upscaling = Upscaler.Off, bool Taa = false)
{
    public PictureChoice() : this(1) { }
}

/// <summary>
/// Sky, sun and moon, fog, rain, lightning, street lighting and post processing, driven by the shared clock and weather.
/// Local presentation only: in multiplayer everyone runs this on their own machine from the same clock and weather.
/// Create it before anything loads a shader that includes atmosphere.gdshaderinc.
/// </summary>
public partial class AtmosphereDirector : Node3D
{
    /// <summary>
    /// Below Ultra the sky material is only written this often. Every write makes the engine filter the reflections of the
    /// sky anew, and in Incremental mode it starts over each time, so writing every frame would never finish them. The
    /// cloud drift and lightning are shader globals, which leaves them smooth.
    /// </summary>
    private const double SkyInterval = 0.5;
    private double _skyWait;
    private bool _cloudNoise;
    // the two lighter renderers of phones and old machines
    private readonly bool _openGl = RenderingServer.GetCurrentRenderingMethod() == "gl_compatibility";
    private readonly bool _forward = RenderingServer.GetCurrentRenderingMethod() == "forward_plus";

    private readonly LightMood _mood = new();
    private readonly Storm _storm = new();
    private Godot.Environment _environment = null!;
    private ShaderMaterial _skyMaterial = null!, _vignette = null!;
    private CanvasLayer _overlay = null!;
    private DirectionalLight3D _light = null!;
    private GpuParticles3D _rain = null!;
    private MeshInstance3D _haze = null!;
    private ShaderMaterial _hazeMaterial = null!;
    private ParticleProcessMaterial _rainProcess = null!;
    private LampField _lamps = null!;
    private Effects.SummerDrift _drift = null!;

    /// <summary>The camera is inside a building: nothing drifts past on the wind there.</summary>
    public bool Indoors { get; set; }
    private MistView _mist = null!;
    private SkyProbe _probe = null!;
    private readonly ColorGrade _grade = new();
    private Vector2 _cloudOffset, _shadowDrift;
    private QualityLevel _level;

    /// <summary>Lightning struck; the value is the delay in seconds before the thunder is heard.</summary>
    public event Action<double>? Thunder;

    public QualityName Quality { get; private set; }

    /// <summary>Height of the ground at a world position, for the mist and the reflections.</summary>
    public Func<double, double, double>? GroundHeight { get; set; }

    /// <summary>Lightning is heard but does not light up (reduce motion).</summary>
    public bool NoFlashes { get; set; }

    /// <summary>The light of the film shot on screen, laid over that of the clock and the weather; null outside films.</summary>
    public ShotLight? Film { get; set; }

    /// <summary>A film plays: its far views (the plane, the tower) stay clear, also in a heatwave.</summary>
    public bool Filming { get; set; }

    private static bool _registered;

    public AtmosphereDirector() : this(QualityName.Hoog) { }

    public AtmosphereDirector(QualityName quality)
    {
        RegisterShaderGlobals();
        Quality = quality;
        _level = QualityLevel.Of(quality);
    }

    public double WaveTime { get; private set; }

    /// <summary>The stroke of the wipers on screen (<see cref="Gde.Vehicles.Wipers.Stroke"/>), -1 when parked: for their sound.</summary>
    public long WiperStroke { get; private set; } = -1;

    /// <summary>Underground: no rain falls on the view.</summary>
    public bool Sheltered { get; set; }

    public static void RegisterShaderGlobals()
    {
        if (_registered) return;
        _registered = true;
        Add("gde_night", RenderingServer.GlobalShaderParameterType.Float, 0f);
        Add("gde_hour", RenderingServer.GlobalShaderParameterType.Float, 12f);
        Add("gde_wet", RenderingServer.GlobalShaderParameterType.Float, 0f);
        Add("gde_rain", RenderingServer.GlobalShaderParameterType.Float, 0f);
        Add("gde_caustics", RenderingServer.GlobalShaderParameterType.Float, 0f);
        foreach (var weather in (ReadOnlySpan<string>)["gde_pool", "gde_heat", "gde_drought", "gde_soak", "gde_wiper"])
            Add(weather, RenderingServer.GlobalShaderParameterType.Float, 0f);
        Add("gde_tide", RenderingServer.GlobalShaderParameterType.Float, 0f);
        Add("gde_wave_time", RenderingServer.GlobalShaderParameterType.Float, 0f);
        Add("gde_puddles", RenderingServer.GlobalShaderParameterType.Float, 1f);
        Add("gde_mirror", RenderingServer.GlobalShaderParameterType.Float, 1f);
        Add("gde_detail", RenderingServer.GlobalShaderParameterType.Float, 1f);
        Add("gde_gloss", RenderingServer.GlobalShaderParameterType.Float, 0f);
        Add("gde_smooth_edges", RenderingServer.GlobalShaderParameterType.Float, 0f);
        Add("gde_origin", RenderingServer.GlobalShaderParameterType.Vec2, Vector2.Zero);
        Add("gde_wind", RenderingServer.GlobalShaderParameterType.Vec4, new Vector4(0.76f, 0.64f, 0.07f, 0.22f));
        Add("gde_focus", RenderingServer.GlobalShaderParameterType.Vec3, Vector3.Zero);
        foreach (var film in (ReadOnlySpan<string>)["gde_film_eye", "gde_film_a", "gde_film_b", "gde_film_c"])
            Add(film, RenderingServer.GlobalShaderParameterType.Vec4, Vector4.Zero);
        for (var i = 0; i < 4; i++)
        {
            Add("gde_push" + i, RenderingServer.GlobalShaderParameterType.Vec4, Vector4.Zero);
            Add("gde_wake" + i, RenderingServer.GlobalShaderParameterType.Vec4, Vector4.Zero);
        }
        // the ground round the player (Nature/GroundCoverWindow.cs); a zero block means none
        Add(Nature.GroundCoverWindow.Texture, RenderingServer.GlobalShaderParameterType.Sampler2D, default(Variant));
        Add(Nature.GroundCoverWindow.Block, RenderingServer.GlobalShaderParameterType.Vec4, Vector4.Zero);
        Add("gde_cloud", RenderingServer.GlobalShaderParameterType.Vec4, Vector4.Zero);
        Add("gde_cloud_edge", RenderingServer.GlobalShaderParameterType.Float, 0.6f);
        // what moves every frame in the sky, outside its material: see SkyInterval
        Add("gde_sky_offset", RenderingServer.GlobalShaderParameterType.Vec2, Vector2.Zero);
        Add("gde_sky_flash", RenderingServer.GlobalShaderParameterType.Float, 0f);

        static void Add(string name, RenderingServer.GlobalShaderParameterType type, Variant value)
        {
            if (!ProjectSettings.HasSetting("shader_globals/" + name)) RenderingServer.GlobalShaderParameterAdd(name, type, value);
        }
    }

    private static Material? _prop;

    /// <summary>For the meshes of Props: vertex colours with lamp glass that shines at night.</summary>
    public static Material PropMaterial
    {
        get
        {
            RegisterShaderGlobals();
            return _prop ??= new ShaderMaterial { Shader = GD.Load<Shader>("res://Atmosphere/prop.gdshader") };
        }
    }

    /// <summary>Report the lamps of a loaded cell; other kinds are ignored. x and y: what the instances are relative to.</summary>
    public void AddLamps(object key, double x, double y, InstanceKind kind, ReadOnlySpan<Instance> items) => _lamps.Add(key, x, y, kind, items);

    public void RemoveLamps(object key) => _lamps.Remove(key);

    public override void _Ready()
    {
        _skyMaterial = new ShaderMaterial { Shader = GD.Load<Shader>("res://Atmosphere/sky.gdshader") };
        _environment = new Godot.Environment
        {
            BackgroundMode = Godot.Environment.BGMode.Sky,
            Sky = new Sky { SkyMaterial = _skyMaterial, ProcessMode = Sky.ProcessModeEnum.Realtime, RadianceSize = Sky.RadianceSizeEnum.Size256 },
            AmbientLightSource = Godot.Environment.AmbientSource.Color,
            ReflectedLightSource = Godot.Environment.ReflectionSource.Sky,
            // ACES crushes the shade on the desktop OpenGL path
            TonemapMode = _openGl && !GameSettings.Phone ? Godot.Environment.ToneMapper.Filmic : Godot.Environment.ToneMapper.Aces,
            TonemapWhite = 6,
            FogEnabled = true,
            GlowBlendMode = Godot.Environment.GlowBlendModeEnum.Softlight,
            AdjustmentEnabled = true,
            SsrMaxSteps = 32,
            SsaoRadius = 1.2f,
            SsaoIntensity = 1.8f,
            SsaoPower = 1.6f,
            SsaoLightAffect = 0.15f,
            SsilRadius = 4,
            SsilIntensity = 0.9f,
            // only the mist volume (MistView) has a density; the light of the sun gathers in it
            VolumetricFogDensity = 0, VolumetricFogAlbedo = Colors.White, VolumetricFogLength = 220, VolumetricFogDetailSpread = 2.5f,
            VolumetricFogAnisotropy = 0.55f, VolumetricFogAmbientInject = 0.6f, VolumetricFogSkyAffect = 0.6f, VolumetricFogGIInject = 0,
        };
        AddChild(new WorldEnvironment { Environment = _environment });
        _light = new DirectionalLight3D
        {
            ShadowBias = 0.04f, ShadowNormalBias = 1.2f,
            DirectionalShadowBlendSplits = true,
        };
        AddChild(_light);

        _rainProcess = new ParticleProcessMaterial
        {
            EmissionShape = ParticleProcessMaterial.EmissionShapeEnum.Box, EmissionBoxExtents = new Vector3(22, 1, 22),
            Direction = Vector3.Down, Spread = 2, InitialVelocityMin = 18, InitialVelocityMax = 22,
        };
        _rain = new GpuParticles3D
        {
            Lifetime = 0.8,
            Emitting = false,
            VisibilityAabb = new Aabb(new Vector3(-30, -30, -30), new Vector3(60, 60, 60)),
            ProcessMaterial = _rainProcess,
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            DrawPass1 = new BoxMesh
            {
                Size = new Vector3(0.006f, 0.42f, 0.006f),
                // a drop right before the lens would be a thick white bar: it fades in between one and four metres
                Material = new StandardMaterial3D
                {
                    AlbedoColor = new Color(0.75f, 0.8f, 0.9f, 0.35f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
                    DistanceFadeMode = BaseMaterial3D.DistanceFadeModeEnum.PixelAlpha, DistanceFadeMinDistance = 1, DistanceFadeMaxDistance = 4,
                },
            },
        };
        AddChild(_rain);

        _hazeMaterial = new ShaderMaterial { Shader = GD.Load<Shader>("res://Atmosphere/heat_haze.gdshader"), RenderPriority = -100 };
        _haze = new MeshInstance3D
        {
            Mesh = new QuadMesh { Size = new Vector2(2, 2), Material = _hazeMaterial },
            Visible = false,
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            // drawn over the whole screen wherever the camera is
            CustomAabb = new Aabb(new Vector3(-1e5f, -1e4f, -1e5f), new Vector3(2e5f, 2e4f, 2e5f)),
        };
        AddChild(_haze);

        AddChild(_drift = new Effects.SummerDrift());
        _lamps = new LampField();
        AddChild(_lamps);
        AddChild(_mist = new MistView());
        AddChild(_probe = new SkyProbe());

        _vignette = new ShaderMaterial { Shader = GD.Load<Shader>("res://Atmosphere/vignette.gdshader") };
        // below the HUD, above the world
        _overlay = new CanvasLayer { Layer = -1 };
        var cover = new ColorRect { Material = _vignette, MouseFilter = Control.MouseFilterEnum.Ignore };
        cover.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        _overlay.AddChild(cover);
        AddChild(_overlay);

        SetQuality(Quality);
    }

    public void SetQuality(QualityName quality)
    {
        Quality = quality;
        var q = _level = QualityLevel.Of(quality);
        // every change of any setting comes by here; setting up the same again throws away lamps and shadow atlas,
        // and dozens of pipelines are compiled anew in the next frame
        if (!IsNodeReady() || _applied == (quality, _picture)) return;
        _applied = (quality, _picture);
        if (q.CloudSteps > 0 && !_cloudNoise)
        {
            _cloudNoise = true;
            _skyMaterial.SetShaderParameter("cloud_noise", new NoiseTexture3D
            {
                Width = 64, Height = 64, Depth = 64, Seamless = true,
                Noise = new FastNoiseLite { Seed = 7, NoiseType = FastNoiseLite.NoiseTypeEnum.Perlin, Frequency = 0.08f, FractalOctaves = 3 },
            });
        }
        _environment.Sky.ProcessMode = quality == QualityName.Ultra ? Sky.ProcessModeEnum.Realtime : Sky.ProcessModeEnum.Incremental;
        _skyWait = 0;
        _light.ShadowEnabled = q.Shadows && _picture.Shadows;
        _light.DirectionalShadowMode = q.Splits;
        _light.DirectionalShadowMaxDistance = Math.Max(q.ShadowDistance, 1) * (FilmRender.On ? 2 : 1);
        (_light.DirectionalShadowSplit1, _light.DirectionalShadowSplit2, _light.DirectionalShadowSplit3) = q.ShadowSplits;
        RenderingServer.DirectionalShadowAtlasSetSize(FilmRender.On ? 16384 : q.ShadowAtlas, true);
        RenderingServer.DirectionalSoftShadowFilterSetQuality(q.ShadowFilter);
        // OpenGL blooms from a clipped picture: sunlit crowns became white blobs with coloured fringes
        _environment.GlowEnabled = q.Bloom && _picture.Bloom && !_openGl;
        _environment.AdjustmentBrightness = _picture.Brightness;
        _environment.SsaoEnabled = q.Ssao;
        _environment.SsilEnabled = q.Ssil;
        _rain.Amount = q.RainDrops;
        _lamps.SetLightCount(q.LampLights);
        _overlay.Visible = q.Vignette;
        var viewport = GetViewport();
        // the simple renderer of a phone has none of these
        var rich = RenderingServer.GetCurrentRenderingMethod() == "forward_plus" && !OS.HasFeature("android");
        RenderEffects.Level = Quality;
        RenderEffects.GpuParticles = rich && q.GpuParticles && _picture.Particles;
        RenderEffects.MistGrid = rich && _picture.Mist ? q.MistGrid : 0;
        RenderEffects.Reflections = rich && q.Probe && _picture.Reflections;
        RenderingServer.GlobalShaderParameterSet("gde_gloss", RenderEffects.Reflections ? 1f : 0f);
        _machine = Machine(rich && !viewport.UseXR);
        _upscaling.Update(_picture.Upscaling, _machine, DrawScale);
        EdgeSmoothing.Temporal = (_upscaling.Method, rich && _picture.Taa);
        EdgeSmoothing.Level = (Gde.Settings.GraphicsLevel)(int)Quality;
        EdgeSmoothing.Apply(viewport);
        viewport.Scaling3DScale = DrawScale;
        RenderingServer.GlobalShaderParameterSet("gde_puddles", q.Puddles);
        // window frames and bars drawn by the shader are out of reach of the smoothing of the edges (MSAA)
        RenderingServer.GlobalShaderParameterSet("gde_smooth_edges", rich && quality >= QualityName.Hoog ? 1f : 0f);
        _environment.SsrMaxSteps = FilmRender.On ? 128 : q.CloudSteps > 0 ? 48 : 20;
        RenderingServer.GlobalShaderParameterSet("gde_detail", q.SurfaceDetail ? 1f : 0f);
    }

    /// <summary>
    /// Direction to the sun in scene space (x east, z south). Height and bearing from the same solar hour
    /// (Gde.Environment.Sun), so it rises in the north east and sets in the north west in summer.
    /// </summary>
    private static Vector3 Direction(double hourAngle, double declinationDegrees, double elevationDegrees, double turn = 0)
    {
        var (x, y, z) = Sun.Towards(Sun.BearingDegrees(hourAngle, declinationDegrees) + turn, elevationDegrees);
        return new Vector3((float)x, (float)y, (float)z);
    }

    /// <summary>The screen print grade: 0 off, 1 subtle (the default), 1.8 print.</summary>
    public double WorldColour { get; set; } = 1;

    /// <summary>The player's own picture settings on top of the graphics level.</summary>
    public PictureChoice Picture
    {
        get => _picture;
        set
        {
            if (value == _picture) return;
            _picture = value;
            SetQuality(Quality);
        }
    }

    private PictureChoice _picture = new();
    private (QualityName, PictureChoice)? _applied;
    private float _autoScale = 1;

    /// <summary>What "Zelf bijstellen" takes off the resolution while the machine cannot keep up.</summary>
    public float AutoScale
    {
        set
        {
            if (value == _autoScale) return;
            _autoScale = value;
            if (!IsNodeReady()) return;
            var viewport = GetViewport();
            var before = _upscaling.Method;
            if (_upscaling.Update(_picture.Upscaling, _machine, DrawScale) != before)
            {
                EdgeSmoothing.Temporal = EdgeSmoothing.Temporal with { Upscaling = _upscaling.Method };
                EdgeSmoothing.Apply(viewport);
            }
            viewport.Scaling3DScale = DrawScale;
        }
    }

    private readonly Upscaling _upscaling = new();
    private UpscaleMachine _machine;

    private float DrawScale => (float)Settings.AutoResolution.Drawn(_level.Resolution * _picture.Resolution, _autoScale, Device.Phone) * FilmRender.Supersampling;

    /// <summary>How the picture is upscaled now and the share of the screen it is drawn at; for reports and statistics.</summary>
    public (UpscaleMethod Method, double Scale) Upscaled => (_upscaling.Method, IsNodeReady() ? GetViewport().Scaling3DScale : 1);

    private static UpscaleMachine Machine(bool rich)
    {
        // none with OpenGL; MetalFX only with the system's own driver on macOS
        var device = rich ? RenderingServer.GetRenderingDevice() : null;
        return new(rich, device?.HasFeature(RenderingDevice.Features.MetalfxSpatial) ?? false,
            device?.HasFeature(RenderingDevice.Features.MetalfxTemporal) ?? false);
    }

    /// <summary>Protects colour differences: no extra desaturation and no raster.</summary>
    public bool ColourBlind { get; set; }

    /// <summary>How far shadows are drawn now; 0 without.</summary>
    public float ShadowReach => _level.Shadows && _picture.Shadows ? _level.ShadowDistance : 0;

    /// <summary>Real head lights on the nearest vehicles at this level.</summary>
    public int HeadLights => _level.HeadLights;

    /// <summary>How far the camera is above the ground, for what lies on it.</summary>
    public float CameraHeight { get; set; } = 3;

    /// <summary>Call every frame. originX and originY: the world position of the scene origin.</summary>
    public void Update(ClockSystem clock, in WeatherSample weather, Camera3D camera, double originX, double originY, double delta)
    {
        var elevation = clock.SunElevation;
        var night = (float)clock.Night;
        var overcast = (float)weather.Overcast;
        var rain = (float)weather.Rain;
        var mist = (float)weather.Mist;
        var mood = _mood;
        mood.At(elevation);

        var hourAngle = Sun.HourAngle(Sun.SolarHour(clock.Hour));
        var declination = Calendar.SunDeclinationDegrees(clock.Day);
        var sun = Direction(hourAngle, declination, elevation);
        var moon = Direction(hourAngle, declination, Math.Clamp(-elevation * 1.4 + 8, 12, 48), 166);
        // below -3 degrees the one shadow light is the moon; the sun's light stays just above the horizon until then
        var shine = elevation < -3 ? moon : Direction(hourAngle, declination, Math.Max(elevation, 2.5));
        _light.Basis = Basis.LookingAt(-shine, Vector3.Up);

        var day = 1 - night;
        var summerGlow = (float)weather.Summer.Glow;
        var glow = Math.Min(1, mood.GlowStrength * (1 + 0.4f * summerGlow)) * (1 - 0.85f * Math.Max(overcast, rain));
        var flash = 0f;
        if (_storm.Step(delta, weather.Thunder ? rain : 0) is { } thunderDelay) Thunder?.Invoke(thunderDelay);
        flash = NoFlashes ? 0 : _storm.Flash;

        // a heatwave has a harsh, bleached sun: brighter, whiter and with hard contrast
        var heat = (float)weather.Summer.Heat * (1 - Math.Clamp(overcast * 2, 0, 1));
        // a dry cloudy day has big heaps with blue between them; only rain closes the sky
        var broken = overcast <= BrokenCover ? overcast : BrokenCover + (overcast - BrokenCover) * Math.Clamp(rain * 5, 0, 1);
        // a clear summer day: deep blue overhead, warm sun, rich colours; the low sun keeps the tints of the mood
        // fair weather with cumulus counts as clear: the sky between the clouds is just as blue
        var clear = (float)(Math.Clamp((0.7f - broken) / 0.4f, 0, 1) * (1 - Math.Clamp(rain * 4, 0, 1)) * (1 - Math.Clamp(mist * 2, 0, 1))
            * Math.Clamp((elevation - 6) / 16, 0, 1));
        _light.LightColor = mood.Sun.Lerp(WarmSun, clear * 0.6f).Lerp(HotSun, heat * 0.7f);
        // OpenGL adds a shadowed sun on the finished picture: much too bright on what it lights and dark beside it
        _light.LightEnergy = mood.SunEnergy * 0.42f * (1 - overcast * 0.65f) * (1 + 0.3f * heat) * (_openGl ? 0.55f : 1);
        _environment.AmbientLightColor = mood.AmbientGround.Lerp(mood.AmbientSky, 0.7f).Lerp(Colors.White, flash * 0.6f);
        _environment.AmbientLightEnergy = mood.AmbientEnergy * 0.875f * (1 + overcast * 0.2f * day) + flash;
        if (_openGl) _environment.AmbientLightEnergy *= 1.6f;
        _environment.TonemapExposure = mood.Exposure * (1 + 0.07f * heat);
        // a summer night is blue and readable, not black: the open sky and the moon fill the shade. Starts where the moon
        // takes over the shadow light, so nothing jumps, and leaves day and dusk alone
        var dark = (float)Sun.SmoothStep(-3, -10, elevation);
        _environment.AmbientLightColor = _environment.AmbientLightColor.Lerp(MoonSky, 0.45f * dark);
        _environment.AmbientLightEnergy *= 1 + 0.15f * dark;
        _light.LightColor = _light.LightColor.Lerp(MoonLight, 0.5f * dark);
        _light.LightEnergy *= 1 + 0.5f * dark;
        _light.ShadowOpacity = 1 - 0.3f * dark;
        // OpenGL crushes what is dim: without this the night is black there, streets and people and all. Nothing by day
        if (_openGl) (_environment.TonemapExposure, _environment.AmbientLightEnergy) = (_environment.TonemapExposure * (1 + 0.7f * dark), _environment.AmbientLightEnergy * (1 + dark));

        // a low sun throws long shadows over half the street, and what lies in them went nearly black: more light from
        // the sky there, morning and evening. Nothing with the sun high, and nothing once the night has its own
        var lowShade = (1 - dark) * (float)Sun.SmoothStep(38, 18, elevation);
        _environment.AmbientLightEnergy *= 1 + (_openGl ? 1 : 0.7f) * lowShade;
        // a desktop that falls back to OpenGL (#2047) draws the shade almost black with the values of the phone;
        // measured against the Vulkan picture at noon. At night the lift above is enough
        if (_openGl && !GameSettings.Phone) _environment.AmbientLightEnergy *= Mathf.Lerp(4, 1, dark);

        if (Film is { } film) Grade(film, camera, elevation);

        var grey = Grey(mood.Fog);
        var fog = mood.Fog.Lerp(grey, overcast * 0.6f) * Haze(weather.Region);
        // high above the street you look over the mist
        var high = Math.Clamp((camera.GlobalPosition.Y - 25) / 75, 0, 1);
        var summer = weather.Summer;
        double viewX = originX + camera.GlobalPosition.X, viewY = originY + camera.GlobalPosition.Z;
        // some areas have their own haze and light, so you can tell where you are
        var area = Looks.AreaMood(viewX, viewY, elevation);
        fog *= new Color((float)area.Tint.R, (float)area.Tint.G, (float)area.Tint.B);
        glow = Math.Min(1, glow * (float)area.Glow);
        // the low sun lights more dust, and a hot afternoon is hazier
        var lowSun = (float)Looks.LowSun(elevation, night);
        var haze = 0.00035f * HazeShare * (1 + 0.8f * lowSun) * (1 + 0.6f * (float)summer.Heat) / (1 - (float)area.Haze);
        // on a hot day the distance bleaches to a warm white, so that the heat is seen and not only felt
        // not over a film: a bleached distance reads there as a washed out picture
        var bleach = heat * day * (Filming ? 0.3f : 1);
        fog = fog.Lerp(SummerFog, clear * 0.6f).Lerp(Bleached, bleach * 0.7f);
        // heat haze: the far streets and fields fade into a warm white
        haze *= 1 + 2.8f * bleach;
        if (Filming) haze *= high > 0.5f ? 0.18f : 0.3f;
        _environment.FogLightColor = fog;
        // seen from the air the fields stay clear for the first two kilometres; the haze is for the far distance
        haze = MorningMist.FromAbove(haze, high, mist);
        _environment.FogDensity = (haze + mist * 0.008f * (1 - 0.6f * high) + rain * 0.0012f + Math.Max(0, rain - 0.6f) * 0.012f)
            * (float)Gde.Ui.FlightView.Haze(camera.GlobalPosition.Y);
        // mist lies low over the fields, the tops stand out of it
        _environment.FogHeight = 9;
        _environment.FogHeightDensity = mist * 0.014f;
        SkylineFog = fog;
        SkylineFogDensity = _environment.FogDensity;
        _environment.FogSunScatter = glow * 0.25f;
        _environment.FogSkyAffect = 0.05f + mist * 0.7f;

        _environment.GlowIntensity = 0.3f + mood.Bloom;
        _environment.GlowBloom = mood.Bloom * 0.15f;
        _environment.GlowHdrThreshold = Math.Max(0.9f, mood.BloomThreshold * 0.6f);
        var strength = _level.Bloom ? WorldColour : 0;
        var grade = Looks.WorldGrade(elevation, overcast, mist, rain, summer.Heat, summer.Glow, ColourBlind);
        var mix = (float)Math.Min(1, strength);
        _environment.AdjustmentSaturation = mood.Saturation * (1 - 0.12f * overcast) * Mathf.Lerp(1, (float)grade.SatMul, mix) * (1 + 0.1f * clear - 0.12f * heat);
        if (Film?.Saturation is { } saturation) _environment.AdjustmentSaturation *= (float)saturation;
        _environment.AdjustmentContrast = mood.Contrast * Mathf.Lerp(1, (float)grade.ConMul, mix) * (1 + 0.06f * heat);
        _environment.AdjustmentColorCorrection = _grade.At(elevation, grade, rain, strength);
        _vignette.SetShaderParameter("grain", (float)(grade.Grain * strength));
        _vignette.SetShaderParameter("raster", (float)(grade.Halftone * strength));
        _environment.SsrEnabled = _level.Ssr && (weather.Wet > 0.15 || weather.Pool > 0.03);
        _vignette.SetShaderParameter("strength", mood.Vignette * (1 - 0.45f * dark));

        var wind = new Vector2((float)Math.Cos(weather.WindAngle), (float)Math.Sin(weather.WindAngle)) * (float)weather.WindStrength;
        _cloudOffset += wind * (float)delta * 0.025f;
        _shadowDrift += wind * (float)delta * 9;
        const float period = 3900;
        var cloud = Looks.CloudShadow(overcast, night, mist);
        // from the spot on the ground towards the sun up to the cloud deck
        var lean = 1400 / Math.Max(0.2f, sun.Y);
        RenderingServer.GlobalShaderParameterSet("gde_cloud", new Vector4((sun.X * lean - _shadowDrift.X) / period,
            (sun.Z * lean - _shadowDrift.Y) / period, 1 / period, _level.Clouds ? (float)cloud.Strength : 0));
        RenderingServer.GlobalShaderParameterSet("gde_cloud_edge", (float)cloud.Threshold);
        _light.ShadowBlur = (float)Looks.ShadowSoftness(elevation);
        RenderingServer.GlobalShaderParameterSet("gde_sky_offset", _cloudOffset);
        RenderingServer.GlobalShaderParameterSet("gde_sky_flash", flash);
        if (Quality == QualityName.Ultra || (_skyWait -= delta) <= 0)
        {
            _skyWait = SkyInterval;
            _skyMaterial.SetShaderParameter("zenith", mood.Zenith.Lerp(Grey(mood.Zenith), broken * 0.7f)
                .Lerp(SummerZenith, clear * 0.85f).Lerp(HotZenith, bleach * 0.75f));
            _skyMaterial.SetShaderParameter("horizon", mood.Horizon.Lerp(Grey(mood.Horizon), broken * 0.6f)
                .Lerp(SummerHorizon, clear * 0.85f).Lerp(HotHorizon, bleach * 0.8f));
            _skyMaterial.SetShaderParameter("ground", fog);
            _skyMaterial.SetShaderParameter("glow", mood.Glow);
            _skyMaterial.SetShaderParameter("glow_strength", glow);
            _skyMaterial.SetShaderParameter("sun_colour", mood.Sun);
            _skyMaterial.SetShaderParameter("sun_direction", sun);
            _skyMaterial.SetShaderParameter("moon_direction", moon);
            _skyMaterial.SetShaderParameter("night", night);
            // a summer sky is seldom empty: a few fair weather heaps even on the clearest day
            _skyMaterial.SetShaderParameter("cover", Math.Max(broken, FairCover));
            _skyMaterial.SetShaderParameter("storm", Math.Clamp((rain - 0.2f) * 1.6f, 0, 1));
            // only Forward+ draws the volume: OpenGL has no quarter resolution pass (a black sky) and Mobile
            // gives dark blotches, so both keep the flat clouds
            _skyMaterial.SetShaderParameter("volume_steps", _level.Clouds && _forward ? _level.CloudSteps : 0);
            _skyMaterial.SetShaderParameter("clouds_on", _level.Clouds ? 1f : 0f);
            _skyMaterial.SetShaderParameter("cloud_detail", _level.RichSky ? 1f : 0f);
            _skyMaterial.SetShaderParameter("rainbow", (float)weather.Summer.Rainbow);
            _skyMaterial.SetShaderParameter("moon_phase", (float)Looks.MoonPhase(clock.Day));
        }

        // the waves of the water and the boats on them keep one clock
        WaveTime = (WaveTime + delta) % VehicleModels.Swell.Period;
        RenderingServer.GlobalShaderParameterSet("gde_wave_time", (float)WaveTime);

        var eye = camera.GlobalPosition;
        var ground = (float)(GroundHeight?.Invoke(originX + eye.X, originY + eye.Z) ?? 0);
        _mist.Update(_environment, MorningMist.Strength(clock.Hour, clock.Day, weather.WindStrength, weather.Rain, weather.Mist),
            camera, ground, wind, delta);
        _probe.Update(camera, ground, originX, originY, clock.Hour, delta);

        _rain.Emitting = rain > 0.05f && !Sheltered;
        _rain.AmountRatio = Math.Clamp(rain, 0.1f, 1);
        _rain.Position = camera.GlobalPosition + Vector3.Up * 8;
        // unlit drops of the day's brightness stand as white stripes against a dark street
        ((StandardMaterial3D)((BoxMesh)_rain.DrawPass1).Material).AlbedoColor = new Color(0.75f, 0.8f, 0.9f, 0.35f).Lerp(new Color(0.4f, 0.45f, 0.6f, 0.2f), night);
        _rainProcess.Gravity = new Vector3(wind.X * 8, -9.8f, wind.Y * 8);
        _drift.Update(_picture.Particles && !Indoors ? _level.Motes : 0, Effects.SummerDrift.Share(night, weather.Rain, weather.WindStrength),
            camera.GlobalPosition, -camera.GlobalBasis.Z, wind);

        RenderingServer.GlobalShaderParameterSet("gde_night", night);
        RenderingServer.GlobalShaderParameterSet("gde_mirror", _level.Ssr ? 1f : Mathf.Lerp(0.45f, 0.15f, night));
        RenderingServer.GlobalShaderParameterSet("gde_hour", (float)clock.Hour);
        RenderingServer.GlobalShaderParameterSet("gde_wet", (float)weather.Wet);
        RenderingServer.GlobalShaderParameterSet("gde_rain", rain);
        var wiping = Time.GetTicksMsec() / 1000.0;
        RenderingServer.GlobalShaderParameterSet("gde_wiper", (float)Gde.Vehicles.Wipers.Sweep(rain, wiping));
        WiperStroke = Gde.Vehicles.Wipers.Stroke(rain, wiping);
        RenderingServer.GlobalShaderParameterSet("gde_pool", (float)weather.Pool);
        RenderingServer.GlobalShaderParameterSet("gde_heat", heat);
        // straw belongs to the hot days; a clear summer day after one stays mostly green
        RenderingServer.GlobalShaderParameterSet("gde_drought", (float)weather.Drought * (0.4f + 0.6f * Math.Min(1, heat * 2)));
        RenderingServer.GlobalShaderParameterSet("gde_soak", Indoors ? 0f : (float)weather.Wet);
        // not over a film: through a long lens the shimmer reads as a broken picture
        _haze.Visible = heat > 0.2f && _level.HeatHaze && !Indoors && !Filming;
        if (_haze.Visible)
        {
            _hazeMaterial.SetShaderParameter("heat", heat);
            _hazeMaterial.SetShaderParameter("ground", camera.GlobalPosition.Y - CameraHeight);
        }
        // light on the bottom of shallow water takes the sun
        RenderingServer.GlobalShaderParameterSet("gde_caustics", _level.SurfaceDetail ? (1 - night) * (1 - 0.85f * overcast) * (1 - rain) : 0);
        RenderingServer.GlobalShaderParameterSet("gde_origin", new Vector2((float)originX, (float)originY));
        // game/js/treewind.js and grass.js: a breeze on a quiet day, more in rain, most in a storm
        var storm = (float)Math.Clamp(weather.Rain, 0, 1);
        var breeze = (float)Math.Clamp(weather.WindStrength, 0, 1);
        var sway = Math.Min(0.55f, 0.07f + storm * (weather.Thunder ? 0.34f : 0.2f) + 0.1f * breeze);
        var blades = 0.22f + storm * (weather.Thunder ? 1.1f : 0.7f) + 0.25f * breeze;
        var heading = wind.LengthSquared() > 1e-6f ? wind.Normalized() : Vector2.Right;
        RenderingServer.GlobalShaderParameterSet("gde_wind", new Vector4(heading.X, heading.Y, sway, blades));

        _lamps.Update(originX, originY, camera.GlobalPosition, night, delta);
    }

    private void Grade(ShotLight film, Camera3D camera, double elevation)
    {
        var mix = (float)film.Mix;
        if (film.Key is { } key)
        {
            if (key.Kelvin is { } kelvin) _light.LightColor = Tint(_light.LightColor, kelvin, mix);
            _light.LightEnergy *= (float)(key.Intensity ?? 1);
            // not under the moon: its height is not the director's to choose
            if (elevation >= -3 && (key.Azimuth is not null || key.Elevation is not null))
            {
                var basis = camera.GlobalTransform.Basis;
                var right = new Vector3(basis.X.X, 0, basis.X.Z).Normalized();
                var toCamera = new Vector3(basis.Z.X, 0, basis.Z.Z).Normalized();
                var (a, e) = (Mathf.DegToRad((float)(key.Azimuth ?? 30)), Mathf.DegToRad((float)(key.Elevation ?? 30)));
                var from = (toCamera * MathF.Cos(a) + right * MathF.Sin(a)) * MathF.Cos(e) + Vector3.Up * MathF.Sin(e);
                _light.Basis = Basis.LookingAt(-from.Normalized(), Vector3.Up);
            }
        }
        if (film.Fill is { } fill)
        {
            if (fill.Kelvin is { } kelvin) _environment.AmbientLightColor = Tint(_environment.AmbientLightColor, kelvin, mix);
            _environment.AmbientLightEnergy *= (float)(fill.Intensity ?? 1);
        }
        _environment.TonemapExposure *= (float)(film.Exposure ?? 1);
    }

    // the colour of the lamp, not its brightness
    private static Color Tint(Color colour, double kelvin, float mix)
    {
        var (r, g, b) = ShotLight.Colour(kelvin);
        var top = Math.Max(colour.R, Math.Max(colour.G, colour.B));
        return colour.Lerp(new Color(r * top, g * top, b * top), mix);
    }

    /// <summary>The fog of this frame, for what has to stay readable in it.</summary>
    public Color SkylineFog { get; private set; }

    public float SkylineFogDensity { get; private set; }
    /// <summary>Factor on the haze of a clear day, lower with a wider view distance (ViewRange).</summary>
    public float HazeShare { get; set; } = 1;

    private static readonly Color Bleached = new(0.95f, 0.89f, 0.74f), HotZenith = new(0.45f, 0.64f, 0.82f), HotSun = new(1, 0.9f, 0.68f);
    private static readonly Color MoonSky = new(0.4f, 0.54f, 0.86f), MoonLight = new(0.68f, 0.78f, 1);
    private static readonly Color SummerZenith = new(0.1f, 0.34f, 0.78f), SummerHorizon = new(0.55f, 0.76f, 0.95f),
        SummerFog = new(0.68f, 0.81f, 0.93f), WarmSun = new(1, 0.93f, 0.8f),
        HotHorizon = new(0.75f, 0.85f, 0.95f);
    private const float FairCover = 0.22f, BrokenCover = 0.42f;

    private static Color Grey(Color c)
    {
        var g = c.R * 0.3f + c.G * 0.55f + c.B * 0.15f;
        return new Color(g, g, g);
    }

    // the Hogeland hangs in salty haze, the Veenkoloniën in peat mist (game/js/weatherlook.js)
    private static Color Haze(Region region) => region switch
    {
        Region.Noord => new Color(0.97f, 1, 1.05f),
        Region.Oost => new Color(1.03f, 1, 0.94f),
        Region.Zuid => new Color(1, 1.02f, 0.98f),
        Region.West => new Color(1, 1.01f, 0.99f),
        _ => Colors.White,
    };
}
