namespace Gde.Breakables;

/// <summary>
/// Every class of the game that draws meshes, and what a car does with them. A test fails on a file that draws and is
/// named nowhere here.
/// </summary>
public static class SolidCoverage
{
    /// <summary>Views of which everything that stands is solid (and whatever is added under them).</summary>
    public static readonly string[] Solid =
    [
        "ActivitiesView", "ActivityProps", "CourseSet", "FerrisWheel", "SportProps", "ActivityStage", "DecorView", "DayEventDecorView", "VignettePropsView",
        "VignetteView", "MarktView", "MarktSigns", "TaxiRanks", "ServicesView", "SideJobsView", "HarvestYard", "StoryStage", "SideStoriesView",
        "HeistView", "IncidentsView", "CityView", "VendingView", "AirfieldView", "ContainerTerminal", "OpenAirPool", "WorldExtras", "WaymarkersView", "WorldEndsView",
        "ArenaView",
    ];

    /// <summary>Builders whose meshes end up under a view above, or that mark their own nodes as solid.</summary>
    public static readonly string[] Parts = ["StageKit", "FootballStage", "StoryProps", "EdgeProps", "OutingProps", "Shapes", "FieldDecor"];

    /// <summary>Drawn and not an obstacle of its own.</summary>
    public static readonly IReadOnlyDictionary<string, string> Exempt = new Dictionary<string, string>
    {
        ["Actors"] = "vehicles and people, hit by their own systems", ["AtmosphereDirector"] = "sky", ["LampField"] = "light", ["TideView"] = "water",
        ["FarmPreview"] = "menu picture", ["Catalogue"] = "tool", ["CharacterRenderer"] = "people: BystanderSystem and the walkers", ["HandItems"] = "in a hand",
        ["Umbrellas"] = "in a hand", ["AdTaxiView"] = "a vehicle", ["BirdView"] = "birds fly off", ["CollectiblesView"] = "pick-ups, taken by touching",
        ["SecretRoom"] = "indoors", ["WildlifeView"] = "animals: run over by the wildlife system", ["CombatEffects"] = "effects", ["CombatView"] = "shots and drops",
        ["CyclistView"] = "cyclists: traffic", ["FirstPersonHands"] = "hands", ["WeaponModels"] = "in a hand or lying flat", ["AnimalMeshes"] = "animals",
        ["CountryBeyond"] = "beyond the edge of the world", ["CountrysideView"] = "animals and farm vehicles; FieldDecor marks its own", ["HerdView"] = "animals",
        ["AviationView"] = "aircraft", ["CraftController"] = "aircraft and boats", ["CraftView"] = "aircraft and boats", ["FireBasketView"] = "FireProps places them",
        ["PancakeBoat"] = "on the water", ["ParkPeopleView"] = "people and a ball", ["TerraceView"] = "the terrace props are baked and in PropTable",
        ["Cabins"] = "vehicle inside", ["CockpitView"] = "vehicle inside", ["EnterMarker"] = "marker", ["LoosePartsView"] = "debris", ["TractorGearView"] = "on a tractor",
        ["BreakableView"] = "the flying pieces", ["CameraPosts"] = "MadeProps places them", ["CityMood"] = "effects", ["FxMesh"] = "effects", ["ParticlePool"] = "effects",
        ["Rotors"] = "on a vehicle", ["RotorBlur"] = "the disc of a turning rotor, on a vehicle", ["SkidMarks"] = "flat", ["SkylineBeacon"] = "far off", ["SkyTrafficView"] = "in the air", ["VehicleLightField"] = "light",
        ["ForumView"] = "a building, walls of the terrain", ["Mesher"] = "the Forum", ["BrokenWindowsView"] = "on walls",
        ["HallsView"] = "buildings", ["InteriorView"] = "indoors", ["InteriorController"] = "indoors", ["OutdoorView"] = "animals and things on the water",
        ["LineUp"] = "tool", ["Main"] = "own car, markers and pictures", ["RemotePlayers"] = "players: combat rules", ["SocialPanel"] = "screen",
        ["TowerLights"] = "high up", ["ClosureView"] = "the booms are placed as ClosureBar", ["MountedHorses"] = "riders", ["PoliceView"] = "vehicles",
        ["ProvinceView"] = "the land itself", ["ModelRegister"] = "library", ["ConcertLight"] = "light", ["StuntArenaView"] = "ramps are driven over",
        ["TowView"] = "on a vehicle", ["WaitCircle"] = "marker", ["FarmFieldView"] = "crops on the field, driven over", ["FieldWorkView"] = "guide line and dust", ["StoryGuideView"] = "markers of a stage and the thing being chased", ["GhostCar"] = "a ghost of a lap, driven through on purpose", ["FlatBackdrop"] = "indoors", ["FlatScene"] = "indoors", ["HomeRoomView"] = "indoors",
        ["SignalLamps"] = "lamps on posts that are baked", ["AirView"] = "in the air", ["Airliner"] = "set of the opening films", ["BridgeMeshes"] = "driven over; the barriers stop by the bridge rules",
        ["CrossingMeshes"] = "level crossing rules", ["LockMeshes"] = "water", ["PigeonScene"] = "pigeons", ["PlayViews"] = "playthings on their own ground",
        ["SignalMeshes"] = "beside the rails", ["StationBoardView"] = "high up", ["TaxiCabinView"] = "vehicle inside", ["TrackMesh"] = "rails", ["TrainRideView"] = "aboard", ["BusRideView"] = "aboard", ["BusInsideMesh"] = "aboard",
        ["TransitScene"] = "trains and platforms: rail rules", ["VehiclePreviewView"] = "menu picture", ["BikeModels"] = "vehicles", ["BikeQuirks"] = "vehicles",
        ["CargoHoldView"] = "in a vehicle", ["DiscoLights"] = "light", ["ExtraFleet"] = "vehicles", ["PlateDraw"] = "on a vehicle", ["TrafficInsides"] = "vehicle inside",
        ["VehicleDoorView"] = "on a vehicle", ["VehicleFleet"] = "vehicles", ["VehicleSheet"] = "tool", ["VrView"] = "headset", ["Warmup"] = "behind the loading screen",
        ["LookoutView"] = "a deck with a railing on a roof, where no car comes", ["CutsceneView"] = "set of a film, gone when it ends",
        ["TowerHallScene"] = "indoors", ["RoofDeck"] = "seventy metres up, where no car comes; the parapet and hatch house are walls of the terrain",
    };
}
