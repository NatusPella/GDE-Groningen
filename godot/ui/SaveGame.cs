using System.Text.Json;
using Godot;

// One save slot in user://save.json: money, health, clock and where the player is.
// The file format is new; importing a gde-save-v1 save of the JS game is not built yet.
public static class SaveGame
{
    private const string Path = "user://save.json";

    private record Data(int version, int money, int health, float clock, float x, float y, float z, float yaw);

    public static bool Exists => FileAccess.FileExists(Path);

    public static bool Write(Node3D player)
    {
        if (player == null) return false;
        var p = player.GlobalPosition;
        var data = new Data(1, GameState.Money, GameState.Health, GameState.ClockMinutes, p.X, p.Y, p.Z, player.Rotation.Y);
        using var file = FileAccess.Open(Path, FileAccess.ModeFlags.Write);
        if (file == null) return false;
        file.StoreString(JsonSerializer.Serialize(data));
        return true;
    }

    public static bool Load(Node3D player)
    {
        if (player == null || !Exists) return false;
        Data data;
        try { data = JsonSerializer.Deserialize<Data>(FileAccess.GetFileAsString(Path)); }
        catch (JsonException) { return false; } // a broken file never breaks the running game
        if (data == null || data.version != 1) return false;
        GameState.Restore(data.money, data.health, data.clock);
        player.GlobalPosition = new Vector3(data.x, data.y, data.z);
        player.Rotation = new Vector3(0, data.yaw, 0);
        return true;
    }
}
