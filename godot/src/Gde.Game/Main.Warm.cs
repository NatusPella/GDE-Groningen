using System.Runtime;
using Godot;

namespace Gde.Game;

/// <summary>
/// The first frames after loading, still behind the loading screen. What is seen for the first time is uploaded and
/// its pipelines are compiled there (frames of 100 to 400 ms), and the garbage of setting up is collected there
/// instead of in a blocking collection during play.
/// </summary>
public partial class Main
{
    private const int WarmFrames = 40, CollectAt = 30;
    private int _warm;

    private Node? _previews;
    // --load-report: a start as a player makes it, that ends once it has loaded
    private bool _loadReport;

    private bool Warming()
    {
        if (_warm <= 0) return false;
        if (_previews is null) AddChild(_previews = PreviewWarmup());
        if (--_warm == WarmFrames - CollectAt)
        {
            // not on a phone: its runtime does not have these GC settings (see Main._Ready)
            if (!OS.HasFeature("android")) GCSettings.LargeObjectHeapCompactionMode = GCLargeObjectHeapCompactionMode.CompactOnce;
            GC.Collect(GC.MaxGeneration, GCCollectionMode.Aggressive, true, true);
        }
        LoadClock.Frame();
        if (_warm > 0) return true;
        _previews!.QueueFree();
        _previews = null;
        LoadClock.Done();
        if (_loadReport) GetTree().Quit();
        if (_bench > 0)
        {
            _stats = new FrameStats(GetViewport().GetViewportRid());
            FrameProbe.Start();
        }
        return false;
    }

    // The small 3D pictures of shops, menus and the journal have framebuffers of their own, so everything in them
    // needs pipelines the game itself never made: the first one opened in play stood still for seconds. One of each is
    // drawn here, out of sight; the pipelines stay after the nodes are gone.
    private CanvasLayer PreviewWarmup()
    {
        var layer = new CanvasLayer { Layer = -1 };
        var aside = new Control { Position = new Vector2(-4000, 0), MouseFilter = Control.MouseFilterEnum.Ignore };
        layer.AddChild(aside);
        void Add(Control preview)
        {
            preview.CustomMinimumSize = preview.Size = new Vector2(340, 240);
            aside.AddChild(preview);
        }
        foreach (var family in _session.VehicleCatalog.All.GroupBy(s => s.Family))
            Add(new Ui.Shops.VehiclePreviewView(family.First(), Gde.Vehicles.TuningParts.None));
        Add(new Ui.Shops.ItemPreviewView(GD.Load<Texture2D>(Ui.Shops.ShopArt.Folder + "eierbal.webp")));
        Add(new Ui.Shops.WeaponView("pistol", false));
        Add(new Business.PortraitPreview("tammo"));
        Add(new Business.FarmPreview("melkvee"));
        Add(new Wardrobe.FigurePreview(new WarmFigure()));
        return layer;
    }

    // asked for every frame of the warm-up: made once
    private sealed class WarmFigure : Wardrobe.IFigurePages
    {
        private Characters.PersonStyle? _style;

        public Characters.PersonStyle Figure()
        {
            if (_style is not null) return _style;
            var catalog = Gde.Wardrobe.WardrobeCatalog.Load(GamePaths.DataSource("wardrobe"));
            return _style = Characters.PersonStyle.From(catalog, Gde.Wardrobe.Hero.Tammo, catalog.Data.DefaultWorn[Gde.Wardrobe.Heroes.Id(Gde.Wardrobe.Hero.Tammo)], null);
        }
    }
}
