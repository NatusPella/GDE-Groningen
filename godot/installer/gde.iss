; Windows installer of the Godot game (ADR 0114). Compiled by godot-pakket.yml on a Windows runner; nothing is compiled
; or downloaded on a developer PC. The program is inside the installer, the data (the world, > 2 GiB with the program,
; too big for one release file) comes from the data zips of the same release: taken from the folder of the installer
; when they are there, else downloaded and checked. Installs per user, no administrator rights.
;   ISCC /DVersion=X.Y.Z /DSourceDir=<program without data> /DOutDir=<dir> /DBaseUrl=<release download url/> /DDataFile=<data.iss> gde.iss
#ifndef Version
  #error Version is missing (ISCC /DVersion=X.Y.Z)
#endif

[Setup]
; never change: it is how a newer installer finds this one
AppId={{8C1E5B2A-4F3D-4E7B-9A61-2D7C0B5E9F14}
AppName=GDE Groningen
AppVersion={#Version}
AppVerName=GDE Groningen {#Version}
AppPublisher=NatusPella
; not the folder of the JavaScript game (electron-builder): that one stays, it holds the way to export old saves
DefaultDirName={localappdata}\Programs\GDE-Groningen-spel
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir={#OutDir}
OutputBaseFilename=GDE-Groningen-{#Version}-windows-setup
SetupIconFile=..\src\Gde.Game\branding\icon.ico
UninstallDisplayIcon={app}\GDE Groningen.exe
InfoBeforeFile=info-voor.txt
Compression=lzma2/normal
SolidCompression=no
CloseApplications=yes

[Languages]
Name: "nl"; MessagesFile: "compiler:Languages\Dutch.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Registry]
; the invitation link gde://join?kamer=... : for this user only, gone at uninstall
Root: HKCU; Subkey: "Software\Classes\gde"; ValueType: string; ValueName: ""; ValueData: "URL:GDE Groningen uitnodiging"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\gde"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\gde\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\GDE Groningen.exe"" ++ ""%1"""

[InstallDelete]
; an update must not keep tiles of an older world
Type: filesandordirs; Name: "{app}\gde"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
; other names than the JavaScript game, whose shortcuts must keep working
Name: "{userprograms}\GDE Groningen - Zomer vol misdaad"; Filename: "{app}\GDE Groningen.exe"
Name: "{userdesktop}\GDE Groningen - Zomer vol misdaad"; Filename: "{app}\GDE Groningen.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\GDE Groningen.exe"; Description: "{cm:LaunchProgram,GDE Groningen}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; the unpacked data is not known to the uninstaller. Saves and settings are in %APPDATA% and stay.
Type: filesandordirs; Name: "{app}\gde"
; data the game fetched itself (ADR 0126)
Type: filesandordirs; Name: "{localappdata}\GDE Groningen\spelgegevens"
Type: filesandordirs; Name: "{localappdata}\GDE Groningen\gde-download"

[Code]
#include DataFile

var
  DownloadPage: TDownloadWizardPage;

procedure InitializeWizard;
begin
  DownloadPage := CreateDownloadPage('Spelgegevens downloaden', 'De wereld van Grunn wordt opgehaald.', nil);
end;

{ the zip next to the installer when it is the right one, else the downloaded one }
function PartPath(I: Integer): String;
begin
  Result := ExpandConstant('{src}\') + PartName(I);
  if (not FileExists(Result)) or (CompareText(GetSHA256OfFile(Result), PartHash(I)) <> 0) then
    Result := ExpandConstant('{tmp}\') + PartName(I);
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  I, Wanted: Integer;
begin
  Result := True;
  if CurPageID <> wpReady then exit;
  DownloadPage.Clear;
  Wanted := 0;
  for I := 0 to PartCount - 1 do
    if (PartPath(I) = ExpandConstant('{tmp}\') + PartName(I)) and (not FileExists(PartPath(I))) then
    begin
      DownloadPage.Add('{#BaseUrl}' + PartName(I), PartName(I), PartHash(I));
      Wanted := Wanted + 1;
    end;
  if Wanted = 0 then exit;
  DownloadPage.Show;
  try
    try
      DownloadPage.Download;
    except
      SuppressibleMsgBox('Downloaden lukte niet: ' + GetExceptionMessage + #13#10#13#10 +
        'Zet de data-bestanden van de downloadpagina naast dit installatieprogramma en start het opnieuw.',
        mbCriticalError, MB_OK, IDOK);
      Result := False;
    end;
  finally
    DownloadPage.Hide;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  I, Code: Integer;
begin
  if CurStep <> ssPostInstall then exit;
  for I := 0 to PartCount - 1 do
  begin
    WizardForm.StatusLabel.Caption := 'Spelgegevens uitpakken (' + IntToStr(I + 1) + ' van ' + IntToStr(PartCount) + ')...';
    { tar.exe of Windows 10 and newer reads zip files }
    if (not Exec(ExpandConstant('{sys}\tar.exe'), '-xf "' + PartPath(I) + '" -C "' + ExpandConstant('{app}') + '"',
      '', SW_HIDE, ewWaitUntilTerminated, Code)) or (Code <> 0) then
    begin
      SuppressibleMsgBox('Uitpakken van ' + PartName(I) + ' lukte niet. Is er genoeg ruimte? Start de installatie opnieuw.',
        mbCriticalError, MB_OK, IDOK);
      exit;
    end;
  end;
end;
