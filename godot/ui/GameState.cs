using System;
using System.Collections.Generic;

// What the HUD and the menu show. Gameplay code writes here, the UI only reads and reacts to Changed.
// Per player, so nothing in here goes over the network.
public static class GameState
{
    public static int Money { get; private set; } = 250;
    public static int Health { get; private set; } = 100;
    public static int Wanted { get; private set; }
    public static string Objective { get; private set; } = "";
    public static string Prompt { get; private set; } = "";
    public static float ClockMinutes { get; private set; } = 10 * 60; // minutes since midnight, always summer

    public const float GameMinutesPerSecond = 1f; // one game hour per real minute (daynight.js DAY_LENGTH_S)

    public static event Action Changed;
    public static event Action<string> Notice;

    public static void AddMoney(int amount) { Money = Math.Max(0, Money + amount); Changed?.Invoke(); }
    public static void SetHealth(int value) { Health = Math.Clamp(value, 0, 100); Changed?.Invoke(); }
    public static void SetWanted(int stars) { Wanted = Math.Clamp(stars, 0, 5); Changed?.Invoke(); }
    public static void SetObjective(string text) { Objective = text ?? ""; Changed?.Invoke(); }
    public static void SetPrompt(string text) { Prompt = text ?? ""; Changed?.Invoke(); }
    public static void Restore(int money, int health, float clock)
    {
        Money = money;
        Health = health;
        Wanted = 0;
        ClockMinutes = clock;
        Changed?.Invoke();
    }

    public static void Say(string text) => Notice?.Invoke(text);

    public static void Tick(double delta) => ClockMinutes = (ClockMinutes + (float)delta * GameMinutesPerSecond) % (24 * 60);

    public static string Clock => $"{(int)ClockMinutes / 60:00}:{(int)ClockMinutes % 60:00}";
}
