# Prints the handle of the game window of a process and shows it without giving it the focus: a scripted run
# (GDE_NO_MOUSE) leaves its window hidden, and a hidden window cannot be filmed.
param([int]$Id)
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class QaWindows {
    public delegate bool Each(IntPtr window, IntPtr state);
    [DllImport("user32.dll")] static extern bool EnumWindows(Each each, IntPtr state);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int length);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int how);
    public static long Show(int id) {
        IntPtr found = IntPtr.Zero;
        EnumWindows((window, state) => {
            uint process;
            var name = new StringBuilder(64);
            GetWindowThreadProcessId(window, out process);
            GetClassName(window, name, name.Capacity);
            if (process == id && name.ToString() == "Engine") found = window;
            return found == IntPtr.Zero;
        }, IntPtr.Zero);
        // SW_SHOWNOACTIVATE
        if (found != IntPtr.Zero && !IsWindowVisible(found)) ShowWindow(found, 4);
        return found.ToInt64();
    }
}
'@
[QaWindows]::Show($Id)
