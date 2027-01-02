using System.Runtime;
using Godot;

namespace Gde.Game;

/// <summary>
/// The first frames after loading, still behind the loading screen. What is seen for the first time is uploaded and
/// its pipelines are compiled there (frames of 100 to 400 ms), and at the first load the garbage of setting up is
/// collected there instead of in a blocking collection during play.
/// </summary>
public partial class Main
{
    private const int WarmFrames = 40, CollectAt = 30;
    // the last warm frames run a whole frame of play behind the picture: the first HUD, its texts, pipelines and code,
    // and letting go of the warm-up, would otherwise all land in the first frame the player sees
    private const int SettleFrames = 8;
    // how long a picture stands before it may go: it has been drawn by then
    private const int PictureFrames = 3;
    // the share of the loading bar that the tiles fill at the start; the warm-up fills the rest
    private const float TilesShare = 0.7f;
    private int _warm;
    // everything is made once, at the first load; later loads only settle
    private bool _warmed;

    private Node? _previews;
    private Node3D? _parked;
    private Control? _pictureHost;
    private Queue<Func<Control>>? _toMake;
    private readonly Queue<(Control Picture, long Frame)> _made = [];
    private int _toMakeAtStart;
    private long _warmFrame;
    // --load-report: a start as a player makes it, that ends once it has loaded
    private bool _loadReport;

    private bool Warming()
    {
        if (_warm <= 0) return false;
        // short of memory none of this is made ahead: it costs a few frames when it is first seen instead
        if (_previews is null && !_warmed && _warm > SettleFrames && !MemoryGuard.Less) StartWarmup();
        LoadClock.Frame();
        if (MakePictures()) return true;
        if (--_warm == WarmFrames - CollectAt) CollectAfterLoad();
        if (_warm == SettleFrames)
        {
            _previews?.QueueFree();
            (_previews, _parked, _pictureHost, _toMake) = (null, null, null, null);
            _made.Clear();
        }
        if (_warm > 0) return true;
        _warmed = true;
        if (_loading is not null) _loading.Holds = false;
        LoadClock.Done();
        if (_loadReport) GetTree().Quit();
        if (_bench > 0)
        {
            _stats = new FrameStats(GetViewport().GetViewportRid());
            FrameProbe.Start();
        }
        return false;
    }

    // At the first load everything goes, blocking. A later load only asks for a collection beside the game: a whole
    // blocking one after every journey made each of them that much longer, and none let the heap grow by half.
    private void CollectAfterLoad()
    {
        if (_warmed)
        {
            GC.Collect(GC.MaxGeneration, GCCollectionMode.Forced, false);
            return;
        }
        Compact();
    }

    // Lets go of the garbage of loading and gives the memory back to the system. At every step that builds much, as
    // the peak of a start is what does not fit on a computer with little memory (#2035).
    private static void Compact()
    {
        // not on a phone: its runtime does not have these GC settings (see Main._Ready)
        if (!OS.HasFeature("android")) GCSettings.LargeObjectHeapCompactionMode = GCLargeObjectHeapCompactionMode.CompactOnce;
        GC.Collect(GC.MaxGeneration, GCCollectionMode.Aggressive, true, true);
    }

    // The small 3D pictures of shops, menus and the journal and the insides of the homes are small worlds of their own,
    // and the vehicles of the side jobs come into the world only when a shift starts. All are made here, out of sight
    // and one per frame; ShaderVariants keeps their shaders after the nodes are gone.
    private void StartWarmup()
    {
        var layer = new CanvasLayer { Layer = -1 };
        var aside = new Control { Position = new Vector2(-4000, 0), MouseFilter = Control.MouseFilterEnum.Ignore };
        // made to be drawn once, not to be used: no focus, so the screen reader and the pad pass them by
        aside.FocusBehaviorRecursive = Control.FocusBehaviorRecursiveEnum.Disabled;
        layer.AddChild(aside);
        AddChild(_previews = layer);
        var jobs = _session.SideJobs.Data.Vehicles;
        var views = Warmup.Views(_session.VehicleCatalog, jobs, _session.CombatCatalog.Weapons.Where(w => w.Id != "fists").Select(w => w.Id),
            Device.Phone || Gde.Settings.WeakGpu.Is(RenderingServer.GetVideoAdapterName())).ToList();
        // the journal is a page of plain rows: built once here, its first opening during play only lays them out
        // without a screen (a benchmark, a demo) there is no journal
        if (_journal is not null) views.Add(() => JournalView(() => { }));
        _toMake = new Queue<Func<Control>>(views);
        _toMakeAtStart = views.Count;
        _pictureHost = aside;
        ParkJobVehicles(jobs);
        ShowBought();
    }

    // in a row in front of the camera, behind the loading screen
    private void ShowBought()
    {
        var eye = _camera.GlobalPosition;
        var (ahead, right) = (-_camera.GlobalBasis.Z, _camera.GlobalBasis.X);
        var all = Warmup.Bought(new Countryside.AnimalMeshes(GamePaths.Asset("models", "dieren"))).Concat(GoalMarks()).Concat(OnTheRoad()).ToList();
        ShowParticles(eye + ahead * 12);
        for (var i = 0; i < all.Count; i++)
        {
            _previews!.AddChild(all[i]);
            all[i].GlobalPosition = eye + ahead * 20 + right * (i - all.Count / 2f) * 1.5f;
        }
    }

    // smoke, sparks and dust are drawn only once something happens: one of each kind of cloud, once
    private void ShowParticles(Vector3 at)
    {
        foreach (var glow in (ReadOnlySpan<bool>)[false, true])
        {
            var cloud = new Effects.ParticlePool(4, glow);
            _previews!.AddChild(cloud);
            cloud.Advance(0, _originX, _originY);
            cloud.Emit(_originX + at.X, _originY + at.Z, at.Y, Vector3.Up, 5, 0.3f, 0.6f, Colors.White);
        }
    }

    // What a ride brings into sight first: the door that opens, cattle far off, birds in a meadow, a stall beside the road and its sign.
    private IEnumerable<Node3D> OnTheRoad()
    {
        foreach (var finish in Boarders.Finishes()) yield return finish;
        yield return _countrysideView.WalkerPreview();
        yield return Folk.BirdView.Shape(Gde.Wildlife.MeadowBird.Lapwing);
        yield return new MeshInstance3D { Mesh = Services.ServiceMeshes.Get("kist") };
        yield return new Ui.WorldSign { Text = "0", Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, FontSize = 48, OutlineSize = 14 };
    }

    // What shows the way appears only with a goal: the pillar and diamond over it, the arrows on the street and over
    // the corners, and the ring of a spot to wait at.
    private IEnumerable<Node3D> GoalMarks()
    {
        yield return BeaconPillar();
        yield return MarkerDiamond(out _, out _);
        var chevrons = MakeGuide();
        chevrons.Multimesh.SetInstanceTransform(0, Transform3D.Identity);
        chevrons.Multimesh.VisibleInstanceCount = 1;
        yield return chevrons;
        yield return NewArrow();
        var ring = new Story.WaitCircle();
        ring.Ready += () => ring.Show(ring.Position, 3, 0.5);
        yield return ring;
        // and the lorries that drive for a production chain once one is hired
        yield return Lorry();
    }

    // true while there is something left to make; the loading bar moves along
    private bool MakePictures()
    {
        _warmFrame++;
        while (_made.TryPeek(out var old) && _warmFrame - old.Frame > PictureFrames) _made.Dequeue().Picture.QueueFree();
        if (_toMake is null || !_toMake.TryDequeue(out var make)) return false;
        var picture = make();
        picture.CustomMinimumSize = picture.Size = new Vector2(340, 240);
        _pictureHost!.AddChild(picture);
        _made.Enqueue((picture, _warmFrame));
        _loading?.Show(TilesShare + (1 - TilesShare) * (1 - (float)_toMake.Count / _toMakeAtStart));
        return true;
    }

    // in front of the camera behind the loading screen, near for the full meshes and far for the plain ones
    private void ParkJobVehicles(IReadOnlyList<string> jobs)
    {
        _previews!.AddChild(_parked = new Node3D());
        var fleet = new VehicleModels.VehicleFleet(_parked, _session.VehicleCatalog);
        var eye = _camera.GlobalPosition;
        var ahead = -_camera.GlobalBasis.Z;
        var right = _camera.GlobalBasis.X;
        for (var i = 0; i < jobs.Count * 2; i++)
        {
            var far = i >= jobs.Count;
            var at = eye + ahead * (far ? 150 : 30) + right * (i % jobs.Count - jobs.Count / 2f) * 4;
            fleet.Set(i + 1, jobs[i % jobs.Count], new Gde.Core.WorldPos(_originX + at.X, _originY + at.Z, at.Y - 3), 0, Colors.White);
        }
        fleet.Draw(1, 0, _originX, _originY, eye, ahead, _atmosphere.ShadowReach);
    }
}
