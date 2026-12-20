# Read-only diagnostic. Retains counts, generic bus and button presence only, never pairing IDs.
$ErrorActionPreference = 'Stop'
if (-not ('Vrake.Pad' -as [type])) {
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
namespace Vrake {
 public static class Pad {
  [DllImport("xinput1_4.dll")]
  public static extern uint XInputGetState(uint index, IntPtr buf);
  [DllImport("winmm.dll")]
  public static extern uint joyGetNumDevs();
  [DllImport("winmm.dll")]
  public static extern uint joyGetPosEx(uint index, IntPtr buf);
  public static bool Attached(uint index,bool legacy) {
    var memory = Marshal.AllocHGlobal(64);
    try {
      Marshal.WriteInt32(memory,52);
      Marshal.WriteInt32(memory,4,0xff);
      return (legacy ? joyGetPosEx(index,memory) : XInputGetState(index,memory))==0;
    } finally { Marshal.FreeHGlobal(memory); }
  }
 }
}
'@
}
$bt = @(Get-PnpDevice -PresentOnly -Class Bluetooth -ErrorAction SilentlyContinue | Where-Object FriendlyName -match 'Xbox Wireless Controller|DualSense|DualShock|Gamepad')
$xinput = @(0..3 | Where-Object { [Vrake.Pad]::Attached($_,$false) })
$winmm = @(for ($i=0;$i -lt [Vrake.Pad]::joyGetNumDevs();$i++) { if ([Vrake.Pad]::Attached($i,$true)) {$i} })
[ordered]@{utc=(Get-Date).ToUniversalTime().ToString('o');windowsBluetoothEntries=$bt.Count;respondingXInputSlots=$xinput;respondingWinMMSlots=$winmm;browserActions='UNTESTED';note='Paired devices and synthetic controller tests do not establish physical control. Activate a real device in the browser with a deliberate control after neutral.'} | ConvertTo-Json
