using Gde.Activities;
using Gde.Combat;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Interiors;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Progress;
using Gde.Services;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;
using Gde.Wardrobe;
using Gde.Game.Phone;

namespace Gde.Game.Audio;

/// <summary>Where things in events are. The game answers what it can; an unknown place keeps that sound silent.</summary>
public interface IAudioPlaces
{
    WorldPos? Player(PlayerId player) => null;
    /// <summary>The family of a vehicle in the catalogue (bicycle, tractor, plane, ...).</summary>
    string? VehicleFamily(EntityId vehicle) => null;
    WorldPos? Station(int station) => null;
    WorldPos? Crossing(int crossing) => null;
    WorldPos? Bridge(long bridge) => null;
    WorldPos? Lock(long id) => null;
    WorldPos? Aircraft(EntityId vehicle) => null;
    /// <summary>Whether this player plays Tessa.</summary>
    bool Tessa(PlayerId player) => false;
    /// <summary>The calendar day of the game.</summary>
    int Day => 0;
    /// <summary>Whether the player is at home.</summary>
    bool AtHome(PlayerId player) => false;
    /// <summary>The Dutch name of an area.</summary>
    string? AreaName(string area) => null;
}

/// <summary>A one-shot to play: a key of sfx.json or a synth_ key, flat (null) or somewhere in the world.</summary>
public readonly record struct Cue(string Key, WorldPos? At = null, double Gain = 1, double Delay = 0, double Pitch = 1);

/// <summary>
/// Which sounds an event makes for one listening player. Things in the world are heard by everyone near them; messages,
/// money and results only by their own player. Pure.
/// </summary>
public static partial class AudioCues
{
    /// <summary>The sound of an effect a film asks for by name (cutaudio.js); an unknown name is passed on as a key.</summary>
    public static string Staging(string effect) => effect switch
    {
        "bell" => "door_bell_ring_0",
        "door_open" => "deur_hout_open_op",
        "splash" => "plons_groot",
        "caw" => "dier_meeuw_0",
        "horn" => "car_horn_short_0",
        "flap" => "wind_gust_0",
        "splat" => "stap_wet_0",
        "shout" => "npc_gasp_0",
        "bonk" => "synth_punch",
        _ => effect,
    };

    public static void For(IEvent happened, PlayerId me, IAudioPlaces places, List<Cue> cues)
    {
        void Add(string key, WorldPos? at = null, double gain = 1, double delay = 0) => cues.Add(new Cue(key, at, gain, delay));
        // a world sound whose place nobody knows is not played in the player's ear
        void At(string key, WorldPos? at, double gain = 1, double delay = 0)
        {
            if (at is not null) Add(key, at, gain, delay);
        }

        switch (happened)
        {
            case VehicleImpact e: Add("synth_crash", e.Where, Math.Clamp(e.Strength, 0.2, 1)); break;
            case Gde.Interiors.ShopWindowBroken e: Add("bar_glass_clink_0", e.Where); break;
            case VehicleExploded e: Add("synth_explosion", e.Where); break;
            case Explosion e: Add(e.Carbid ? "synth_carbid" : "synth_explosion", e.Where); break;
            case WeaponFired e:
                if (Shot(e.Weapon) is { } shot)
                {
                    cues.Add(new Cue(shot.Key, e.From, shot.Gain, Pitch: shot.Pitch));
                    if (shot.Echo > 0) cues.Add(new Cue("synth_gun_echo", e.From, shot.Echo, 0.03, shot.Pitch));
                }
                break;
            case MeleeSwung e: At("synth_swing", places.Player(e.Player)); break;
            case WeaponHit e:
                var gun = Shot(e.Weapon) is not null;
                // water only wets: it neither rings nor thuds
                if (e.Weapon == "waterpistool") break;
                Add(e.Surface switch
                {
                    HitSurface.Vehicle => "synth_clank",
                    HitSurface.Body => gun ? "synth_hit_body" : "synth_punch",
                    HitSurface.Block => "synth_punch",
                    _ => gun ? "synth_ricochet" : "synth_punch",
                }, e.Where);
                break;
            case WeaponPickedUp e when e.Player == me: Add("ui_item_pickup"); break;
            case WeaponChanged e when e.Player == me: Add("ui_item_equip"); break;
            case CombatNotice e when e.Player == me && e.Text == CombatText.Empty: Add("synth_dry"); break;
            case PedestrianImpact e:
                Add("synth_punch", e.From);
                Add("npc_gasp", e.From, delay: 0.15);
                break;
            case PlayerHurt e when e.Player == me: Add("synth_punch", gain: 0.6); break;
            case VehicleSplashed e: Add("plons_groot", e.Where); break;
            case PlayerSwimming { Exhausted: false } e: At("plons_groot", places.Player(e.Player), 0.6); break;

            case WolfHowled e: Add("synth_howl", e.Where); break;
            case AnimalDiscovered e when e.Player == me: Add(Animal(e.Kind) ?? "ui_notify_pop"); break;
            case AnimalPetted e when e.Player == me: Add("ui_tick_soft"); break;
            case Gde.Wildlife.AnimalRunOver { Again: false } e:
                Add("synth_punch", e.Where);
                Add(e.Dog ? "synth_yip" : "cat_meow_0", e.Where, delay: 0.05);
                break;
            case FarmWorkDone e when e.Player == me: Add("harvest_cut"); break;

            case TrainDeparted e when places.Station(e.Station) is { } station:
                Add("trein_deur_piep", station);
                Add("trein_deur_dicht", station, delay: 1.2);
                Add("trein_hoorn_kort", station, delay: 2.4);
                break;
            case TrainArrived e when places.Station(e.Station) is { } station:
                Add("trein_remmen_piep", station);
                Add("trein_deur_open", station, delay: 2);
                break;
            case TrainBoarded e when e.Player == me: Add("station_chime"); break;
            case BusBoarded e when e.Player == me: Add("bus_deur_sis"); break;
            case BusAlighted e when e.Player == me: Add("bus_halte_ding"); break;
            case CrossingChanged e when e.Warning: At("synth_bell", places.Crossing(e.Crossing)); break;
            case BridgeChanged e:
                if (e.State == BridgeState.Warn) At("scheepshoorn_op", places.Bridge(e.Bridge), 0.7);
                else if (e.State is BridgeState.Opening or BridgeState.Closing) At("hydrauliek_sis", places.Bridge(e.Bridge));
                break;
            case LockChanged e when e.State is LockState.Closing or LockState.Opening: At("hydrauliek_sis", places.Lock(e.Lock)); break;
            case AircraftLanded e when places.Aircraft(e.Vehicle) is { } field:
                Add("vliegtuig_rol_asfalt", field);
                if (e.Hard) Add("synth_crash", field, 0.6);
                break;

            case MoneyChanged e when e.Player == me && e.Delta >= 2: Add("munten"); break;
            case MoneyChanged e when e.Player == me && e.Delta <= -2: Add("shop_buy_coins"); break;
            case ItemBought e when e.Player == me: Add("kassa_koop"); break;
            case ArmorBought e when e.Player == me: Add("ui_item_equip"); break;
            case ClothesBought e when e.Player == me: Add("shop_bag_rustle_0"); break;
            case HairCut e when e.Player == me: Add("scissors_snip"); break;
            case FoodEaten e when e.Player == me: Add("snack_wrap"); break;
            case Refused e when e.Player == me: Add("ui_fout"); break;
            case VehicleRefused e when e.Player == me: Add("ui_fout"); break;
            case VehicleAlarm e: At("car_horn_short_1", e.Where); break;
            case ActivityRefused e when e.Player == me: Add("ui_fout"); break;
            case AchievementUnlocked e when e.Player == me: Add(e.Id.Contains("goud", StringComparison.Ordinal) ? "ui_achievement_1" : "ui_achievement_0"); break;
            case UnlockEarned e when e.Player == me: Add("ui_achievement_1"); break;
            case CareerLevelUp e when e.Player == me: Add("ui_achievement_1"); break;
            case WantedChanged e when e.Player == me && e.Stars > e.Previous: Add("cutscene_hit_0", gain: 0.6); break;
            case PhoneMessage e when e.Player == me: Add("phone_message_0"); break;
            case StoryMessage e when e.Player == me: Add("phone_message_1"); break;
            case StageStarted e when e.Player == me && e.Stage > 0: Add("ui_notify_pop"); break;
            case StepCompleted e when e.Player == me: Add("sport_stinger_0"); break;
            case MissionFailed e when e.Player == me: Add("ui_cancel_0"); break;
            case ActivityFinished e when e.Player == me: Add(e.Medal > 0 || e.NewRecord ? "sport_stinger_1" : "ui_confirm_0"); break;
            case ActivityCue e when e.Player == me:
                if (Activity(e.Activity, e.Cue) is { } cue) Add(cue);
                break;
            case BuildingEntered e when e.Player == me: Add("door_interior_open"); break;
            case BuildingLeft e when e.Player == me: Add("door_interior_close"); break;
            case QuakeStarted e: Add("synth_quake", gain: Math.Clamp(e.Magnitude / 3.6, 0.3, 1)); break;
        }
        More(happened, me, places, cues);
    }

    // one voice per family of guns, set apart by pitch and weight (GUN_BUF of game/js/audio.js); only the
    // rapid ones go without the slap-back, which would pile up
    private static (string Key, double Gain, double Pitch, double Echo)? Shot(string weapon) => weapon switch
    {
        "pistol" => ("synth_gun_pistol", 0.85, 1, 0.2),
        "revolver" => ("synth_gun_pistol", 0.95, 0.8, 0.3),
        "uzi" => ("synth_gun_rapid", 0.6, 1, 0),
        "karabijn" => ("synth_gun_rapid", 0.72, 0.82, 0),
        "mitrailleur" => ("synth_gun_rapid", 0.78, 0.7, 0),
        "shotgun" => ("synth_gun_shotgun", 0.95, 1, 0.3),
        "jachtgeweer" => ("synth_gun_shotgun", 1, 0.72, 0.3),
        "dubbelloops" => ("synth_gun_shotgun", 1, 0.9, 0.3),
        "waterpistool" => ("synth_water", 1, 1, 0),
        "vuurwerk" => ("vuurwerk_knal", 1, 1, 0),
        _ => null,
    };

    public static string? Animal(AnimalKind kind) => kind switch
    {
        AnimalKind.Cow or AnimalKind.RedCow => "dier_koe",
        AnimalKind.Sheep => "dier_schaap",
        AnimalKind.Horse or AnimalKind.Donkey => "dier_paard",
        AnimalKind.Goose => "dier_eend",
        AnimalKind.Dog => "dog_bark_0",
        AnimalKind.Cat => "cat_meow_0",
        AnimalKind.Wolf => "synth_howl",
        _ => null,
    };

    private static string? Activity(string activity, string cue) => cue.Split(':')[0] switch
    {
        "perfect" or "good" or "late" when activity == "carillon" => "church_bell_0",
        "bang" => "synth_carbid",
        "splash" or "water" or "dive" => "plons_groot",
        "bite" => "dobber_plons",
        "cast" => "worp_lucht",
        "catch" or "banked" or "golden" => "ui_item_pickup",
        "shot" or "served" => "worp_lucht",
        "goal" => "football_net",
        "save" or "wide" or "over" => "crowd_groan",
        "bar" => "football_post",
        "checkpoint" or "gate" or "length" => "ui_confirm_1",
        "hole" => "ui_achievement_0",
        "crash" or "fall" => "synth_punch",
        "pour" => "fryer_sizzle_0",
        "lost" or "burnt" or "dud" or "stray" or "miss" => "ui_cancel_1",
        _ => null,
    };
}
