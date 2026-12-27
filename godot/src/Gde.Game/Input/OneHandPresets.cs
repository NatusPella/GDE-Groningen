namespace Gde.Game.Controls;

/// <summary>
/// Presets for playing with one hand, and keys for what sits on a mouse button (game/js/onehandpresets.js and
/// muisbinds.js). Whoever held a key gets the old one (<see cref="Bindings.Rebind"/>); the rest stays as chosen.
/// There is no AZERTY preset: keys are bound by place, so that works already.
/// </summary>
public static class OneHandPresets
{
    private static (string Action, string Code)[] Keys(params string[] pairs) =>
        [.. pairs.Select(p => p.Split('=')).Select(p => (p[0], "key:" + p[1]))];

    public static readonly (string Id, (string Action, string Code)[] Keys)[] All =
    [
        // walking on I J K L under the right hand, the mouse on the left
        ("right", Keys("foot_forward=I", "foot_left=J", "foot_back=K", "foot_right=L", "vehicle_gas=I", "vehicle_left=J", "vehicle_brake=K",
            "vehicle_right=L", "foot_interact=U", "vehicle_interact=U", "foot_use=O", "vehicle_use=O", "foot_weapon_1=Key7",
            "foot_weapon_2=Key8", "foot_weapon_3=Key9")),
        // walking stays on WASD, what sat on the right comes over
        ("left", Keys("vehicle_horn=R", "vehicle_siren=C", "vehicle_gear_up=B", "vehicle_gear_down=V", "foot_kiss=X")),
        // attack, aim and look back without a mouse
        ("keyboard", Keys("foot_attack=J", "foot_block=N", "vehicle_lookback=U")),
    ];

    /// <summary>False for an unknown preset.</summary>
    public static bool Apply(Bindings bindings, string id)
    {
        foreach (var preset in All)
        {
            if (preset.Id != id) continue;
            foreach (var (action, code) in preset.Keys)
                if (InputCode.Parse(code) is { } key) bindings.Rebind(action, key);
            return true;
        }
        return false;
    }
}
