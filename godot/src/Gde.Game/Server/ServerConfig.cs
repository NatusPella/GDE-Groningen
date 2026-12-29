using System.Text.Json;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Server;

/// <summary>A mistake in the configuration: the text key and what to fill in.</summary>
public readonly record struct ConfigError(TextKey Key, string Detail = "");

/// <summary>
/// The file server.config.json, with the fields of the server of the JavaScript game (server/config.mjs), plus
/// "code" and "internet". Private by default: nothing leaves the network unless it says so.
/// </summary>
public sealed record ServerConfig
{
    public const int DefaultPort = 24640, LowestPort = 1024;

    public string Name { get; init; } = "";
    public int MaxPlayers { get; init; } = 8;
    public string Code { get; init; } = "";
    /// <summary>On the public list (constitution 4b); implies <see cref="Internet"/>.</summary>
    public bool Public { get; init; }
    /// <summary>Findable over the internet with the code, through STUN and brokers (constitution 4a).</summary>
    public bool Internet { get; init; }
    public int Port { get; init; } = DefaultPort;
    public LogLevel Level { get; init; } = LogLevel.Info;
    public string LogFile { get; init; } = "";
    public bool Upnp { get; init; }
    /// <summary>The address to show with the code, for whoever joins by address.</summary>
    public string Address { get; init; } = "";
    public bool ShowInvitation { get; init; } = true;

    public static ServerConfig Parse(string json, List<ConfigError> errors)
    {
        var config = new ServerConfig();
        JsonDocument document;
        try { document = JsonDocument.Parse(json.TrimStart('\uFEFF')); }
        catch (JsonException) { errors.Add(new(new TextKey("server.config.not_json"))); return config; }
        using var _ = document;
        if (document.RootElement.ValueKind != JsonValueKind.Object)
        {
            errors.Add(new(new TextKey("server.config.not_json")));
            return config;
        }
        foreach (var field in document.RootElement.EnumerateObject())
        {
            var (name, value) = (field.Name, field.Value);
            if (name.StartsWith('_')) continue;
            void Wrong(string key = "server.config.wrong") => errors.Add(new(new TextKey(key), name));
            string? Text()
            {
                if (value.ValueKind == JsonValueKind.String) return value.GetString()!.Trim();
                Wrong();
                return null;
            }
            bool Flag()
            {
                if (value.ValueKind is JsonValueKind.True or JsonValueKind.False) return value.GetBoolean();
                Wrong();
                return false;
            }
            int Whole(int low, int high, int fallback)
            {
                if (value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var n) && n >= low && n <= high) return n;
                Wrong();
                return fallback;
            }
            switch (name)
            {
                case "sessienaam": config = config with { Name = Text() ?? "" }; break;
                case "maxSpelers": config = config with { MaxPlayers = Whole(2, Protocol.MaxPlayers, config.MaxPlayers) }; break;
                case "code": config = config with { Code = Text() ?? "" }; break;
                // the room code is the password of this server; a second one does not exist
                case "wachtwoord": if (Text() is { Length: > 0 }) Wrong("server.config.password"); break;
                case "openbaar": config = config with { Public = Flag() }; break;
                case "internet": config = config with { Internet = Flag() }; break;
                case "poort": config = config with { Port = Whole(LowestPort, 65535, config.Port) }; break;
                case "versieEis": if (Text() is { } v && v != "exact") Wrong(); break;
                case "logNiveau":
                    var level = Text() switch { "stil" => LogLevel.Silent, "fout" => LogLevel.Error, "info" => LogLevel.Info, "debug" => (LogLevel?)LogLevel.Debug, _ => null };
                    if (level is { } l) config = config with { Level = l };
                    else Wrong();
                    break;
                case "logBestand": config = config with { LogFile = Text() ?? "" }; break;
                // the whole world is saved in the save folder
                case "staatBestand": if (Text() is { Length: > 0 }) Wrong("server.config.state_file"); break;
                case "upnp": config = config with { Upnp = Flag() }; break;
                case "adres":
                    var address = Text() ?? "";
                    if (address.Length > 64 || !address.All(c => char.IsAsciiLetterOrDigit(c) || c is '.' or ':' or '-')) Wrong();
                    else config = config with { Address = address };
                    break;
                case "uitnodigingInLog": config = config with { ShowInvitation = Flag() }; break;
                default: Wrong("server.config.unknown"); break;
            }
        }
        if (config.Name.Length > 0)
        {
            var check = NameFilter.Session(config.Name);
            if (check.Ok) config = config with { Name = check.Name };
            else errors.Add(new(check.Reason));
        }
        if (config.Public)
        {
            config = config with { Internet = true };
            if (config.Name.Length == 0) errors.Add(new(new TextKey("server.config.no_name")));
        }
        return config;
    }
}
