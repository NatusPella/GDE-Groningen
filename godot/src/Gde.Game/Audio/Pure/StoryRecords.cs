namespace Gde.Game.Audio;

/// <summary>
/// Story moments that ask the radio for one particular record (game/js/storyradio.js): Rikus plays his night record in the
/// first act and a quiet one on the drive to the temporary home. It plays only when the radio is on and tuned to
/// G-Music or Nachtstreek; whoever switched it off keeps the silence. Every player's own radio, nothing over the network.
/// </summary>
public static class StoryRecords
{
    private static readonly Dictionary<string, string> Scenes = new()
    {
        ["O2"] = "Goud_in_de_Nacht.mp3",
        ["M28.2"] = "Suikerbuiken_in_de_nacht.mp3",
    };

    public static string? For(string scene) => Scenes.GetValueOrDefault(scene);

    public static bool Plays(string channel) => channel is "gmusic" or "nachtstreek";
}
