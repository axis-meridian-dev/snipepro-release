#define AppName "Axis Crypto SnipePro"
#define AppVersion "0.1.0"
#define BundleRoot "..\\..\\src-tauri\\target\\release\\bundle"
#define AppSourceDir BundleRoot + "\\app\\" + AppName
#define AppExe "Axis Crypto SnipePro.exe"
#define SetupIconFile AppSourceDir + "\\" + AppExe
#define OutputDir BundleRoot + "\\inno"

[Setup]
AppId={{D07CB301-A26D-4633-9CE1-9AF14AC3BF76}}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Axis Labs
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
OutputBaseFilename=AxisCryptoSnipeProSetup
OutputDir={#OutputDir}
Compression=lzma
SolidCompression=yes
ArchitecturesAllowed=x64
PrivilegesRequired=admin
WizardStyle=modern
SetupIconFile={#SetupIconFile}
UninstallDisplayIcon={app}\{#AppExe}

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: checkedonce

[Files]
Source: "{#AppSourceDir}\\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExe}"; Description: "Launch {#AppName}"; Flags: nowait postinstall skipifsilent
