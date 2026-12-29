using Gde.Game.Ui;
using System.Globalization;
using Gde.Core;
using Gde.Game.Atmosphere;
using Gde.Game.Audio;
using Gde.Game.Vr;
using Godot;

namespace Gde.Game;

/// <summary>
/// The VR proof (Meta Quest): walking about the city. Opt-in with --vr, or the export preset "Quest" (feature tag
/// quest). Without either nothing here runs. --vr=proef shows the VR scene on the flat screen, without OpenXR;
/// --vr-meet=seconds turns once around, reports draw calls and primitives and quits. Every VR run writes its frame
/// times to user://vr/frametijden-(start).csv, one line a second, and shows the rate on the wrist.
/// </summary>
public partial class Main
{
    private const float VrFar = 1500;
    private const double VrTeleportReach = 9;

    private readonly VrRig _rig = new();
    private VrView? _vr;
    private XRInterface? _xr;
    private Func<double, double, double>? _vrGround;
    private bool _vrAsked, _vrCentred, _vrRecentreHeld, _vrRun;
    private (double Side, double Forward) _vrWalk;
    private double _vrWristWait, _vrMeasure, _vrMeasured, _vrFar;
    private long _vrFrames, _vrDraws, _vrTriangles, _vrMostDraws, _vrMostTriangles;
    // the frame times of the running second
    private readonly float[] _vrTimes = new float[1024];
    private int _vrTimeCount, _vrLines;
    private ulong _vrLastFrame;
    private double _vrTimeSum;
    private float _vrRate = 72;
    private string _vrPerf = "";
    private StreamWriter? _vrLog;

    /// <summary>Whether this run is in VR; decided before anything of the scene is made.</summary>
    private bool AskVr(Dictionary<string, string> args)
    {
        if (!args.TryGetValue("--vr", out var mode) && !OS.HasFeature("quest")) return false;
        if (mode != "proef")
        {
            _xr = XRServer.FindInterface("OpenXR");
            if (_xr is null || !_xr.IsInitialized())
            {
                GD.PushWarning("VR asked but OpenXR did not start: playing on the screen");
                return false;
            }
        }
        _vrAsked = true;
        _vrMeasure = Number(args, "--vr-meet", 0);
        // --vr-ver=metres tries another view distance
        _vrFar = Number(args, "--vr-ver", VrFar);
        // the lowest level, not overruled by a setting; no films or title screen, those draw on the flat screen
        args.TryAdd("--quality", nameof(QualityName.Laag));
        args["--edges"] = nameof(Gde.Settings.EdgeMode.Off);
        _noFilms = true;
        _title = false;
        _manual = true;
        return true;
    }

    // a 2D screen does not show in the headset: one line in the room says why there is nothing
    private void VrMissingData()
    {
        GD.PushError("VR: game data missing, see VR.md: " + string.Join(", ", Mobile.DataInstall.Missing(GamePaths.Root)));
        if (XRServer.FindInterface("OpenXR") is not { } xr || !xr.IsInitialized()) return;
        var origin = new XROrigin3D();
        AddChild(origin);
        origin.AddChild(new XRCamera3D());
        origin.AddChild(new WorldSign { Text = Ui.Texts.Load()[new TextKey("vr.no_data")], Position = new Vector3(0, 1.5f, -2), PixelSize = 0.002f });
        GetViewport().UseXR = true;
    }

    private void SetupVr()
    {
        if (!_vrAsked) return;
        var viewport = GetViewport();
        AddChild(_vr = new VrView());
        _vr.Build((float)_vrFar);
        _camera.Far = (float)_vrFar;
        // culling code reads this one: as wide as both eyes together
        _camera.Fov = 104;
        _vr.Head.MakeCurrent();
        // nothing of the flat screen belongs in the headset
        viewport.CanvasCullMask = 0;
        viewport.Msaa3D = Viewport.Msaa.Msaa2X;
        viewport.Scaling3DScale = 1;
        foreach (var child in _atmosphere.GetChildren())
            if (child is WorldEnvironment world) world.Environment.AdjustmentEnabled = false;
        _streamer.Reach = 0.4;
        _streamer.Skyline = false;
        _session.Pedestrians.StreetDensity = _session.Traffic.StreetDensity = 0.5 * Gde.CityLife.SimulationLoad.Share(0);
        _firstPerson = true;
        _audio = new AudioDirector { Persist = false };
        AddChild(_audio);
        _audio.Attach(Me, new AudioPlaces(this));
        _vrGround = (x, z) => _session.World.Terrain!.TerrainHeight(_originX + x, _originY + z);
        if (_xr is OpenXRInterface openXr)
        {
            viewport.UseXR = true;
            viewport.VrsMode = Viewport.VrsModeEnum.XR;
            var headset = OS.HasFeature("quest");
            openXr.RenderTargetSizeMultiplier = headset ? 0.9 : 1;
            // on the headset itself a fixed 72 Hz; through a PC the link decides
            openXr.SessionBegun += () =>
            {
                if (headset) openXr.DisplayRefreshRate = 72;
                if (openXr.DisplayRefreshRate > 0) _vrRate = openXr.DisplayRefreshRate;
            };
            openXr.PoseRecentered += () => _vrCentred = false;
        }
        else
        {
            // no headset paces the frames; a desktop screen asleep would hold them at 4 a second
            DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
            _vr.Head.Position = new Vector3(0, 1.7f, 0);
            _vr.Left.Position = new Vector3(-0.2f, 1.3f, -0.4f);
        }
        OpenVrLog();
        GD.Print(_xr is null ? "VR: proef on the flat screen" : "VR: OpenXR");
    }

    /// <summary>Head and thumbsticks, before the body walks. Left stick walks, right stick turns (sideways) and teleports (forward).</summary>
    private void VrInput(double delta)
    {
        var vr = _vr!;
        var head = vr.Head.Position;
        var forward = -vr.Head.Basis.Z;
        // the first tracked pose puts the head on the body, looking where the game looked
        if (!_vrCentred && (_xr is null || head != Vector3.Zero))
        {
            _rig.Recentre(head.X, head.Z, forward.X, forward.Z, _cameraYaw);
            _vrCentred = true;
        }
        var left = vr.Left.GetVector2("primary");
        var right = vr.Right.GetVector2("primary");
        var recentre = vr.Right.IsButtonPressed("ax_button");
        if (recentre && !_vrRecentreHeld) _vrCentred = false;
        _vrRecentreHeld = recentre;
        _rig.SnapTurn(right.X, head.X, head.Z);
        _vrWalk = VrRig.Walk(left.X, left.Y);
        _vrRun = vr.Left.IsButtonPressed("primary_click");
        _cameraYaw = _rig.HeadYaw(forward.X, forward.Z);
        _cameraPitch = 0.2;
        _rig.EaseVignette(_vrWalk != default, delta);
        vr.Vignette(_rig.Vignette);
        VrTeleport(right.Y);
    }

    private void VrTeleport(float stick)
    {
        var vr = _vr!;
        // indoors the rooms decide where somebody can go, and a seat keeps its own
        if (_driving || Carried || _inRoom || _sitting)
        {
            _rig.CancelTeleport();
            vr.HideArc();
            return;
        }
        var (aiming, jump) = _rig.Teleport(stick);
        if (!aiming && !jump)
        {
            vr.HideArc();
            return;
        }
        var from = vr.RightAim.GlobalPosition;
        var aim = -vr.RightAim.GlobalBasis.Z;
        var down = VrRig.Arc((from.X, from.Y, from.Z), (aim.X, aim.Y, aim.Z), _vrGround!, VrTeleportReach, vr.ArcPoints, out var hit, out var used);
        var terrain = _session.World.Terrain!;
        double x = _originX + hit.X, y = _originY + hit.Z;
        var allowed = down && !terrain.InBuilding(x, y) && !terrain.IsDeepWater(x, y);
        if (!jump)
        {
            vr.ShowArc(used, new Vector3((float)hit.X, (float)hit.Y, (float)hit.Z), allowed);
            return;
        }
        vr.HideArc();
        if (!allowed) return;
        (_walkX, _walkY, _walkZ) = (x, y, _session.World.GroundHeight(x, y));
        _bodyStale = true;
    }

    /// <summary>The tracking space follows the body; the camera of the game stands where the head is.</summary>
    private void PlaceVr(double delta)
    {
        var vr = _vr!;
        var feet = _driving ? _car.Position + Vector3.Up * 0.2f : _walker.Position;
        var (x, z) = _rig.OriginOffset();
        vr.Origin.Position = feet + new Vector3((float)x, 0, (float)z);
        vr.Origin.Rotation = new Vector3(0, (float)_rig.NodeYaw, 0);
        // a film or a room may have taken the picture
        if (!vr.Head.Current) vr.Head.MakeCurrent();
        _camera.GlobalPosition = vr.Head.GlobalPosition;
        _camera.GlobalBasis = vr.Head.GlobalBasis;
        vr.UpdateHands();
        if ((_vrWristWait -= delta) <= 0)
        {
            _vrWristWait = 0.5;
            var hour = _session.Clock.Hour;
            var goal = _goalMarker is { } to
                ? string.Format(T("vr.wrist.goal"), (int)Math.Round(Math.Sqrt((to.X - FocusX) * (to.X - FocusX) + (to.Y - FocusY) * (to.Y - FocusY))))
                : T("vr.wrist.free");
            vr.Wrist(string.Format(T("vr.wrist.clock"), (int)hour, (int)(hour * 60) % 60) + "\n" + goal + "\n" + _vrPerf);
        }
        VrLog();
        VrMeasure(delta);
    }

    private void OpenVrLog()
    {
        var folder = ProjectSettings.GlobalizePath("user://vr");
        Directory.CreateDirectory(folder);
        var file = Path.Combine(folder, string.Create(CultureInfo.InvariantCulture, $"frametijden-{DateTime.Now:yyyyMMdd-HHmmss}.csv"));
        _vrLog = new StreamWriter(file) { AutoFlush = true };
        _vrLog.WriteLine($"# {OS.GetName()}, {OS.GetModelName()}, {RenderingServer.GetVideoAdapterName()}, {(_xr is null ? "proef" : "OpenXR")}");
        _vrLog.WriteLine("seconde,beelden,gem_ms,p95_ms,max_ms,te_laat,cpu_ms,gpu_ms,hz,draw_calls,driehoeken,x,y");
        GD.Print("VR frametijden: " + file);
    }

    /// <summary>Once a second: what the frames took. Also printed, so adb logcat shows it.</summary>
    private void VrLog()
    {
        var now = Time.GetTicksUsec();
        // loading is not a frame time
        if (_vrLastFrame != 0 && _ready)
        {
            var ms = (now - _vrLastFrame) / 1000f;
            _vrTimes[_vrTimeCount++] = ms;
            _vrTimeSum += ms;
        }
        _vrLastFrame = now;
        if (_vrTimeCount == 0 || _vrTimeSum < 1000 && _vrTimeCount < _vrTimes.Length) return;
        var times = _vrTimes.AsSpan(0, _vrTimeCount);
        times.Sort();
        var late = 0;
        foreach (var t in times)
            if (t > 1200 / _vrRate) late++;
        var viewport = GetViewport().GetViewportRid();
        var mean = _vrTimeSum / _vrTimeCount;
        var p95 = times[(int)(0.95 * (times.Length - 1))];
        var line = string.Create(CultureInfo.InvariantCulture,
            $"{++_vrLines},{times.Length},{mean:0.0},{p95:0.0},{times[^1]:0.0},{late},{RenderingServer.ViewportGetMeasuredRenderTimeCpu(viewport):0.0},{RenderingServer.ViewportGetMeasuredRenderTimeGpu(viewport):0.0},{_vrRate:0},{Performance.GetMonitor(Performance.Monitor.RenderTotalDrawCallsInFrame):0},{Performance.GetMonitor(Performance.Monitor.RenderTotalPrimitivesInFrame):0},{FocusX:0},{FocusY:0}");
        _vrLog?.WriteLine(line);
        if (_vrLines % 5 == 0) GD.Print("VR " + line);
        _vrPerf = string.Format(T("vr.wrist.perf"), (int)Math.Round(1000 / mean), (int)Math.Ceiling(p95));
        (_vrTimeCount, _vrTimeSum) = (0, 0);
    }

    private void VrMeasure(double delta)
    {
        if (_vrMeasure <= 0 || !_ready) return;
        _vrMeasured += delta;
        // five seconds for the world around to come in
        var turned = (_vrMeasured - 5) / _vrMeasure;
        if (turned < 0) return;
        if (turned < 1)
        {
            if (_xr is null) _vr!.Head.Rotation = new Vector3(0, (float)(turned * Math.Tau), 0);
            var draws = (long)Performance.GetMonitor(Performance.Monitor.RenderTotalDrawCallsInFrame);
            var triangles = (long)Performance.GetMonitor(Performance.Monitor.RenderTotalPrimitivesInFrame);
            (_vrFrames, _vrDraws, _vrTriangles) = (_vrFrames + 1, _vrDraws + draws, _vrTriangles + triangles);
            (_vrMostDraws, _vrMostTriangles) = (Math.Max(_vrMostDraws, draws), Math.Max(_vrMostTriangles, triangles));
            return;
        }
        var frames = Math.Max(1, _vrFrames);
        GD.Print(string.Format(CultureInfo.InvariantCulture,
            "VR meting {0:0},{1:0}: draw calls gemiddeld {2} hoogst {3}; driehoeken gemiddeld {4} hoogst {5}; {6} beelden, {7} tegels",
            FocusX, FocusY, _vrDraws / frames, _vrMostDraws, _vrTriangles / frames, _vrMostTriangles, _vrFrames, _streamer.LoadedTiles));
        _vrMeasure = 0;
        Quit();
    }
}
