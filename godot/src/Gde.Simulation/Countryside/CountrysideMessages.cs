using Gde.Core;

namespace Gde.Countryside;

/// <summary>Clock and weather as the countryside sees them. The owner of the world clock implements this.</summary>
public interface ICountrysideEnvironment
{
    double Hour { get; }
    int Day { get; }
    double Wetness { get; }
}

/// <summary>A vehicle that animals keep clear of.</summary>
public readonly record struct CountryVehicle(double X, double Y, double Speed);

public interface ICountrysideSurroundings
{
    bool InVehicle(PlayerId player);
    /// <summary>Writes the vehicles into the buffer and returns how many.</summary>
    int CopyVehicles(Span<CountryVehicle> buffer);
    /// <summary>Far places somebody may jump to, to read ahead; writes them into the buffer and returns how many.</summary>
    int CopyDestinations(Span<WorldPos> buffer) => 0;
}

public enum AnimalState : byte { Graze, Walk, Flee, Rest, Watch, Attack }

/// <summary>One animal for presentation and networking. Heading is atan2(dy, dx) in the world frame.</summary>
public readonly record struct AnimalView(int Id, AnimalKind Kind, AnimalState State, double X, double Y, double Heading, double Speed, float Size, PlayerId? Owner);

/// <summary>A farmer at work, on foot or on a machine.</summary>
public readonly record struct FarmerView(long Parcel, FieldTask Task, double X, double Y, double Heading, bool Machine, double Progress,
    FarmRig Rig = FarmRig.Tractor, MachineState State = MachineState.Clock);

public sealed record AdoptPetCommand(PlayerId Player, AnimalKind Kind) : ICommand;

public sealed record CarePetCommand(PlayerId Player, AnimalKind Kind) : ICommand;

/// <summary>A line for one player; null Player means everyone near <paramref name="Where"/>.</summary>
public sealed record CountrysideNotice(PlayerId Player, TextKey Text) : IEvent;

/// <summary>Sound cue for the wolf: the howl that comes before it is seen.</summary>
public sealed record WolfHowled(WorldPos Where) : IEvent;

public sealed record AnimalDiscovered(PlayerId Player, AnimalKind Kind, TextKey Name) : IEvent;
