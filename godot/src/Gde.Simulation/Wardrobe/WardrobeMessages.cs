using Gde.Core;

namespace Gde.Wardrobe;

// Commands. They carry ids only; every price comes from the catalogue.

public sealed record ChooseHeroCommand(PlayerId Player, Hero Hero) : ICommand;

/// <summary>
/// "Klaar" in the character creator, once per character: appearance values and start colours, and optionally own start
/// clothes (slot to piece, from the start outfits). Skipping the creator sends nothing.
/// </summary>
public sealed record CreateCharacterCommand(PlayerId Player, Hero Hero, IReadOnlyDictionary<string, string> Values,
    IReadOnlyDictionary<string, string>? StartColors = null, IReadOnlyDictionary<string, string>? Clothes = null) : ICommand;

/// <summary>Buys pieces from today's stock and puts on the look (slot to piece), or else the bought pieces.</summary>
public sealed record BuyClothesCommand(PlayerId Player, string Shop, IReadOnlyList<string> Pieces, IReadOnlyDictionary<string, string>? Look = null) : ICommand;
public sealed record BuySetCommand(PlayerId Player, string Set) : ICommand;
public sealed record CutHairCommand(PlayerId Player, string Style, string Color) : ICommand;
/// <summary>Takes back the last clothing or barber purchase within the undo window.</summary>
public sealed record UndoPurchaseCommand(PlayerId Player) : ICommand;
/// <summary>The shop menu closed: the last purchase is final.</summary>
public sealed record CloseShopCommand(PlayerId Player) : ICommand;

public sealed record WearPieceCommand(PlayerId Player, string Piece) : ICommand;
public sealed record TakeOffCommand(PlayerId Player, string Slot) : ICommand;
public sealed record WearSetCommand(PlayerId Player, string Set) : ICommand;
/// <summary>At home: only styles and colours the player already had.</summary>
public sealed record StyleHairCommand(PlayerId Player, string Style, string Color) : ICommand;
public sealed record SetBodyCommand(PlayerId Player, string Body) : ICommand;

/// <summary>Name empty: the default name "Outfit n".</summary>
public sealed record SavePresetCommand(PlayerId Player, int Index, string Name = "") : ICommand;
public sealed record RestorePresetCommand(PlayerId Player) : ICommand;
public sealed record ClearPresetCommand(PlayerId Player, int Index) : ICommand;
public sealed record WearPresetCommand(PlayerId Player, int Index) : ICommand;
public sealed record CyclePresetCommand(PlayerId Player, int Direction) : ICommand;
public sealed record ImportPresetCommand(PlayerId Player, int Index, string Code, string Name = "") : ICommand;

/// <summary>
/// A guest brings the own wardrobe into the seat it got in somebody else's game: the block of one player as
/// <see cref="WardrobeSystem.Save"/> writes it. Only a seat in which nothing happened yet takes it.
/// </summary>
public sealed record BringWardrobeCommand(PlayerId Player, string Wardrobe) : ICommand;

// Events other systems publish for the wardrobe.

/// <summary>The story puts a character in a set (key such as "incognito"), or lifts it (null). Not bought, not in the wardrobe.</summary>
public sealed record StoryLookForced(PlayerId Player, string? Set) : IEvent;
/// <summary>A temporary outfit over the own clothes (club kit), or null to take it off. Never saved.</summary>
public sealed record TemporaryOutfit(PlayerId Player, IReadOnlyList<string>? Pieces, string Source) : IEvent;
/// <summary>A piece earned outside the shop (reward, story).</summary>
public sealed record PieceGranted(PlayerId Player, string Piece) : IEvent;

// Events the wardrobe publishes.

public sealed record WardrobeRefused(PlayerId Player, TextKey Why) : IEvent;
/// <summary>What the player wears changed: redraw, and send the outfit code to the others.</summary>
public sealed record OutfitChanged(PlayerId Player) : IEvent;
public sealed record AppearanceChanged(PlayerId Player) : IEvent;
public sealed record ClothesBought(PlayerId Player, IReadOnlyList<string> Pieces, long Price) : IEvent;
public sealed record HairCut(PlayerId Player, string Hair, long Price, TextKey Line, TextKey Reaction) : IEvent;
public sealed record PurchaseUndone(PlayerId Player, long Refund) : IEvent;
/// <summary>A purchase can no longer be taken back: only now it counts for achievements.</summary>
public sealed record PurchaseSettled(PlayerId Player, IReadOnlyList<string> Pieces, string? Hair) : IEvent;
/// <summary>A change of clothes the police notices; they decide whether the stars go (cooldown, witnesses).</summary>
public sealed record Disguised(PlayerId Player, int Stars) : IEvent;
public sealed record PresetWorn(PlayerId Player, int Index, IReadOnlyList<string> Missing) : IEvent;

/// <summary>Text keys used by code; the Dutch text is in text/wardrobe.nl.json.</summary>
public static class Texts
{
    public static readonly TextKey Clothing = new("wardrobe.reason.clothing"), Barber = new("wardrobe.reason.barber"), Undo = new("wardrobe.reason.undo");

    public static readonly TextKey NoMoney = new("wardrobe.no.money"), Unknown = new("wardrobe.no.unknown"), NotOwned = new("wardrobe.no.notOwned"),
        Owned = new("wardrobe.no.owned"), Wearing = new("wardrobe.no.wearing"), NotSold = new("wardrobe.no.notSold"), Empty = new("wardrobe.no.empty"),
        Shoes = new("wardrobe.no.shoes"), Bottom = new("wardrobe.no.bottom"), Torso = new("wardrobe.no.torso"), Missing = new("wardrobe.no.missing"),
        EmptyPreset = new("wardrobe.no.preset"), BadCode = new("wardrobe.no.presetCode"), NoPreset = new("wardrobe.no.noPreset"),
        OnlyPreset = new("wardrobe.no.onlyPreset"), NothingToUndo = new("wardrobe.no.nothingToUndo"), NoUndo = new("wardrobe.no.undo"),
        Bald = new("wardrobe.no.bald"), NoHair = new("wardrobe.no.hair"), Created = new("wardrobe.no.created"), Closed = new("wardrobe.no.closed");
}
