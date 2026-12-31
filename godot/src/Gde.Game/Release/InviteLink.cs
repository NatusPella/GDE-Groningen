namespace Gde.Game.Release;

/// <summary>
/// The invitation link gde://join?kamer=XXXXX-XXXXX (the rules of desktop/deeplink.cjs). The link comes from anybody,
/// so nothing but exactly that shape is read, and reading it only fills in the join screen: the player still says yes.
/// </summary>
public static class InviteLink
{
    public const int MaxLength = 256;
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", Start = "gde://join";

    public static string Make(string room) => $"{Start}?kamer={room[..5]}-{room[5..]}";

    /// <summary>The room code with its dash, or null for anything else.</summary>
    public static string? Parse(string? text)
    {
        var uri = text?.Trim();
        if (uri is null || uri.Length > MaxLength || !uri.StartsWith(Start, StringComparison.OrdinalIgnoreCase)) return null;
        var rest = uri.AsSpan(Start.Length);
        if (rest is ['/', ..]) rest = rest[1..];
        const string key = "?kamer=";
        if (!rest.StartsWith(key, StringComparison.Ordinal)) return null;
        var code = rest[key.Length..].ToString().ToUpperInvariant();
        if (code.Length == 11 && code[5] == '-') code = code.Remove(5, 1);
        return code.Length == 10 && code.All(Alphabet.Contains) ? code[..5] + "-" + code[5..] : null;
    }

    /// <summary>
    /// Whether the game was started by a link. Everything else on such a command line is dropped by the caller: a link
    /// must not be able to add an option.
    /// </summary>
    public static bool Started(IReadOnlyList<string> args, out string? code)
    {
        code = null;
        var linked = false;
        foreach (var arg in args)
            if (arg.TrimStart().StartsWith("gde:", StringComparison.OrdinalIgnoreCase))
            {
                linked = true;
                code ??= Parse(arg);
            }
        return linked;
    }

    /// <summary>Under HKEY_CURRENT_USER: this user only.</summary>
    public const string WindowsKey = @"Software\Classes\gde";

    /// <summary>The link comes after the user separator, so it can never be an option of the engine.</summary>
    public static string WindowsCommand(string program) => $"\"{program}\" ++ \"%1\"";

    /// <summary>The desktop file that makes this program answer gde:// links on Linux, or null for a path it cannot hold.</summary>
    public static string? DesktopEntry(string program)
    {
        if (program.Length == 0 || program.Any(c => char.IsControl(c) || c is '"' or '\\' or '$' or '`' or '%')) return null;
        return "[Desktop Entry]\nType=Application\nName=GDE Groningen\nNoDisplay=true\nTerminal=false\n" +
            $"Exec=\"{program}\" ++ %u\nMimeType=x-scheme-handler/gde;\n";
    }
}
