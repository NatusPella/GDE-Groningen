using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>
/// The pictures on the buttons of the character creator, all in white so the button can tint them: the Phosphor icons
/// of the game where one fits, and simple shapes of our own for the pieces of clothing it has none of.
/// </summary>
internal static class CreatorIcons
{
    // 256 by 256, drawn as a line like the Phosphor icons beside them
    private static readonly Dictionary<string, string> Own = new()
    {
        ["outfit"] = "M128 28a34 34 0 0 1 12 66l-2 16 100 74q14 14 6 28-4 8-16 8H28q-12 0-16-8-8-14 6-28l100-74v-30q20-4 24-18a16 16 0 0 0-32 2h-20a36 36 0 0 1 38-36ZM128 128 44 192h168Z",
        ["face"] = "M56 40h16v96q8-14 30-12 16 2 26 12 10-10 26-12 22-2 30 12V40h16v104q-4 74-72 84-68-10-72-84ZM104 160q8 16 24 16t24-16q-14-10-24 2-10-12-24-2Z",
        ["hat"] = "M40 156q0-92 88-100 78 6 86 84l34 22q10 10-2 16-60-12-110-2H40ZM40 188h96v20H40Z",
        ["outer"] = "M88 28l40 40 40-40 44 18 28 100-34 10-14-42v114h-56V92h-16v136H64V114l-14 42-34-10L44 46Z",
        ["bottom"] = "M68 28h120l20 200h-56l-24-132-24 132H48Z",
        ["neck"] = "M64 36q64 44 128 0l22 40q-22 22-50 30l30 114-44 12-28-118q-36-8-58-38ZM84 122l36 12-20 86-40-14Z",
        ["jewel"] = "M88 32h80l28 36-26 22a82 82 0 1 1-84 0L60 68ZM128 100a54 54 0 1 0 0 108 54 54 0 0 0 0-108Z",
        ["wrist"] = "M92 20h72l8 52a72 72 0 0 1 0 112l-8 52H92l-8-52a72 72 0 0 1 0-112ZM128 80a48 48 0 1 0 0 96 48 48 0 0 0 0-96ZM118 100h20v26h20v18h-40Z",
        ["legs"] = "M92 24h80v112l-66 82q-22 22-46 4-22-22-4-46l36-44ZM92 52v20h80V52Z",
        ["guard"] = "M72 32q56-18 112 0l-16 188q-40 16-80 0ZM108 56v140h16V56Zm26 0v140h16V56Z",
        ["glasses"] = "M64 100a48 48 0 1 0 0.1 0Zm128 0a48 48 0 1 0 0.1 0ZM64 124a24 24 0 1 1-0.1 0Zm128 0a24 24 0 1 1-0.1 0ZM104 128h48v18h-48Z",
    };

    // the icons the game already has (docs/ICONEN-LICENTIE.md)
    private static readonly Dictionary<string, string> Shared = new()
    {
        ["body"] = "user", ["hair"] = "scissors", ["top"] = "t-shirt", ["shoes"] = "sneaker", ["back"] = "backpack",
        ["hands"] = "hand", ["prop"] = "package",
    };

    private static readonly Dictionary<string, Texture2D?> Cache = [];

    public static Texture2D? Get(string part)
    {
        if (Cache.TryGetValue(part, out var found)) return found;
        if (Shared.TryGetValue(part, out var file)) return Cache[part] = GD.Load<Texture2D>($"res://Ui/icons/{file}.svg");
        if (!Own.TryGetValue(part, out var path)) return Cache[part] = null;
        var image = new Image();
        var svg = $"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\"><path fill=\"none\" stroke=\"#ffffff\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" d=\"{path}\"/></svg>";
        return Cache[part] = image.LoadSvgFromString(svg, 0.25f) == Error.Ok ? ImageTexture.CreateFromImage(image) : null;
    }
}
