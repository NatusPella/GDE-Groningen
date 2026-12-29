using Gde.Game.Audio;
using Gde.Activities;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Game.Menu;
using Gde.Interiors;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>The smaller actions: fuel, houses, pets, the seat and trailer keys, and the second prompt on F.</summary>
public partial class Main
{
    private const double PetAnimalReach = 2, BarkSeconds = 3;

    private readonly AnimalView[] _animalsNear = new AnimalView[256];
    private PetPages _petPages = null!;

    private void SetupActions()
    {
        _petPages = new PetPages(_session.Countryside, _session.CountrysideData, _session.Economy.Wallet, Translate) { Me = Me };
        _hud!.AddMenu("actions.mission.leave", () => Send(new LeaveMission(Me)), () => Guest || _session.Story.MissionOf(Me) is not null);
        _audio!.Subtitle += (speaker, line) =>
        {
            // the story and the films have the subtitle line first
            if (!(_director?.Filming ?? false)) _hud?.Subtitle($"{T(speaker)}: {T(line)}");
        };
        ShownText.Sink = (text, speech, at, female) =>
        {
            if (!(_director?.Filming ?? false)) _audio.SayOnScreen(text, speech, at, female);
        };
        _audio.SubtitleCleared += () =>
        {
            if (!(_director?.Filming ?? false)) _hud?.Subtitle("");
        };
    }

    /// <summary>At a pump, stopped, with room in the tank and money for a litre: E fills up instead of getting out.</summary>
    private (string, Action)? Fuel()
    {
        if (MyVehicle is not { Spec.TankLitres: > 0 } v || v.Driver != Me || v.Spec.TankLitres - v.Fuel < 1) return null;
        var price = _session.World.FuelPrice(v.X, v.Y);
        if (price <= 0 || _session.Economy.Wallet.Balance(Me) < Math.Ceiling(price)) return null;
        return (T("actions.refuel"), () => Send(new Refuel(Me)));
    }

    /// <summary>What F does on foot besides starting a mission.</summary>
    private (string Prompt, Action Do)? SecondAction()
    {
        // the conductor of another player's train steps inside for the round
        if (_conductor && OnTrain && _rideView is { Inside: false } inside) return (T("transit.train.check"), inside.Toggle);
        if (Carried) return null;
        // stopped at the paint shop: F opens the colours, E keeps driving and leaving as it was
        if (_driving)
            return Math.Abs(_speed) < 1.5 && _session.PlaceCatalog.PaintBoothAt(_x, _y) && !(_craft?.Active ?? false)
                ? (T("ui.paint.open"), () => OpenCounter("spuit")) : null;
        if (AtTowerDoor(Focus)) return (T("living.tower.open"), OpenTower);
        if (LivingAction(Focus) is { } living) return living;
        if (StreetAction(Focus) is { } deed) return deed;
        if (TownAction(Focus) is { } town) return town;
        if (_explore?.Wildlife.Pettable(Focus, PetAnimalReach) is { } pet)
            return (T(pet.Dog ? "wildlife.pet.dog" : "wildlife.pet.cat"), () => Send(new PetAnimal(Me, new EntityId(pet.Id), pet.Where)));
        if (Guest) return GuestSecondAction();
        var at = Focus;
        if (_session.PlaceCatalog.ShopAt(at.X, at.Y, 3) is { Sub: "super" }) return (T("actions.pets.open"), () => Open(_petPages));
        var count = _session.Countryside.CopyTo(_animalsNear);
        for (var i = 0; i < count; i++)
        {
            var animal = _animalsNear[i];
            if (Math.Abs(animal.X - at.X) > PetAnimalReach || Math.Abs(animal.Y - at.Y) > PetAnimalReach) continue;
            var where = new WorldPos(animal.X, animal.Y, at.Height);
            return (T("actions.animal.pet"), () => Send(new PetAnimal(Me, new EntityId(animal.Id), where)));
        }
        return null;
    }

    /// <summary>Keys that only mean something in a certain spot. True when the key is used.</summary>
    private bool PressExtra(InputEvent happened)
    {
        bool Is(string action) => _input.Pressed(happened, action);
        if (PressFolk(happened)) return true;
        if ((OnTrain || OnJourney) && Is("dialogue_skip") && !(_director?.Filming ?? false))
        {
            _rideHold.Press();
            return true;
        }
        if (PressMoves(happened)) return true;
        if (_arena!.Press(happened, !_driving && !Carried)) return true;
        if (_driving && MyVehicle is { } mine)
        {
            if (mine.Spec.HasImplements && mine.Driver == Me)
            {
                if (Is("tractor_pto") || Is("tractor_lift"))
                {
                    Send(new ToggleImplement(Me, Is("tractor_pto")));
                    return true;
                }
                if (Is("tractor_refuel"))
                {
                    Send(new Refuel(Me));
                    return true;
                }
            }
            if (Is("vehicle_trailer"))
            {
                Send(new ToggleTrailer(Me));
                return true;
            }
            if (Online && Is("vehicle_seat") && mine.Occupants.Length > 1)
            {
                Send(new SwitchSeat(Me, (mine.SeatOf(Me) + 1) % mine.Occupants.Length));
                return true;
            }
            // the horn still sounds: a bridge opens for a boat that asks
            if (mine.Spec.Family == VehicleFamily.Boat && Is("vehicle_horn"))
                Send(new SoundHornCommand(Me, GameSession.BoatPoseOf(mine)));
            if (Is("vehicle_use") && !Startable && SecondAction() is { } paint)
            {
                paint.Do();
                return true;
            }
            return false;
        }
        if (Is("foot_use") && !Startable && SecondAction() is { } second)
        {
            second.Do();
            return true;
        }
        return false;
    }
}
