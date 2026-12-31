using Gde.Activities;
using Gde.Atlas;
using Gde.Business;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Multiplayer;
using Gde.Interiors;
using Gde.Net;
using Gde.Progress;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;
using Gde.Wardrobe;

namespace Gde.Game.Audio;

public static partial class AudioCues
{
    // the sounds of sfxmap.js; a key without a number plays one of its variants
    private static void More(IEvent happened, PlayerId me, IAudioPlaces places, List<Cue> cues)
    {
        void Add(string key, WorldPos? at = null, double gain = 1, double delay = 0) => cues.Add(new Cue(key, at, gain, delay));
        void At(string key, WorldPos? at, double gain = 1, double delay = 0)
        {
            if (at is not null) Add(key, at, gain, delay);
        }
        string? Family(EntityId vehicle) => places.VehicleFamily(vehicle);

        switch (happened)
        {
            case Pinged e when e.Player == me: Add("ui_map_pin"); break;
            case Gde.Pedestrians.RegionFound e when e.Player == me: Add("synth_ui_discover"); break;
            case Travelled e when e.Player == me: Add("ui_travel_whoosh"); break;

            case ItemBought e when e.Player == me:
                Add("shop_scanner_beep");
                Add("shop_drawer", delay: 0.3);
                Add("shop_bag_rustle", delay: 0.8);
                break;
            case PropertyTraded e when e.Player == me:
                Add(e.Sold ? "shop_sell_bills" : "deed_stamp");
                Add("key_lock_turn", delay: 0.7);
                break;
            case StolenVehiclePawned e when e.Player == me: Add("shop_sell_bills"); break;
            case ParcelBought e when e.Player == me:
                Add("deed_stamp");
                Add("fence_hammer", delay: 0.8);
                Add("gate_latch", delay: 1.4);
                break;
            case FoodEaten e when e.Player == me:
                Add(e.Food.Contains("koffie", StringComparison.OrdinalIgnoreCase) ? "coffee_brew"
                    : e.Food.Contains("bier", StringComparison.OrdinalIgnoreCase) ? "bar_bottle_open" : "fryer_sizzle");
                Add("kopje_klink", delay: 0.6);
                Add("bar_pour", delay: 0.2);
                Add("bar_glass_clink", delay: 1.4);
                break;

            case OutfitChanged e when e.Player == me:
                Add("clothes_rustle");
                Add("zipper_pull", delay: 0.4);
                break;
            case ClothesBought e when e.Player == me: Add("curtain_pull"); Add("clothes_rustle", delay: 0.5); break;
            case HairCut e when e.Player == me:
                Add("hair_clipper", delay: 0.3);
                Add("hairdryer_blast", delay: 1.6);
                break;

            // the workshop (game/js/tuningsfx.js): paint and then the ratchet; a free change is silent
            case Gde.Economy.LookChanged e when e.Player == me && e.Price > 0:
                Add("spray_can");
                Add("wrench_ratchet", delay: 0.5);
                break;

            case VehicleRepaired e when e.Player == me:
                Add("wrench_ratchet");
                Add("impact_wrench", delay: 0.6);
                Add("hood_slam", delay: 1.6);
                break;
            case VehicleResprayed e when e.Player == me: Add("spray_can"); Add("neon_buzz_on", delay: 1.2); break;

            case VehicleEntered e when e.Player == me:
                switch (Family(e.Vehicle))
                {
                    case "car" or "truck" or "bus": Add("seatbelt_click", delay: 1.4); break;
                    case "tractor": Add("tractor_start", delay: 1.2); break;
                    case "bicycle": Add("tram_bel_op", delay: 0.3); break;
                    case "boat" or "plane": Add("toeter_start", delay: 0.8, gain: 0.5); break;
                }
                break;
            case VehicleExited e when e.Player == me && Family(e.Vehicle) is "car" or "truck" or "tractor": Add("handbrake_ratchet"); break;
            case NearMiss e when e.Player == me: Add("car_horn_short"); break;
            case TyrePunctured e: At("deur_hout_dicht_op", places.Aircraft(e.Vehicle), 0.8); break;
            case AircraftLanded e when places.Aircraft(e.Vehicle) is { } field:
                Add("vliegtuig_gestel", field, delay: 0.2);
                Add("vliegtuig_rol_gras", field, 0.6, 0.4);
                break;

            case BuildingEntered e when e.Player == me:
                Add(e.Building % 3 == 0 ? "deur_hout_open_op" : "winkelbel_deur", gain: 0.6);
                Add("light_switch", delay: 0.8);
                if (e.Building % 7 == 0) Add("stairs_steps", delay: 1.4);
                if (e.Building % 11 == 0) { Add("elevator_ding", delay: 1.2); Add("elevator_doors", delay: 1.6); }
                break;
            case BuildingLeft e when e.Player == me: Add(e.Building % 3 == 0 ? "deur_hout_dicht_op" : "deur_huis_dicht_op", gain: 0.6); break;
            case HomeBrokenOpen e when e.By == me: Add("key_lock_turn"); break;
            case BurglaryNoise e: Add("alarm_loeit", e.Where); Add("door_bell_ring", e.Where, delay: 1); break;
            case LootTaken e when e.Player == me: Add("ui_bag_open"); break;
            case LootSecured e when e.Player == me: Add("ui_bag_open"); Add("shop_sell_bills", delay: 0.5); break;
            case LootLost e when e.Player == me: Add("ui_cancel"); break;

            case FarmWorkDone e when e.Player == me: Add("dig_soil"); Add("bucket_water", delay: 1); break;
            case CropDelivered e when e.Player == me: Add("grain_pour"); Add("weegbrug_klik", delay: 0.6); break;
            case FarmGoodsDelivered e when e.Player == me:
                Add(e.Good.Contains("melk", StringComparison.OrdinalIgnoreCase) ? "milking_machine" : "kratten_klets");
                Add("weegbrug_klik", delay: 0.6);
                break;
            case FreightDelivered e when e.Player == me: Add("kratten_klets"); Add("haspel_draai", delay: 0.8); break;
            case JobRoundCompleted: Add("brievenbus_klep", gain: 0.7); break;

            case TrainBoarded e when e.Player == me: Add("kaartje_schuif", delay: 0.4); break;
            case TrainArrived e when places.Station(e.Station) is { } station:
                Add("omroep_ding", station);
                Add("train_air_brake", station, delay: 1);
                Add("tram_doors", station, delay: 2.2);
                break;
            case TrainDeparted e when places.Station(e.Station) is { } station:
                break;
            case BusBoarded e when e.Player == me: Add("train_air_brake", gain: 0.6); Add("kaartje_schuif", delay: 0.5); break;
            case BusAlighted e when e.Player == me: Add("bus_stop_button"); break;
            case CrossingChanged e when e.Warning: At("trein_hoorn_lang", places.Crossing(e.Crossing), 0.7, 4); break;

            case VoteResolved: Add("bel_uitslag"); break;
            case MissionInvited e when e.Player == me: Add("phone_ringtone"); Add("phone_vibrate", delay: 0.2); break;
            case ActivityInvited e when e.Player == me: Add("phone_ringtone"); break;
            case JobInvited e when e.Player == me: Add("phone_vibrate"); break;
            case StageStarted e when e.Player == me && e.Stage == 0: Add("cutscene_riser"); Add("synth_sting_start", delay: 0.3); break;
            case StepCompleted e when e.Player == me: Add("synth_sting_step"); break;
            case MissionFailed e when e.Player == me: Add("synth_sting_fail"); break;
            case Refused e when e.Player == me: Add("synth_ui_deny"); break;
            case StoryNotice e when e.Player == me: Add("synth_ui_toast"); break;
            case PlayerJoined e when e.Player != me: Add("synth_ui_join"); break;
            case WeaponChanged e when e.Player == me: Add("synth_holster"); break;
            case PlayerLeftWater e when e.Player == me: Add("synth_splashout"); break;
            case SceneCued e when e.Player == me: Add("cutscene_hit", gain: 0.5); break;
            case MilestoneReached e when e.Player == me: Add("gejuich"); Add("ui_endcard_whoosh", delay: 0.2); break;
            case AchievementEarned e when e.Player == me: Add("applaus_klein"); break;
            case ItemDiscovered { Set: "eierballen" } e when e.Player == me: Add("synth_pickup"); break;
            case ItemDiscovered e when e.Player == me: Add("synth_ui_discover"); Add("ui_notify_pop"); Add("ui_popup_open_1", delay: 0.3); break;
            case CareerLevelUp e when e.Player == me: Add("synth_ui_rank"); Add("applaus_klein", delay: 0.8); break;

            case Gde.Police.RedLightRun e when e.Player == me && e.Line >= 0: Add("toeter_start"); Add("toeter_start", delay: 0.7, gain: 0.6); break;
            case ActivityStarted e when e.Player == me:
                if (e.Activity is "voetbal" or "penalty") { Add("referee_whistle"); Add("crowd_chant", delay: 1); }
                if (e.Activity.Contains("kart", StringComparison.Ordinal) || e.Activity.Contains("race", StringComparison.Ordinal) || e.Activity.StartsWith("drift", StringComparison.Ordinal))
                    Add("toeter_start");
                if (e.Activity == "koe") Add("cow_moo");
                if (e.Activity == "skutsje") Add("stoomfluit", gain: 0.5);
                break;
            case ActivityFinished e when e.Player == me:
                if (e.Activity is "voetbal" or "penalty") Add("referee_whistle");
                Add("ui_endcard_whoosh", delay: 0.2);
                if (e.Medal >= 2) { Add("gejuich", delay: 0.6); Add("synth_sting_medal"); }
                break;
            case ActivityCue e when e.Player == me && e.Cue.StartsWith("football.", StringComparison.Ordinal):
                switch (e.Cue[9..])
                {
                    case "kickoff": Add("synth_whistle_short"); break;
                    case "halftime" or "fulltime": Add("synth_whistle_three"); break;
                    case "foul" or "yellow" or "red" or "penalty": Add("referee_whistle"); break;
                    case "goal": Add("synth_net"); Add("football_net"); Add("crowd_goal_roar", delay: 0.3); break;
                    case "save": Add("football_kick"); Add("crowd_groan", delay: 0.3); break;
                    case "post": Add("football_post"); Add("crowd_groan", delay: 0.3); break;
                    default: Add("football_kick"); break;
                }
                break;
            case ActivityCue e when e.Player == me:
                var cue = e.Cue.Split(':')[0];
                if (e.Activity is "voetbal" or "penalty")
                {
                    if (cue is "shot" or "served" or "goal" or "save" or "bar" or "wide" or "over") Add("football_kick");
                    if (cue == "goal") Add("crowd_goal_roar", delay: 0.4);
                    if (cue is "wide" or "over") Add("ball_bounce", delay: 0.7);
                }
                // a clean hit sounds higher and brighter, a smash low and heavy
                else if (e.Activity == "padel" && cue is "pala" or "smash")
                    cues.Add(new Cue("ball_bounce", Gain: cue == "smash" ? 1.3 : 0.7 + 0.4 * e.Value, Pitch: cue == "smash" ? 0.8 + 0.08 * e.Value : 0.86 + 0.34 * e.Value));
                else if (e.Activity == "padel") Add("ball_bounce");
                if (e.Activity.StartsWith("hengelen", StringComparison.Ordinal) && cue == "cast") Add("haspel_draai", delay: 0.4);
                if (cue is "checkpoint" or "gate" or "length") Add("klok_tik");
                if (cue == "splat") Add("ei_breuk");
                if (cue.StartsWith("trick.", StringComparison.Ordinal)) Add("synth_skateland");
                if (cue is "hop" or "bail" or "grindfall" or "fall") Add("synth_skateland");
                if (cue is "grip" or "chalk") Add("synth_grab");
                if (cue == "catch") Add("synth_splashout", gain: 0.5);
                if (cue == "bite") Add("synth_bite");
                if (e.Activity.StartsWith("disc", StringComparison.Ordinal) && cue == "shot") Add("synth_disc");
                if (e.Activity.StartsWith("disc", StringComparison.Ordinal) && cue == "hole") Add("synth_chain");
                break;
        }
    }
}
