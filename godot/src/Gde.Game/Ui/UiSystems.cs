using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Police;
using Gde.Saving;
using Gde.Settings;
using Gde.Story;
using Gde.Vehicles;
using Gde.Wardrobe;
using Godot;
using Sim = Gde.Core.Simulation;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>Something to do close by: choosing it puts it on the map.</summary>
public sealed record NearRow(string Icon, string Name, string Where, Action Mark);

/// <summary>
/// What the game hands to the UI with <see cref="Hud.Connect"/>. Everything but the simulation and the
/// local player is optional: what is missing is left out or says it is not there yet.
/// </summary>
public sealed class UiSystems
{
    /// <summary>The text of a finished story step, null for a step without one.</summary>
    public Func<string, Gde.Core.TextKey?>? DoneText { get; init; }
    /// <summary>The card of a step that started or was finished by this player (<see cref="ResultCard"/>); null for none.</summary>
    public Func<Gde.Core.IEvent, BigMoment?>? StepCard { get; init; }
    public required Sim Simulation { get; init; }
    public required PlayerId Player { get; init; }
    public required string PlayerName { get; init; }

    public IWallet? Wallet { get; init; }
    public PoliceSystem? Police { get; init; }
    public StorySystem? Story { get; init; }
    public VehicleSystem? Vehicles { get; init; }
    public SaveStore? Saves { get; init; }
    public GameIdentity? Identity { get; init; }
    /// <summary>A loaded game is played by this seat from now on.</summary>
    public Action<PlayerId>? Seated { get; init; }
    /// <summary>The name of where this player stands, for the card of a saved game.</summary>
    public Func<string?>? Here { get; init; }

    public Func<double>? ClockMinutes { get; init; }
    /// <summary>Puts the volumes into effect; called on connect and on every change.</summary>
    public Action<GameSettings>? Audio { get; init; }
    /// <summary>For the choices of a new game; without it "Nieuw spel" starts at once.</summary>
    public WardrobeCatalog? Looks { get; init; }
    public Action<Difficulty>? ChooseDifficulty { get; init; }
    public Action? Rebind { get; init; }
    /// <summary>The big map is on screen; the practice round asks to open it.</summary>
    public Func<bool>? MapOpen { get; init; }
    /// <summary>A session with others runs; without it, more than one connected player counts.</summary>
    public Func<bool>? InSession { get; init; }
    /// <summary>The hints option of this save; own leaves the device setting.</summary>
    public Func<Gde.Challenge.Choice>? HintChoice { get; init; }
    /// <summary>Whether the card that shows how something works is up.</summary>
    public Func<bool>? Explaining { get; init; }
    /// <summary>This side shows somebody else's game: no saving or loading.</summary>
    public Func<bool>? Guest { get; init; }
    /// <summary>A test or screenshot run: it never saves by itself over the games of the player.</summary>
    public Func<bool>? NoAutosave { get; init; }
    public Func<int>? Health { get; init; }
    /// <summary>The Dutch name of an area and of an achievement, for the big moments.</summary>
    public Func<string, string?>? AreaName { get; init; }
    /// <summary>What today is, when it is a special day of the calendar; null on an ordinary one.</summary>
    public Func<string?>? DayName { get; init; }
    public Func<string, string?>? AchievementName { get; init; }

    public Func<int>? Armor { get; init; }
    /// <summary>Name and loaded rounds of the weapon in the hand; null for bare hands.</summary>
    public Func<(string Name, int Rounds)?>? Weapon { get; init; }
    /// <summary>The ids of what this player owns: boerderij, snack, winkels, woningen, club.</summary>
    public Func<IEnumerable<string>>? Owned { get; init; }
    /// <summary>The nearest things to do, for "Nu".</summary>
    public Func<IReadOnlyList<NearRow>>? Nearby { get; set; }
    /// <summary>Something new under "tab" or "tab/part": the menu hangs a dot on it.</summary>
    public Dictionary<string, Func<bool>> Dots { get; } = [];

    /// <summary>Own pages per part id ("kaart", "tekoop", "garage", "samen", ...); a new control each call.</summary>
    public Dictionary<string, Func<Control>> Pages { get; } = [];

    /// <summary>Choices of other systems, added under the settings; a new control each call.</summary>
    public Func<Control>? ExtraSettings { get; init; }

    public Func<JsonObject>? CaptureSave { get; init; }
    /// <summary>See <see cref="Ui.SaveMenu.GuestOwn"/>.</summary>
    public Func<JsonObject?>? GuestSave { get; init; }
    public Action<JsonObject>? ApplySave { get; init; }
    /// <summary>An import replaced the files with choices: what the game holds of them is read again.</summary>
    public Action? ReloadChoices { get; init; }
    /// <summary>With others in the session: put "load this slot" to the group.</summary>
    public Action<int>? ProposeLoad { get; init; }
}
