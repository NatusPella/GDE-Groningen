namespace Gde.Ui;

/// <summary>
/// One colour per character in every subtitle (speakers.js). Tammo and Tessa are the Okabe-Ito blue and orange, which
/// stay apart for every common colour blindness. Null is nobody in particular.
/// </summary>
public static class SpeakerColors
{
    private static readonly Dictionary<string, string> Colors = new(StringComparer.Ordinal)
    {
        ["Tammo"] = "2a8ad4", ["Tessa"] = "d86b00", ["Rikus"] = "a35ad6", ["Jelle Terpstra"] = "d93a63", ["Jelle"] = "d93a63",
        ["Durk"] = "3f9a3f", ["Douwe"] = "20968a", ["Berend Bos"] = "a47a34", ["Torenwachter"] = "9a8f6a", ["Oma Trijntje"] = "cc5f90",
        ["Mem Terpstra"] = "c0507a", ["Sjabbe"] = "8c8a3c", ["Jelmer"] = "a38a00", ["Sjoerd"] = "5f9848", ["Henk"] = "6f8bb0",
        ["Harm"] = "a5823c", ["Geert"] = "b27850", ["Femke"] = "b464c4", ["Kapitein Klaas"] = "3f86a8", ["Duivenmelker Bert"] = "7282c4",
        ["Dokter Dijkstra"] = "dd4b44", ["Hilly"] = "c0609e", ["Schipper Wiebe"] = "cf5a2e", ["Ome Jan"] = "7a8a3a",
        ["Rotor Roelf"] = "2a9ab8", ["Boer Roelf"] = "9a7a52", ["Hilje"] = "a8709a", ["Geesje"] = "c28a3e", ["Lammert"] = "4c8fa8",
        ["Roelfien"] = "79a23c", ["Edzo"] = "6f8fb0", ["Tinus"] = "b0883a", ["Mevrouw Hoving"] = "a47ab8", ["Willemien"] = "9a86b4",
        ["Buurvrouw"] = "c4788c", ["Meneer Veldkamp"] = "7f9a5e", ["Anneke"] = "6aa07a", ["Lieke"] = "d9a920", ["Daan"] = "8d8fd0",
        ["Stien"] = "c98f6a", ["Dries"] = "5f8fc4", ["Annemarie"] = "b8847a", ["Mevrouw Wassink"] = "a67ab0",
    };

    /// <summary>The colour as hex, for a name as it stands in a subtitle, with or without its colon.</summary>
    public static string? Of(string name) => Colors.GetValueOrDefault(name.TrimEnd(':', ' '));
}
