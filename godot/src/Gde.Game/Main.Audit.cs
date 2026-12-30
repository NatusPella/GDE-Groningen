using Gde.Game.Ui;
using System.Diagnostics;
using System.Text.Json;
using Gde.Core;
using Gde.Game.Audit;
using Gde.Game.Characters;
using Gde.Vehicles;
using Gde.World;
using Surface = Gde.Vehicles.Surface;
using Godot;

namespace Gde.Game;

/// <summary>
/// The visual audit of a playthrough, for developers only (docs/GODOT-DOORLICHTING.md). --audit=dir records while the
/// game is played, by a person or the play bot: a picture and a line of facts every second (--audit-every=s), thinned
/// to what is new, with checks on what is drawn and a report. Every frame over 50 ms is noted with what loaded in it;
/// --audit-hitches does only that, so that nothing of the audit itself is in the way. --audit-sheets=dir makes the
/// review pack of a recording. Debug builds and exports made for the audit only; everything stays in the given folder
/// and holds no names and no paths.
/// </summary>
public partial class Main
{
    private const int ThumbWidth = 160, ThumbHeight = 90, FlickerWidth = 320, FlickerHeight = 180, MostSheets = 60;

    private string? _auditDirectory;
    private AuditFindings? _audit;
    private readonly Thinner _thinner = new();
    private readonly Confirmer _confirmer = new();
    private readonly MotionWatch _motion = new();
    private readonly List<AuditHit> _auditGlides = [];
    private HitchLog? _hitchLog;
    private GcWatch? _gcWatch;
    private StreamWriter? _hitchRecords;
    private bool _auditHitchesOnly;
    private double _auditOwnMs, _auditJumpAt = double.MinValue;
    private (double X, double Y) _auditWas;
    private readonly int[] _auditCompiled = new int[5];
    private int _auditCollections;
    private double _auditPaused, _auditResources, _auditNodes;
    private readonly List<KeptFrame> _auditKept = [];
    private StreamWriter? _auditRecords;
    private Task _auditWrites = Task.CompletedTask;
    private Task<List<AuditHit>>? _laneScan;
    private double _auditEvery = 1, _auditClock, _auditNext, _auditSettle, _auditCaptureMs;
    private int _auditSamples;
    private long _auditFrameAt;
    private bool _auditKeepAll;
    private Transform3D _auditCamera;
    private readonly List<byte[]> _burst = [];
    private (double X, double Y) _auditScanned = (double.MinValue, 0);
    private readonly List<AuditHit> _auditStatic = [];
    private readonly List<Gde.Province.MsiPortal> _auditPortals = [];

    // never in the program a player gets: an export needs the feature that scripts/audit.sh --release adds
    private static bool AuditAllowed => OS.IsDebugBuild() || OS.HasFeature("gdeaudit");

    private void SetupAudit(Dictionary<string, string> args)
    {
        if (!AuditAllowed || !args.TryGetValue("--audit", out var directory) || directory.Length == 0) return;
        _auditDirectory = Path.GetFullPath(directory);
        Directory.CreateDirectory(Path.Combine(_auditDirectory, "frames"));
        _auditEvery = Math.Max(0.2, Number(args, "--audit-every", 1));
        _auditKeepAll = args.ContainsKey("--audit-keep-all");
        _audit = new AuditFindings(T);
        AuditProbe.Movers = [];
        AuditProbe.Loads = [];
        _hitchLog = new HitchLog(T);
        _gcWatch = new GcWatch();
        _hitchRecords = new StreamWriter(Path.Combine(_auditDirectory, "haperingen.jsonl")) { AutoFlush = true };
        _auditHitchesOnly = args.ContainsKey("--audit-hitches");
        if (_auditHitchesOnly) AuditProbe.Movers = null;
        RenderingServer.ViewportSetMeasureRenderTime(GetViewport().GetViewportRid(), true);
        _auditRecords = new StreamWriter(Path.Combine(_auditDirectory, "records.jsonl")) { AutoFlush = true };
    }

    private void AuditFrame(double delta)
    {
        if (_audit is null) return;
        var now = Stopwatch.GetTimestamp();
        var frame = _auditFrameAt == 0 ? 0 : (now - _auditFrameAt) / (double)Stopwatch.Frequency;
        _auditFrameAt = now;
        _auditClock += delta;
        var playing = _ready && _warm <= 0;
        AuditHitch(frame * 1000, playing);
        AuditProbe.Loads!.Clear();
        _auditOwnMs = 0;
        // the surroundings still come in for a moment after a jump; what is drawn is judged when they are in
        _auditSettle = playing ? _auditSettle + delta : 0;
        if (_auditHitchesOnly) return;
        var own = Stopwatch.GetTimestamp();
        if (_auditSettle >= 2) AuditMotion();
        AuditProbe.Movers!.Clear();
        if (_auditSettle >= 2) AuditPictures();
        _auditOwnMs = Stopwatch.GetElapsedTime(own).TotalMilliseconds;
    }

    private void AuditPictures()
    {
        if (_burst.Count > 0)
        {
            FlickerStep();
            return;
        }
        if (_auditClock < _auditNext) return;
        _auditNext = _auditClock + _auditEvery;
        var clock = Stopwatch.StartNew();
        AuditSample();
        _auditSamples++;
        _auditCaptureMs += clock.Elapsed.TotalMilliseconds;
    }

    // the frame that just ended, without the work of the audit itself in it
    private void AuditHitch(double milliseconds, bool playing)
    {
        // counted every frame, so that each number belongs to one frame
        var loaded = new List<string>(AuditProbe.Loads!.Take(6));
        if (AuditProbe.Loads!.Count > 6) loaded.Add($"en {AuditProbe.Loads.Count - 6} meer");
        var compiled = new int[_auditCompiled.Length];
        for (var i = 0; i < _auditCompiled.Length; i++)
        {
            var total = (int)Performance.GetMonitor(Performance.Monitor.PipelineCompilationsCanvas + i);
            compiled[i] = total - _auditCompiled[i];
            _auditCompiled[i] = total;
        }
        // by source: a "draw" compile is the one that holds up the frame, "specialization" runs beside it
        if (compiled.Sum() > 0) loaded.Add($"{compiled.Sum()} shaders gecompileerd (canvas {compiled[0]}, mesh {compiled[1]}, surface {compiled[2]}, draw {compiled[3]}, specialization {compiled[4]})");
        var (collections, paused) = (GC.CollectionCount(0), GC.GetTotalPauseDuration().TotalMilliseconds);
        var reasons = _gcWatch?.Take() ?? "";
        if (collections > _auditCollections)
        {
            // the events of the runtime often arrive a frame late, so the last collection is also asked for itself
            var last = GC.GetGCMemoryInfo();
            loaded.Add($"GC {paused - _auditPaused:0} ms (gen2 {GC.CollectionCount(2)}) [{reasons}; heap {last.HeapSizeBytes >> 20} MB; laatste gen{last.Generation}{(last.Compacted ? " verdicht" : "")}{(last.Concurrent ? " ernaast" : "")}, {last.PromotedBytes >> 20} MB behouden]");
        }
        (_auditCollections, _auditPaused) = (collections, paused);
        var (resources, nodes) = (Performance.GetMonitor(Performance.Monitor.ObjectResourceCount), Performance.GetMonitor(Performance.Monitor.ObjectNodeCount));
        if (resources - _auditResources > 20 || nodes - _auditNodes > 50) loaded.Add($"+{resources - _auditResources:0} resources, +{nodes - _auditNodes:0} nodes");
        (_auditResources, _auditNodes) = (resources, nodes);

        // a jump makes the world load again, so it is seen in those frames too and counts from when play goes on
        if (Math.Abs(FocusX - _auditWas.X) + Math.Abs(FocusY - _auditWas.Y) > 100 || !playing && _auditClock - _auditJumpAt < 5) _auditJumpAt = _auditClock;
        _auditWas = (FocusX, FocusY);
        if (!playing) return;
        var rest = milliseconds - _auditOwnMs;
        if (!_hitchLog!.Add(rest)) return;
        var viewport = GetViewport().GetViewportRid();
        // the engine only keeps the longest process step of each second: it need not be this frame
        loaded.Add(FormattableString.Invariant(
            $"script-max {Performance.GetMonitor(Performance.Monitor.TimeProcess) * 1000:0} ms, tekenen cpu {RenderingServer.ViewportGetMeasuredRenderTimeCpu(viewport):0} ms, gpu {RenderingServer.ViewportGetMeasuredRenderTimeGpu(viewport):0} ms"));
        if (_auditOwnMs > 5) loaded.Add(string.Format(System.Globalization.CultureInfo.InvariantCulture, _texts[new TextKey("audit.report.own")], Math.Round(_auditOwnMs)));
        var slow = new SlowFrame(Math.Round(_auditClock, 2), Math.Round(rest), PlaceName(FocusX, FocusY) ?? "Ommeland", AuditActivity(),
            Math.Round(FocusX), Math.Round(FocusY), _auditClock - _auditJumpAt < 5, string.Join("; ", loaded));
        _hitchLog.Keep(slow);
        _hitchRecords!.WriteLine(JsonSerializer.Serialize(slow));
    }

    // every frame, from what the views drew in the last one: sliding shows only over successive frames
    private void AuditMotion()
    {
        _auditGlides.Clear();
        _motion.Feed(_auditClock, AuditProbe.Movers!, _auditGlides);
        foreach (var hit in _auditGlides)
        {
            var seen = Math.Abs(hit.X - FocusX) < 60 && Math.Abs(hit.Y - FocusY) < 60;
            AuditNote(hit, seen ? GetViewport().GetTexture().GetImage() : null);
        }
    }

    private static byte[] Pixels(Image picture, int width, int height)
    {
        using var small = (Image)picture.Duplicate();
        small.Resize(width, height, Image.Interpolation.Bilinear);
        small.Convert(Image.Format.Rgb8);
        return small.GetData();
    }

    // three frames in a row of a camera that does not move
    private void FlickerStep()
    {
        var camera = GetViewport().GetCamera3D();
        if (camera is null || !camera.GlobalTransform.IsEqualApprox(_auditCamera))
        {
            _burst.Clear();
            return;
        }
        using (var shot = GetViewport().GetTexture().GetImage()) _burst.Add(Pixels(shot, FlickerWidth, FlickerHeight));
        if (_burst.Count < 3) return;
        var share = AuditScreen.Flicker(_burst[0], _burst[1], _burst[2]);
        _burst.Clear();
        if (share > AuditScreen.FlickerLimit)
            AuditNote(new AuditHit("flicker", FocusX, FocusY, FocusZ, $"{share * 100:0.0}%"), GetViewport().GetTexture().GetImage());
    }

    private string AuditActivity()
    {
        if (_director?.Showing is { } film) return "film " + film;
        if (_botActivity.Length > 0) return _botActivity;
        return _session.Story.MissionOf(Me)?.Step.Id ?? "";
    }

    // what is on screen besides the world, for the thinning
    private (string Context, KeepReason Kind) AuditContext()
    {
        if (_director?.Showing is { } film) return ("film " + film, KeepReason.Film);
        if (_hud?.Title is not null) return ("titelscherm", KeepReason.Screen);
        if ((_hud?.MenuOpen ?? false) || Capturing) return ("scherm " + AuditActivity(), KeepReason.Screen);
        if (_botActivity.Length > 0) return (_botActivity, KeepReason.Activity);
        return (_session.Story.MissionOf(Me)?.Step.Id ?? "", KeepReason.Activity);
    }

    private void AuditSample()
    {
        var picture = GetViewport().GetTexture().GetImage();
        if (picture is null) return;
        var saved = false;
        var thumb = Pixels(picture, ThumbWidth, ThumbHeight);
        var camera = GetViewport().GetCamera3D();
        var eye = camera.GlobalPosition;
        double eyeX = _originX + eye.X, eyeY = _originY + eye.Z;
        var cars = new List<AuditCar>();
        var figures = new List<AuditFigure>();
        AuditCollect(cars, figures);

        var hits = new List<AuditHit>();
        if (AuditScreen.Blank(thumb) is { } blank) hits.Add(new(blank, FocusX, FocusY, FocusZ, ""));
        var terrain = _session.World.Terrain!;
        var indoors = UnderRoof || (_room?.Open ?? false);
        AuditChecks.Overlaps(cars, hits);
        AuditChecks.Leaning(figures, hits);
        AuditChecks.Heights(cars, indoors ? [] : figures, terrain.GroundHeight, hits);
        bool Water(double x, double y) => terrain.SurfaceAt(x, y) is Surface.Water or Surface.OpenWater;
        bool RoadWithin(double x, double y, double reach)
        {
            for (var i = 0; i <= 8; i++)
            {
                var (sin, cos) = Math.SinCos(i * Math.Tau / 8);
                var r = i == 8 ? 0 : reach;
                if (terrain.SurfaceAt(x + cos * r, y + sin * r) == Surface.Road) return true;
            }
            return false;
        }
        AuditChecks.OffRoad(cars, Water, RoadWithin, hits);
        var context = AuditContext();
        if (context.Kind != KeepReason.Film && !indoors
            && AuditChecks.Camera(eyeX, eyeY, eye.Y, terrain.TerrainHeight(eyeX, eyeY), terrain.InBuilding(eyeX, eyeY), indoors, 3) is { } inside) hits.Add(inside);
        var size = GetViewport().GetVisibleRect().Size;
        AuditScreen.Texts(AuditTexts(), size.X, size.Y, hits);
        AuditWorld(hits);
        _confirmer.Judge(hits);

        var found = false;
        var labels = new List<string>();
        foreach (var hit in hits)
        {
            if (_audit!.Add(hit, AuditActivity(), _auditClock) is not { } finding) continue;
            found = true;
            labels.Add(T("audit.kind." + hit.Kind) + (hit.Detail.Length > 0 ? " (" + hit.Detail + ")" : ""));
            finding.Picture = FrameName(_auditSamples);
        }

        var hash = AuditScreen.Hash(thumb, ThumbWidth, ThumbHeight);
        var heading = Math.PI / 2 - Math.Atan2(-camera.GlobalBasis.Z.X, -camera.GlobalBasis.Z.Z);
        var keep = _thinner.Judge(hash, FocusX, FocusY, heading, context.Context, context.Kind, found);
        var file = keep is not null || _auditKeepAll ? FrameName(_auditSamples) : null;
        if (file is not null)
        {
            SaveLater(picture, file);
            saved = true;
        }
        var place = indoors ? "binnen" : PlaceName(FocusX, FocusY) ?? "Ommeland";
        if (keep is { } reason)
        {
            var why = found ? string.Join("; ", labels) : context.Context.Length > 0 ? context.Context : "nieuwe plek";
            _auditKept.Add(new KeptFrame(file!, reason, why, place, Math.Round(FocusX), Math.Round(FocusY), Math.Round(_auditClock)));
            File.AppendAllText(Path.Combine(_auditDirectory!, "kept.jsonl"), JsonSerializer.Serialize(_auditKept[^1]) + "\n");
        }

        _auditRecords!.WriteLine(JsonSerializer.Serialize(new
        {
            t = Math.Round(_auditClock, 2),
            picture = file,
            player = new { x = Math.Round(FocusX, 1), y = Math.Round(FocusY, 1), h = Math.Round(FocusZ, 1), driving = _driving, indoors },
            camera = new { x = Math.Round(eyeX, 1), y = Math.Round(eyeY, 1), h = Math.Round(eye.Y, 1), heading = Math.Round(heading, 2), fov = Math.Round(camera.Fov) },
            place,
            mission = _session.Story.MissionOf(Me)?.Step.Id,
            doing = context.Context,
            sim = new { tick = _session.Simulation.TickCount, hour = Math.Round(_session.Clock.Hour, 2), day = _session.Clock.Day, fps = Engine.GetFramesPerSecond() },
            vehicles = cars.Select(c => new { id = c.Id, model = c.Model, x = Math.Round(c.X, 1), y = Math.Round(c.Y, 1), h = Math.Round(c.Height, 1) }),
            people = figures.Select(f => new { id = f.Id, x = Math.Round(f.X, 1), y = Math.Round(f.Y, 1), tilt = Math.Round(f.Tilt * 180 / Math.PI) }),
            checks = hits.Select(h => h.Kind),
        }));
        if (found) WriteAudit();

        // from a still camera the next frames show what flickers
        var still = camera.GlobalTransform.IsEqualApprox(_auditCamera);
        _auditCamera = camera.GlobalTransform;
        if (still && context.Kind != KeepReason.Screen) _burst.Add(Pixels(picture, FlickerWidth, FlickerHeight));
        if (!saved) picture.Dispose();
    }

    private static string FrameName(int sample) => $"frames/{sample:000000}.jpg";

    // encoding takes tens of milliseconds: beside the game, one after the other
    private void SaveLater(Image picture, string file)
    {
        var path = Path.Combine(_auditDirectory!, file);
        _auditWrites = _auditWrites.ContinueWith(_ =>
        {
            using (picture) picture.SaveJpg(path, 0.85f);
        }, TaskScheduler.Default);
    }

    // a finding between two samples, with a picture of its own
    private void AuditNote(AuditHit hit, Image? picture = null)
    {
        if (_audit!.Add(hit, AuditActivity(), _auditClock) is not { } finding) return;
        if (picture is not null)
        {
            finding.Picture = $"frames/{hit.Kind}-{_audit.All.Count:000}.jpg";
            SaveLater(picture, finding.Picture);
        }
        WriteAudit();
    }

    private void AuditCollect(List<AuditCar> cars, List<AuditFigure> figures)
    {
        foreach (var (id, spec, at, heading, _, size) in _fleet.Current)
        {
            if (Math.Abs(at.X - FocusX) > 80 || Math.Abs(at.Y - FocusY) > 80) continue;
            var land = !spec.Flies && spec.Family != VehicleFamily.Boat;
            var driven = id is >= 0 and < OwnVehicles or >= PoliceFleet and < AngryDrivers;
            cars.Add(new AuditCar(id, spec.Id, at.X, at.Y, at.Height, heading, spec.Length / 2 * size, spec.Radius * size,
                land, spec.TwoWheeled, spec.Family == VehicleFamily.Trailer, driven));
        }
        foreach (var renderer in Tree(this).OfType<CharacterRenderer>())
        {
            if (!renderer.IsVisibleInTree()) continue;
            // other renderers draw in a space of their own: only how people stand counts there
            var world = renderer == _people;
            foreach (var (id, at, tilt, upright, grounded) in renderer.OnScreen())
            {
                if (world && (Math.Abs(at.X - FocusX) > 40 || Math.Abs(at.Y - FocusY) > 40)) continue;
                figures.Add(new AuditFigure(id, world ? at.X : FocusX, world ? at.Y : FocusY, at.Height, tilt, upright, world && grounded));
            }
        }
    }

    private List<AuditText> AuditTexts()
    {
        var texts = new List<AuditText>();
        var root = GetViewport();
        // what another player wrote or is called stays out of the records
        if (Online) return texts;
        foreach (var node in Tree(GetTree().Root))
        {
            if (node is not (Label or Button or RichTextLabel) || node is not Control control || !control.IsVisibleInTree() || control.GetViewport() != root) continue;
            var text = TextOf(control);
            if (text.Trim().Length == 0) continue;
            var transform = control.GetGlobalTransformWithCanvas();
            var box = new Rect2(transform.Origin, control.Size * transform.Scale);
            var seen = true;
            var layer = 0UL;
            for (Node? up = control; up is not null; up = up.GetParent())
            {
                if (up is CanvasItem item && item.Modulate.A < 0.1f) seen = false;
                // what scrolls out of its list is not cut off
                if (up is ScrollContainer scroll && !scroll.GetGlobalRect().Encloses(control.GetGlobalRect())) seen = false;
                if (up is CanvasLayer canvas) { layer = canvas.GetInstanceId(); break; }
            }
            if (!seen) continue;
            var font = control.GetThemeFont("font");
            var length = font.GetStringSize(text, HorizontalAlignment.Left, -1, control.GetThemeFontSize("font_size")).X;
            var wide = length > control.Size.X + 2;
            // a banner is wider than the screen on purpose: what has to fit is the line itself
            if (control is Label line && line.GetLineCount() == 1 && !wide)
            {
                var room = (control.Size.X - length) * transform.Scale.X;
                var indent = line.HorizontalAlignment switch { HorizontalAlignment.Center => room / 2, HorizontalAlignment.Right => room, _ => 0 };
                box = new Rect2(box.Position + new Vector2(indent, 0), new Vector2(length * transform.Scale.X, box.Size.Y));
            }
            var clipped = control switch
            {
                Label label => label.MaxLinesVisible < 0 && label.GetVisibleLineCount() < label.GetLineCount()
                    || wide && label.AutowrapMode == TextServer.AutowrapMode.Off && (label.ClipText || label.TextOverrunBehavior != TextServer.OverrunBehavior.NoTrimming),
                Button button => button.ClipText && wide,
                _ => false,
            };
            texts.Add(new AuditText(text, box.Position.X, box.Position.Y, box.Size.X, box.Size.Y, unchecked((int)layer), clipped));
        }
        return texts;
    }

    // the things that stand still: looked at again after forty metres, the tile read beside the game
    private void AuditWorld(List<AuditHit> hits)
    {
        if (_laneScan is { IsCompleted: true })
        {
            if (_laneScan.IsCompletedSuccessfully) _auditStatic.AddRange(_laneScan.Result);
            _laneScan = null;
        }
        hits.AddRange(_auditStatic);
        _auditStatic.Clear();
        if (_laneScan is not null || Math.Abs(FocusX - _auditScanned.X) + Math.Abs(FocusY - _auditScanned.Y) < 40) return;
        _auditScanned = (FocusX, FocusY);
        var terrain = _session.World.Terrain!;
        if (_session.MatrixSigns is { } signs)
        {
            signs.Near(FocusX, FocusY, 150, _auditPortals);
            foreach (var p in _auditPortals)
                if (terrain.NearestRoad(p.X, p.Y, out var road, out _)
                    && AuditChecks.Gantry(new AuditGantry(p.X, p.Y, p.Ux, p.Uy, p.Lanes * 3.5 / 2 + 1.4), road.X, road.Y) is { } beside) hits.Add(beside);
        }
        var lane = new List<LanePoint>();
        var seen = new HashSet<(long, long)>();
        for (var dx = -36; dx <= 36; dx += 8)
        for (var dy = -36; dy <= 36; dy += 8)
        {
            if (!terrain.NearestRoad(FocusX + dx, FocusY + dy, out var spot, out var along) || !seen.Add(((long)(spot.X / 3), (long)(spot.Y / 3)))) continue;
            foreach (var side in (ReadOnlySpan<double>)[-1.2, 1.2])
            {
                var (x, y) = (spot.X - Math.Sin(along) * side, spot.Y + Math.Cos(along) * side);
                if (terrain.KindAt(x, y) == Gde.Terrain.GroundKind.Asphalt) lane.Add(new LanePoint(x, y, spot.Height));
            }
        }
        if (lane.Count == 0) return;
        var data = _auditData;
        _laneScan = Task.Run(() => ScanLanes(data, lane));
    }

    private string _auditData = "";

    private static List<AuditHit> ScanLanes(string data, List<LanePoint> lane)
    {
        var hits = new List<AuditHit>();
        double minX = lane.Min(p => p.X) - 1, maxX = lane.Max(p => p.X) + 1, minY = lane.Min(p => p.Y) - 1, maxY = lane.Max(p => p.Y) + 1;
        var triangles = new List<AuditTriangle>();
        // the tiles of the bake are a kilometre, their corner at 330, 75
        for (var i = (int)Math.Floor((minX - 330) / 1000); i <= (int)Math.Floor((maxX - 330) / 1000); i++)
        for (var j = (int)Math.Floor((minY - 75) / 1000); j <= (int)Math.Floor((maxY - 75) / 1000); j++)
        {
            var path = Path.Combine(data, $"{i}_{j}.gtl");
            if (!File.Exists(path)) continue;
            var corner = new System.Numerics.Vector3(330 + 1000 * i, 0, 75 + 1000 * j);
            var cells = BakedTileFile.Read(path);
            foreach (var mesh in cells.SelectMany(c => c.Meshes).Where(m => m.Kind is MeshKind.Ground or MeshKind.Detail))
                for (var n = 0; n + 2 < mesh.Indices.Count; n += 3)
                {
                    var (a, b, c) = (mesh.Positions[mesh.Indices[n]] + corner, mesh.Positions[mesh.Indices[n + 1]] + corner, mesh.Positions[mesh.Indices[n + 2]] + corner);
                    if (Math.Max(a.X, Math.Max(b.X, c.X)) < minX || Math.Min(a.X, Math.Min(b.X, c.X)) > maxX
                        || Math.Max(a.Z, Math.Max(b.Z, c.Z)) < minY || Math.Min(a.Z, Math.Min(b.Z, c.Z)) > maxY) continue;
                    var surface = (mesh.Colors[mesh.Indices[n]] >> 24) & 15;
                    triangles.Add(new AuditTriangle(a, b, c, surface is Gde.World.Surface.Asphalt or Gde.World.Surface.MarkedAsphalt));
                }
            BakedTileFile.Recycle(cells);
        }
        AuditChecks.LaneCover(lane, triangles, hits);
        return hits;
    }

    private void WriteAudit() => File.WriteAllText(Path.Combine(_auditDirectory!, "bevindingen.md"),
        _audit!.Write(_auditClock, _auditSamples, _auditKept.Count, _auditSamples == 0 ? 0 : _auditCaptureMs / _auditSamples, _hitchLog!.Write()));

    private void FinishAudit()
    {
        if (_audit is null) return;
        _auditWrites.Wait();
        WriteAudit();
        _auditRecords!.Dispose();
        _hitchRecords!.Dispose();
        GD.Print($"audit: {_hitchLog!.SlowFrames.Count} frames over 50 ms, {_hitchLog.SlowFrames.Count(f => f.Ms > HitchLog.Hang)} over 250 ms of {_hitchLog.Frames}");
        GD.Print($"audit: {_auditSamples} samples, {_auditKept.Count} pictures kept, {_audit.All.Count} findings in {_auditDirectory}");
        if (_gcWatch is not null) GD.Print("audit: " + _gcWatch.Totals());
        _audit = null;
        AuditProbe.Movers = null;
        AuditProbe.Loads = null;
    }

    /// <summary>--audit-sheets=dir: contact sheets and the checklist from a recording; needs a window, no world.</summary>
    private async void MakeSheets(string directory)
    {
        var texts = Ui.Texts.Load();
        // without a recording the window would stay open and hold up whoever waits for it
        if (!File.Exists(Path.Combine(directory, "kept.jsonl")))
        {
            GD.PrintErr("audit: no recording in " + directory);
            GetTree().Quit(1);
            return;
        }
        var kept = File.ReadLines(Path.Combine(directory, "kept.jsonl")).Select(line => JsonSerializer.Deserialize<KeptFrame>(line)!)
            .Where(f => File.Exists(Path.Combine(directory, f.File))).ToList();
        var sheets = ReviewPack.Plan(kept, MostSheets);
        const int width = 960, height = 540, caption = 44;
        var port = new SubViewport { Size = new Vector2I(width * 2, (height + caption) * 2), RenderTargetUpdateMode = SubViewport.UpdateMode.Always };
        AddChild(port);
        for (var s = 0; s < sheets.Count; s++)
        {
            var page = new ColorRect { Color = Colors.Black, Size = port.Size };
            port.AddChild(page);
            for (var i = 0; i < sheets[s].Count; i++)
            {
                var at = new Vector2(i % 2 * width, i / 2 * (height + caption));
                using var picture = Image.LoadFromFile(Path.Combine(directory, sheets[s][i].File));
                using var texture = ImageTexture.CreateFromImage(picture);
                // the expand mode first: before it the size cannot go under that of the picture
                page.AddChild(new TextureRect
                {
                    ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
                    Texture = texture, Position = at + new Vector2(0, caption), Size = new Vector2(width - 4, height - 4),
                });
                var label = new Label { ClipText = true, Text = $"{i + 1}  {ReviewPack.Caption(sheets[s][i])}", Position = at + new Vector2(8, 6), Size = new Vector2(width - 16, caption - 8) };
                UiTheme.SetSize(label, UiTheme.HelpSize);
                page.AddChild(label);
            }
            for (var wait = 0; wait < 2; wait++) await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            using (var sheet = port.GetTexture().GetImage()) sheet.SaveJpg(Path.Combine(directory, ReviewPack.SheetName(s)), 0.85f);
            page.QueueFree();
        }
        File.WriteAllText(Path.Combine(directory, "controlelijst.md"), ReviewPack.Checklist(key => texts[new TextKey(key)], sheets));
        GD.Print($"audit: {sheets.Count} sheets of {kept.Count} pictures in {directory}");
        GetTree().Quit();
    }
}
