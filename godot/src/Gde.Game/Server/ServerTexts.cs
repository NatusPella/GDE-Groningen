using System.Globalization;
using System.Text.Json;
using Gde.Core;

namespace Gde.Game.Server;

/// <summary>The Dutch console texts from text/server.nl.json.</summary>
public sealed class ServerTexts(IReadOnlyDictionary<string, string> texts)
{
    public static ServerTexts Load(string path) =>
        new(JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(path))!);

    public string Get(TextKey key, params object[] args)
    {
        var text = texts.GetValueOrDefault(key.Id, key.Id);
        return args.Length == 0 ? text : string.Format(CultureInfo.InvariantCulture, text, args);
    }
}
