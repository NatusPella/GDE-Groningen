using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>The wheel, the phone and the photo mode. They need the engine, so what can be checked is read from the source.</summary>
public static class UiJTests
{
    private static string Read(string file) => File.ReadAllText(Path.Combine(RulesSource.Godot, "src/Gde.Game", file));

    private static Dictionary<string, string> Table(string file) =>
        JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", file)))!;

    [Test]
    public static void EveryWordOfTheWheelHasASign()
    {
        var wheel = Read("Driving/ActionWheel.cs");
        var signs = Regex.Matches(wheel, @"\(""(wheel\.\w+)"", ""([\w-]+)""\)").ToDictionary(m => m.Groups[1].Value, m => m.Groups[2].Value);
        var words = Table("moves.nl.json").Keys.Where(k => k.StartsWith("wheel.", StringComparison.Ordinal) && k.LastIndexOf('.') == 5).ToList();
        Check.That(words.Count > 0 && words.All(signs.ContainsKey), "a word of the wheel has no sign");
        Check.That(signs.Values.All(s => File.Exists(Path.Combine(RulesSource.Godot, "src/Gde.Game/Ui/icons", s + ".svg"))), "a sign is missing");
    }

    [Test]
    public static void PhotoBlocksHaveAWordOrTwo()
    {
        var texts = Table("ui_j.nl.json");
        var words = Regex.Matches(Read("Photo/PhotoMode.cs"), @"\(""([a-z]+)"", ""[^""]+"", ""[^""]*""\)").Select(m => m.Groups[1].Value).ToList();
        Check.Equal(11, words.Count);
        Check.That(words.All(w => texts[$"photo.key.{w}"].Split(' ').Length <= 2), "more than two words under a block");
    }

    [Test]
    public static void YouAreNotInYourOwnContacts()
    {
        Check.That(Read("Phone/PhoneScreen.cs").Contains("Tessa?.Invoke() == true ? \"phone.contact.tammo\" : \"phone.contact.tessa\""), "the buddy is the other one");
        Check.That(Read("Transit/TransportHub.cs").Contains("nav.Phone.Tessa = () => session.Story.IsTessa(me());"), "the phone knows who plays");
    }
}
