using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>Decision of the owner: no minors in the Godot game, so no child figure in a film or a room.</summary>
public static class NoMinorsTests
{
    [Test]
    public static void NoChildInFilmsOrRooms()
    {
        var data = Path.Combine(AppContext.BaseDirectory, "../../../../../data-src");
        var child = new Regex("\"(id|actor|role)\"\\s*:\\s*\"(kind|kleuter|peuter|baby|leerling|scholier|tiener|jongetje|meisje)\"", RegexOptions.IgnoreCase);
        var files = Directory.GetFiles(Path.Combine(data, "cutscenes"), "*.json").Append(Path.Combine(data, "interiors", "plans.json"));
        foreach (var file in files)
            Check.That(!child.IsMatch(File.ReadAllText(file)), Path.GetFileName(file));
    }
}
