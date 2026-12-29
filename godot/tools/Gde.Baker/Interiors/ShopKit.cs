namespace Gde.Baker.Interiors;

/// <summary>What the layout reads of the shop kit (game/js/winkelkit.js WINKEL).</summary>
internal sealed record ShopKit(int Wall, int Floor, int FloorPattern, double Row, double Items, int Accent, double IslandW, double IslandH, double Counter, int Sign)
{
    public static ShopKit Of(string? sub) => sub is not null && All.TryGetValue(sub, out var t) ? t : All["tweedehands"];

    private static readonly Dictionary<string, ShopKit> All = new()
    {
        ["supermarkt"] = new(0xf3efd2, 0xcfe6d0, 1, 0.55, 0.2, 0xd8423a, 1.6, 1.0, 0.9, 0x2e7d3a),
        ["bakker"] = new(0xf6dfae, 0xe8c27a, 2, 0.2, 0.6, 0xc98a3c, 1.2, 0.8, 1.05, 0x8a5a2a),
        ["slager"] = new(0xf0dcd4, 0xdca8a0, 2, 0.15, 0.5, 0xb8403a, 1.0, 0.75, 1.1, 0x7a1f22),
        ["snackbar"] = new(0xf4cf86, 0xe0b070, 1, 0.1, 0.3, 0xe0a23a, 0.0, 0.0, 1.05, 0xd0652a),
        ["kleding"] = new(0xe2d4f0, 0xd6c4ec, 0, 0.9, 0.1, 0x7a4fb0, 1.5, 1.1, 0.95, 0x232323),
        ["fietsen"] = new(0xcfe3f0, 0x8fb4d0, 0, 0.5, 0.8, 0x2f6fb8, 2.0, 1.0, 1.0, 0x2f6fb8),
        ["bloemist"] = new(0xd5eccb, 0xa8d49a, 2, 0.35, 0.15, 0xd8508a, 1.4, 0.7, 0.95, 0x2f6a3a),
        ["kapper"] = new(0xc9e8e6, 0x2f7f86, 1, 0.7, 0.9, 0x23948a, 0.0, 0.0, 1.0, 0x23948a),
        ["elektronica"] = new(0xd6dcf0, 0x5a68a8, 0, 0.45, 0.5, 0x3a6ad8, 1.7, 0.9, 1.0, 0x1f4fa8),
        ["tweedehands"] = new(0xecd4b0, 0xc48a50, 0, 0.6, 0.35, 0x9a7a3c, 1.8, 0.95, 1.0, 0x6a4a2a),
        ["souvenir"] = new(0xf8e2a8, 0xe2c070, 1, 0.5, 0.08, 0xc2423a, 1.3, 0.9, 0.95, 0xc2423a),
        ["kiosk"] = new(0xe6e6e0, 0xc8a0b8, 0, 0.3, 0.05, 0xc23f78, 0.0, 0.0, 1.0, 0xc23f78),
        ["kermiskraam"] = new(0xf2dca0, 0xd89a48, 0, 0.25, 0.4, 0xe0b23a, 0.0, 0.0, 1.1, 0xd04a3a),
    };
}
