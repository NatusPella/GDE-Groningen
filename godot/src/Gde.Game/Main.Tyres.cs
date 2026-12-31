using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>What the player hears about a flat tyre: at once, and the first time also what to do about it.</summary>
public partial class Main
{
    private const string FlatLesson = "lekke-band";

    private void TyreEvent(IEvent happened)
    {
        switch (happened)
        {
            case TyrePunctured e when MyFlat() is { } mine && mine.Id == e.Vehicle: SayFlat(); break;
            // getting back into a car that was left with one
            case VehicleEntered e when e.Player == Me && MyFlat() is { } mine && mine.Id == e.Vehicle && mine.Flat != FlatWheel.None: SayFlat(); break;
        }
    }

    // the vehicle this player is in and its flat tyre; a guest reads what the host sends
    private (EntityId Id, FlatWheel Flat)? MyFlat() =>
        MyVehicle is { } own ? (own.Id, own.FlatWheel)
        : Guest && _lan!.Guest!.TryGetMyVehicle(out var ridden) ? (ridden.Id, ridden.Flat)
        : null;

    private void SayFlat()
    {
        if (_hud is null) return;
        if (_hud.Settings.Lessons && Feedback.FirstTimes.Take(FlatLesson, _hud.Settings.SeenLessons, out var seen))
        {
            _hud.Change(s => s with { SeenLessons = seen });
            var garage = _session.Economy.Catalog.Rules.Garage;
            _hud.SayText(string.Format(T(Feedback.FirstTimes.TextId(FlatLesson)), garage.FlatCar, garage.FlatTwoWheel));
        }
        else _hud.Say("vehicle.msg.flat");
    }
}
