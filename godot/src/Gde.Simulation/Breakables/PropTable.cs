using Gde.World;

namespace Gde.Breakables;

/// <summary>How a kind of street furniture behaves when hit (game/js/impactclasses.js); half is per unit of length for stretched kinds.</summary>
public sealed record PropClass(double Radius, double Height, double Mass, double BreakSpeed, double BreakCost,
    double Half = 0, bool Topple = false, bool Slide = false, double Glance = 0, double MinBreakKg = 0,
    bool Soft = false, bool CarsOnly = false);

public static class PropTable
{
    public static readonly PropClass Bench = new(0.32, 0.9, 60, 2.5, 0.8, Half: 0.7), Bin = new(0.3, 0.9, 10, 0.3, 0.1),
        Chair = new(0.26, 0.9, 5, 0.2, 0), Table = new(0.38, 0.8, 14, 0.4, 0.2), Parasol = new(0.3, 2.4, 12, 0.6, 0.2),
        Bike = new(0.26, 1.05, 18, 0.3, 0.1, Half: 0.42), Rail = new(0.14, 0.45, 35, 3, 0.6, Half: 1), Stall = new(0.95, 2.3, 110, 3, 1.5, Half: 0.55),
        Sign = new(0.1, 2.2, 30, 3.6, 0.3, Topple: true), Lamp = new(0.17, 5.6, 320, 5.5, 3, Topple: true),
        TrafficLight = new(0.16, 3.7, 260, 5, 2.5, Topple: true), SpeedCamera = new(0.3, 3.5, 420, 6.5, 3.5, Topple: true),
        PicketFence = new(0.06, 1, 20, 0.5, 0, Half: 1), PlankFence = new(0.08, 1.8, 60, 4, 0.6, Half: 1, Glance: 0.25, MinBreakKg: 400),
        Fence = new(0.08, 1.1, 40, 3.4, 0.6, Half: 0.5, Glance: 0.25, MinBreakKg: 400), VergePost = new(0.06, 1, 6, 0.6, 0, Topple: true),
        MailBox = new(0.1, 1.2, 8, 0.5, 0, Topple: true), Pallets = new(0.5, 0.6, 80, 3, 0.2, Half: 0.6, Slide: true),
        Scooter = new(0.3, 1.15, 95, 1.5, 0.4, Half: 0.5), Kliko = new(0.36, 1.1, 25, 0.3, 0.1), Container = new(0.38, 1.3, 450, 4, 1.2, Slide: true),
        Bollard = new(0.1, 1, 45, 3.5, 0.5), Planter = new(0.42, 0.8, 700, 7, 1.8, Half: 0.5, Slide: true),
        Column = new(0.66, 3.1, 480, 7, 1.5, Topple: true), Shelter = new(0.62, 2.5, 450, 4, 2, Half: 1.25),
        Cabinet = new(0.3, 1.3, 200, 6, 1.5, Half: 0.3), Signpost = new(0.08, 2.8, 30, 2, 0.3, Topple: true),
        Board = new(0.3, 1, 8, 0.2, 0), Crate = new(0.5, 0.7, 15, 0.3, 0), Barrier = new(0.1, 0.9, 22, 0.4, 0, Half: 1.5),
        // a low garden hedge only brakes (impactclasses.js class R)
        Hedge = new(0.21, 0.96, 80, double.PositiveInfinity, 0, Half: 0.5, Soft: true),
        // the three solid things of an event: nothing knocks them over
        Stage = new(2.4, 3, 5000, double.PositiveInfinity, 0, Half: 1.6), Wagon = new(1.5, 2.5, 5000, double.PositiveInfinity, 0, Half: 2.5),
        Carousel = new(3.8, 4, 5000, double.PositiveInfinity, 0),
        // only the fall of a tree in the picture; what hits it uses Tree(height, roll)
        FallingTree = new(0.28, 6, 600, 10, 4, Topple: true), Kiosk = new(1.15, 2.7, 2500, 99, 0, Half: 0.25), Hoop = new(0.08, 0.75, 25, 3, 0.4, Half: 0.35),
        // mapped lines and bridge railings (impactclasses.js vangrail, heg, hek, bridgerail); Half is per metre of the piece
        GuardRail = new(0.14, 0.8, 90, 4.5, 1.2, Half: 0.5, Glance: 0.25, MinBreakKg: 500),
        MappedHedge = new(0.4, 1.4, 80, 4, 1.2, Half: 0.5, Glance: 0.25, MinBreakKg: 400),
        MappedFence = new(0.08, 1.1, 40, 3.4, 0.6, Half: 0.5, Glance: 0.25, MinBreakKg: 400),
        BridgeRail = new(0.12, 1.05, 70, 3.4, 0.8, Half: 1, Glance: 0.25, MinBreakKg: 500),
        // the cabinets with power at the kerb (streetfurniture.js furnitureColliders)
        ChargePost = new(0.2, 1.3, 200, 6, 1.5, Half: 0.15), ParkMeter = new(0.22, 1.3, 200, 6, 1.5, Half: 0.18),
        // fixed: a steel skip, a play tower, a viaduct pier, a noise screen, a gantry leg, a hay bale (bales.js)
        Skip = new(1, 1.2, 5000, double.PositiveInfinity, 0), PlayTower = new(0.8, 1.7, 5000, double.PositiveInfinity, 0),
        Pier = new(0.16, 8, 100000, double.PositiveInfinity, 0), NoiseWall = new(0.15, 4, 100000, double.PositiveInfinity, 0, Half: 0.5),
        GantryPost = new(0.32, 8, 100000, double.PositiveInfinity, 0), Bale = new(0.65, 1.2, 5000, double.PositiveInfinity, 0),
        // the boom of a closed road (roadclosures3d.js)
        ClosureBar = new(0.2, 1.2, 100000, double.PositiveInfinity, 0, Half: 1),
        // a fire basket of a summer evening: heavy and hot, nothing knocks it over
        FireBasket = new(0.38, 0.9, 100000, double.PositiveInfinity, 0);

    /// <summary>
    /// What is drawn and can be walked and driven through, as in the JavaScript game. Every drawn kind is either here,
    /// in <see cref="Of"/> or a tree: a test fails on a new kind that is in none of them.
    /// </summary>
    public static bool Passable(InstanceKind kind) => kind is InstanceKind.Gate or InstanceKind.CatenaryPole or InstanceKind.GardenPath
        or InstanceKind.TreeBed or InstanceKind.Carport or InstanceKind.FacadePlant or InstanceKind.HouseNumber or InstanceKind.DoorBench
        or InstanceKind.FarTree or InstanceKind.GrassTuft or InstanceKind.Flowers or InstanceKind.Reed or InstanceKind.Butts
        or InstanceKind.Can or InstanceKind.Cup or InstanceKind.Flyer or InstanceKind.BinBag or InstanceKind.BikeWheel
        or InstanceKind.Saddle or InstanceKind.Sticker;

    /// <summary>Kinds that only mark something solid; the picture of it is in the baked mesh.</summary>
    public static bool Unseen(InstanceKind kind) => kind is InstanceKind.NoiseWall or InstanceKind.GantryPost;

    /// <summary>What the people of the street walk through (breakables.js PED_PASSABLE, and the seats they walk up to).</summary>
    public static bool PedPassable(PropClass c) => c == Bike || c == Scooter || c == Hoop || c == Chair || c == Table || c == Parasol
        || c == Bin || c == Kliko || c == Board || c == Bench;

    /// <summary>
    /// The things the game itself places (event and service props, by their model id): how each is hit, or null for
    /// what can be walked through. A test fails on a model that is not named here.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, (InstanceKind Kind, PropClass Class)?> Things = new Dictionary<string, (InstanceKind, PropClass)?>
    {
        ["kraam"] = (InstanceKind.MarketStall, Stall), ["parasol"] = (InstanceKind.Parasol, Parasol), ["stoel"] = (InstanceKind.CafeChair, Chair),
        ["kist"] = (InstanceKind.Pallets, Crate), ["dranghek"] = (InstanceKind.SiteFence, Barrier), ["podium"] = (InstanceKind.Kiosk, Stage),
        ["wagen"] = (InstanceKind.Skip, Wagon), ["draaimolen"] = (InstanceKind.AdColumn, Carousel),
        // everything that stands on the street is hit, the decor of scenes, missions and summer too
        ["kraampje"] = (InstanceKind.MarketStall, Stall), ["bloemkraam"] = (InstanceKind.MarketStall, Stall), ["tent"] = (InstanceKind.MarketStall, Stall),
        ["ijscokar"] = (InstanceKind.MarketStall, Stall), ["gitaarkoffer"] = (InstanceKind.SandwichBoard, Board), ["rolkoffer"] = (InstanceKind.SandwichBoard, Board),
        ["paaltje"] = (InstanceKind.StreetBollard, Bollard), ["ton"] = (InstanceKind.Kliko, Kliko), ["bank"] = (InstanceKind.Bench, Bench),
        ["jurytafel"] = (InstanceKind.CafeTable, Table), ["terrastafel"] = (InstanceKind.CafeTable, Table), ["barbecue"] = (InstanceKind.Bin, Bin),
        ["plant"] = (InstanceKind.Bin, Bin), ["brievenbus"] = (InstanceKind.MailBox, MailBox), ["pinautomaat"] = (InstanceKind.Cabinet, Cabinet),
        ["vitrine"] = (InstanceKind.Cabinet, Cabinet), ["vlag"] = (InstanceKind.Signpost, Signpost), ["vaandel"] = (InstanceKind.Signpost, Signpost),
        ["veldvlag"] = (InstanceKind.Signpost, Signpost), ["bezitpaal"] = (InstanceKind.Signpost, Signpost), ["perronbord"] = (InstanceKind.BusSign, Sign),
        ["spandoek"] = (InstanceKind.BusSign, Sign), ["kanon"] = (InstanceKind.Skip, Wagon), ["tractor"] = (InstanceKind.Skip, Wagon),
        ["ambulance"] = (InstanceKind.Skip, Wagon), ["baal"] = (InstanceKind.HayBale, Bale), ["koe"] = (InstanceKind.HayBale, Bale),
        // only what hangs overhead or lies flat, a flame, and animals and people, who have their own reactions
        ["vlaggetjes"] = null, ["lampjes"] = null, ["finishboog"] = null, ["deken"] = null, ["fire"] = null, ["hond"] = null, ["persoon"] = null,
    };

    /// <summary>A full grown tree stands: nothing snaps a trunk above this height (game/js/treeprops.js).</summary>
    public const double TreeSolidHeight = 8;

    /// <summary>The height of a baked tree, as the picture draws it (Nature/TreeMeshes.Shape).</summary>
    public static double TreeHeight(double x, double y, float baked) => baked * 10 * (0.94 + 0.12 * Roll(x, y));

    /// <summary>The trunk of one tree: a young one gives way sooner than an older one.</summary>
    public static PropClass Tree(double x, double y, float baked)
    {
        var (h, s) = (TreeHeight(x, y, baked), Roll(y, x));
        var big = Math.Min(1, h / 20);
        return new(Math.Max(0.16, 0.22 * (1.2 + big * 0.8)), h, (350 + s * 900) * (0.4 + 0.6 * big),
            h > TreeSolidHeight ? double.PositiveInfinity : (7 + s * 9) * (0.55 + 0.45 * big), 3 + s * 4, Topple: true);
    }

    private static double Roll(double x, double y)
    {
        var v = Math.Sin(x * 127.1 + y * 311.7) * 43758.5453;
        return v - Math.Floor(v);
    }

    /// <summary>Null: not an object that can be hit (flat litter). Trees have a class of their own: <see cref="Tree"/>.</summary>
    public static PropClass? Of(InstanceKind kind) => kind switch
    {
        InstanceKind.Lamp or InstanceKind.Lantern or InstanceKind.PathLamp or InstanceKind.Mast => Lamp,
        InstanceKind.Bench => Bench,
        InstanceKind.Bin => Bin,
        InstanceKind.Container or InstanceKind.WasteColumn => Container,
        InstanceKind.Bollard or InstanceKind.StreetBollard => Bollard,
        InstanceKind.ChargePost => ChargePost,
        InstanceKind.ParkMeter => ParkMeter,
        InstanceKind.BikeRack => Rail,
        InstanceKind.BikeHoop => Hoop,
        InstanceKind.PostBox or InstanceKind.MailBox => MailBox,
        InstanceKind.Shelter => Shelter,
        InstanceKind.GiveWaySign or InstanceKind.StopSign or InstanceKind.Zone30Sign or InstanceKind.PrioritySign
            or InstanceKind.FietsstraatSign or InstanceKind.ParkingSign or InstanceKind.BusSign => Sign,
        InstanceKind.TrafficLight => TrafficLight,
        InstanceKind.SpeedCamera => SpeedCamera,
        InstanceKind.Kliko => Kliko,
        InstanceKind.Bike or InstanceKind.BikeCrate or InstanceKind.BikeBags or InstanceKind.BikeBasket or InstanceKind.BikeDown => Bike,
        InstanceKind.Scooter => Scooter,
        InstanceKind.Planter or InstanceKind.PlanterFlowers or InstanceKind.PlanterTree => Planter,
        InstanceKind.Cabinet => Cabinet,
        InstanceKind.LitterPillar or InstanceKind.AdColumn => Column,
        InstanceKind.Signpost => Signpost,
        InstanceKind.VergePost or InstanceKind.Hectometer => VergePost,
        InstanceKind.Pallets => Pallets,
        InstanceKind.SandwichBoard => Board,
        InstanceKind.CafeTable => Table,
        InstanceKind.CafeChair => Chair,
        InstanceKind.Parasol => Parasol,
        InstanceKind.MarketStall => Stall,
        InstanceKind.Kiosk => Kiosk,
        InstanceKind.GardenHedge => Hedge,
        InstanceKind.PicketFence => PicketFence,
        InstanceKind.PlankFence => PlankFence,
        InstanceKind.SiteFence or InstanceKind.IndustrialFence => Fence,
        InstanceKind.MappedFence => MappedFence,
        InstanceKind.MappedHedge => MappedHedge,
        InstanceKind.GuardRail => GuardRail,
        InstanceKind.Railing => BridgeRail,
        InstanceKind.NoiseWall => NoiseWall,
        InstanceKind.GantryPost => GantryPost,
        InstanceKind.Skip => Skip,
        InstanceKind.Playground => PlayTower,
        InstanceKind.Column => Pier,
        InstanceKind.HayBale => Bale,
        _ => null,
    };
}
