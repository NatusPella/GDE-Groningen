using Gde.Core;

namespace Gde.Wardrobe;

// Commands carry ids only; prices and stock come from the catalogue and the calendar day.

public sealed record SetHeroCommand(PlayerId Player, string Hero) : ICommand;
public sealed record WearPieceCommand(PlayerId Player, string Piece) : ICommand;
public sealed record TakeOffCommand(PlayerId Player, string Slot) : ICommand;
public sealed record WearSetCommand(PlayerId Player, string Set) : ICommand;
public sealed record BuyPieceCommand(PlayerId Player, string Shop, string Piece) : ICommand;
public sealed record BuySetCommand(PlayerId Player, string Set) : ICommand;
public sealed record HairStyleCommand(PlayerId Player, string Style) : ICommand;
public sealed record HairColorCommand(PlayerId Player, string Color) : ICommand;
public sealed record SetBodyCommand(PlayerId Player, string Body) : ICommand;
public sealed record SavePresetCommand(PlayerId Player, int Index, string? Name = null) : ICommand;
public sealed record WearPresetCommand(PlayerId Player, int Index) : ICommand;
public sealed record ClearPresetCommand(PlayerId Player, int Index) : ICommand;
public sealed record UndoPresetCommand(PlayerId Player) : ICommand;
public sealed record CyclePresetCommand(PlayerId Player, int Direction = 1) : ICommand;
public sealed record ImportPresetCommand(PlayerId Player, int Index, string Code) : ICommand;
public sealed record UndoPurchaseCommand(PlayerId Player) : ICommand;
/// <summary>Closing the shop makes the last purchase final.</summary>
public sealed record CloseShopCommand(PlayerId Player) : ICommand;

// Events other systems publish for the wardrobe.

public sealed record CalendarDayChanged(int Day) : IEvent;
/// <summary>The story dresses a player for a while ("incognito", "schoonmaakpak"); null gives the own clothes back.</summary>
public sealed record StoryLookRequested(PlayerId Player, string? Key) : IEvent;
/// <summary>Pieces earned by playing (collections, milestones, a football career): both heroes get them.</summary>
public sealed record ClothingRewarded(PlayerId Player, IReadOnlyList<string> Pieces) : IEvent;

// Events the wardrobe publishes.

public sealed record WardrobeRefused(PlayerId Player, TextKey Why) : IEvent;
/// <summary>What others see changed; Code is the outfit code.</summary>
public sealed record OutfitChanged(PlayerId Player, string Code) : IEvent;
public sealed record ClothingBought(PlayerId Player, IReadOnlyList<string> Pieces, long Price) : IEvent;
public sealed record HairCut(PlayerId Player, string Hair, long Price, TextKey Line, TextKey Reaction) : IEvent;
/// <summary>The purchase can no longer be undone: only now it counts for achievements.</summary>
public sealed record PurchaseSettled(PlayerId Player, string Hero, IReadOnlyList<string> Pieces, string? Hair) : IEvent;
public sealed record PurchaseUndone(PlayerId Player, long Refund) : IEvent;
public sealed record DisguiseApplied(PlayerId Player, int Stars) : IEvent;

/// <summary>Text keys used by code; the Dutch text is in text/wardrobe.nl.json.</summary>
public static class WardrobeTexts
{
    public static readonly TextKey Clothes = new("wardrobe.reason.clothes"), Hairdresser = new("wardrobe.reason.hairdresser"),
        Refund = new("wardrobe.reason.refund");

    public static readonly TextKey NoSlot = new("wardrobe.no.slot"), Empty = new("wardrobe.no.empty"), Barefoot = new("wardrobe.no.barefoot"),
        Trousers = new("wardrobe.no.trousers"), Torso = new("wardrobe.no.torso"), NoPiece = new("wardrobe.no.piece"),
        NotOwned = new("wardrobe.no.notOwned"), Worn = new("wardrobe.no.worn"), NoSet = new("wardrobe.no.set"), Missing = new("wardrobe.no.missing"),
        NoMoney = new("wardrobe.no.money"), Stock = new("wardrobe.no.stock"), Has = new("wardrobe.no.has"), NoHair = new("wardrobe.no.hair"),
        Bald = new("wardrobe.no.bald"), NoBody = new("wardrobe.no.body"), NoPreset = new("wardrobe.no.preset"), NoSlotIndex = new("wardrobe.no.slotIndex"),
        PresetTorso = new("wardrobe.no.presetTorso"), NoPresets = new("wardrobe.no.noPresets"), OnlyPreset = new("wardrobe.no.onlyPreset"),
        NoCode = new("wardrobe.no.code"), NoUndoPreset = new("wardrobe.no.undoPreset"), NoUndo = new("wardrobe.no.undo"),
        Police = new("wardrobe.no.police"), Story = new("wardrobe.no.story"), Work = new("wardrobe.no.work"), Kit = new("wardrobe.no.kit");
}
