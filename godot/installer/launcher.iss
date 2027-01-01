; Windows installer of the launcher (ADR 0115 and 0127), the one installer of the releases. Compiled by godot-release.yml
; on a Windows runner; nothing is compiled or downloaded on a developer PC. Installs per user, no administrator rights.
; The game is not in it: the launcher fetches the versions. Keep this file ASCII (Inno reads it without a byte mark).
;   ISCC /DVersion=X.Y.Z /DSourceDir=<exported launcher> /DOutDir=<dir> launcher.iss
#ifndef Version
  #error Version is missing (ISCC /DVersion=X.Y.Z)
#endif
; the folder of the launcher itself (LauncherCore.DefaultHome): versions, downloads, state and backups of saves
#define Home "{localappdata}\GDE Groningen Launcher"

[Setup]
; never change: it is how a newer installer finds this one
AppId={{5B7D0A94-2E61-4C8F-B3A5-91D4E6F20C77}
AppName=GDE Groningen Launcher
AppVersion={#Version}
; the file version of the setup itself
VersionInfoVersion={#Version}
AppVerName=GDE Groningen Launcher {#Version}
AppPublisher=NatusPella
DefaultDirName={localappdata}\Programs\GDE-Groningen-Launcher
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir={#OutDir}
OutputBaseFilename=GDE-Groningen-Launcher-{#Version}-windows-setup
SetupIconFile=..\src\Gde.Game\branding\icon.ico
UninstallDisplayIcon={app}\GDE Groningen Launcher.exe
InfoBeforeFile=info-voor.txt
Compression=lzma2/normal
SolidCompression=yes
CloseApplications=yes

[Languages]
Name: "nl"; MessagesFile: "compiler:Languages\Dutch.isl"

[Messages]
; says before anything is removed what goes and what stays
ConfirmUninstall=%1 verwijderen?%n%nWeg gaan: de launcher, zijn snelkoppelingen en de spelversies die hij heeft gedownload.%nJe savegames, instellingen en back-ups van saves blijven staan.

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[InstallDelete]
; an update must not keep libraries of an older launcher
Type: filesandordirs; Name: "{app}\data_Gde.Launcher.App_windows_x86_64"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\GDE Groningen Launcher"; Filename: "{app}\GDE Groningen Launcher.exe"
Name: "{userdesktop}\GDE Groningen Launcher"; Filename: "{app}\GDE Groningen Launcher.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\GDE Groningen Launcher.exe"; Description: "{cm:LaunchProgram,GDE Groningen Launcher}"; Flags: nowait postinstall skipifsilent

; the launcher updating itself (ADR 0130): silent, then start it again
Filename: "{app}\GDE Groningen Launcher.exe"; Flags: nowait; Check: Relaunch

[UninstallDelete]
; Only what can be downloaded again. Never the whole folder: old-profiles and old-backups hold saves of old versions,
; and state.json says which version the shared saves belong to. The saves of the game are in %APPDATA%.
Type: filesandordirs; Name: "{#Home}\versions"
Type: filesandordirs; Name: "{#Home}\downloads"
Type: filesandordirs; Name: "{#Home}\self"
Type: dirifempty; Name: "{#Home}"

[Code]
var Finished: Boolean;

function Relaunch: Boolean;
begin
  Result := ExpandConstant('{param:relaunch|0}') = '1';
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssDone then Finished := True;
end;

{ an update that could not finish starts the launcher that is there, which then says so }
procedure DeinitializeSetup;
var
  Code: Integer;
begin
  if Relaunch and not Finished then
    Exec(ExpandConstant('{param:DIR}') + '\GDE Groningen Launcher.exe', '', '', SW_SHOWNORMAL, ewNoWait, Code);
end;

{ the game registers the invitation link gde:// itself; take it away when it points at a version that goes now }
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Command: String;
begin
  if CurUninstallStep <> usUninstall then exit;
  if RegQueryStringValue(HKCU, 'Software\Classes\gde\shell\open\command', '', Command) and
    (Pos(Lowercase(ExpandConstant('{#Home}\versions\')), Lowercase(Command)) > 0) then
    RegDeleteKeyIncludingSubkeys(HKCU, 'Software\Classes\gde');
end;
